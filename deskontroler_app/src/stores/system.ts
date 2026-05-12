import { defineStore } from 'pinia'
import { ref } from 'vue'

export interface DiskInfo    { drive: string; name: string; total: number; used: number; free: number }
export interface GpuInfo     { name: string; vram: number; vramUsed: number; utilization: number; temperature: number }
export interface NetInfo      { name: string; receivedBps: number; sentBps: number }
export interface ProcessInfo { name: string; mem: number }

export interface SystemStats {
  cpu:          number
  cpuCount:     number
  cpuModel:     string
  cpuFreq:      number          // MHz
  cpuTemp:      number | null   // °C, null if unavailable
  mem:          { used: number; total: number }
  hostname:     string
  platform:     string
  uptime:       number
  disks:        DiskInfo[]
  gpus:         GpuInfo[]
  nets:         NetInfo[]
  processCount: number
  topProcesses: ProcessInfo[]
}

export const useSystemStore = defineStore('system', () => {
  const stats   = ref<SystemStats | null>(null)
  const loading = ref(false)
  const error   = ref<string | null>(null)
  let _iv: ReturnType<typeof setInterval> | null = null

  async function poll() {
    try {
      const r = await fetch('/api/system/stats')
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      stats.value = await r.json() as SystemStats
      error.value = null
    } catch (e) {
      error.value = String(e)
    } finally {
      loading.value = false
    }
  }

  function start() { loading.value = true; poll(); _iv = setInterval(poll, 5000) }
  function stop()  { if (_iv) { clearInterval(_iv); _iv = null } }

  return { stats, loading, error, start, stop }
})
