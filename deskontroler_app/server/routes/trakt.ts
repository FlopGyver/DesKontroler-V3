import { Router } from 'express'
import fs   from 'node:fs'
import path from 'node:path'
import { readConfig } from './config'

export const traktRouter = Router()

const TRAKT  = 'https://api.trakt.tv'
const TMDB   = 'https://api.themoviedb.org/3'
const TMDB_I = 'https://image.tmdb.org/t/p/w300'

const CONFIG_PATH = path.join(process.cwd(), 'config', 'config.json')

// ── Helpers ──────────────────────────────────────────────────

function patchSettings(patch: Record<string, unknown>) {
  let cfg: Record<string, unknown> = {}
  try { cfg = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8')) } catch {}
  cfg.settings = { ...(cfg.settings as Record<string, unknown> ?? {}), ...patch }
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2), 'utf8')
}

function hdrs(token: string, cid: string) {
  return {
    'Content-Type':      'application/json',
    'trakt-api-version': '2',
    'trakt-api-key':     cid,
    'Authorization':     `Bearer ${token}`,
    'User-Agent':        'DesKontroler/1.0',
  }
}

// ── TMDB poster cache (mémoire — reset au redémarrage) ────────

const posterCache = new Map<number, string | null>()

async function getShowPoster(tmdbId: number, apiKey: string): Promise<string | null> {
  if (!tmdbId || !apiKey) return null
  if (posterCache.has(tmdbId)) return posterCache.get(tmdbId) ?? null
  try {
    const r = await fetch(`${TMDB}/tv/${tmdbId}?api_key=${apiKey}`, { signal: AbortSignal.timeout(5000) })
    if (!r.ok) { posterCache.set(tmdbId, null); return null }
    const d = await r.json() as { poster_path?: string | null }
    const url = d.poster_path ? `${TMDB_I}${d.poster_path}` : null
    posterCache.set(tmdbId, url)
    return url
  } catch { posterCache.set(tmdbId, null); return null }
}

// ── Token (avec auto-refresh) ─────────────────────────────────

async function getToken(): Promise<string | null> {
  const s       = readConfig().settings ?? {}
  const token   = s.trakt_access_token  as string | undefined
  const expires = s.trakt_token_expires as number | undefined
  const refresh = s.trakt_refresh_token as string | undefined
  const cid     = s.trakt_client_id     as string | undefined
  const csec    = s.trakt_client_secret as string | undefined

  if (!token) return null
  if (expires && Date.now() / 1000 < expires - 3600) return token
  if (!refresh || !cid || !csec) return null

  try {
    const r = await fetch(`${TRAKT}/oauth/token`, {
      method:  'POST',
      headers: {
        'Content-Type':      'application/json',
        'trakt-api-version': '2',
        'trakt-api-key':     cid,
        'User-Agent':        'DesKontroler/1.0',
      },
      body:   JSON.stringify({ refresh_token: refresh, client_id: cid, client_secret: csec, redirect_uri: 'urn:ietf:wg:oauth:2.0:oob', grant_type: 'refresh_token' }),
      signal: AbortSignal.timeout(8000),
    })
    if (!r.ok) return null
    const t = await r.json() as { access_token: string; refresh_token: string; expires_in: number }
    patchSettings({ trakt_access_token: t.access_token, trakt_refresh_token: t.refresh_token, trakt_token_expires: Math.floor(Date.now() / 1000) + t.expires_in })
    return t.access_token
  } catch { return null }
}

// ── Auth — device flow ────────────────────────────────────────

traktRouter.get('/status', (_req, res) => {
  const s = readConfig().settings ?? {}
  res.json({
    configured: !!(s.trakt_client_id && s.trakt_client_secret),
    connected:  !!(s.trakt_access_token),
  })
})

