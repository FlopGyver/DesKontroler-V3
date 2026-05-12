import { Router } from 'express'
import type { Request, Response } from 'express'
import fs   from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const router = Router()
const __dirname  = path.dirname(fileURLToPath(import.meta.url))
const CONFIG_PATH = path.join(__dirname, '../../config/config.json')

function getYtmBase(): string {
  try {
    const cfg = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'))
    return cfg.settings?.media_bridge_url ?? 'http://localhost:8080'
  } catch { return 'http://localhost:8080' }
}

// ── In-memory state ───────────────────────────────────────────
interface PlatformStatus { [key: string]: unknown }
const statuses: Record<string, PlatformStatus> = { ytm: {}, youtube: {}, twitch: {} }
const pending:  Record<string, { action: string; payload?: unknown } | null> = {
  ytm: null, youtube: null, twitch: null,
}
// Page items par platform (playlists, feed, etc.)
interface PageItem { id: string; type: string; title: string; subtitle: string; thumbnail: string; [k: string]: unknown }
const pageItems: Record<string, { items: PageItem[]; pageType: string; at: number }> = {
  ytm: { items: [], pageType: '', at: 0 },
  youtube: { items: [], pageType: '', at: 0 },
  twitch: { items: [], pageType: '', at: 0 },
}

// ── Tab-capture relay (stream ID valable ~10 s) ───────────────
let captureStreamId: { id: string; ts: number } | null = null

// ════════════════════════════════════════════════════════════════
// YTM PROXY  —  /ytm/*  →  bridge (localhost:8080/ytm/*)
// Utilise router.use() pour une compatibilité complète Express 5
// ════════════════════════════════════════════════════════════════
router.use('/ytm', async (req: Request, res: Response) => {
  const base    = getYtmBase()
  // req.url est relatif au montage /ytm  (ex: '/status', '/togglePlay')
  const ytmPath = '/ytm' + (req.url === '/' ? '' : req.url)
  console.log(`[YTM proxy] ${req.method} ${ytmPath}`)
  try {
    const hasBody = ['POST', 'PUT', 'PATCH'].includes(req.method)
                 && req.body
                 && Object.keys(req.body).length > 0

    const opts: RequestInit = {
      method: req.method,
      headers: hasBody ? { 'Content-Type': 'application/json' } : {},
      body:    hasBody ? JSON.stringify(req.body) : undefined,
    }
    const r    = await fetch(`${base}${ytmPath}`, opts)
    const data = await r.json().catch(() => ({}))
    res.status(r.status).json(data)
  } catch (e) {
    console.error('[YTM Proxy] unreachable:', ytmPath, e)
    res.status(502).json({ error: 'YTM bridge unreachable' })
  }
})

// ════════════════════════════════════════════════════════════════
// CHROME EXTENSION BRIDGE
// Extension POSTs /chrome/tick toutes les 800 ms :
//   body  → { platform, status }
//   réponse → { command, payload }  (commande en attente, consommée 1 fois)
// ════════════════════════════════════════════════════════════════
router.post('/chrome/tick', (req: Request, res: Response) => {
  const { platform, status } = req.body as { platform: string; status: PlatformStatus }
  if (platform && status) {
    // Extraire pageItems du status avant de stocker
    const { pageItems: pi, pageType: pt, ...rest } = status as any
    statuses[platform] = { ...rest, lastUpdate: Date.now(), connected: true }
    if (pi && Array.isArray(pi) && pi.length > 0 && pageItems[platform]) {
      pageItems[platform] = { items: pi, pageType: pt ?? '', at: Date.now() }
    }
  }
  const cmd = pending[platform] ?? null
  pending[platform] = null
  res.json({ command: cmd?.action ?? null, payload: cmd?.payload ?? null })
})

