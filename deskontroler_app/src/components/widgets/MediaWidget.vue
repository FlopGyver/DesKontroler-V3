<template>
  <div class="media-root" :style="rootStyle">

    <!-- Icône décorative fond -->
    <component :is="conf.bgIcon" class="bg-icon" aria-hidden="true" />

    <!-- ══ Tab bar — effet folder ══ -->
    <div class="tab-bar">
      <button
        v-for="src in SOURCES"
        :key="src.id"
        class="tab-btn"
        :class="{ active: activeSource === src.id }"
        @click="activeSource = src.id"
      >
        <component :is="src.icon" :size="15" />
        <span>{{ src.label }}</span>
      </button>
      <button class="tab-expand-btn" @click="router.push('/media')" title="Ouvrir la page Média">
        <Maximize2 :size="13" />
      </button>
    </div>

    <!-- ══ Panels (v-show = iframes restent montés) ══ -->
    <div class="media-body">

      <!-- ── YouTube Music ── -->
      <div v-show="activeSource === 'ytm'" class="ytm-panel" :style="media.state.connected ? media.bgStyle : undefined">
        <div v-if="!media.state.artwork" class="ytm-bg-fallback" />
        <div class="ytm-scrim" />

        <!-- Non connecté -->
        <div v-if="!media.state.connected" class="not-connected">
          <div class="nc-icon-box"><Music2 :size="40" /></div>
          <span class="nc-title">Extension non connectée</span>
          <span class="nc-desc">Ouvre YouTube Music dans Chrome sur ce PC</span>
          <button class="nc-open-btn" @click="openAsApp('https://music.youtube.com')">
            Ouvrir YouTube Music
          </button>
        </div>

        <!-- Connecté -->
        <div v-else class="ytm-content">
          <div class="ytm-topbar">
            <div class="ytm-badge connected">
              <span class="status-dot" />
              YouTube Music
            </div>
            <button class="like-btn" :class="{ liked: media.state.liked }" @click="media.toggleLike()">
              <Heart :size="17" />
            </button>
          </div>

          <div class="ytm-info">
            <span class="ytm-title">{{ media.state.title || 'Aucune piste' }}</span>
            <span class="ytm-artist">{{ media.state.artist }}</span>
          </div>

          <div class="ytm-controls">
            <button class="ctrl-btn prev-next" @click="media.previousTrack()">
              <SkipBack :size="24" />
            </button>
            <button class="ctrl-btn play" @click="media.togglePlay()">
              <component :is="media.state.isPlaying ? Pause : Play" :size="34" />
            </button>
            <button class="ctrl-btn prev-next" @click="media.nextTrack()">
              <SkipForward :size="24" />
            </button>
          </div>

          <div v-if="media.state.duration > 0" class="prog-row">
            <span class="time-lbl">{{ fmtTime(media.state.progress) }}</span>
            <div class="slider-track" @click="onSeekClick">
              <div class="slider-fill"  :style="{ width: progressPct + '%' }" />
              <div class="slider-thumb" :style="{ left:  progressPct + '%' }" />
            </div>
            <span class="time-lbl right">{{ fmtTime(media.state.duration) }}</span>
          </div>

          <div class="vol-row">
            <Volume1 :size="14" class="vol-ico" />
            <div class="slider-track" @click="onVolumeClick">
              <div class="slider-fill vol-fill"   :style="{ width: media.state.volume + '%' }" />
              <div class="slider-thumb vol-thumb" :style="{ left:  media.state.volume + '%' }" />
            </div>
            <Volume2 :size="14" class="vol-ico" />
          </div>
        </div>
      </div>

      <!-- ── YouTube — iframe + contrôles synchro ── -->
      <div v-show="activeSource === 'youtube'" class="chrome-panel">

        <!-- Jamais connecté -->
        <div v-if="!ytHadConnection && !media.ytStatus.connected" class="not-connected">
          <div class="nc-icon-box"><Youtube :size="40" /></div>
          <span class="nc-title">Extension non connectée</span>
          <span class="nc-desc">Ouvre YouTube dans Chrome sur ce PC</span>
          <button class="nc-open-btn" @click="openUrl('https://www.youtube.com')">Ouvrir YouTube</button>
        </div>

        <!-- Iframe + overlay contrôles -->
        <div v-else class="video-panel">

          <!-- Iframe YouTube avec JS API activée -->
          <iframe
            v-if="stableYtSrc"
            ref="ytIframeEl"
            :src="stableYtSrc"
            class="video-iframe"
            allow="autoplay; encrypted-media; picture-in-picture"
            frameborder="0"
            @load="onYtIframeLoad"
          />
          <div v-else class="video-placeholder">
            <Youtube :size="40" /><span>En attente de la vidéo…</span>
          </div>

          <!-- Reconnexion pill -->
          <div v-if="!media.ytStatus.connected && ytHadConnection" class="reconnect-pill">⟳ Reconnexion…</div>

          <!-- Top badge + bouton sync -->
          <div class="vid-topbar">
            <div class="ytm-badge" :class="{ connected: media.ytStatus.connected }">
              <span class="status-dot" />{{ media.ytStatus.title ? media.ytStatus.channel || 'YouTube' : 'YouTube' }}
            </div>
            <button
              class="yt-sync-btn"
              :class="{ syncing: ytSyncing }"
              title="Forcer la synchronisation"
              @click="ytForceSync(true)"
            >
              <RefreshCw :size="14" />
            </button>
          </div>

          <!-- Bottom overlay : titre + progression + contrôles -->
          <div class="yt-overlay">

            <!-- Titre + chaîne — visible uniquement en pause -->
            <Transition name="yt-meta-fade">
              <div v-if="!media.ytStatus.isPlaying" class="yt-meta">
                <span class="yt-meta-title">{{ media.ytStatus.title || '' }}</span>
                <span class="yt-meta-channel">{{ media.ytStatus.channel || '' }}</span>
              </div>
            </Transition>

            <!-- Barre de progression -->
            <div class="yt-seekbar" @click="onYtSeekClick" @mousemove="onYtSeekHover" @mouseleave="ytSeekHover = false">
              <div class="yt-seekbar-track">
                <div class="yt-seekbar-fill" :style="{ width: ytProgressPct + '%' }" />
                <div class="yt-seekbar-thumb" :style="{ left: ytProgressPct + '%' }" />
              </div>
              <div class="yt-time-row">
                <span>{{ fmtTime(media.ytStatus.currentTime) }}</span>
                <span>{{ fmtTime(media.ytStatus.duration) }}</span>
              </div>
            </div>

            <!-- Contrôles -->
            <div class="yt-controls">
              <button class="yt-btn skip" @click="ytSeekBy(-10)">
                <SkipBack :size="18" />
                <span class="skip-label">10</span>
              </button>
              <button class="yt-btn play-btn" @click="ytTogglePlay()">
                <component :is="media.ytStatus.isPlaying ? Pause : Play" :size="26" />
              </button>
              <button class="yt-btn skip" @click="ytSeekBy(10)">
                <SkipForward :size="18" />
                <span class="skip-label">10</span>
              </button>
            </div>

          </div>

        </div>
      </div>

      <!-- ── Twitch ── -->
      <div v-if="activeSource === 'twitch'" class="chrome-panel">

        <!-- Jamais connecté -->
        <div v-if="!twHadConnection && !media.twitchStatus.connected" class="not-connected">
          <div class="nc-icon-box"><Twitch :size="40" /></div>
          <span class="nc-title">Extension non connectée</span>
          <span class="nc-desc">Ouvre Twitch dans Chrome sur ce PC</span>
          <button class="nc-open-btn" @click="openUrl('https://www.twitch.tv')">Ouvrir Twitch</button>
        </div>

        <!-- Embed Twitch natif (Twitch CDN — qualité native, 0 lag) -->
        <div v-else class="video-panel">

          <iframe
            v-if="stableTwSrc"
            :src="stableTwSrc"
            class="video-iframe"
            allow="autoplay; encrypted-media; fullscreen"
            allowfullscreen
            frameborder="0"
            referrerpolicy="no-referrer"
          />
          <div v-else class="video-placeholder">
            <Twitch :size="40" /><span>En attente du channel…</span>
          </div>

          <!-- Reconnexion pill -->
          <div v-if="!media.twitchStatus.connected && twHadConnection" class="reconnect-pill">⟳ Reconnexion…</div>

          <!-- Top badge (pointer-events:none → l'iframe reste cliquable) -->
          <div class="vid-topbar" style="pointer-events:none">
            <div class="ytm-badge connected" style="pointer-events:auto">
              <span class="status-dot"/>{{ media.twitchStatus.channel || 'Twitch' }}
            </div>
            <span v-if="media.twitchStatus.isLive" class="live-badge"><Radio :size="11" />LIVE</span>
            <span v-if="media.twitchStatus.viewers" class="viewers-pill">
              <Users :size="10" />{{ media.twitchStatus.viewers }}
            </span>
          </div>

        </div>
      </div>

    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import type { Component } from 'vue'
import {
  Music2, Heart, Headphones,
  SkipBack, SkipForward, Play, Pause,
  Volume1, Volume2,
  Youtube, Twitch, PlayCircle,
  Radio, Users, RefreshCw, Maximize2,
} from 'lucide-vue-next'
import { useMediaStore }  from '@/stores/media'
import { useConfigStore } from '@/stores/config'
import { useRouter } from 'vue-router'

const router = useRouter()
const config = useConfigStore()

type SourceId = 'ytm' | 'youtube' | 'twitch'
interface SourceConf { id: SourceId; label: string; icon: Component; bgIcon: Component; rgb: string; bg: string }

const SOURCES: SourceConf[] = [
  { id: 'ytm',     label: 'YouTube Music', icon: PlayCircle, bgIcon: Headphones,
    rgb: '255,90,0',  bg: 'linear-gradient(165deg, rgba(32,8,0,0.82) 0%, rgba(24,5,0,0.78) 55%, rgba(13,2,0,0.72) 100%)' },
  { id: 'youtube', label: 'YouTube',       icon: Youtube,    bgIcon: Youtube,
    rgb: '255,0,0',   bg: 'linear-gradient(165deg, rgba(30,0,0,0.82) 0%, rgba(22,0,0,0.78) 55%, rgba(13,0,0,0.72) 100%)' },
  { id: 'twitch',  label: 'Twitch',        icon: Twitch,     bgIcon: Twitch,
    rgb: '145,70,255', bg: 'linear-gradient(165deg, rgba(14,0,32,0.82) 0%, rgba(8,0,20,0.78) 55%, rgba(4,0,11,0.72) 100%)' },
]

const activeSource    = ref<SourceId>('ytm')
const ytIframeLoaded  = ref(false)
const ytSyncing       = ref(false)
const media = useMediaStore()

const conf = computed<SourceConf>(() => SOURCES.find(s => s.id === activeSource.value) ?? SOURCES[0])
const rootStyle = computed(() => ({ '--media-rgb': conf.value.rgb, background: conf.value.bg }))

// ── Anti-flicker ──────────────────────────────────────────
const ytHadConnection = ref(false)
const twHadConnection = ref(false)
watch(() => media.ytStatus.url,         url => { if (url) ytHadConnection.value = true })
watch(() => media.twitchStatus.channel, ch  => { if (ch)  twHadConnection.value = true })

// ── YouTube embed (JS API activée pour postMessage) ───────
const _cachedYtSrc = ref<string | null>(null)
const ytEmbedSrc = computed((): string | null => {
  const url = media.ytStatus.url
  if (!url) return null
  const m = url.match(/[?&]v=([^&]+)/)
  if (!m) return null
  const origin = encodeURIComponent(window.location.origin)
  return `https://www.youtube.com/embed/${m[1]}?autoplay=1&enablejsapi=1&origin=${origin}&rel=0&playsinline=1`
})
watch(ytEmbedSrc, src => { if (src) _cachedYtSrc.value = src })
const stableYtSrc = computed(() => ytEmbedSrc.value ?? _cachedYtSrc.value)

// ══ Twitch embed (iframe natif Twitch CDN) ════════════════
// Twitch rejette les IPs comme parent — on utilise localhost + 127.0.0.1
// (acceptés explicitement par Twitch) + hostname configuré si défini.
// referrerpolicy=no-referrer empêche Twitch de lire le referrer réel.
const _cachedTwSrc = ref<string | null>(null)
const twEmbedSrc = computed((): string | null => {
  const ch = media.twitchStatus.channel
  if (!ch) return null
  const parents = ['localhost', '127.0.0.1']
  const custom = config.settings.twitch_parent?.trim()
  if (custom && !parents.includes(custom)) parents.unshift(custom)
  const parentStr = parents.map(p => `parent=${encodeURIComponent(p)}`).join('&')
  return `https://player.twitch.tv/?channel=${encodeURIComponent(ch)}&${parentStr}&autoplay=true&muted=false&low_latency=true`
})
watch(twEmbedSrc, src => { if (src) _cachedTwSrc.value = src })
const stableTwSrc = computed(() => twEmbedSrc.value ?? _cachedTwSrc.value)

onMounted(() => media.startPolling())
onUnmounted(() => media.stopPolling())

// ══ YouTube iframe — postMessage JS API ════════════════════
const ytIframeEl = ref<HTMLIFrameElement | null>(null)

// Envoie une commande à l'iframe YouTube via postMessage
function ytCmd(func: string, ...args: unknown[]) {
  ytIframeEl.value?.contentWindow?.postMessage(
    JSON.stringify({ event: 'command', func, args }), '*'
  )
}

// Référence de sync pour la dérive (comparaison estimée vs réelle)
let _ytSyncPos = 0   // position vidéo au dernier sync
let _ytSyncAt  = 0   // timestamp wall-clock au dernier sync
let _ytLastSeek = 0  // timestamp du dernier seekTo envoyé à l'iframe

// Reset quand la vidéo change (nouvelle URL → nouvel iframe)
watch(ytEmbedSrc, () => { _ytSyncAt = 0; ytIframeLoaded.value = false })

// Force sync : remet le time de l'iframe sur celui de l'extension
function ytForceSync(manual = false) {
  const t = media.ytStatus.currentTime
  ytCmd('seekTo', t, true)
  if (media.ytStatus.isPlaying) ytCmd('playVideo')
  else ytCmd('pauseVideo')
  _ytSyncPos = t; _ytSyncAt = Date.now(); _ytLastSeek = Date.now()
  if (manual) {
    ytSyncing.value = true
    setTimeout(() => { ytSyncing.value = false }, 800)
  }
}

// Quand l'iframe est chargée → attendre que l'API YT soit prête puis sync
function onYtIframeLoad() {
  ytIframeLoaded.value = true
  // 1,2 s pour laisser le player JS API s'initialiser
  setTimeout(() => ytForceSync(), 1200)
}

// Quand on clique sur l'onglet YouTube → sync si iframe déjà prête
watch(activeSource, (src) => {
  if (src === 'youtube' && ytIframeLoaded.value) {
    setTimeout(() => ytForceSync(), 300)
  }
})

// Sync play/pause : dès que l'extension change d'état, on relaie à l'iframe
watch(() => media.ytStatus.isPlaying, (playing) => {
  ytCmd(playing ? 'playVideo' : 'pauseVideo')
  _ytSyncPos = media.ytStatus.currentTime
  _ytSyncAt  = Date.now()
})

// Correction de dérive toutes les 800 ms (chaque tick extension)
// On ne seekTo que si la dérive dépasse 2,5 s et qu'il s'est écoulé > 4 s depuis le dernier seek
watch(() => media.ytStatus.currentTime, (t) => {
  const now = Date.now()
  if (!_ytSyncAt) {
    // Premier signal reçu : sync immédiate
    ytCmd('seekTo', t, true)
    _ytSyncPos = t; _ytSyncAt = now; _ytLastSeek = now
    return
  }
  const estimated = _ytSyncPos + (now - _ytSyncAt) / 1000
  const drift     = Math.abs(estimated - t)
  if (drift > 2.5 && now - _ytLastSeek > 4000) {
    ytCmd('seekTo', t, true)
    _ytLastSeek = now
  }
  _ytSyncPos = t; _ytSyncAt = now
})

// ── YTM progression ──────────────────────────────────────
const progressPct = computed(() => {
  if (!media.state.duration) return 0
  return Math.min(100, (media.state.progress / media.state.duration) * 100)
})
function onSeekClick(e: MouseEvent) {
  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
  media.seek(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) * media.state.duration)
}
function onVolumeClick(e: MouseEvent) {
  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
  media.setVolume(Math.round(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) * 100))
}

