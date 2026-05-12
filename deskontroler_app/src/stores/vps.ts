import { defineStore } from 'pinia'
import { ref, readonly } from 'vue'

export interface VpsHost {
  id:       string
  name:     string
  url:      string
  ok:       boolean | null
  latency:  number | null
  error:    string | null
  checking: boolean
}

const STORAGE_KEY = 'desk-vps-hosts-v1'

function load(): VpsHost[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return (JSON.parse(raw) as VpsHost[]).map(h => ({ ...h, ok: null, latency: null, error: null, checking: false }))
  } catch { /* ignore */ }
  return []
}

export const useVpsStore = defineStore('vps', () => {
  const hosts = ref<VpsHost[]>(load())
  let _iv: ReturnType<typeof setInterval> | null = null

  function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(hosts.value.map(h => ({ id: h.id, name: h.name, url: h.url }))))
  }

  function addHost(name: string, url: string) {
    hosts.value.push({ id: `vps-${Date.now()}`, name, url, ok: null, latency: null, error: null, checking: false })
    save()
    checkAll()
  }

  function removeHost(id: string) {
    hosts.value = hosts.value.filter(h => h.id !== id)
    save()
  }

  async function checkHost(host: VpsHost) {
    host.checking = true
    try {
      const r = await fetch('/api/system/check', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: host.url }),
      })
      const d = await r.json() as { ok: boolean; latency: number; error?: string }
      host.ok      = d.ok
      host.latency = d.latency
      host.error   = d.error ?? null
    } catch (e) {
      host.ok    = false
      host.error = String(e)
    } finally {
      host.checking = false
    }
  }

  function checkAll() {
    hosts.value.forEach(h => checkHost(h))
  }

  function start() { checkAll(); _iv = setInterval(checkAll, 60_000) }
  function stop()  { if (_iv) { clearInterval(_iv); _iv = null } }

  return { hosts: readonly(hosts), addHost, removeHost, checkAll, start, stop }
})