// Dashboard récupère les items de navigation (playlists, feed, etc.)
router.get('/chrome/items', (req: Request, res: Response) => {
  const platform = req.query.platform as string | undefined
  if (!platform || !pageItems[platform]) {
    res.json({ items: [], pageType: '' }); return
  }
  const data = pageItems[platform]
  // Items valides pendant 15s (le content script tick toutes les 800ms)
  if (Date.now() - data.at > 15_000) {
    res.json({ items: [], pageType: data.pageType }); return
  }
  res.json(data)
})

// Pi enfile une commande
router.post('/chrome/command', (req: Request, res: Response) => {
  const { platform, action, payload } = req.body as {
    platform: string; action: string; payload?: unknown
  }
  if (!platform || !action) {
    res.status(400).json({ error: 'missing platform/action' })
    return
  }
  pending[platform] = { action, payload }
  res.json({ ok: true })
})

// Pi lit le statut
router.get('/chrome/status', (req: Request, res: Response) => {
  const platform = req.query.platform as string | undefined
  if (platform) {
    const s = statuses[platform] as Record<string, unknown>
    if (s?.lastUpdate && Date.now() - (s.lastUpdate as number) > 12000) {
      s.connected = false
    }
    res.json(s ?? {})
  } else {
    res.json(statuses)
  }
})

// ════════════════════════════════════════════════════════════════
// TAB CAPTURE — relay du stream ID entre extension et dashboard
//
//  Dashboard  →  POST /capture/start   : enfile startCapture pour YouTube
//  Extension  →  POST /capture/stream  : dépose le streamId
//  Dashboard  →  GET  /capture/stream  : récupère le streamId (expire 9 s)
// ════════════════════════════════════════════════════════════════

// Dashboard demande une capture
router.post('/capture/start', (_req: Request, res: Response) => {
  pending['youtube'] = { action: 'startCapture' }
  captureStreamId    = null
  res.json({ ok: true })
})

// Extension dépose le streamId
router.post('/capture/stream', (req: Request, res: Response) => {
  const { streamId } = req.body as { streamId?: string }
  if (!streamId) { res.status(400).json({ error: 'missing streamId' }); return }
  captureStreamId = { id: streamId, ts: Date.now() }
  console.log('[Capture] Stream ID reçu:', streamId.slice(0, 20) + '…')
  res.json({ ok: true })
})

// Dashboard poll le streamId (valide 9 s)
router.get('/capture/stream', (_req: Request, res: Response) => {
  if (captureStreamId && Date.now() - captureStreamId.ts < 9000) {
    res.json({ streamId: captureStreamId.id })
  } else {
    captureStreamId = null
    res.json({ streamId: null })
  }
})

// ════════════════════════════════════════════════════════════════
// TWITCH EMBED PROXY
// Sert une page HTML intermédiaire qui embarque le player Twitch.
// Le parent Twitch est défini côté serveur = req.hostname (toujours
// correct qu'on accède en localhost ou via IP sur le réseau local).
// ════════════════════════════════════════════════════════════════
router.get('/twitch-embed', (req: Request, res: Response) => {
  const channel = ((req.query.channel as string) ?? '').replace(/[^a-zA-Z0-9_]/g, '')
  if (!channel) { res.status(400).send('Missing channel'); return }

  // hostname tel que le voit le client (localhost ou IP locale)
  const host = req.hostname
  const twitchSrc =
    `https://player.twitch.tv/?channel=${channel}` +
    `&parent=${host}&parent=localhost` +
    `&autoplay=true&muted=false`

  const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8">
<style>*{margin:0;padding:0;box-sizing:border-box}html,body{width:100%;height:100%;background:#000;overflow:hidden}iframe{width:100%;height:100%;border:none}</style>
</head><body>
<iframe src="${twitchSrc}" allow="autoplay; encrypted-media; fullscreen" allowfullscreen></iframe>
</body></html>`

  res.setHeader('Content-Type', 'text/html')
  res.send(html)
})

export { router as mediaRouter }
