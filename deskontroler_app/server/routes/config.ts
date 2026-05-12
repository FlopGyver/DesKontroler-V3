import { Router } from 'express'
import fs   from 'node:fs'
import path from 'node:path'

export const configRouter = Router()

// Config stockée côté serveur — jamais exposée dans le bundle frontend
const CONFIG_PATH = path.join(process.cwd(), 'config', 'config.json')
const CONFIG_DIR  = path.dirname(CONFIG_PATH)

export interface StoredConfig {
  settings?: {
    moonraker_url?: string
    [key: string]: unknown
  }
  [key: string]: unknown
}

export function readConfig(): StoredConfig {
  try {
    if (!fs.existsSync(CONFIG_PATH)) return {}
    return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8')) as StoredConfig
  } catch {
    return {}
  }
}

function writeConfig(data: object): void {
  if (!fs.existsSync(CONFIG_DIR)) fs.mkdirSync(CONFIG_DIR, { recursive: true })
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(data, null, 2), 'utf8')
}

// GET /api/config — lit config.json
configRouter.get('/', (_req, res) => {
  res.json(readConfig())
})

// POST /api/config — écrit config.json
configRouter.post('/', (req, res) => {
  try {
    writeConfig(req.body)
    res.json({ ok: true })
  } catch (e) {
    res.status(500).json({ ok: false, error: String(e) })
  }
})
