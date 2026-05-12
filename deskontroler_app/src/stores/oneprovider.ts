import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export interface OPServer {
  id:           string
  hostname:     string
  ip:           string
  status:       string
  datacenter?:  string
  type?:        string
  next_due:     string
  monthly_cost: number
  cancel_type:  string | null
}

function normalize(raw: unknown[]): OPServer[] {
  return (raw ?? []).map((s) => { const r = s as Record<string, unknown>; return ({
    id:           String(r.server_id ?? r.id ?? ''),
    hostname:     String(r.hostname  ?? r.name ?? ''),
    ip:           String(r.ip_addr   ?? r.main_ip ?? r.ip ?? r.ipv4 ?? ''),
    status:       String(r.status    ?? 'unknown').toLowerCase(),
    datacenter:   r.location ? String(r.location) : r.datacenter ? String(r.datacenter) : undefined,
    type:         r.manager_type ? String(r.manager_type) : r.type ? String(r.type) : undefined,
    next_due:     String(r.next_due_date ?? r.next_due ?? ''),
    monthly_cost: Number(r.recurring_amount ?? r.price ?? 0),
    cancel_type:  r.cancel_type ? String(r.cancel_type) : null,
  })})
}

export const useOneProviderStore = defineStore('oneprovider', () => {
  const servers       = ref<OPServer[]>([])
  const serverDetails = ref<Record<string, Record<string, unknown>>>({})
  const loading       = ref(false)
  const error         = ref<string | null>(null)
  const configured    = ref(false)
  let _iv: ReturnType<typeof setInterval> | null = null

  async function poll() {
    try {
      const r = await fetch('/api/oneprovider/servers')
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      const d = await r.json() as { configured: boolean; servers?: unknown[] }
      configured.value = d.configured
      if (!d.configured) { servers.value = []; loading.value = false; return }
      servers.value = normalize(Array.isArray(d.servers) ? d.servers : [])
      error.value = null
    } catch (e) {
      error.value = String(e)
    } finally {
      loading.value = false
    }
  }

  async function fetchServerInfo(id: string) {
    try {
      const r = await fetch(`/api/oneprovider/server/${id}`)
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      const d = await r.json() as Record<string, unknown>
      const info = (d.response ?? d.data ?? d) as Record<string, unknown>
      serverDetails.value = { ...serverDetails.value, [id]: info }
    } catch (e) {
      console.error('[OP] fetchServerInfo:', e)
    }
  }

  async function action(server_id: string, act: string) {
    await fetch('/api/oneprovider/action', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ server_id, action: act }),
    })
    setTimeout(poll, 3000)
  }

  function start() { loading.value = true; poll(); _iv = setInterval(poll, 60_000) }
  function stop()  { if (_iv) { clearInterval(_iv); _iv = null } }

  const activeServers    = computed(() => servers.value.filter(s => !s.cancel_type))
  const cancelledServers = computed(() => servers.value.filter(s => !!s.cancel_type))

  return {
    servers, serverDetails, activeServers, cancelledServers,
    loading, error, configured,
    start, stop, action, poll, fetchServerInfo,
  }
})
