import { Router }  from 'express'
import fs           from 'node:fs'
import path         from 'node:path'
import crypto       from 'node:crypto'

export const spoolsRouter = Router()

const DB_PATH     = path.join(process.cwd(), 'config', 'spools.json')
const CONFIG_PATH = path.join(process.cwd(), 'config', 'config.json')

// ── Types ────────────────────────────────────────────────────

export interface Spool {
  id: string
  brand: string
  material: string    // 'pla' | 'hyper-pla' | 'silk-pla' | ...
  colorName: string
  color: string       // hex
  weight_g: number    // poids nominal (ex: 1000)
  remaining_g: number
  price_eur: number   // prix de la bobine neuve
  purchased_at: string
  empty: boolean
  notes: string
}

export interface PrintJobRecord {
  moonraker_id: string
  filename: string
  spool_id: string | null
  filament_used_mm: number
  filament_used_g: number | null
  energy_kwh: number | null
  material_cost_eur: number | null
  energy_cost_eur: number | null
  total_cost_eur: number | null
  start_time: number
  end_time: number
  print_duration: number
  status: string
}

interface MonthlyKwh { month: string; kwh: number }  // YYYY-MM

interface SpoolsDB {
  kwh_price: number
  active_spool_id: string | null
  spools: Spool[]
  print_jobs: PrintJobRecord[]
  job_cache: MoonrakerJob[]
  monthly_kwh: MonthlyKwh[]   // historique kWh/mois trackés localement
}

// ── Constantes ───────────────────────────────────────────────

const DENSITIES: Record<string, number> = {
  'pla': 1.24, 'hyper-pla': 1.24, 'silk-pla': 1.24,
  'petg': 1.27, 'mat-petg': 1.27, 'fancy-petg': 1.27,
  'tpu': 1.20,
  'mat-pla': 1.24, 'fancy-pla': 1.24,
}

const DEFAULT_DB: SpoolsDB = { kwh_price: 0.20, active_spool_id: null, spools: [], print_jobs: [], job_cache: [], monthly_kwh: [] }

// ── Helpers ──────────────────────────────────────────────────

function readDB(): SpoolsDB {
  try {
    const parsed = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'))
    return { ...DEFAULT_DB, ...parsed, job_cache: parsed.job_cache ?? [], monthly_kwh: parsed.monthly_kwh ?? [] }
  }
  catch { return { ...DEFAULT_DB } }
}

function writeDB(db: SpoolsDB) {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true })
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2))
}

function mmToGrams(mm: number, material: string): number {
  const density = DENSITIES[material.toLowerCase()] ?? 1.24
  const r = 0.0875  // rayon filament 1.75mm en cm
  return Math.round(Math.PI * r * r * (mm / 10) * density * 100) / 100
}

function getAppConfig() {
  try {
    const cfg = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'))
    return {
      ha_url:        cfg.settings?.ha_url        ?? '',
      ha_token:      cfg.settings?.ha_token      ?? '',
      moonraker_url: cfg.settings?.moonraker_url ?? 'http://192.168.1.168:7125',
    }
  } catch { return { ha_url: '', ha_token: '', moonraker_url: 'http://192.168.1.168:7125' } }
}

async function haGet(endpoint: string): Promise<Response | null> {
  const { ha_url, ha_token } = getAppConfig()
  if (!ha_url || !ha_token) return null
  try {
    const r = await fetch(`${ha_url}/api${endpoint}`, {
      headers: { Authorization: `Bearer ${ha_token}` },
    })
    return r.ok ? r : null
  } catch { return null }
}


async function getJobEnergyKwh(startTs: number, endTs: number): Promise<number | null> {
  const entity = 'sensor.ender_3_v3_consommation_actuelle'
  const start  = new Date(startTs * 1000).toISOString()
  const end    = new Date(endTs   * 1000).toISOString()
  const r = await haGet(`/history/period/${start}?filter_entity_id=${entity}&end_time=${end}&minimal_response=true&no_attributes=true`)
  if (!r) return null
  try {
    const data = await r.json() as Array<Array<{ state: string; last_changed: string }>>
    const pts = (data[0] ?? []).filter(s => !isNaN(parseFloat(s.state)))
    if (pts.length < 2) return null
    let kwh = 0
    for (let i = 1; i < pts.length; i++) {
      const dt = (new Date(pts[i].last_changed).getTime() - new Date(pts[i-1].last_changed).getTime()) / 3_600_000
      kwh += ((parseFloat(pts[i-1].state) + parseFloat(pts[i].state)) / 2 / 1000) * dt
    }
    return Math.round(Math.max(0, kwh) * 100000) / 100000
  } catch { return null }
}