// ── YouTube progression + contrôles ──────────────────────
const ytProgressPct = computed(() => {
  if (!media.ytStatus.duration) return 0
  return Math.min(100, (media.ytStatus.currentTime / media.ytStatus.duration) * 100)
})

// Play/pause : commande immédiate sur l'iframe + relai via extension
function ytTogglePlay() {
  const willPlay = !media.ytStatus.isPlaying
  media.yt.togglePlay()
  ytCmd(willPlay ? 'playVideo' : 'pauseVideo')
}

// Seek ±delta : commande immédiate sur les deux
function ytSeekBy(delta: number) {
  const t = Math.max(0, media.ytStatus.currentTime + delta)
  media.yt.seek(t)
  ytCmd('seekTo', t, true)
  _ytSyncPos = t; _ytSyncAt = Date.now(); _ytLastSeek = Date.now()
}

function onYtSeekClick(e: MouseEvent) {
  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
  const t = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) * media.ytStatus.duration
  media.yt.seek(t)
  ytCmd('seekTo', t, true)
  _ytSyncPos = t; _ytSyncAt = Date.now(); _ytLastSeek = Date.now()
}

// hover sur seekbar (pour le thumb)
const ytSeekHover = ref(false)
function onYtSeekHover() { ytSeekHover.value = true }

