import { Router } from 'express'
import { readConfig } from './config'

const router = Router()

function getDockerBase(): string {
  const s = readConfig().settings ?? {}
  return ((s.docker_url as string) || '').replace(/\/$/, '')
}

async function dockerFetch(path: string, method = 'GET'): Promise<unknown> {
  const base = getDockerBase()
  if (!base) throw new Error('docker_url non configurée')
  // Docker API requires Content-Type + Content-Length: 0 on POST with no body
  const headers: Record<string, string> = method === 'POST'
    ? { 'Content-Type': 'application/json', 'Content-Length': '0' }
    : {}
  const res = await fetch(`${base}${path}`, {
    method, headers, signal: AbortSignal.timeout(5000),
  })
  if (res.status === 204 || res.status === 304) return null  // success (no change)
  if (!res.ok) {
    const body = await res.text().catch(() => '')
    throw new Error(`Docker HTTP ${res.status}${body ? ': ' + body.slice(0, 200) : ''}`)
  }
  return res.json()
}

function dockerError(err: unknown): string {
  const e = err as NodeJS.ErrnoException & { cause?: NodeJS.ErrnoException }
  const code = e.code ?? e.cause?.code ?? ''
  const base = getDockerBase()
  if (code === 'ECONNREFUSED') return `Connexion refusée — Docker Remote API inaccessible sur ${base}`
  if (code === 'ECONNRESET')   return `Connexion interrompue — ${base}`
  if (e.name === 'TimeoutError' || code === 'ETIMEDOUT') return `Timeout — Docker ne répond pas sur ${base}`
  if (code === 'ENOTFOUND')    return `Hôte introuvable — vérifiez l'URL ${base}`
  return String(err)
}

// ── GET /api/docker/containers ────────────────────────────────
router.get('/containers', async (_req, res) => {
  try {
    const data = await dockerFetch('/containers/json?all=1')
    res.json(data)
  } catch (err) {
    console.error('[Docker] containers error:', err)
    res.status(502).json({ error: dockerError(err) })
  }
})

// ── POST /api/docker/action ───────────────────────────────────
// body: { id: string, action: 'start' | 'stop' | 'restart' }
router.post('/action', async (req, res) => {
  const { id, action } = req.body as { id?: string; action?: string }
  if (!id || !action || !['start', 'stop', 'restart'].includes(action)) {
    res.status(400).json({ error: 'Paramètres invalides' }); return
  }
  try {
    await dockerFetch(`/containers/${id}/${action}`, 'POST')
    res.json({ ok: true })
  } catch (err) {
    console.error('[Docker] action error:', err)
    res.status(502).json({ error: String(err) })
  }
})

export { router as dockerRouter }