async function getMoonrakerJobs(): Promise<MoonrakerJob[]> {
  const { moonraker_url } = getAppConfig()
  try {
    const r = await fetch(`${moonraker_url}/server/history/list?limit=100&order=desc`)
    if (!r.ok) return []
    const data = await r.json() as { result: { jobs: MoonrakerJob[] } }
    return data.result?.jobs ?? []
  } catch { return [] }
}

interface MoonrakerJob {
  job_id: string
  filename: string
  filament_used: number
  print_duration: number
  total_duration: number
  start_time: number
  end_time: number
  status: string
}

function computeCosts(db: SpoolsDB, spool: Spool | null | undefined, filament_used_mm: number, energy_kwh: number | null) {
  const filament_used_g  = spool ? mmToGrams(filament_used_mm, spool.material) : null
  const material_cost_eur = (spool && filament_used_g != null)
    ? Math.round(filament_used_g * (spool.price_eur / spool.weight_g) * 10000) / 10000 : null
  const energy_cost_eur  = energy_kwh != null
    ? Math.round(energy_kwh * db.kwh_price * 10000) / 10000 : null
  const total_cost_eur   = (material_cost_eur != null || energy_cost_eur != null)
    ? Math.round(((material_cost_eur ?? 0) + (energy_cost_eur ?? 0)) * 10000) / 10000 : null
  return { filament_used_g, material_cost_eur, energy_cost_eur, total_cost_eur }
}

// Lit l'état courant du capteur mensuel HA et met à jour le tracking local.
// L'API statistics HA n'est pas disponible en REST (WebSocket only) →
// on snapshote le max mensuel toutes les heures via GET /api/states.
const MONTHLY_ENTITY = 'sensor.ender_3_v3_la_consommation_de_ce_mois_ci'

async function pollMonthlyKwh(): Promise<void> {
  const r = await haGet(`/states/${MONTHLY_ENTITY}`)
  if (!r) return
  try {
    const data = await r.json() as { state: string }
    const val  = parseFloat(data.state)
    if (isNaN(val) || val < 0) return

    const now = new Date()
    const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
    const db  = readDB()
    if (!db.monthly_kwh) db.monthly_kwh = []

    const existing = db.monthly_kwh.find(m => m.month === key)
    if (existing) {
      // Garde le max vu : si le capteur a resetté en milieu de mois et on a perdu la valeur max → peu probable mais safe
      if (val > existing.kwh) existing.kwh = val
    } else {
      db.monthly_kwh.push({ month: key, kwh: val })
    }
    writeDB(db)
  } catch { /* ignore */ }
}

// Backfill depuis l'historique recorder HA (capte tout ce que HA a en mémoire)
// sensor.ender_3_v3_la_consommation_de_ce_mois_ci monte de 0 à X en cours de mois
// → max par mois dans l'historique = total consommé ce mois
async function backfillFromHistory(): Promise<void> {
  const start = new Date()
  start.setMonth(start.getMonth() - 13); start.setDate(1); start.setHours(0, 0, 0, 0)

  const r = await haGet(
    `/history/period/${start.toISOString()}?filter_entity_id=${MONTHLY_ENTITY}&minimal_response=true&no_attributes=true`
  )
  if (!r) return

  try {
    const data = await r.json() as Array<Array<{ state: string; last_changed: string }>>
    const pts  = (data[0] ?? []).filter(s => !isNaN(parseFloat(s.state)) && parseFloat(s.state) >= 0)
    if (pts.length < 2) return

    const maxByMonth: Record<string, number> = {}
    for (const pt of pts) {
      const val = parseFloat(pt.state)
      const d   = new Date(pt.last_changed)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      if (val > (maxByMonth[key] ?? 0)) maxByMonth[key] = val
    }

    const db = readDB()
    let changed = false
    for (const [month, kwh] of Object.entries(maxByMonth)) {
      if (kwh <= 0) continue
      const ex = db.monthly_kwh.find(m => m.month === month)
      if (!ex) { db.monthly_kwh.push({ month, kwh }); changed = true }
      else if (kwh > ex.kwh) { ex.kwh = kwh; changed = true }
    }
    if (changed) writeDB(db)
  } catch { /* ignore */ }
}

// Polling toutes les heures + backfill au démarrage
pollMonthlyKwh()
backfillFromHistory()
setInterval(pollMonthlyKwh, 3_600_000)

// ── Routes ───────────────────────────────────────────────────

// GET /api/spools — liste + config courante
spoolsRouter.get('/', (_req, res) => {
  const db = readDB()
  res.json({ spools: db.spools, active_spool_id: db.active_spool_id, kwh_price: db.kwh_price })
})

