#!/usr/bin/env node
// DesKontroler — Agent stats Windows
// Lance sur le PC Windows : node agent-windows.cjs
// Pousse les stats système vers le backend Docker toutes les 2 secondes.

'use strict'
const { exec }      = require('child_process')
const { promisify } = require('util')
const os            = require('os')

const execAsync = promisify(exec)
const SERVER    = 'http://192.168.1.44:8080'
const INTERVAL  = 1500

// ── CPU delta ────────────────────────────────────────────────
let _prevCpus = os.cpus()
function cpuPercent() {
  const curr = os.cpus()
  let idle = 0, total = 0
  curr.forEach((cpu, i) => {
    const p     = _prevCpus[i]
    const dIdle  = cpu.times.idle - p.times.idle
    const dTotal = (cpu.times.user + cpu.times.nice + cpu.times.sys + cpu.times.irq + cpu.times.idle)
                 - (p.times.user  + p.times.nice  + p.times.sys  + p.times.irq  + p.times.idle)
    idle  += dIdle
    total += dTotal
  })
  _prevCpus = curr
  return total > 0 ? Math.max(0, 1 - idle / total) : 0
}

// ── Disk info ────────────────────────────────────────────────
let _diskCache = []
let _diskTs    = 0
async function getDiskInfo() {
  if (Date.now() - _diskTs < 30_000) return _diskCache
  try {
    const { stdout } = await execAsync(
      'powershell -NoProfile -Command "Get-WmiObject Win32_LogicalDisk -Filter \'DriveType=3\' | Select-Object DeviceID,Size,FreeSpace,VolumeName | ConvertTo-Json -Compress"',
      { timeout: 6000 }
    )
    const data  = JSON.parse(stdout.trim())
    const items = Array.isArray(data) ? data : [data]
    _diskCache  = items
      .filter(d => d.Size)
      .map(d => {
        const total = Number(d.Size) || 0
        const free  = Number(d.FreeSpace) || 0
        return { drive: String(d.DeviceID), name: String(d.VolumeName || ''), total, free, used: total - free }
      })
    _diskTs = Date.now()
  } catch { _diskCache = [] }
  return _diskCache
}