traktRouter.post('/device/start', async (req, res) => {
  // client_id peut venir du body (évite la race condition avec le save config)
  const body = req.body as { client_id?: string }
  const s    = readConfig().settings ?? {}
  const cid  = (body.client_id || s.trakt_client_id) as string | undefined
  if (!cid) { res.status(400).json({ error: 'client_id manquant' }); return }
  try {
    const r = await fetch(`${TRAKT}/oauth/device/code`, {
      method:  'POST',
      headers: {
        'Content-Type':      'application/json',
        'trakt-api-version': '2',
        'trakt-api-key':     cid,
        'User-Agent':        'DesKontroler/1.0',
      },
      body:   JSON.stringify({ client_id: cid }),
      signal: AbortSignal.timeout(10000),
    })
    const text = await r.text()
    let data: unknown
    try { data = JSON.parse(text) } catch { data = { raw: text } }
    res.status(r.status).json(data)
  } catch (e) {
    console.error('[Trakt] device/start error:', e)
    res.status(500).json({ error: String(e) })
  }
})

traktRouter.post('/device/poll', async (req, res) => {
  const { device_code, client_id, client_secret } = req.body as { device_code?: string; client_id?: string; client_secret?: string }
  if (!device_code) { res.status(400).json({ error: 'device_code manquant' }); return }
  const s    = readConfig().settings ?? {}
  const cid  = client_id  || (s.trakt_client_id  as string)
  const csec = client_secret || (s.trakt_client_secret as string)
  try {
    const r = await fetch(`${TRAKT}/oauth/device/token`, {
      method:  'POST',
      headers: {
        'Content-Type':      'application/json',
        'trakt-api-version': '2',
        'trakt-api-key':     cid,
        'User-Agent':        'DesKontroler/1.0',
      },
      body:   JSON.stringify({ code: device_code, client_id: cid, client_secret: csec }),
      signal: AbortSignal.timeout(10000),
    })
    if (r.status === 200) {
      const t = await r.json() as { access_token: string; refresh_token: string; expires_in: number }
      patchSettings({ trakt_access_token: t.access_token, trakt_refresh_token: t.refresh_token, trakt_token_expires: Math.floor(Date.now() / 1000) + t.expires_in })
      res.json({ ok: true })
    } else if (r.status === 400) {
      res.json({ pending: true })
    } else {
      res.status(r.status).json({ expired: true })
    }
  } catch (e) {
    console.error('[Trakt] device/poll error:', e)
    res.status(500).json({ error: String(e) })
  }
})

traktRouter.post('/disconnect', (_req, res) => {
  patchSettings({ trakt_access_token: '', trakt_refresh_token: '', trakt_token_expires: 0 })
  res.json({ ok: true })
})

// ── Calendar — 7 prochains jours ──────────────────────────────

traktRouter.get('/calendar', async (_req, res) => {
  try {
    const token = await getToken()
    if (!token) { res.status(401).json({ error: 'Non connecté' }); return }
    const s       = readConfig().settings ?? {}
    const cid     = s.trakt_client_id as string
    const tmdbKey = (s.tmdb_api_key as string) || ''

    const start = new Date().toISOString().split('T')[0]
    const r = await fetch(`${TRAKT}/calendars/my/shows/${start}/7?extended=full`, {
      headers: hdrs(token, cid),
      signal:  AbortSignal.timeout(12000),
    })
    if (!r.ok) { res.status(r.status).json({ error: `Trakt ${r.status}` }); return }

    type RawEntry = {
      first_aired: string
      episode: { season: number; number: number; title: string; overview?: string }
      show: { title: string; network?: string; ids: { tmdb?: number } }
    }
    const raw = await r.json() as RawEntry[]

    // Grouper par date UTC
    const byDate = new Map<string, RawEntry[]>()
    for (const e of raw) {
      const d = e.first_aired.split('T')[0]
      if (!byDate.has(d)) byDate.set(d, [])
      byDate.get(d)!.push(e)
    }

    const days = []
    for (const [date, eps] of [...byDate.entries()].sort()) {
      const episodes = await Promise.all(eps.map(async e => ({
        showTitle:    e.show.title,
        showTmdbId:   e.show.ids.tmdb ?? null,
        poster:       e.show.ids.tmdb ? await getShowPoster(e.show.ids.tmdb, tmdbKey) : null,
        season:       e.episode.season,
        episode:      e.episode.number,
        episodeTitle: e.episode.title ?? '',
        overview:     e.episode.overview ?? '',
        network:      e.show.network ?? '',
        firstAired:   e.first_aired,
      })))
      days.push({ date, episodes })
    }
    res.json(days)
  } catch (e) { res.status(500).json({ error: String(e) }) }
})

