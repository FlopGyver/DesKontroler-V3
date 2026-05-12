import { Router }    from 'express'
import os            from 'node:os'
import http          from 'node:http'
import https         from 'node:https'
import { exec }      from 'node:child_process'
import { promisify } from 'node:util'

const router    = Router()
const execAsync = promisify(exec)

// ── CPU delta ────────────────────────────────────────────────
let _prevCpus = os.cpus()
function cpuPercent(): number {
  const curr = os.cpus()
  let idle = 0, total = 0
  curr.forEach((cpu, i) => {
    const p = _prevCpus[i]
    const dIdle  = cpu.times.idle - p.times.idle
    const dTotal = (cpu.times.user + cpu.times.nice + cpu.times.sys + cpu.times.irq + cpu.times.idle)
                 - (p.times.user  + p.times.nice  + p.times.sys  + p.times.irq  + p.times.idle)
    idle  += dIdle
    total += dTotal
  })
  _prevCpus = curr
  return total > 0 ? Math.max(0, 1 - idle / total) : 0
}

// ── Disk info (Windows PowerShell, cached 30s) ───────────────
interface DiskInfo { drive: string; name: string; total: number; used: number; free: number }
let _diskCache: DiskInfo[] = []
let _diskTs = 0

async function getDiskInfo(): Promise<DiskInfo[]> {
  if (Date.now() - _diskTs < 30_000) return _diskCache
  try {
    const { stdout } = await execAsync(
      'powershell -NoProfile -Command "Get-WmiObject Win32_LogicalDisk -Filter \'DriveType=3\' | Select-Object DeviceID,Size,FreeSpace,VolumeName | ConvertTo-Json -Compress"',
      { timeout: 6000 }
    )
    const data  = JSON.parse(stdout.trim())
    const items = Array.isArray(data) ? data : [data]
    _diskCache  = items
      .filter((d: Record<string, unknown>) => d.Size)
      .map((d: Record<string, unknown>) => {
        const total = Number(d.Size)  || 0
        const free  = Number(d.FreeSpace) || 0
        return { drive: String(d.DeviceID), name: String(d.VolumeName || ''), total, free, used: total - free }
      })
    _diskTs = Date.now()
  } catch { _diskCache = [] }
  return _diskCache
}

// ── CPU frequency (live via % Processor Performance × MaxClockSpeed) + temp ──
let _cpuFreq = 0
let _cpuTemp: number | null = null
let _cpuHwTs = 0

async function getCpuHardware(): Promise<{ freq: number; temp: number | null }> {
  if (Date.now() - _cpuHwTs < 4_000) return { freq: _cpuFreq, temp: _cpuTemp }
  try {
    const { stdout } = await execAsync(
      // % Processor Performance * MaxClockSpeed = actual boosted frequency
      'powershell -NoProfile -Command "$max=(Get-WmiObject Win32_Processor|Select-Object -First 1).MaxClockSpeed;$perf=try{(Get-Counter \'\\Processor Information(_Total)\\% Processor Performance\' -EA Stop).CounterSamples.CookedValue}catch{100};$t=try{(Get-WmiObject -Namespace root/WMI -Class MSAcpi_ThermalZoneTemperature|Sort-Object CurrentTemperature -Desc|Select-Object -First 1).CurrentTemperature/10-273.15}catch{$null};[pscustomobject]@{MHz=[math]::Round($max*$perf/100);Temp=$t}|ConvertTo-Json -Compress"',
      { timeout: 6000 }
    )
    const d = JSON.parse(stdout.trim())
    _cpuFreq = Number(d.MHz) || 0
    const raw = Number(d.Temp)
    _cpuTemp = (raw > 0 && raw < 120) ? Math.round(raw) : null
  } catch { /* ignore */ }
  _cpuHwTs = Date.now()
  return { freq: _cpuFreq, temp: _cpuTemp }
}

// ── Processus (top 5 RAM, count, cached 5s) ───────────────────
export interface ProcessInfo { name: string; mem: number }
let _procCache: { count: number; top: ProcessInfo[] } = { count: 0, top: [] }
let _procTs = 0

async function getProcessInfo(): Promise<{ count: number; top: ProcessInfo[] }> {
  if (Date.now() - _procTs < 4_000) return _procCache
  try {
    const { stdout } = await execAsync(
      'powershell -NoProfile -Command "$count=(Get-Process).Count;$top=@(Get-Process|Sort-Object WorkingSet -Descending|Select-Object -First 6 Name,WorkingSet);[pscustomobject]@{Count=$count;Top=$top}|ConvertTo-Json -Compress"',
      { timeout: 5000 }
    )
    const d = JSON.parse(stdout.trim())
    _procCache = {
      count: Number(d.Count) || 0,
      top: (Array.isArray(d.Top) ? d.Top : [d.Top])
        .filter((p: Record<string, unknown>) => p?.Name)
        .map((p: Record<string, unknown>) => ({ name: String(p.Name), mem: Number(p.WorkingSet) || 0 })),
    }
    _procTs = Date.now()
  } catch { /* ignore */ }
  return _procCache
}

// ── GPU info — nvidia-smi first, WMI fallback ────────────────
export interface GpuInfo { name: string; vram: number; vramUsed: number; utilization: number; temperature: number }
let _gpuCache: GpuInfo[] = []
let _gpuTs = 0