function fmtTime(s: number): string {
  const m = Math.floor(s / 60)
  return `${m}:${Math.floor(s % 60).toString().padStart(2, '0')}`
}

async function openUrl(url: string) {
  try { await fetch('/api/open-url', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url }) }) } catch {}
}
async function openAsApp(url: string) {
  try { await fetch('/api/open-url', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url, mode: 'app' }) }) } catch {}
}
</script>

<style scoped>
.media-root {
  width: 100%; height: 100%;
  display: flex; flex-direction: column;
  overflow: hidden; position: relative;
  border-radius: var(--radius);
  box-shadow: 0 4px 20px rgba(0,0,0,.55), inset 0 1px 0 rgba(255,255,255,.05);
}

/* ── Icône fond ── */
.bg-icon {
  position: absolute; bottom: 4px; right: -14px;
  width: 175px !important; height: 175px !important;
  opacity: .06; color: rgba(255,255,255,1);
  pointer-events: none; z-index: 0; stroke-width: 1.1;
}

/* ══ TABS — edge-to-edge, ligne indicatrice ══════════════ */
.tab-bar {
  display: flex;
  flex-shrink: 0;
  z-index: 3;
  background: rgba(0,0,0,.38);
  border-bottom: 1px solid rgba(255,255,255,.06);
}