// ── Up next — prochain épisode non vu par série récente ───────

traktRouter.get('/upnext', async (_req, res) => {
  try {
    const token = await getToken()
    if (!token) { res.status(401).json({ error: 'Non connecté' }); return }
    const s       = readConfig().settings ?? {}
    const cid     = s.trakt_client_id as string
    const tmdbKey = (s.tmdb_api_key as string) || ''

    type WatchedShow = {
      last_watched_at: string
      show: { title: string; ids: { slug: string; tmdb?: number } }
    }
    const r = await fetch(`${TRAKT}/users/me/watched/shows?extended=noseasons`, {
      headers: hdrs(token, cid),
      signal:  AbortSignal.timeout(12000),
    })
    if (!r.ok) { res.status(r.status).json({ error: `Trakt ${r.status}` }); return }
    const watched = await r.json() as WatchedShow[]

    // Séries vues dans les 90 derniers jours, max 20
    const cutoff = Date.now() - 90 * 86_400_000
    const recent = watched
      .filter(w => new Date(w.last_watched_at).getTime() > cutoff)
      .sort((a, b) => +new Date(b.last_watched_at) - +new Date(a.last_watched_at))
      .slice(0, 20)

    type ProgressResp = {
      aired: number
      completed: number
      next_episode: { season: number; number: number; title?: string } | null
    }

    const settled = await Promise.allSettled(recent.map(async w => {
      const pr = await fetch(`${TRAKT}/shows/${w.show.ids.slug}/progress/watched`, {
        headers: hdrs(token, cid),
        signal:  AbortSignal.timeout(8000),
      })
      if (!pr.ok) return null
      const prog = await pr.json() as ProgressResp
      if (!prog.next_episode) return null
      const poster = w.show.ids.tmdb ? await getShowPoster(w.show.ids.tmdb, tmdbKey) : null
      return {
        showTitle:    w.show.title,
        showSlug:     w.show.ids.slug,
        showTmdbId:   w.show.ids.tmdb ?? null,
        poster,
        season:       prog.next_episode.season,
        episode:      prog.next_episode.number,
        episodeTitle: prog.next_episode.title ?? '',
        completed:    prog.completed,
        aired:        prog.aired,
      }
    }))

    const upnext = []
    for (const r of settled) {
      if (r.status === 'fulfilled' && r.value !== null) upnext.push(r.value)
    }
    res.json(upnext)
  } catch (e) { res.status(500).json({ error: String(e) }) }
})

// ── Marquer un épisode comme vu ───────────────────────────────

traktRouter.post('/watched', async (req, res) => {
  const { showSlug, season, episode } = req.body as { showSlug?: string; season?: number; episode?: number }
  if (!showSlug || season == null || episode == null) {
    res.status(400).json({ error: 'Paramètres manquants' }); return
  }
  try {
    const token = await getToken()
    if (!token) { res.status(401).json({ error: 'Non connecté' }); return }
    const s   = readConfig().settings ?? {}
    const cid = s.trakt_client_id as string
    const body = {
      shows: [{
        ids:     { slug: showSlug },
        seasons: [{ number: season, episodes: [{ number: episode, watched_at: new Date().toISOString() }] }],
      }],
    }
    const r = await fetch(`${TRAKT}/sync/history`, {
      method:  'POST',
      headers: hdrs(token, cid),
      body:    JSON.stringify(body),
      signal:  AbortSignal.timeout(10000),
    })
    if (!r.ok) { res.status(r.status).json({ error: `Trakt ${r.status}` }); return }
    res.json({ ok: true })
  } catch (e) { res.status(500).json({ error: String(e) }) }
})