// PUT /api/spools/settings
spoolsRouter.put('/settings', (req, res) => {
  const db = readDB()
  if (req.body.kwh_price !== undefined) db.kwh_price = Number(req.body.kwh_price)
  writeDB(db)
  res.json({ ok: true })
})

// PUT /api/spools/active — changer la bobine chargée
spoolsRouter.put('/active', (req, res) => {
  const db = readDB()
  db.active_spool_id = req.body.spool_id ?? null
  writeDB(db)
  res.json({ ok: true })
})

// POST /api/spools — créer une bobine
spoolsRouter.post('/', (req, res) => {
  const db = readDB()
  const spool: Spool = {
    brand: '', material: 'pla', colorName: '', color: '#ffffff',
    weight_g: 1000, price_eur: 0, purchased_at: new Date().toISOString().slice(0, 10),
    empty: false, notes: '',
    ...req.body,
    id: crypto.randomUUID(),
    remaining_g: req.body.remaining_g ?? req.body.weight_g ?? 1000,
  }
  db.spools.push(spool)
  writeDB(db)
  res.json(spool)
})

// PUT /api/spools/:id
spoolsRouter.put('/:id', (req, res) => {
  const db = readDB()
  const idx = db.spools.findIndex(s => s.id === req.params.id)
  if (idx < 0) return void res.status(404).json({ error: 'Not found' })
  db.spools[idx] = { ...db.spools[idx], ...req.body, id: req.params.id }
  writeDB(db)
  res.json(db.spools[idx])
})

// DELETE /api/spools/:id
spoolsRouter.delete('/:id', (req, res) => {
  const db = readDB()
  db.spools = db.spools.filter(s => s.id !== req.params.id)
  if (db.active_spool_id === req.params.id) db.active_spool_id = null
  writeDB(db)
  res.json({ ok: true })
})

// POST /api/spools/on-complete — déclenché automatiquement par le store printer
spoolsRouter.post('/on-complete', async (req, res) => {
  const { moonraker_id, filename, filament_used_mm, start_time, end_time, print_duration, status } = req.body
  const db = readDB()

  if (db.print_jobs.find(j => j.moonraker_id === moonraker_id))
    return void res.json({ ok: true, skipped: true })

  const spool      = db.active_spool_id ? db.spools.find(s => s.id === db.active_spool_id) : null
  const energy_kwh = await getJobEnergyKwh(start_time, end_time)
  const costs      = computeCosts(db, spool, filament_used_mm, energy_kwh)

  const job: PrintJobRecord = {
    moonraker_id, filename, spool_id: db.active_spool_id ?? null,
    filament_used_mm, energy_kwh, ...costs,
    start_time, end_time, print_duration, status,
  }
  db.print_jobs.push(job)

  // Déduire du stock
  if (spool && costs.filament_used_g) {
    const si = db.spools.findIndex(s => s.id === spool.id)
    if (si >= 0) {
      db.spools[si].remaining_g = Math.max(0, db.spools[si].remaining_g - costs.filament_used_g)
      if (db.spools[si].remaining_g === 0) db.spools[si].empty = true
    }
  }

  writeDB(db)
  res.json({ ok: true, job })
})

// GET /api/spools/print-history
spoolsRouter.get('/print-history', async (_req, res) => {
  const db     = readDB()
  const mrJobs = await getMoonrakerJobs()

  // Mise à jour du cache local : ajoute les nouveaux jobs Moonraker
  const cachedIds = new Set((db.job_cache ?? []).map(j => j.job_id))
  let cacheUpdated = false
  for (const mj of mrJobs) {
    if (!cachedIds.has(mj.job_id)) {
      db.job_cache = [...(db.job_cache ?? []), mj]
      cacheUpdated = true
    }
  }
  if (cacheUpdated) writeDB(db)

  // Merge : jobs Moonraker live + jobs en cache absents de la réponse live
  const liveIds   = new Set(mrJobs.map(j => j.job_id))
  const cachedOnly = (db.job_cache ?? []).filter(j => !liveIds.has(j.job_id))
  const allJobs   = [...mrJobs, ...cachedOnly].sort((a, b) => b.start_time - a.start_time)

  const jobs = allJobs.map(mj => {
    const rec   = db.print_jobs.find(j => j.moonraker_id === mj.job_id)
    const spool = rec?.spool_id ? db.spools.find(s => s.id === rec.spool_id) ?? null : null
    return {
      moonraker_id:      mj.job_id,
      filename:          mj.filename,
      filament_used_mm:  mj.filament_used,
      print_duration:    mj.print_duration,
      start_time:        mj.start_time,
      end_time:          mj.end_time,
      status:            mj.status,
      spool_id:          rec?.spool_id ?? null,
      spool:             spool ?? null,
      filament_used_g:   rec?.filament_used_g ?? null,
      energy_kwh:        rec?.energy_kwh ?? null,
      material_cost_eur: rec?.material_cost_eur ?? null,
      energy_cost_eur:   rec?.energy_cost_eur ?? null,
      total_cost_eur:    rec?.total_cost_eur ?? null,
    }
  })

  res.json({ jobs, spools: db.spools, kwh_price: db.kwh_price })
})

