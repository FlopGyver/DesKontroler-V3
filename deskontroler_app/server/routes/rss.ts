import { Router } from 'express'

export const rssRouter = Router()

const ALLOWED_DOMAINS = [
  'franceinfo.fr',
  'korben.info',
  'it-connect.fr',
  'hnrss.org',
  'nextinpact.com',
  'developpez.com',
  'linuxfr.org',
  'numerama.com',
  'zdnet.fr',
  'clubic.com',
  'phoronix.com',
  'feeds.bbci.co.uk',
  'techcrunch.com',
]

function isDomainAllowed(url: string): boolean {
  try {
    const hostname = new URL(url).hostname
    return ALLOWED_DOMAINS.some(d => hostname.endsWith(d))
  } catch {
    return false
  }
}

// GET /api/rss?url=...
rssRouter.get('/', async (req, res) => {
  const url = req.query.url as string | undefined

  if (!url) {
    res.status(400).json({ error: 'Paramètre url manquant' })
    return
  }

  if (!isDomainAllowed(url)) {
    res.status(403).json({ error: 'Domaine RSS non autorisé' })
    return
  }

  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'DesKontroler/4.0 RSS Reader',
        'Accept':     'application/rss+xml, application/xml, text/xml, */*',
      },
      signal: AbortSignal.timeout(8000),
    })

    if (!response.ok) {
      res.status(502).json({ error: `Erreur upstream: ${response.status}` })
      return
    }

    const xml = await response.text()
    res
      .header('Content-Type', 'application/xml; charset=utf-8')
      .header('Cache-Control', 'public, max-age=300') // 5min cache
      .send(xml)
  } catch (e) {
    console.error('[RSS]', url, e)
    res.status(504).json({ error: 'Timeout ou erreur réseau' })
  }
})
