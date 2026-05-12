import { Router } from 'express'
import { readConfig } from './config'

const router = Router()
const OP_BASE = 'https://api.oneprovider.com'

const ALLOWED_ACTIONS = new Set(['reboot', 'shutdown', 'reset', 'boot', 'poweroff'])
const SERVER_ID_RE    = /^\d+$/

function getCreds() {
  const s = readConfig().settings ?? {}
  return {
    apiKey:    (s.oneprovider_api_key    as string) || '',
    clientKey: (s.oneprovider_client_key as string) || '',
  }
}

function isConfigured(): boolean {
  const c = getCreds()
  return !!(c.apiKey && c.clientKey)
}

async function opFetch(path: string): Promise<unknown> {
  const { apiKey, clientKey } = getCreds()
  if (!apiKey) throw new Error('OneProvider non configuré')
  const r = await fetch(`${OP_BASE}${path}`, {
    headers: { 'Api-Key': apiKey, 'Client-Key': clientKey, 'User-Agent': 'OneApi/1.0' },
    signal: AbortSignal.timeout(10_000),
  })
  if (!r.ok) throw new Error(`OneProvider HTTP ${r.status}`)
  return r.json()
}

async function opPost(path: string, body: Record<string, string>): Promise<unknown> {
  const { apiKey, clientKey } = getCreds()
  if (!apiKey) throw new Error('OneProvider non configuré')
  const r = await fetch(`${OP_BASE}${path}`, {
    method: 'POST',
    headers: {
      'Api-Key': apiKey, 'Client-Key': clientKey, 'User-Agent': 'OneApi/1.0',
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams(body).toString(),
    signal: AbortSignal.timeout(10_000),
  })
  if (!r.ok) throw new Error(`OneProvider HTTP ${r.status}`)
  return r.json()
}

// ── GET /api/oneprovider/server/:id ─────────────────────────
router.get('/server/:id', async (req, res) => {
  if (!isConfigured()) { res.status(401).json({ error: 'Non configuré' }); return }
  if (!SERVER_ID_RE.test(req.params.id)) { res.status(400).json({ error: 'ID invalide' }); return }
  try {
    const data = await opFetch(`/server/info/${req.params.id}`)
    res.json(data)
  } catch (err) {
    console.error('[OneProvider] server info error:', err)
    res.status(502).json({ error: String(err) })
  }
})

// ── GET /api/oneprovider/servers ─────────────────────────────
router.get('/servers', async (_req, res) => {
  if (!isConfigured()) { res.json({ configured: false, servers: [] }); return }
  try {
    const data = await opFetch('/server/list')
    // OneProvider may return array directly or wrapped in { servers: [...] } / { data: [...] }
    const d = data as Record<string, unknown>
    const raw: unknown[] = Array.isArray(d.response)
      ? d.response
      : Array.isArray((d.response as Record<string, unknown>)?.servers)
        ? (d.response as Record<string, unknown>).servers as unknown[]
        : Array.isArray(d.servers) ? d.servers as unknown[]
        : Array.isArray(d.data)    ? d.data    as unknown[]
        : Array.isArray(data)      ? data       as unknown[]
        : []
    res.json({ configured: true, servers: raw })
  } catch (err) {
    console.error('[OneProvider] servers error:', err)
    res.status(502).json({ error: String(err) })
  }
})

// ── POST /api/oneprovider/action ─────────────────────────────
// body: { server_id, action }
router.post('/action', async (req, res) => {
  const { server_id, action } = req.body as { server_id?: string; action?: string }
  if (!server_id || !action) { res.status(400).json({ error: 'Paramètres manquants' }); return }
  if (!SERVER_ID_RE.test(server_id)) { res.status(400).json({ error: 'server_id invalide' }); return }
  if (!ALLOWED_ACTIONS.has(action)) { res.status(400).json({ error: `Action non autorisée. Valeurs acceptées : ${[...ALLOWED_ACTIONS].join(', ')}` }); return }
  try {
    await opPost('/server/action', { server_id, action })
    res.json({ ok: true })
  } catch (err) {
    console.error('[OneProvider] action error:', err)
    res.status(502).json({ error: String(err) })
  }
})

export { router as oneproviderRouter }
