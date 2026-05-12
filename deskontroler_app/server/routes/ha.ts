import { Router } from 'express'
import fs   from 'node:fs'
import path from 'node:path'

export const haRouter = Router()

const CONFIG_PATH = path.join(process.cwd(), 'config', 'config.json')

function getHAConfig(): { url: string; token: string } {
  try {
    const cfg = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'))
    return {
      url:   cfg.settings?.ha_url   ?? process.env.VITE_HA_BASE_URL  ?? '',
      token: cfg.settings?.ha_token ?? process.env.VITE_HA_TOKEN     ?? '',
    }
  } catch {
    return { url: '', token: '' }
  }
}

function haFetch(path: string, method = 'GET', body?: object) {
  const { url, token } = getHAConfig()
  if (!url || !token) throw new Error('HA non configuré')
  return fetch(`${url}/api${path}`, {
    method,
    headers: {
      Authorization:  `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  })
}

// GET /api/ha/states — toutes les entités
haRouter.get('/states', async (_req, res) => {
  try {
    const r = await haFetch('/states')
    if (!r.ok) throw new Error(`HA ${r.status}`)
    res.json(await r.json())
  } catch (e) {
    res.status(500).json({ error: String(e) })
  }
})

// GET /api/ha/states/:entityId
haRouter.get('/states/:entityId', async (req, res) => {
  try {
    const r = await haFetch(`/states/${req.params.entityId}`)
    if (!r.ok) throw new Error(`HA ${r.status}`)
    res.json(await r.json())
  } catch (e) {
    res.status(500).json({ error: String(e) })
  }
})

// POST /api/ha/services/:domain/:service
haRouter.post('/services/:domain/:service', async (req, res) => {
  try {
    const { domain, service } = req.params
    const r = await haFetch(`/services/${domain}/${service}`, 'POST', req.body)
    if (!r.ok) throw new Error(`HA ${r.status}`)
    res.json({ ok: true })
  } catch (e) {
    res.status(500).json({ error: String(e) })
  }
})
