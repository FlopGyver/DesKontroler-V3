import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export interface PveNode {
  cpu:         number   // 0–1
  maxcpu:      number   // logical CPUs (threads, incl. HT)
  cpuCores:    number   // physical cores (sockets × cores_per_socket)
  mem:         number   // bytes used
  maxmem:      number
  uptime:      number   // secondes
  status:      string
  netInRate:   number   // bytes/s
  netOutRate:  number   // bytes/s
  diskUsed:    number   // bytes (rootfs)
  diskTotal:   number   // bytes (rootfs)
}

export interface PveVM {
  vmid:       number
  name:       string
  status:     'running' | 'stopped' | 'paused'
  cpu:        number    // 0–1
  cpus:       number
  mem:        number    // bytes used
  maxmem:     number
  disk:       number    // bytes used (LXC from list API, QEMU from agent get-fsinfo or 0)
  maxdisk:    number    // bytes allocated
  uptime:     number
  type:       'qemu' | 'lxc'
  ip:         string | null
  netInRate:  number    // bytes/s (computed from netin delta)
  netOutRate: number    // bytes/s
}

export const useProxmoxStore = defineStore('proxmox', () => {
  const node    = ref<PveNode | null>(null)
  const vms     = ref<PveVM[]>([])
  const loading = ref(false)
  const error   = ref<string | null>(null)
  let _iv: ReturnType<typeof setInterval> | null = null

  async function poll() {
    try {
      error.value = null
      const r = await fetch('/api/proxmox/status')
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      const d = await r.json() as {
        node: Record<string, unknown>
        vms:  Record<string, unknown>[]
        lxc:  Record<string, unknown>[]
      }

      const n       = d.node
      const mem     = n.memory as Record<string, number> | undefined
      const cpuinfo = n.cpuinfo as Record<string, number> | undefined
      const physCores = cpuinfo
        ? (cpuinfo.sockets || 1) * (cpuinfo.cores || 1)
        : ((n.maxcpu as number) ?? 1)
      node.value = {
        cpu:        (n.cpu          as number) ?? 0,
        maxcpu:     (n.maxcpu       as number) ?? 1,
        cpuCores:   physCores,
        mem:        mem?.used  ?? 0,
        maxmem:     mem?.total ?? 1,
        uptime:     (n.uptime       as number) ?? 0,
        status:     (n.status       as string) ?? 'unknown',
        netInRate:  (n.net_in_rate  as number) ?? 0,
        netOutRate: (n.net_out_rate as number) ?? 0,
        diskUsed:   (n.disk_used    as number) ?? 0,
        diskTotal:  (n.disk_total   as number) ?? 0,
      }

      const parse = (arr: Record<string, unknown>[], type: 'qemu' | 'lxc'): PveVM[] =>
        (arr ?? []).map(v => ({
          vmid:    v.vmid    as number,
          name:    (v.name   as string) || `${type}-${v.vmid}`,
          status:  (v.status as 'running' | 'stopped' | 'paused') ?? 'stopped',
          cpu:     (v.cpu    as number) ?? 0,
          cpus:    (v.cpus   as number) ?? 1,
          mem:     (v.mem    as number) ?? 0,
          maxmem:  (v.maxmem as number) ?? 0,
          disk:       (v.disk        as number) ?? 0,
          maxdisk:    (v.maxdisk    as number) ?? 0,
          uptime:     (v.uptime     as number) ?? 0,
          type,
          ip:         (v.ip         as string | null) ?? null,
          netInRate:  (v.net_in_rate  as number) ?? 0,
          netOutRate: (v.net_out_rate as number) ?? 0,
        }))

      vms.value = [
        ...parse(d.vms ?? [], 'qemu'),
        ...parse(d.lxc ?? [], 'lxc'),
      ].sort((a, b) => a.vmid - b.vmid)
    } catch (e) {
      error.value = String(e)
      node.value  = null
    } finally {
      loading.value = false
    }
  }

  async function load() { loading.value = true; await poll() }
  function start() { load(); _iv = setInterval(poll, 30_000) }
  function stop()  { if (_iv) { clearInterval(_iv); _iv = null } }

  async function action(type: 'qemu' | 'lxc', vmid: number, act: 'start' | 'stop' | 'reboot' | 'shutdown') {
    await fetch('/api/proxmox/action', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, vmid, action: act }),
    })
    setTimeout(poll, 2500)
  }

  async function nodeAction(act: 'reboot' | 'shutdown') {
    await fetch('/api/proxmox/node-action', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: act }),
    })
    // Le node va redémarrer — on attend un peu avant de re-poller
    setTimeout(poll, 8000)
  }

  async function wol() {
    await fetch('/api/proxmox/wol', { method: 'POST' })
  }

  const nodeOnline = computed(() => node.value !== null && !error.value)
  const qemuVms   = computed(() => vms.value.filter(v => v.type === 'qemu'))
  const lxcList   = computed(() => vms.value.filter(v => v.type === 'lxc'))

  return {
    node, vms, qemuVms, lxcList,
    loading, error, nodeOnline,
    load, start, stop, action, nodeAction, wol,
  }
})
