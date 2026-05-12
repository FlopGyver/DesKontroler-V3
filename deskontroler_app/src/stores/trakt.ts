import { defineStore } from 'pinia'
import { ref } from 'vue'

export interface TraktEpisode {
  showTitle:    string
  showTmdbId:   number | null
  poster:       string | null
  season:       number
  episode:      number
  episodeTitle: string
  overview:     string
  network:      string
  firstAired:   string   // ISO timestamp UTC
}

export interface TraktCalendarDay {
  date:     string          // YYYY-MM-DD (UTC)
  episodes: TraktEpisode[]
}

export interface TraktUpNextItem {
  showTitle:    string
  showSlug:     string
  showTmdbId:   number | null
  poster:       string | null
  season:       number
  episode:      number
  episodeTitle: string
  completed:    number
  aired:        number
}

export const useTraktStore = defineStore('trakt', () => {
  const calendar  = ref<TraktCalendarDay[]>([])
  const upnext    = ref<TraktUpNextItem[]>([])
  const loading   = ref(false)
  const error     = ref<string | null>(null)
  const connected = ref(false)
  const configured = ref(false)

  let _poll: ReturnType<typeof setInterval> | null = null

  async function checkStatus() {
    try {
      const r = await fetch('/api/trakt/status')
      const d = await r.json() as { configured: boolean; connected: boolean }
      configured.value = d.configured
      connected.value  = d.connected
      return d
    } catch { return { configured: false, connected: false } }
  }

  async function fetchAll() {
    loading.value = true
    error.value   = null
    try {
      const [calR, upR] = await Promise.all([
        fetch('/api/trakt/calendar'),
        fetch('/api/trakt/upnext'),
      ])
      if (calR.status === 401 || upR.status === 401) {
        connected.value = false
        error.value = 'Non connecté'
        return
      }
      if (calR.ok) calendar.value = await calR.json() as TraktCalendarDay[]
      if (upR.ok)  upnext.value   = await upR.json() as TraktUpNextItem[]
    } catch (e) {
      error.value = String(e)
    } finally {
      loading.value = false
    }
  }

  async function start() {
    const s = await checkStatus()
    if (s.connected) {
      await fetchAll()
      _poll = setInterval(fetchAll, 30 * 60_000)
    }
  }

  function stop() {
    if (_poll) { clearInterval(_poll); _poll = null }
  }

  async function refresh() {
    const s = await checkStatus()
    if (s.connected) fetchAll()
  }

  async function markWatched(showSlug: string, season: number, episode: number): Promise<boolean> {
    try {
      const r = await fetch('/api/trakt/watched', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ showSlug, season, episode }),
      })
      if (!r.ok) return false
      await fetchAll()
      return true
    } catch { return false }
  }

  return { calendar, upnext, loading, error, connected, configured, start, stop, refresh, checkStatus, markWatched }
})