.tab-btn {
  flex: 1;
  display: flex; align-items: center; justify-content: center;
  gap: 5px;
  padding: .48rem .4rem;
  background: transparent;
  border: none;
  border-right: 1px solid rgba(255,255,255,.06);
  color: rgba(255,255,255,.28);
  font-size: .72rem; font-weight: 600;
  cursor: pointer;
  transition: color .18s, background .18s;
  white-space: nowrap;
}
.tab-btn:last-of-type { border-right: none; }
.tab-btn:first-child  { border-radius: calc(var(--radius) - 1px) 0 0 0; }

.tab-expand-btn {
  width: 34px; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
  background: transparent; border: none;
  border-left: 1px solid rgba(255,255,255,.06);
  border-radius: 0 calc(var(--radius) - 1px) 0 0;
  color: rgba(255,255,255,.22);
  cursor: pointer; transition: color .18s, background .18s;
}
.tab-expand-btn:hover { color: rgba(255,255,255,.7); background: rgba(255,255,255,.06); }

.tab-btn:hover {
  background: rgba(var(--media-rgb), .08);
  color: rgba(255,255,255,.55);
}

.tab-btn.active {
  background: rgba(var(--media-rgb), .13);
  color: rgb(var(--media-rgb));
  box-shadow: inset 0 2px 0 rgb(var(--media-rgb));
}

