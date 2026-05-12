import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { useConfigStore } from './config'

export interface DockerContainer {
  id:      string
  name:    string
  image:   string
  state:   string   // 'running' | 'exited' | 'paused' | 'restarting' | ...
  status:  string   // ex: "Up 2 days", "Exited (0) 3 hours ago"
  ports:   string   // formatted "80:8080, ..."
  created: number   // unix timestamp
}

interface RawContainer {
  Id: string
  Names: string[]
  Image: string
  State: string
  Status: string
  Ports: { PrivatePort: number; PublicPort?: number; Type: string }[]
  Created: number
}

function parsePorts(ports: RawContainer['Ports']): string {
  if (!ports?.length) return ''
  return ports
    .filter(p => p.PublicPort)
    .map(p => `${p.PublicPort}:${p.PrivatePort}`)
    .join(', ')
}

export const useDockerStore = defineStore('docker', () => {
  const containers = ref<DockerContainer[]>([])
  const loading    = ref(false)
  const error      = ref<string | null>(null)
  let _iv: ReturnType<typeof setInterval> | null = null

  async function poll() {
    const cfg = useConfigStore()
    if (!cfg.settings.docker_url) {
      error.value = 'URL Docker non configurée (docker_url dans les paramètres)'
      loading.value = false
      containers.value = []
      return
    }
    try {
      error.value = null
      const r = await fetch('/api/docker/containers')
      if (!r.ok) {
        const body = await r.json().catch(() => ({})) as { error?: string }
        throw new Error(body.error ?? `HTTP ${r.status}`)
      }
      const raw = await r.json() as RawContainer[]
      containers.value = raw.map(c => ({
        id:      c.Id.slice(0, 12),
        name:    (c.Names[0] ?? c.Id).replace(/^\//, ''),
        image:   c.Image,
        state:   c.State,
        status:  c.Status,
        ports:   parsePorts(c.Ports),
        created: c.Created,
      })).sort((a, b) => a.name.localeCompare(b.name))
    } catch (e) {
      error.value = String(e)
      containers.value = []
    } finally {
      loading.value = false
    }
  }

  async function load() { loading.value = true; await poll() }
  function start() { load(); _iv = setInterval(poll, 30_000) }
  function stop()  { if (_iv) { clearInterval(_iv); _iv = null } }

  async function action(id: string, act: 'start' | 'stop' | 'restart') {
    await fetch('/api/docker/action', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, action: act }),
    })
    setTimeout(poll, 2000)
  }

  const running     = computed(() => containers.value.filter(c => c.state === 'running'))
  const stopped     = computed(() => containers.value.filter(c => c.state !== 'running'))
  const online      = computed(() => !error.value)
  const configured  = computed(() => !!useConfigStore().settings.docker_url)

  return { containers, running, stopped, loading, error, online, configured, load, start, stop, action }
})