// ── CPU freq + temp ──────────────────────────────────────────
let _cpuFreq = 0, _cpuTemp = null, _cpuHwTs = 0
async function getCpuHardware() {
  if (Date.now() - _cpuHwTs < 4_000) return { freq: _cpuFreq, temp: _cpuTemp }
  try {
    const { stdout } = await execAsync(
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

// ── Processus ────────────────────────────────────────────────
let _procCache = { count: 0, top: [] }, _procTs = 0
async function getProcessInfo() {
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
        .filter(p => p?.Name)
        .map(p => ({ name: String(p.Name), mem: Number(p.WorkingSet) || 0 })),
    }
    _procTs = Date.now()
  } catch { /* ignore */ }
  return _procCache
}

// ── GPU ──────────────────────────────────────────────────────
let _gpuCache = [], _gpuTs = 0
async function getGpuInfo() {
  if (Date.now() - _gpuTs < 4_000) return _gpuCache
  try {
    const { stdout } = await execAsync(
      'nvidia-smi --query-gpu=name,memory.total,memory.used,utilization.gpu,temperature.gpu --format=csv,noheader,nounits',
      { timeout: 4000 }
    )
    _gpuCache = stdout.trim().split('\n').filter(Boolean).map(line => {
      const [name, vramTotalMib, vramUsedMib, util, temp] = line.split(',').map(s => s.trim())
      return { name, vram: Number(vramTotalMib)*1048576, vramUsed: Number(vramUsedMib)*1048576, utilization: Number(util), temperature: Number(temp) }
    })
    _gpuTs = Date.now()
    return _gpuCache
  } catch { /* no nvidia-smi */ }
  try {
    const { stdout } = await execAsync(
      'powershell -NoProfile -Command "Get-WmiObject Win32_VideoController | Select-Object Name,AdapterRAM | ConvertTo-Json -Compress"',
      { timeout: 6000 }
    )
    const data = JSON.parse(stdout.trim())
    const items = Array.isArray(data) ? data : [data]
    _gpuCache = items.filter(g => g.Name).map(g => {
      let ram = Number(g.AdapterRAM) || 0
      if (ram < 0) ram += 4294967296
      return { name: String(g.Name), vram: ram, vramUsed: 0, utilization: 0, temperature: 0 }
    })
    _gpuTs = Date.now()
  } catch { _gpuCache = [] }
  return _gpuCache
}

// ── Network rates ────────────────────────────────────────────
const _netPrev = new Map()
async function getNetRates() {
  try {
    const { stdout } = await execAsync(
      'powershell -NoProfile -Command "$up=@(Get-NetAdapter|Where-Object{$_.Status -eq \'Up\'}|Select-Object -ExpandProperty Name);Get-NetAdapterStatistics|Where-Object{$_.Name -in $up}|Select-Object Name,ReceivedBytes,SentBytes|ConvertTo-Json -Compress"',
      { timeout: 5000 }
    )
    const raw   = JSON.parse(stdout.trim())
    const items = Array.isArray(raw) ? raw : [raw]
    const now   = Date.now()
    const result = []
    for (const item of items) {
      const name = String(item.Name)
      const recv = Number(item.ReceivedBytes) || 0
      const sent = Number(item.SentBytes)     || 0
      const prev = _netPrev.get(name)
      if (prev) {
        const dt = (now - prev.ts) / 1000
        if (dt > 0) result.push({ name, receivedBps: Math.max(0,(recv-prev.recv)/dt), sentBps: Math.max(0,(sent-prev.sent)/dt) })
      }
      _netPrev.set(name, { ts: now, recv, sent })
    }
    return result
  } catch { return [] }
}

// ── Push loop ────────────────────────────────────────────────
async function push() {
  try {
    const [disks, gpus, nets, cpuHw, procs] = await Promise.all([
      getDiskInfo(), getGpuInfo(), getNetRates(), getCpuHardware(), getProcessInfo()
    ])
    const stats = {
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
    }
    await fetch(`${SERVER}/api/system/push`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(stats),
    })
  } catch (e) {
    console.error('[agent] push failed:', e.message)
  }
  setTimeout(push, INTERVAL)
}

// ── Lancement apps (YTM / YT / Twitch) via PowerShell ───────
function appLaunchCmd(url) {
  const safe     = url.replace(/"/g, '')
  const hostname = new URL(safe).hostname.replace('www.', '')
  const appName  = hostname.includes('music.youtube') ? 'YouTube Music'
                 : hostname.includes('youtube')       ? 'YouTube'
                 : hostname.includes('twitch')        ? 'Twitch'
                 : ''
  if (!appName) return `start "" "${safe}"`
  const n  = appName.replace(/'/g, '')
  const ps = [
    `$n='${n}'`,
    `$base=$env:APPDATA+'\\Microsoft\\Windows\\Start Menu\\Programs'`,
    `$f1=$n+'.lnk'`,
    `$fw='*'+$n+'*.lnk'`,
    `$f=Get-ChildItem $base -Recurse -Filter $f1 -EA 0|Select-Object -First 1`,
    `if(-not $f){$f=Get-ChildItem $base -Recurse -Filter $fw -EA 0|Where-Object{$_.Name -notlike '*Desktop*'}|Select-Object -First 1}`,
    `if(-not $f){$f=Get-ChildItem ($env:USERPROFILE+'\\Desktop') -Filter $fw -EA 0|Select-Object -First 1}`,
    `if($f){Start-Process $f.FullName}else{Start-Process '${safe}'}`,
  ].join('; ')
  return `powershell -NoProfile -WindowStyle Hidden -Command "${ps}"`
}

async function pollAppUrls() {
  try {
    const res  = await fetch(`${SERVER}/api/open-url/pending-app`)
    const { urls } = await res.json()
    for (const url of (urls ?? [])) {
      const cmd = appLaunchCmd(url)
      exec(cmd, (err) => { if (err) console.error('[agent] open-app error:', err.message) })
    }
  } catch { /* serveur indisponible */ }
  setTimeout(pollAppUrls, 1000)
}

console.log(`[agent] Démarrage — push vers ${SERVER} toutes les ${INTERVAL}ms`)
push()
pollAppUrls()
