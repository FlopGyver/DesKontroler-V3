import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { MediaState, YouTubeStatus, TwitchStatus } from '@/types'

export const useMediaStore = defineStore('media', () => {

  // ── YTM State (via Chrome extension on music.youtube.com) ─
  const state = ref<MediaState>({
    connected: false, isPlaying: false,
    title: '', artist: '', album: '', artwork: '',
    progress: 0, duration: 0, volume: 50, liked: false, lastUpdate: null,
  })

  // ── YouTube State ────────────────────────────────────────
  const ytStatus = ref<YouTubeStatus>({
    connected: false, isPlaying: false,
    title: '', channel: '', currentTime: 0, duration: 0,
    volume: 100, muted: false, liked: false, url: '', lastUpdate: null,
  })

  // ── Twitch State ─────────────────────────────────────────
  const twitchStatus = ref<TwitchStatus>({
    connected: false, isPlaying: false, isLive: false,
    channel: '', title: '', game: '', viewers: '',
    volume: 100, muted: false, lastUpdate: null,
  })

  // ── Library / Browse state ────────────────────────────────
  interface PageItem { id: string; type: string; title: string; subtitle: string; thumbnail: string; isLive?: boolean }
  const ytmItems    = ref<PageItem[]>([])
  const ytmPageType = ref('')
  const ytItems     = ref<PageItem[]>([])
  const ytPageType  = ref('')
  const twItems     = ref<PageItem[]>([])

  let _chromeTimer: ReturnType<typeof setInterval> | null = null
  let _pollCount = 0

  // ── Chrome Command helper ─────────────────────────────────
  async function chromeCommand(platform: string, action: string, payload?: unknown) {
    try {
      await fetch('/api/media/chrome/command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ platform, action, payload }),
      })
    } catch { /* ignore */ }
  }

  // ── Chrome status polling (YTM + YouTube + Twitch) ────────
  async function fetchChromeStatus() {
    try {
      const [ytmRes, ytRes, twRes] = await Promise.all([
        fetch('/api/media/chrome/status?platform=ytm'),
        fetch('/api/media/chrome/status?platform=youtube'),
        fetch('/api/media/chrome/status?platform=twitch'),
      ])
      const ytmData = await ytmRes.json()
      const ytData  = await ytRes.json()
      const twData  = await twRes.json()

      // YTM → MediaState
      if (ytmData && typeof ytmData === 'object') {
        if (ytmData.lastUpdate && Date.now() - (ytmData.lastUpdate as number) > 12000) {
          ytmData.connected = false
        }
        if (!ytmData.connected) { ytmItems.value = []; ytmPageType.value = '' }
        state.value = {
          connected:  !!ytmData.connected,
          isPlaying:  ytmData.isPlaying   ?? false,
          title:      ytmData.title       ?? '',
          artist:     ytmData.artist      ?? '',
          album:      ytmData.album       ?? '',
          artwork:    ytmData.artwork     ?? '',
          progress:   ytmData.currentTime ?? 0,
          duration:   ytmData.duration    ?? 0,
          volume:     ytmData.volume      ?? 50,
          liked:      ytmData.liked       ?? false,
          lastUpdate: ytmData.lastUpdate  ? new Date(ytmData.lastUpdate) : null,
        }
      }

      // YouTube
      if (ytData && typeof ytData === 'object') {
        if (ytData.lastUpdate && Date.now() - (ytData.lastUpdate as number) > 12000) {
          ytData.connected = false
        }
        if (!ytData.connected) { ytItems.value = []; ytPageType.value = '' }
        ytStatus.value = {
          connected:   !!ytData.connected,
          isPlaying:   ytData.isPlaying   ?? false,
          title:       ytData.title       ?? '',
          channel:     ytData.channel     ?? '',
          currentTime: ytData.currentTime ?? 0,
          duration:    ytData.duration    ?? 0,
          volume:      ytData.volume      ?? 100,
          muted:       ytData.muted       ?? false,
          liked:       ytData.liked       ?? false,
          url:         ytData.url         ?? '',
          lastUpdate:  ytData.lastUpdate  ?? null,
        }
      }

      // Twitch
      if (twData && typeof twData === 'object') {
        if (twData.lastUpdate && Date.now() - (twData.lastUpdate as number) > 12000) {
          twData.connected = false
        }
        if (!twData.connected) twItems.value = []
        twitchStatus.value = {
          connected:  !!twData.connected,
          isPlaying:  twData.isPlaying  ?? false,
          isLive:     twData.isLive     ?? false,
          channel:    twData.channel    ?? '',
          title:      twData.title      ?? '',
          game:       twData.game       ?? '',
          viewers:    twData.viewers    ?? '',
          volume:     twData.volume     ?? 100,
          muted:      twData.muted      ?? false,
          lastUpdate: twData.lastUpdate ?? null,
        }
      }
    } catch { /* server unreachable */ }

    // Rafraîchit les items toutes les ~6s uniquement si la plateforme est connectée
    // (évite de re-charger le cache serveur après déconnexion → flickering)
    if (++_pollCount % 4 === 0) {
      if (state.value.connected)        fetchItems('ytm')
      if (ytStatus.value.connected)     fetchItems('youtube')
      if (twitchStatus.value.connected) fetchItems('twitch')
    }
  }

  // ── Fetch browse items ────────────────────────────────────
  async function fetchItems(platform: 'ytm' | 'youtube' | 'twitch') {
    try {
      const res  = await fetch(`/api/media/chrome/items?platform=${platform}`)
      const data = await res.json()
      if (platform === 'ytm')     { ytmItems.value = data.items ?? []; ytmPageType.value = data.pageType ?? '' }
      if (platform === 'youtube') { ytItems.value  = data.items ?? []; ytPageType.value  = data.pageType ?? '' }
      if (platform === 'twitch')  { twItems.value  = data.items ?? [] }
    } catch { /* ignore */ }
  }

  // ── Navigation commands ───────────────────────────────────
  const nav = {
    ytmGo:      (path: string)   => chromeCommand('ytm',     'navigateTo',   path),
    ytmPlaylist:(id: string)     => chromeCommand('ytm',     'playPlaylist',  { id }),
    ytmTrack:   (id: string)     => chromeCommand('ytm',     'playTrack',     { id }),
    ytmAlbum:   (id: string)     => chromeCommand('ytm',     'playAlbum',     id),
    ytmArtist:  (id: string)     => chromeCommand('ytm',     'playArtist',    id),
    ytGo:       (path: string)   => chromeCommand('youtube', 'navigateTo',    path),
    ytVideo:    (id: string)     => chromeCommand('youtube', 'openVideo',      id),
    twGo:       (path: string)   => chromeCommand('twitch',  'navigateTo',    path),
    twChannel:  (id: string)     => chromeCommand('twitch',  'openChannel',   id),
  }

  // ── Polling control ───────────────────────────────────────
  function startPolling() {
    fetchChromeStatus()
    _chromeTimer = setInterval(fetchChromeStatus, 1500)
  }

  function stopPolling() {
    if (_chromeTimer) { clearInterval(_chromeTimer); _chromeTimer = null }
  }

  // ── YTM Commands (via Chrome extension) ───────────────────
  async function togglePlay()    { await chromeCommand('ytm', 'togglePlay') }
  async function nextTrack()     { await chromeCommand('ytm', 'nextTrack') }
  async function previousTrack() { await chromeCommand('ytm', 'previousTrack') }
  async function setVolume(v: number)   { state.value.volume = v;                 await chromeCommand('ytm', 'setVolume', v) }
  async function toggleLike()           { state.value.liked = !state.value.liked; await chromeCommand('ytm', 'toggleLike') }
  async function seek(seconds: number)  { state.value.progress = seconds;         await chromeCommand('ytm', 'seek', seconds) }

  // ── YouTube commands ──────────────────────────────────────
  const yt = {
    togglePlay:       () => chromeCommand('youtube', 'togglePlay'),
    nextVideo:        () => chromeCommand('youtube', 'nextVideo'),
    toggleMute:       () => { ytStatus.value.muted = !ytStatus.value.muted; chromeCommand('youtube', 'toggleMute') },
    toggleLike:       () => { ytStatus.value.liked = !ytStatus.value.liked; chromeCommand('youtube', 'toggleLike') },
    toggleFullscreen: () => chromeCommand('youtube', 'toggleFullscreen'),
    volumeUp:         () => chromeCommand('youtube', 'volumeUp'),
    volumeDown:       () => chromeCommand('youtube', 'volumeDown'),
    setVolume: (v: number) => { ytStatus.value.volume = v; chromeCommand('youtube', 'setVolume', v) },
    seek:      (s: number) => { ytStatus.value.currentTime = s; chromeCommand('youtube', 'seek', s) },
    seekForward:      () => chromeCommand('youtube', 'seekForward'),
    seekBack:         () => chromeCommand('youtube', 'seekBack'),
  }

  // ── Twitch commands ───────────────────────────────────────
  const tw = {
    togglePlay:    () => chromeCommand('twitch', 'togglePlay'),
    toggleMute:    () => { twitchStatus.value.muted = !twitchStatus.value.muted; chromeCommand('twitch', 'toggleMute') },
    volumeUp:      () => chromeCommand('twitch', 'volumeUp'),
    volumeDown:    () => chromeCommand('twitch', 'volumeDown'),
    setVolume:   (v: number) => { twitchStatus.value.volume = v; chromeCommand('twitch', 'setVolume', v) },
    startCapture:  () => chromeCommand('twitch', 'startCapture'),
    stopCapture:   () => chromeCommand('twitch', 'stopCapture'),
  }

  const bgStyle = computed(() => {
    if (!state.value.artwork) return {}
    return {
      backgroundImage:    `url('${state.value.artwork}')`,
      backgroundSize:     'cover',
      backgroundPosition: 'center',
    }
  })

  // Ajouter seekBy à yt pour la MediaView
  const ytExt = {
    ...yt,
    seekBy: (s: number) => s > 0 ? yt.seekForward() : yt.seekBack(),
  }

  return {
    state, ytStatus, twitchStatus, bgStyle,
    ytmItems, ytmPageType, ytItems, ytPageType, twItems,
    fetchChromeStatus, fetchItems, startPolling, stopPolling,
    togglePlay, nextTrack, previousTrack,
    setVolume, toggleLike, seek,
    yt: ytExt, tw, nav,
  }
})