// PUT /api/spools/jobs/:id/assign — assigner manuellement une bobine à un job
spoolsRouter.put('/jobs/:jobId/assign', async (req, res) => {
  const db       = readDB()
  const { jobId } = req.params
  const { spool_id } = req.body

  const mrJobs = await getMoonrakerJobs()
  const mj     = mrJobs.find(j => j.job_id === jobId)
  const existingIdx = db.print_jobs.findIndex(j => j.moonraker_id === jobId)
  const existing    = existingIdx >= 0 ? db.print_jobs[existingIdx] : null

  const filament_used_mm = mj?.filament_used ?? existing?.filament_used_mm ?? 0
  const start_time       = mj?.start_time    ?? existing?.start_time    ?? 0
  const end_time         = mj?.end_time      ?? existing?.end_time      ?? 0

  // Rembourser l'ancien spool
  if (existing?.spool_id && existing.filament_used_g) {
    const oi = db.spools.findIndex(s => s.id === existing.spool_id)
    if (oi >= 0) {
      db.spools[oi].remaining_g = Math.min(db.spools[oi].weight_g, db.spools[oi].remaining_g + existing.filament_used_g)
      db.spools[oi].empty = false
    }
  }

  const spool      = spool_id ? db.spools.find(s => s.id === spool_id) ?? null : null
  let energy_kwh   = existing?.energy_kwh ?? null
  if (energy_kwh === null && start_time && end_time)
    energy_kwh = await getJobEnergyKwh(start_time, end_time)

  const costs = computeCosts(db, spool, filament_used_mm, energy_kwh)

  const job: PrintJobRecord = {
    moonraker_id: jobId,
    filename:     mj?.filename ?? existing?.filename ?? '',
    spool_id:     spool_id ?? null,
    filament_used_mm, energy_kwh, ...costs,
    start_time, end_time,
    print_duration: mj?.print_duration ?? existing?.print_duration ?? 0,
    status:         mj?.status ?? existing?.status ?? 'completed',
  }

  if (existingIdx >= 0) db.print_jobs[existingIdx] = job
  else db.print_jobs.push(job)

  // Déduire du nouveau spool
  if (spool && costs.filament_used_g) {
    const si = db.spools.findIndex(s => s.id === spool.id)
    if (si >= 0) {
      db.spools[si].remaining_g = Math.max(0, db.spools[si].remaining_g - costs.filament_used_g)
      if (db.spools[si].remaining_g === 0) db.spools[si].empty = true
    }
  }

  writeDB(db)
  res.json({ ok: true, job })
})

// GET /api/spools/electricity — historique mensuel kWh
spoolsRouter.get('/electricity', async (_req, res) => {
  // Rafraîchit le mois courant avant de répondre
  await pollMonthlyKwh()
  const db = readDB()

  const months = (db.monthly_kwh ?? [])
    .filter(m => m.kwh > 0)
    .sort((a, b) => a.month.localeCompare(b.month))
    .map(m => ({
      month: m.month,
      kwh:   Math.round(m.kwh  * 1000) / 1000,
      cost:  Math.round(m.kwh * db.kwh_price * 100) / 100,
    }))

  res.json({ months, kwh_price: db.kwh_price })
})

// GET /api/spools/electricity/debug — état HA en direct
spoolsRouter.get('/electricity/debug', async (_req, res) => {
  const { ha_url, ha_token } = getAppConfig()
  const db = readDB()
  const results: Record<string, unknown> = {
    ha_url_configured:   !!ha_url,
    ha_token_configured: !!ha_token,
    monthly_kwh_tracked: db.monthly_kwh ?? [],
  }

  for (const entity of [
    'sensor.ender_3_v3_la_consommation_de_ce_mois_ci',
    'sensor.ender_3_v3_consommation_d_aujourd_hui',
    'sensor.ender_3_v3_consommation_actuelle',
  ]) {
    const r = await haGet(`/states/${entity}`)
    if (!r) { results[entity] = 'NO_RESPONSE'; continue }
    try {
      const d = await r.json() as { state: string; attributes?: Record<string, unknown> }
      results[entity] = { state: d.state, unit: d.attributes?.unit_of_measurement }
    } catch { results[entity] = 'PARSE_ERROR' }
  }

  res.json(results)
})