/* ══ BODY ═════════════════════════════════════════════════ */
.media-body {
  flex: 1; min-height: 0; overflow: hidden;
  border-radius: 0 0 calc(var(--radius) - 1px) calc(var(--radius) - 1px);
  position: relative; z-index: 1;
}
.ytm-panel, .chrome-panel {
  width: 100%; height: 100%;
  position: absolute; top: 0; left: 0;
  display: flex; flex-direction: column;
}

/* ── YTM ── */
.ytm-panel { background-size: cover; background-position: center; }
.ytm-bg-fallback {
  position: absolute; inset: 0;
  background: radial-gradient(ellipse at 35% 25%, rgba(var(--media-rgb),.09) 0%, transparent 65%);
}
.ytm-scrim {
  position: absolute; inset: 0;
  background: linear-gradient(to bottom, rgba(0,0,0,.08) 0%, rgba(0,0,0,.45) 40%, rgba(0,0,0,.9) 100%);
}

/* Non connecté */
.not-connected {
  flex: 1; display: flex; flex-direction: column;
  align-items: center; justify-content: center; gap: .7rem;
  padding: 1rem; position: relative; z-index: 2;
}
.nc-icon-box {
  width: 78px; height: 78px; border-radius: 20px;
  display: flex; align-items: center; justify-content: center;
  background: rgba(var(--media-rgb),.12); border: 1px solid rgba(var(--media-rgb),.25);
  color: rgb(var(--media-rgb));
}
.nc-title { font-size: .95rem; font-weight: 700; color: rgba(255,255,255,.8); }
.nc-desc  { font-size: .75rem; color: rgba(255,255,255,.35); text-align: center; }
.nc-open-btn {
  margin-top: .3rem; padding: .45rem 1.2rem;
  background: rgba(var(--media-rgb),.18); border: 1px solid rgba(var(--media-rgb),.35);
  border-radius: 20px; color: rgb(var(--media-rgb));
  font-size: .78rem; font-weight: 600; cursor: pointer; transition: all .18s;
}
.nc-open-btn:hover { background: rgba(var(--media-rgb),.3); box-shadow: 0 0 12px rgba(var(--media-rgb),.2); }

