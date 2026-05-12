import express from 'express'
import cors    from 'cors'
import path    from 'node:path'
import fs      from 'node:fs'
import { createServer as createHttp } from 'node:http'
import { fileURLToPath } from 'node:url'
import { WebSocketServer, WebSocket as WsClient } from 'ws'
import type { WebSocket } from 'ws'
import { configRouter, readConfig } from './routes/config'
import { weatherRouter } from './routes/weather'
import { haRouter      } from './routes/ha'
import { rssRouter     } from './routes/rss'
import { mediaRouter   } from './routes/media'
import { printerRouter } from './routes/printer'
import { spoolsRouter   } from './routes/spools'
import { proxmoxRouter      } from './routes/proxmox'
import { dockerRouter       } from './routes/docker'
import { systemRouter       } from './routes/system'
import { oneproviderRouter  } from './routes/oneprovider'
import { traktRouter        } from './routes/trakt'
import { startCoversScheduler } from './covers-scheduler'

const __filename = fileURLToPath(import.meta.url)
const __dirname  = path.dirname(__filename)

const app  = express()
const PORT = process.env.PORT ?? 3001
const DIST = path.join(__dirname, '../dist')

app.use(cors({
  origin: (origin, cb) => {
    // Autoriser les requêtes sans origin (same-origin, curl, agents)
    // et tout réseau privé RFC-1918 + localhost
    if (!origin || /^https?:\/\/(localhost|127\.0\.0\.1|(192\.168|10)\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+)(:\d+)?$/.test(origin)) {
      cb(null, true)
    } else {
      cb(new Error('CORS: origin non autorisée'))
    }
  },
  credentials: true,
}))
app.use(express.json())

// ── Routes API ────────────────────────────────────────────
app.use('/api/config',   configRouter)
app.use('/api/weather',  weatherRouter)
app.use('/api/ha',       haRouter)
app.use('/api/rss',      rssRouter)
app.use('/api/media',    mediaRouter)
app.use('/api/printer',  printerRouter)
app.use('/api/spools',   spoolsRouter)
app.use('/api/proxmox',      proxmoxRouter)
app.use('/api/docker',       dockerRouter)
app.use('/api/system',       systemRouter)
app.use('/api/oneprovider',  oneproviderRouter)
app.use('/api/trakt',        traktRouter)

// ── Health check ─────────────────────────────────────────
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, ts: Date.now() })
})

// ── Ouvrir une URL dans le navigateur / app du PC ────────
// mode omis ou 'tab' → Chrome extension ouvre un nouvel onglet
// mode 'app'         → agent Windows lance la PWA via PowerShell
const _pendingUrlsTab: string[] = []
const _pendingUrlsApp: string[] = []

app.post('/api/open-url', (req, res) => {
  const { url, mode } = req.body as { url?: string; mode?: string }
  if (!url || !/^https?:\/\//.test(url)) {
    res.status(400).json({ error: 'URL invalide' })
    return
  }
  if (mode === 'app') _pendingUrlsApp.push(url)
  else                _pendingUrlsTab.push(url)
  res.json({ ok: true })
})

app.get('/api/open-url/pending', (_req, res) => {
  res.json({ urls: _pendingUrlsTab.splice(0) })
})

app.get('/api/open-url/pending-app', (_req, res) => {
  res.json({ urls: _pendingUrlsApp.splice(0) })
})

// ── Static (prod) ─────────────────────────────────────────
if (fs.existsSync(DIST)) {
  app.use(express.static(DIST))
  app.get(/(.*)/, (_req, res) => {
    res.sendFile(path.join(DIST, 'index.html'))
  })
}

// ═══════════════════════════════════════════════════════════
// SERVEUR HTTP + WEBSOCKET
// ═══════════════════════════════════════════════════════════
const httpServer = createHttp(app)

// ── WebSocket : relay flux Twitch ─────────────────────────
const wssSource = new WebSocketServer({ noServer: true })
const wssView   = new WebSocketServer({ noServer: true })
const twitchViewers = new Set<WebSocket>()

wssSource.on('connection', (ws) => {
  console.log('[WS] Twitch source connectée')
  ws.on('message', (data: Buffer) => {
    twitchViewers.forEach(v => { if (v.readyState === 1) v.send(data) })
  })
  ws.on('close', () => {
    console.log('[WS] Twitch source déconnectée')
    twitchViewers.forEach(v => { if (v.readyState === 1) v.send(JSON.stringify({ type: 'end' })) })
  })
})

wssView.on('connection', (ws) => {
  console.log('[WS] Twitch viewer connecté')
  twitchViewers.add(ws)
  ws.on('close', () => { twitchViewers.delete(ws) })
})

// ── WebSocket : proxy Moonraker ───────────────────────────
// /ws/moonraker ← dashboard (navigateur)
// Le serveur connecte server→Moonraker (pas de CORS côté serveur)
const wssMoonraker = new WebSocketServer({ noServer: true })

function getMoonrakerWsUrl(): string {
  const cfg = readConfig()
  const base = (cfg.settings?.moonraker_url || 'http://192.168.1.168:7125').replace(/\/$/, '')
  return base.replace(/^http/, 'ws') + '/websocket'
}

wssMoonraker.on('connection', (browserWs) => {
  const moonrakerUrl = getMoonrakerWsUrl()
  console.log('[WS] Moonraker proxy → ', moonrakerUrl)

  const upstream = new WsClient(moonrakerUrl, { handshakeTimeout: 8000 })

  // Messages reçus du navigateur AVANT que l'upstream soit prêt
  const pending: Buffer[] = []

  browserWs.on('message', (data) => {
    const buf = Buffer.isBuffer(data) ? data : Buffer.from(data.toString())
    if (upstream.readyState === WsClient.OPEN) {
      upstream.send(buf)
    } else {
      // L'upstream n'est pas encore prêt : on met en file d'attente
      pending.push(buf)
    }
  })

  upstream.on('open', () => {
    console.log('[WS] Moonraker upstream connecté')
    // Envoyer les messages en attente (identify + subscribe arrivés tôt)
    for (const msg of pending) upstream.send(msg)
    pending.length = 0
  })

  // Moonraker → navigateur
  upstream.on('message', (data) => {
    if (browserWs.readyState === 1 /* OPEN */) browserWs.send(data.toString())
  })

  upstream.on('close', () => { browserWs.close() })
  upstream.on('error', (err) => {
    console.error('[WS] Moonraker upstream erreur:', err.message)
    browserWs.close()
  })

  browserWs.on('close', () => { if (upstream.readyState < 2) upstream.close() })
  browserWs.on('error', () => { if (upstream.readyState < 2) upstream.close() })
})

// ── Routing des upgrades WebSocket ───────────────────────
httpServer.on('upgrade', (req, socket, head) => {
  const url = req.url ?? ''
  if (url.startsWith('/ws/twitch-source')) {
    wssSource.handleUpgrade(req, socket as never, head, ws => wssSource.emit('connection', ws, req))
  } else if (url.startsWith('/ws/twitch-view')) {
    wssView.handleUpgrade(req, socket as never, head, ws => wssView.emit('connection', ws, req))
  } else if (url.startsWith('/ws/moonraker')) {
    wssMoonraker.handleUpgrade(req, socket as never, head, ws => wssMoonraker.emit('connection', ws, req))
  } else {
    socket.destroy()
  }
})

httpServer.listen(PORT, () => {
  console.log(`[Server] http://localhost:${PORT}`)
  startCoversScheduler()
})

export default app
