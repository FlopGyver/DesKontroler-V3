import { readConfig } from './routes/config'

const COVER_SERVICE: Record<string, string> = {
  open:  'open_cover',
  close: 'close_cover',
}

async function callHA(haUrl: string, token: string, entityId: string, service: string) {
  const r = await fetch(`${haUrl}/api/services/cover/${service}`, {
    method:  'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body:    JSON.stringify({ entity_id: entityId }),
    signal:  AbortSignal.timeout(6_000),
  })
  if (!r.ok) throw new Error(`HA HTTP ${r.status}`)
}

async function execAction(action: 'open' | 'close') {
  const s = readConfig().settings ?? {}
  const haUrl = (s.ha_url   as string) || ''
  const token = (s.ha_token as string) || ''
  if (!haUrl || !token) { console.warn('[Covers] HA non configuré'); return }

  const covers = ([s.maison_cover_bureau, s.maison_cover_salon, s.maison_cover_baie] as string[])
    .filter(e => typeof e === 'string' && e.length > 0)

  for (let i = 0; i < covers.length; i++) {
    if (i > 0) await new Promise<void>(r => setTimeout(r, 2_000))
    await callHA(haUrl, token, covers[i], COVER_SERVICE[action])
      .catch(err => console.error(`[Covers] ${covers[i]} erreur:`, err))
  }
  console.log(`[Covers] Scheduled ${action} — ${covers.length} volet(s) commandé(s)`)
}

function hhmm(d: Date) {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function checkSchedule() {
  const s = readConfig().settings ?? {}
  if (!s.covers_schedule_enabled) return

  const now     = new Date()
  const time    = hhmm(now)
  const weekend = now.getDay() === 0 || now.getDay() === 6

  const openAt  = (weekend ? s.covers_open_weekend : s.covers_open_weekday) as string
  const closeAt = (s.covers_close_time) as string

  if (openAt  && time === openAt)  execAction('open').catch(console.error)
  if (closeAt && time === closeAt) execAction('close').catch(console.error)
}

let _tick: NodeJS.Timeout | null = null

export function startCoversScheduler() {
  if (_tick) return
  // Aligner sur la prochaine minute pleine
  const msToNext = 60_000 - (Date.now() % 60_000)
  setTimeout(() => {
    checkSchedule()
    _tick = setInterval(checkSchedule, 60_000)
  }, msToNext)
  console.log('[Covers] Scheduler démarré')
}