/* YTM connecté */
.ytm-content {
  position: absolute; inset: 0;
  display: flex; flex-direction: column;
  align-items: center; justify-content: flex-end;
  padding: .7rem .9rem .85rem; gap: .5rem; z-index: 2;
}
.ytm-topbar {
  position: absolute; top: .65rem; left: .7rem; right: .7rem;
  display: flex; align-items: center; justify-content: space-between;
}
.ytm-badge {
  display: flex; align-items: center; gap: 4px;
  padding: .18rem .55rem;
  background: rgba(0,0,0,.45); border: 1px solid rgba(255,255,255,.1);
  border-radius: 20px; font-size: .62rem; color: rgba(255,255,255,.35);
}
.ytm-badge.connected { color: rgba(255,255,255,.6); }
.status-dot {
  width: 5px; height: 5px; border-radius: 50%;
  background: rgba(255,255,255,.2); flex-shrink: 0;
}
.ytm-badge.connected .status-dot {
  background: rgb(var(--media-rgb));
  box-shadow: 0 0 6px rgba(var(--media-rgb),.7);
}
.like-btn {
  background: rgba(0,0,0,.35); border: 1px solid rgba(255,255,255,.12);
  border-radius: 50%; width: 34px; height: 34px;
  display: flex; align-items: center; justify-content: center;
  color: rgba(255,255,255,.4); cursor: pointer; transition: all .18s;
}
.like-btn:hover { color: rgba(255,255,255,.75); }
.like-btn.liked { color: #f87171; border-color: rgba(248,113,113,.45); background: rgba(248,113,113,.12); }

.ytm-info { display: flex; flex-direction: column; align-items: center; gap: 3px; width: 100%; z-index: 1; }
.ytm-title {
  font-size: 1.08rem; font-weight: 700; color: #fff;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  width: 100%; text-align: center; text-shadow: 0 1px 8px rgba(0,0,0,.8);
}
.ytm-artist {
  font-size: .85rem; color: rgba(255,255,255,.65);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  width: 100%; text-align: center;
}

.ytm-controls {
  display: flex; align-items: center; justify-content: center;
  gap: 1.6rem; z-index: 1; width: 100%;
}
.ctrl-btn {
  background: rgba(255,255,255,.1); border: 1px solid rgba(255,255,255,.16);
  border-radius: 50%; display: flex; align-items: center; justify-content: center;
  color: rgba(255,255,255,.82); cursor: pointer; transition: all .18s;
}
.ctrl-btn:hover { background: rgba(255,255,255,.2); color: #fff; }
.ctrl-btn.prev-next { width: 48px; height: 48px; }
.ctrl-btn.play {
  width: 66px; height: 66px;
  background: rgba(var(--media-rgb),.22); border-color: rgba(var(--media-rgb),.45);
  color: rgb(var(--media-rgb));
}
.ctrl-btn.play:hover { background: rgba(var(--media-rgb),.38); box-shadow: 0 0 22px rgba(var(--media-rgb),.28); }

/* ══ SLIDERS ══════════════════════════════════════════════ */
.prog-row, .vol-row {
  display: flex; align-items: center; gap: .55rem;
  width: 100%; z-index: 1;
}
.vol-row { opacity: .75; transition: opacity .2s; }
.vol-row:hover { opacity: 1; }
.time-lbl {
  font-size: .68rem; color: rgba(255,255,255,.5);
  font-variant-numeric: tabular-nums; flex-shrink: 0; min-width: 2.4rem;
}
.time-lbl.right { text-align: right; }
.vol-ico   { color: rgba(255,255,255,.4); flex-shrink: 0; }
.vol-label { font-size: .65rem; color: rgba(255,255,255,.4); flex-shrink: 0; min-width: 2.2rem; text-align: right; }

.slider-track {
  flex: 1; height: 6px; border-radius: 6px;
  background: rgba(255,255,255,.14);
  position: relative; cursor: pointer; transition: height .15s;
}
.slider-track:hover { height: 8px; }
.slider-fill {
  position: absolute; left: 0; top: 0; bottom: 0;
  background: rgb(var(--media-rgb)); border-radius: 6px;
  transition: width .3s linear;
}
.vol-fill { background: rgba(255,255,255,.55); }
.slider-thumb {
  position: absolute; top: 50%; transform: translate(-50%,-50%);
  width: 16px; height: 16px; border-radius: 50%;
  background: #fff; box-shadow: 0 0 6px rgba(0,0,0,.5);
  transition: left .3s linear; pointer-events: none;
}
.vol-thumb { width: 14px; height: 14px; background: rgba(255,255,255,.9); }

/* ══ YouTube overlay controls ══════════════════════════════ */
.yt-overlay {
  position: absolute; bottom: 0; left: 0; right: 0; z-index: 8;
  display: flex; flex-direction: column; gap: .55rem;
  padding: .6rem .75rem .75rem;
  background: linear-gradient(
    to top,
    rgba(0,0,0,.92) 0%,
    rgba(0,0,0,.72) 55%,
    transparent 100%
  );
}

/* Bouton force sync */
.yt-sync-btn {
  background: rgba(0,0,0,.35);
  border: 1px solid rgba(255,255,255,.14);
  border-radius: 8px;
  width: 30px; height: 30px;
  display: flex; align-items: center; justify-content: center;
  color: rgba(255,255,255,.4);
  cursor: pointer; transition: all .18s;
}
.yt-sync-btn:hover { color: rgba(255,255,255,.85); background: rgba(0,0,0,.55); }
.yt-sync-btn.syncing {
  color: var(--emerald);
  border-color: rgba(15,212,107,.38);
}
@keyframes spin-once { to { transform: rotate(360deg); } }
.yt-sync-btn.syncing svg { animation: spin-once .6s ease-in-out; }

/* Transition titre */
.yt-meta-fade-enter-active { transition: opacity .25s ease, transform .25s ease; }
.yt-meta-fade-leave-active { transition: opacity .18s ease, transform .18s ease; }
.yt-meta-fade-enter-from   { opacity: 0; transform: translateY(4px); }
.yt-meta-fade-leave-to     { opacity: 0; transform: translateY(-3px); }

/* Titre + chaîne */
.yt-meta {
  display: flex; flex-direction: column; gap: 1px;
}
.yt-meta-title {
  font-size: .82rem; font-weight: 700; color: rgba(255,255,255,.92);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  line-height: 1.2;
}
.yt-meta-channel {
  font-size: .68rem; color: rgba(255,255,255,.42);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}

/* Seekbar */
.yt-seekbar {
  display: flex; flex-direction: column; gap: 3px;
  cursor: pointer;
}
.yt-seekbar-track {
  position: relative;
  height: 4px; border-radius: 4px;
  background: rgba(255,255,255,.18);
  transition: height .15s;
}
.yt-seekbar:hover .yt-seekbar-track { height: 6px; }
.yt-seekbar-fill {
  position: absolute; left: 0; top: 0; bottom: 0;
  background: rgb(var(--media-rgb));
  border-radius: 4px;
  transition: width .3s linear;
  box-shadow: 0 0 8px rgba(var(--media-rgb), .5);
}
.yt-seekbar-thumb {
  position: absolute; top: 50%; transform: translate(-50%, -50%);
  width: 12px; height: 12px; border-radius: 50%;
  background: #fff;
  box-shadow: 0 0 6px rgba(0,0,0,.6);
  opacity: 0; transition: opacity .15s, left .3s linear;
  pointer-events: none;
}
.yt-seekbar:hover .yt-seekbar-thumb { opacity: 1; }
.yt-time-row {
  display: flex; justify-content: space-between;
  font-size: .62rem; color: rgba(255,255,255,.38);
  font-variant-numeric: tabular-nums;
}

/* Contrôles */
.yt-controls {
  display: flex; align-items: center; justify-content: center;
  gap: 1rem;
}
.yt-btn {
  display: flex; align-items: center; justify-content: center;
  background: rgba(255,255,255,.1);
  border: 1px solid rgba(255,255,255,.14);
  border-radius: 50%;
  color: rgba(255,255,255,.8);
  cursor: pointer;
  transition: all .18s;
  position: relative;
  flex-shrink: 0;
}
.yt-btn.skip {
  width: 42px; height: 42px;
}
.yt-btn.skip:hover {
  background: rgba(255,255,255,.18);
  color: #fff;
}
.yt-btn.play-btn {
  width: 58px; height: 58px;
  background: rgba(var(--media-rgb), .2);
  border-color: rgba(var(--media-rgb), .45);
  color: rgb(var(--media-rgb));
  box-shadow: 0 0 18px rgba(var(--media-rgb), .18);
}
.yt-btn.play-btn:hover {
  background: rgba(var(--media-rgb), .35);
  box-shadow: 0 0 28px rgba(var(--media-rgb), .35);
  transform: scale(1.05);
}
.yt-btn:active { transform: scale(.93); }
.yt-btn.play-btn:active { transform: scale(.95); }

/* Label "+10 / -10" sur les boutons skip */
.skip-label {
  position: absolute;
  bottom: 5px;
  font-size: .45rem; font-weight: 700;
  color: rgba(255,255,255,.55);
  letter-spacing: .02em;
  pointer-events: none;
}

/* ══ VIDEO PANELS (YouTube / Twitch) ══════════════════════ */
.chrome-panel { overflow: hidden; }

.video-panel {
  width: 100%; height: 100%;
  position: relative; overflow: hidden;
  background: #000; cursor: pointer;
}
.video-iframe {
  position: absolute; inset: 0;
  width: 100%; height: 100%; border: none;
}
.video-placeholder {
  position: absolute; inset: 0;
  display: flex; flex-direction: column;
  align-items: center; justify-content: center;
  gap: .6rem; color: rgba(255,255,255,.25); font-size: .8rem;
}

/* Badge reconnexion */
.reconnect-pill {
  position: absolute; top: .6rem; left: 50%; transform: translateX(-50%);
  background: rgba(0,0,0,.6); border: 1px solid rgba(255,255,255,.15);
  border-radius: 20px; padding: .2rem .7rem;
  font-size: .65rem; color: rgba(255,255,255,.5);
  z-index: 10; pointer-events: none;
}

/* Top badge */
.vid-topbar {
  position: absolute; top: 0; left: 0; right: 0; z-index: 8;
  display: flex; align-items: center; justify-content: space-between;
  padding: .5rem .65rem .3rem;
  background: linear-gradient(to bottom, rgba(0,0,0,.7) 0%, transparent 100%);
  pointer-events: none;
}
.vid-topbar > * { pointer-events: all; }

/* Bottom : progression + volume */
.vid-bottom {
  position: absolute; bottom: 0; left: 0; right: 0; z-index: 8;
  display: flex; flex-direction: column; gap: .35rem;
  padding: .5rem .7rem .6rem;
  background: linear-gradient(to top, rgba(0,0,0,.88) 0%, rgba(0,0,0,.6) 55%, transparent 100%);
  opacity: 0; transition: opacity .25s;
  pointer-events: none;
}
.vid-bottom.always-visible,
.video-panel:hover .vid-bottom { opacity: 1; pointer-events: all; }

/* Icon buttons */
.icon-btn {
  background: rgba(0,0,0,.35); border: 1px solid rgba(255,255,255,.15);
  border-radius: 8px; width: 30px; height: 30px;
  display: flex; align-items: center; justify-content: center;
  color: rgba(255,255,255,.6); cursor: pointer; transition: all .18s;
}
.icon-btn:hover { color: rgba(255,255,255,.9); background: rgba(0,0,0,.55); }
.icon-btn.active { color: rgb(var(--media-rgb)); background: rgba(var(--media-rgb),.2); border-color: rgba(var(--media-rgb),.35); }
.icon-btn.sm { width: 26px; height: 26px; }

/* Live badge */
.live-badge {
  display: flex; align-items: center; gap: 4px;
  padding: .18rem .5rem;
  background: rgba(145,70,255,.3); border: 1px solid rgba(145,70,255,.5);
  border-radius: 20px; font-size: .62rem; font-weight: 700;
  color: rgb(200,160,255);
  text-transform: uppercase; letter-spacing: .07em;
}
</style>