async function getGpuInfo(): Promise<GpuInfo[]> {
  if (Date.now() - _gpuTs < 4_000) return _gpuCache

  // nvidia-smi (most accurate for NVIDIA)
  try {
    const { stdout } = await execAsync(
      'nvidia-smi --query-gpu=name,memory.total,memory.used,utilization.gpu,temperature.gpu --format=csv,noheader,nounits',
      { timeout: 4000 }
    )
    const lines = stdout.trim().split('\n').filter(Boolean)
    _gpuCache = lines.map(line => {
      const [name, vramTotalMib, vramUsedMib, util, temp] = line.split(',').map(s => s.trim())
      return {
        name,
        vram:        Number(vramTotalMib) * 1_048_576,
        vramUsed:    Number(vramUsedMib)  * 1_048_576,
        utilization: Number(util),
        temperature: Number(temp),
      }
    })
    _gpuTs = Date.now()
    return _gpuCache
  } catch { /* no nvidia-smi */ }

  // Fallback: WMI (no utilization/temp, AdapterRAM is 32-bit so may overflow for >4 GB)
  try {
    const { stdout } = await execAsync(
      'powershell -NoProfile -Command "Get-WmiObject Win32_VideoController | Select-Object Name,AdapterRAM | ConvertTo-Json -Compress"',
      { timeout: 6000 }
    )
    const data  = JSON.parse(stdout.trim())
    const items = Array.isArray(data) ? data : [data]
    _gpuCache   = items
      .filter((g: Record<string, unknown>) => g.Name)
      .map((g: Record<string, unknown>) => {
        let ram = Number(g.AdapterRAM) || 0
        if (ram < 0) ram += 4_294_967_296  // fix uint32 overflow for 4–8 GB cards
        return { name: String(g.Name), vram: ram, vramUsed: 0, utilization: 0, temperature: 0 }
      })
    _gpuTs = Date.now()
  } catch { _gpuCache = [] }
  return _gpuCache
}

// ── Network adapter rates (computed each call from delta) ─────
export interface NetInfo { name: string; receivedBps: number; sentBps: number }
const _netPrev = new Map<string, { ts: number; recv: number; sent: number }>()

async function getNetRates(): Promise<NetInfo[]> {
  try {
    const { stdout } = await execAsync(
      'powershell -NoProfile -Command "$up=@(Get-NetAdapter|Where-Object{$_.Status -eq \'Up\'}|Select-Object -ExpandProperty Name);Get-NetAdapterStatistics|Where-Object{$_.Name -in $up}|Select-Object Name,ReceivedBytes,SentBytes|ConvertTo-Json -Compress"',
      { timeout: 5000 }
    )
    const raw   = JSON.parse(stdout.trim())
    const items = Array.isArray(raw) ? raw : [raw]
    const now   = Date.now()
    const result: NetInfo[] = []

    for (const item of items) {
      const name = String(item.Name)
      const recv = Number(item.ReceivedBytes) || 0
      const sent = Number(item.SentBytes)     || 0
      const prev = _netPrev.get(name)
      if (prev) {
        const dt = (now - prev.ts) / 1000
        if (dt > 0) {
          result.push({
            name,
            receivedBps: Math.max(0, (recv - prev.recv) / dt),
            sentBps:     Math.max(0, (sent - prev.sent) / dt),
          })
        }
      }
      _netPrev.set(name, { ts: now, recv, sent })
    }
    return result
  } catch { return [] }
}

// ── Stats poussées par l'agent Windows ───────────────────────
let _pushedStats: Record<string, unknown> | null = null
let _pushedStatsTs = 0

router.post('/push', (req, res) => {
  const body = req.body as Record<string, unknown>
  // Vérification minimale : source connue, payload objet
  if (!body || typeof body !== 'object' || body['source'] !== 'windows-agent') {
    res.status(400).json({ ok: false, error: 'Invalid payload' })
    return
  }
  _pushedStats   = body
  _pushedStatsTs = Date.now()
  res.json({ ok: true })
})

// ── GET /api/system/stats ─────────────────────────────────────
router.get('/stats', async (_req, res) => {
  // Si l'agent Windows a pushé des stats récentes (< 10 s), les renvoyer directement
  if (_pushedStats && Date.now() - _pushedStatsTs < 10_000) {
    res.json(_pushedStats)
    return
  }
  const [disks, gpus, nets, cpuHw, procs] = await Promise.all([getDiskInfo(), getGpuInfo(), getNetRates(), getCpuHardware(), getProcessInfo()])
  res.json({
    cpu:      cpuPercent(),
    cpuCount: os.cpus().length,
    cpuModel: os.cpus()[0]?.model?.replace(/\s+/g, ' ').trim() ?? '',
    cpuFreq:  cpuHw.freq,
    cpuTemp:  cpuHw.temp,
    mem:      { used: os.totalmem() - os.freemem(), total: os.totalmem() },
    hostname: os.hostname(),
    platform: os.platform(),
    uptime:   os.uptime(),
    disks,
    gpus,
    nets,
    processCount: procs.count,
    topProcesses: procs.top,
  })
})

// ── POST /api/system/check — teste la joignabilité d'une URL ──
router.post('/check', async (req, res) => {
  const { url } = req.body as { url?: string }
  if (!url || !/^https?:\/\//.test(url)) { res.status(400).json({ error: 'url invalide' }); return }
  const t0 = Date.now()
  try {
    const mod = url.startsWith('https') ? https : http
    await new Promise<void>((resolve, reject) => {
      const r = mod.request(url, { method: 'HEAD', timeout: 5000, rejectUnauthorized: false }, () => resolve())
      r.on('error', reject)
      r.on('timeout', () => { r.destroy(); reject(new Error('timeout')) })
      r.end()
    })
    res.json({ ok: true, latency: Date.now() - t0 })
  } catch (e) {
    res.json({ ok: false, latency: Date.now() - t0, error: (e as Error).message })
  }
})

export { router as systemRouter }
