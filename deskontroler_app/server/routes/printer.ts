import { Router } from 'express'
import type { Request, Response } from 'express'

export const printerRouter = Router()

// Proxy générique vers Moonraker — évite les problèmes CORS côté navigateur.
// Usage : GET /api/printer/proxy?url=<encoded_moonraker_url>
printerRouter.get('/proxy', async (req: Request, res: Response): Promise<void> => {
  const { url } = req.query
  if (!url || typeof url !== 'string') {
    res.status(400).json({ error: 'Paramètre url manquant' })
    return
  }

  // Sécurité : n'autoriser que les URL HTTP/HTTPS
  if (!/^https?:\/\//i.test(url)) {
    res.status(400).json({ error: 'URL invalide' })
    return
  }

  try {
    const upstream = await fetch(url, {
      signal: AbortSignal.timeout(8000),
      headers: { 'Accept': '*/*' },
    })

    res.status(upstream.status)
    const ct = upstream.headers.get('content-type')
    if (ct) res.setHeader('Content-Type', ct)

    const buf = await upstream.arrayBuffer()
    res.send(Buffer.from(buf))
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    res.status(502).json({ error: `Moonraker injoignable : ${msg}` })
  }
})
