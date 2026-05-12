<template>
  <div class="media-page">

    <!-- ═══════════════════════════════════════
         BARRE PLATEFORME
    ═══════════════════════════════════════ -->
    <div class="platform-bar">
      <button
        v-for="tab in TABS" :key="tab.id"
        class="ptab" :class="{ 'ptab-active': activePlatform === tab.id }"
        :style="{ '--tab-rgb': tab.rgb }"
        @click="switchPlatform(tab.id)"
      >
        <span class="ptab-dot" :class="connectionClass(tab.id)" />
        <span class="ptab-label">{{ tab.label }}</span>
      </button>
    </div>

    <!-- ═══════════════════════════════════════
         BODY : Now Playing | Browse
    ═══════════════════════════════════════ -->
    <div class="media-body">

      <!-- ─────────────────────────────────
           Panneau Now Playing
      ───────────────────────────────── -->
      <div class="np-panel" :style="{ '--pr': platformRgb }">
        <div class="np-aurora" />

        <!-- ══ YTM ══ -->
        <template v-if="activePlatform === 'ytm'">
          <div class="np-artwork-wrap">
            <div class="np-art-glow" />
            <div class="np-art-frame">
              <img v-if="media.state.artwork" :src="media.state.artwork" class="np-art-img" />
              <div v-else class="np-art-empty"><Music :size="52" /></div>
            </div>
          </div>

          <div class="np-meta">
            <div class="np-title">{{ media.state.title || '—' }}</div>
            <div class="np-artist">{{ media.state.artist }}</div>
            <div v-if="media.state.album" class="np-album">{{ media.state.album }}</div>
          </div>

          <div class="np-seek-section">
            <div class="np-seekbar" @click="onYtmSeek">
              <div class="np-seek-fill" :style="{ width: ytmPct + '%' }" />
              <div class="np-seek-dot"  :style="{ left:  ytmPct + '%' }" />
            </div>
            <div class="np-times">
              <span>{{ fmtTime(media.state.progress) }}</span>
              <span>{{ fmtTime(media.state.duration) }}</span>
            </div>
          </div>

          <div class="np-controls">
            <button class="np-btn" @click="media.previousTrack()"><SkipBack :size="19" /></button>
            <button class="np-btn np-play-btn" @click="media.togglePlay()">
              <Pause v-if="media.state.isPlaying" :size="26" />
              <Play  v-else :size="26" />
            </button>
            <button class="np-btn" @click="media.nextTrack()"><SkipForward :size="19" /></button>
          </div>

          <div class="np-volume">
            <Volume1 :size="12" class="vol-ico" />
            <input type="range" min="0" max="100" :value="media.state.volume"
              @input="e => media.setVolume(+(e.target as HTMLInputElement).value)"
              class="vol-slider" />
            <Volume2 :size="12" class="vol-ico" />
            <span class="vol-val">{{ media.state.volume }}</span>
          </div>
        </template>

        <!-- ══ YouTube ══ -->
        <template v-else-if="activePlatform === 'youtube'">
          <div class="np-platform-ico">
            <Tv :size="40" style="color:rgb(var(--rose-rgb))" />
          </div>

          <div class="np-meta">
            <div class="np-title">{{ media.ytStatus.title || 'Aucune vidéo' }}</div>
            <div class="np-artist">{{ media.ytStatus.channel }}</div>
          </div>

          <div class="np-yt-time">
            {{ fmtTime(media.ytStatus.currentTime) }} / {{ fmtTime(media.ytStatus.duration) }}
          </div>

          <div class="np-controls">
            <button class="np-btn" @click="media.yt.seekBy(-10)">
              <SkipBack :size="19" /><span class="skip-lbl">10s</span>
            </button>
            <button class="np-btn np-play-btn" @click="media.yt.togglePlay()">
              <Pause v-if="media.ytStatus.isPlaying" :size="26" />
              <Play  v-else :size="26" />
            </button>
            <button class="np-btn" @click="media.yt.seekBy(10)">
              <SkipForward :size="19" /><span class="skip-lbl">10s</span>
            </button>
          </div>

          <div class="np-volume">
            <button class="np-mute-btn" @click="media.yt.toggleMute()">
              <VolumeX v-if="media.ytStatus.muted" :size="13" />
              <Volume1 v-else :size="13" />
            </button>
            <input type="range" min="0" max="100" :value="media.ytStatus.volume"
              @input="e => media.yt.setVolume(+(e.target as HTMLInputElement).value)"
              class="vol-slider" />
            <span class="vol-val">{{ media.ytStatus.volume }}</span>
          </div>

          <p class="np-hint">Le lecteur est dans l'onglet Chrome</p>
        </template>

        <!-- ══ Twitch ══ -->
        <template v-else>
          <div class="np-platform-ico">
            <Tv :size="40" style="color:rgb(var(--violet-rgb))" />
          </div>

          <div class="np-meta">
            <div class="np-title">{{ media.twitchStatus.channel || 'Twitch' }}</div>
            <div class="np-artist">{{ media.twitchStatus.title }}</div>
            <div v-if="media.twitchStatus.game" class="np-album">{{ media.twitchStatus.game }}</div>
          </div>

          <div v-if="media.twitchStatus.viewers" class="np-viewers">
            <Eye :size="12" />
            <span>{{ Number(media.twitchStatus.viewers).toLocaleString() }} spectateurs</span>
          </div>

          <div class="np-controls">
            <button class="np-btn np-play-btn" @click="media.tw.togglePlay()">
              <Pause v-if="media.twitchStatus.isPlaying" :size="26" />
              <Play  v-else :size="26" />
            </button>
          </div>

          <div class="np-volume">
            <button class="np-mute-btn" @click="media.tw.toggleMute()">
              <VolumeX v-if="media.twitchStatus.muted" :size="13" />
              <Volume1 v-else :size="13" />
            </button>
            <input type="range" min="0" max="100" :value="media.twitchStatus.volume"
              @input="e => media.tw.setVolume(+(e.target as HTMLInputElement).value)"
              class="vol-slider" />
            <span class="vol-val">{{ media.twitchStatus.volume }}</span>
          </div>
        </template>
      </div>

      <!-- ─────────────────────────────────
           Panneau Browse
      ───────────────────────────────── -->
      <div class="browse-panel">

        <!-- ══ YTM ══ -->
        <template v-if="activePlatform === 'ytm'">
          <div class="browse-nav">
            <button v-for="sec in YTM_SECTIONS" :key="sec.path"
              class="bnav-btn" :class="{ 'bnav-active': media.ytmPageType === sec.pageType }"
              @click="ytmNavigate(sec.path)">
              <component :is="sec.icon" :size="13" />
              {{ sec.label }}
            </button>
          </div>

          <div v-if="ytmLoading" class="browse-empty">
            <Library :size="30" class="empty-ico" style="animation:spin 1s linear infinite" />
            <span>Chargement…</span>
          </div>

          <div class="browse-list" v-else-if="media.ytmItems.length">
            <button v-for="item in media.ytmItems" :key="item.id"
              class="bitem" style="user-select:none"
              @pointerdown="lpStart(() => ytmLongPress(item))"
              @pointerup="lpEnd()" @pointercancel="lpEnd()"
              @click="lpClick($event, () => ytmPlay(item))">
              <div class="bitem-thumb">
                <img v-if="item.thumbnail" :src="item.thumbnail" />
                <User  v-else-if="item.type === 'artist'" :size="15" class="bitem-ico" />
                <Music v-else :size="15" class="bitem-ico" />
              </div>
              <div class="bitem-info">
                <div class="bitem-title">{{ item.title }}</div>
                <div class="bitem-sub">{{ item.subtitle }}</div>
              </div>
              <span class="bitem-badge">{{ typeLabel(item.type) }}</span>
            </button>
          </div>

          <div v-else class="browse-empty">
            <template v-if="!media.state.connected">
              <Music :size="32" class="empty-ico" />
              <span>YouTube Music n'est pas ouvert</span>
              <button class="launch-btn" @click="launch('https://music.youtube.com', true)">
                <ExternalLink :size="13" /> Lancer YouTube Music
              </button>
            </template>
            <template v-else>
              <Library :size="32" class="empty-ico" />
              <span>Navigue vers une section<br>pour voir le contenu</span>
            </template>
          </div>
        </template>

        <!-- ══ YouTube ══ -->
        <template v-else-if="activePlatform === 'youtube'">
          <div class="browse-nav">
            <button v-for="sec in YT_SECTIONS" :key="sec.path"
              class="bnav-btn" :class="{ 'bnav-active': media.ytPageType === sec.pageType }"
              @click="ytNavigate(sec.path)">
              <component :is="sec.icon" :size="13" />
              {{ sec.label }}
            </button>
          </div>

          <div class="browse-list" v-if="media.ytItems.length">
            <button v-for="item in media.ytItems" :key="item.id"
              class="bitem" @click="ytPlay(item)">
              <div class="bitem-thumb bitem-thumb-wide">
                <img v-if="item.thumbnail" :src="item.thumbnail" />
                <Tv v-else :size="15" class="bitem-ico" />
              </div>
              <div class="bitem-info">
                <div class="bitem-title">{{ item.title }}</div>
                <div class="bitem-sub">{{ item.subtitle }}</div>
              </div>
            </button>
          </div>

          <div v-else class="browse-empty">
            <template v-if="!media.ytStatus.connected">
              <Tv :size="32" class="empty-ico" />
              <span>YouTube n'est pas ouvert</span>
              <button class="launch-btn" @click="launch('https://www.youtube.com')">
                <ExternalLink :size="13" /> Lancer YouTube
              </button>
            </template>
            <template v-else>
              <Tv :size="32" class="empty-ico" />
              <span>Navigue vers une section<br>pour voir les vidéos</span>
            </template>
          </div>
        </template>

        <!-- ══ Twitch ══ -->
        <template v-else>
          <div class="browse-nav">
            <button class="bnav-btn bnav-active"><Tv :size="13" /> Live suivi</button>
          </div>

          <div class="browse-list" v-if="media.twItems.length">
            <button v-for="item in media.twItems" :key="item.id"
              class="bitem" @click="twPlay(item)">
              <div class="bitem-thumb">
                <img v-if="item.thumbnail" :src="item.thumbnail" />
                <Tv v-else :size="15" class="bitem-ico" />
              </div>
              <div class="bitem-info">
                <div class="bitem-title">{{ item.title }}</div>
                <div class="bitem-sub">{{ item.subtitle }}</div>
              </div>
              <span v-if="item.isLive" class="live-dot" />
            </button>
          </div>

          <div v-else class="browse-empty">
            <template v-if="!media.twitchStatus.connected">
              <Tv :size="32" class="empty-ico" />
              <span>Twitch n'est pas ouvert</span>
              <button class="launch-btn" @click="launch('https://www.twitch.tv')">
                <ExternalLink :size="13" /> Lancer Twitch
              </button>
            </template>
            <template v-else>
              <Tv :size="32" class="empty-ico" />
              <span>Ouvre Twitch.tv dans Chrome<br>pour voir tes chaînes en live</span>
            </template>
          </div>
        </template>

      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import {
  Music, SkipBack, SkipForward, Play, Pause,
  Volume1, Volume2, VolumeX, Tv, Eye,
  List, Sparkles, Home, Rss, Library, ExternalLink, User,
} from 'lucide-vue-next'
import type { Component } from 'vue'
import { useMediaStore } from '@/stores/media'

const media = useMediaStore()
onMounted(() => { media.startPolling(); media.fetchItems('ytm'); media.fetchItems('youtube'); media.fetchItems('twitch') })
onUnmounted(() => media.stopPolling())

type Platform = 'ytm' | 'youtube' | 'twitch'
const activePlatform = ref<Platform>('ytm')

const TABS: { id: Platform; label: string; rgb: string }[] = [
  { id: 'ytm',     label: 'YT Music', rgb: '15,212,107'  },
  { id: 'youtube', label: 'YouTube',  rgb: '244,63,94'   },
  { id: 'twitch',  label: 'Twitch',   rgb: '139,92,246'  },
]

const platformRgb = computed(() => TABS.find(t => t.id === activePlatform.value)?.rgb ?? '15,212,107')

const YTM_SECTIONS: { path: string; pageType: string; label: string; icon: Component }[] = [
  { path: '/',                    pageType: 'home',         label: 'Accueil',      icon: Home    },
  { path: '/library',             pageType: 'library',      label: 'Bibliothèque', icon: Library },
  { path: '/library/playlists',   pageType: 'playlists',    label: 'Playlists',    icon: List    },
  { path: '/new_releases/albums', pageType: 'new_releases', label: 'Nouveautés',   icon: Sparkles},
]

const YT_SECTIONS: { path: string; pageType: string; label: string; icon: Component }[] = [
  { path: 'https://www.youtube.com/',                   pageType: 'home',          label: 'Accueil',     icon: Home },
  { path: 'https://www.youtube.com/feed/subscriptions', pageType: 'subscriptions', label: 'Abonnements', icon: Rss  },
]

function switchPlatform(p: Platform) {
  activePlatform.value = p
  media.fetchItems(p)
}

function connectionClass(p: Platform) {
  if (p === 'ytm')     return media.state.connected ? 'dot-ok' : 'dot-off'
  if (p === 'youtube') return media.ytStatus.connected ? 'dot-ok' : 'dot-off'
  return media.twitchStatus.connected ? 'dot-ok' : 'dot-off'
}

// ── Long press ──
interface PageItem { id: string; type: string; title: string }
const _lp = { timer: null as ReturnType<typeof setTimeout> | null, blocked: false }
function lpStart(fn: () => void) {
  _lp.blocked = false
  _lp.timer = setTimeout(() => { _lp.blocked = true; fn() }, 600)
}
function lpEnd() {
  if (_lp.timer) { clearTimeout(_lp.timer); _lp.timer = null }
}
function lpClick(e: Event, fn: () => void) {
  if (_lp.blocked) { _lp.blocked = false; return }
  fn()
}

const ytmLoading = ref(false)

const ytmPct = computed(() => {
  const d = media.state.duration
  return d > 0 ? Math.min(100, (media.state.progress / d) * 100) : 0
})
function onYtmSeek(e: MouseEvent) {
  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
  media.seek((e.clientX - rect.left) / rect.width * media.state.duration)
}

async function ytmNavigate(path: string, delayMs = 2500) {
  ytmLoading.value = true
  await media.nav.ytmGo(path)
  setTimeout(async () => {
    await media.fetchItems('ytm')
    ytmLoading.value = false
    if (!media.ytmItems.length) setTimeout(() => media.fetchItems('ytm'), 2000)
  }, delayMs)
}

function ytmPlay(item: PageItem) {
  if (item.type === 'track')         media.nav.ytmTrack(item.id)
  else if (item.type === 'artist')   ytmNavigate('/channel/' + item.id, 4500)
  else if (item.type === 'album')    ytmNavigate('/browse/' + item.id)
  else if (item.type === 'playlist') ytmNavigate('/playlist?list=' + item.id)
}

function ytmLongPress(item: PageItem) {
  if (item.type === 'playlist')             media.nav.ytmPlaylist(item.id)
  else if (item.type === 'track')           media.nav.ytmTrack(item.id)
  else if (item.type === 'album' && item.id)  media.nav.ytmAlbum(item.id)
  else if (item.type === 'artist' && item.id) media.nav.ytmArtist(item.id)
}

async function ytNavigate(path: string) {
  await media.nav.ytGo(path)
  setTimeout(async () => {
    await media.fetchItems('youtube')
    if (!media.ytItems.length) setTimeout(() => media.fetchItems('youtube'), 2000)
  }, 2500)
}
function ytPlay(item: { id: string }) { media.nav.ytVideo(item.id) }
function twPlay(item: { id: string }) { media.nav.twChannel(item.id) }

function typeLabel(t: string) {
  const map: Record<string, string> = { playlist: 'PL', album: 'AL', artist: 'AR', track: '♪', podcast: 'POD', channel: 'CH', video: 'VID' }
  return map[t] ?? ''
}

function fmtTime(s: number) {
  const m = Math.floor(s / 60), sec = Math.floor(s % 60)
  return `${m}:${String(sec).padStart(2, '0')}`
}

async function launch(url: string, appMode = false) {
  await fetch('/api/open-url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url, mode: appMode ? 'app' : undefined }),
  })
}
</script>

<style scoped>
/* ══════════════════════════════════════════════
   PAGE
   ══════════════════════════════════════════════ */
.media-page {
  height: 100%;
  display: flex; flex-direction: column;
  gap: 7px; padding: 8px;
  overflow: hidden; box-sizing: border-box;
}

/* ══════════════════════════════════════════════
   BARRE PLATEFORME
   ══════════════════════════════════════════════ */
.platform-bar {
  flex-shrink: 0;
  display: flex; gap: 7px;
}

.ptab {
  flex: 1; display: flex; align-items: center; justify-content: center; gap: .5rem;
  padding: .5rem .6rem;
  background: rgba(255,255,255,.04);
  border: 1px solid rgba(255,255,255,.08);
  border-radius: 12px;
  color: var(--muted); font-size: .82rem; font-weight: 600;
  cursor: pointer; transition: all .18s; position: relative;
  overflow: hidden;
}
.ptab::after {
  content: '';
  position: absolute; bottom: 0; left: 15%; right: 15%; height: 2px;
  background: linear-gradient(90deg, transparent, rgb(var(--tab-rgb)), transparent);
  opacity: 0; transition: opacity .2s;
}
.ptab-active {
  background: rgba(var(--tab-rgb), .1);
  border-color: rgba(var(--tab-rgb), .25);
  color: rgb(var(--tab-rgb));
  box-shadow: 0 4px 18px rgba(var(--tab-rgb), .12), inset 0 1px 0 rgba(255,255,255,.06);
}
.ptab-active::after { opacity: 1; }
.ptab:hover:not(.ptab-active) { background: rgba(255,255,255,.07); color: var(--ink); }

.ptab-dot {
  width: 6px; height: 6px; border-radius: 50%; flex-shrink: 0;
}
.dot-ok  { background: var(--emerald); box-shadow: 0 0 5px rgba(15,212,107,.7); }
.dot-off { background: var(--faint); }

.ptab-label { font-weight: 700; }

/* ══════════════════════════════════════════════
   BODY
   ══════════════════════════════════════════════ */
.media-body {
  flex: 1; min-height: 0;
  display: flex; gap: 7px;
}

/* ══════════════════════════════════════════════
   NOW PLAYING PANEL
   ══════════════════════════════════════════════ */
.np-panel {
  width: 268px; flex-shrink: 0;
  display: flex; flex-direction: column; align-items: center;
  gap: .9rem;
  padding: 1rem .9rem .9rem;
  border-radius: 16px;
  background:
    linear-gradient(180deg, rgba(var(--pr),.08) 0%, rgba(4,6,14,.7) 55%),
    rgba(6,8,17,.65);
  border: 1px solid rgba(var(--pr),.2);
  box-shadow: 0 8px 36px rgba(0,0,0,.55), inset 0 1px 0 rgba(255,255,255,.06);
  overflow: hidden; position: relative;
}

.np-aurora {
  position: absolute;
  top: 0; left: 10%; right: 10%; height: 1px;
  background: linear-gradient(90deg, transparent, rgb(var(--pr)), transparent);
  pointer-events: none;
}

/* Artwork YTM */
.np-artwork-wrap {
  position: relative; flex-shrink: 0;
  margin-top: .2rem;
}
.np-art-glow {
  position: absolute; inset: -12px;
  background: radial-gradient(ellipse at center, rgba(var(--pr),.28) 0%, transparent 70%);
  pointer-events: none;
}
.np-art-frame {
  width: 168px; height: 168px;
  border-radius: 14px; overflow: hidden;
  border: 1px solid rgba(var(--pr),.25);
  box-shadow: 0 8px 32px rgba(0,0,0,.65), 0 0 0 1px rgba(255,255,255,.06);
  position: relative; z-index: 1;
}
.np-art-img {
  width: 100%; height: 100%; object-fit: cover;
}
.np-art-empty {
  width: 100%; height: 100%;
  display: flex; align-items: center; justify-content: center;
  background: rgba(255,255,255,.04);
  color: rgba(var(--pr),.4);
}

/* Platform icon (YouTube / Twitch) */
.np-platform-ico {
  width: 80px; height: 80px;
  border-radius: 20px;
  background: rgba(var(--pr),.08);
  border: 1px solid rgba(var(--pr),.2);
  display: flex; align-items: center; justify-content: center;
  margin-top: .5rem;
  flex-shrink: 0;
}

/* Meta */
.np-meta {
  width: 100%; text-align: center;
}
.np-title {
  font-size: .98rem; font-weight: 800; color: var(--ink);
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  line-height: 1.3;
}
.np-artist {
  font-size: .76rem; color: var(--muted); margin-top: .18rem;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.np-album {
  font-size: .68rem; color: var(--faint); margin-top: .08rem;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}

/* Seekbar */
.np-seek-section { width: 100%; display: flex; flex-direction: column; gap: .35rem; }
.np-seekbar {
  width: 100%; height: 4px; border-radius: 4px;
  background: rgba(255,255,255,.1);
  cursor: pointer; position: relative;
}
.np-seek-fill {
  position: absolute; left: 0; top: 0; bottom: 0;
  background: linear-gradient(90deg, rgba(var(--pr),.6), rgb(var(--pr)));
  border-radius: 4px;
  box-shadow: 0 0 8px rgba(var(--pr),.5);
}
.np-seek-dot {
  position: absolute; top: 50%; transform: translate(-50%, -50%);
  width: 10px; height: 10px; border-radius: 50%;
  background: rgb(var(--pr));
  border: 2px solid rgba(255,255,255,.4);
  box-shadow: 0 0 8px rgba(var(--pr),.7);
}
.np-times {
  display: flex; justify-content: space-between;
  font-size: .62rem; color: var(--faint); font-variant-numeric: tabular-nums;
}

/* YT time display */
.np-yt-time {
  font-size: .82rem; color: var(--muted);
  font-variant-numeric: tabular-nums;
  background: rgba(255,255,255,.05);
  border: 1px solid rgba(255,255,255,.08);
  padding: .28rem .75rem; border-radius: 20px;
}

/* Viewers */
.np-viewers {
  display: flex; align-items: center; gap: .35rem;
  font-size: .76rem; color: rgba(var(--pr),.9);
  background: rgba(var(--pr),.1);
  border: 1px solid rgba(var(--pr),.22);
  padding: .28rem .75rem; border-radius: 20px;
}

/* Controls */
.np-controls {
  display: flex; align-items: center; gap: .75rem;
}
.np-btn {
  width: 42px; height: 42px; border-radius: 50%;
  border: 1px solid rgba(255,255,255,.1);
  background: rgba(255,255,255,.07);
  color: var(--ink); display: flex; align-items: center; justify-content: center;
  cursor: pointer; transition: all .15s; position: relative;
  flex-shrink: 0;
}
.np-btn:hover   { background: rgba(255,255,255,.14); transform: scale(1.07); }
.np-btn:active  { transform: scale(.94); }
.np-play-btn {
  width: 54px; height: 54px;
  background: rgba(var(--pr),.18);
  border-color: rgba(var(--pr),.35);
  color: rgb(var(--pr));
  box-shadow: 0 0 18px rgba(var(--pr),.2);
}
.np-play-btn:hover { background: rgba(var(--pr),.28); box-shadow: 0 0 24px rgba(var(--pr),.32); }
.skip-lbl {
  position: absolute; font-size: .46rem; font-weight: 700; bottom: 5px;
  left: 50%; transform: translateX(-50%); color: var(--muted);
}

/* Volume */
.np-volume {
  display: flex; align-items: center; gap: .5rem; width: 100%;
}
.vol-ico { color: var(--faint); flex-shrink: 0; }
.vol-val { font-size: .68rem; color: var(--muted); font-variant-numeric: tabular-nums; min-width: 22px; text-align: right; flex-shrink: 0; }
.np-mute-btn {
  background: none; border: none; color: var(--muted);
  cursor: pointer; padding: 0; display: flex; align-items: center; flex-shrink: 0;
  transition: color .15s;
}
.np-mute-btn:hover { color: var(--ink); }
.vol-slider {
  flex: 1; appearance: none; height: 3px; border-radius: 2px;
  background: rgba(255,255,255,.14); cursor: pointer;
}
.vol-slider::-webkit-slider-thumb {
  appearance: none; width: 12px; height: 12px; border-radius: 50%;
  background: rgb(var(--pr)); border: 2px solid rgba(255,255,255,.35);
}

.np-hint { font-size: .68rem; color: var(--faint); text-align: center; margin: 0; }

/* ══════════════════════════════════════════════
   BROWSE PANEL
   ══════════════════════════════════════════════ */
.browse-panel {
  flex: 1; min-width: 0;
  display: flex; flex-direction: column;
  gap: 0;
  border-radius: 16px;
  background:
    linear-gradient(145deg, rgba(255,255,255,.04) 0%, transparent 50%),
    rgba(6,8,17,.62);
  border: 1px solid rgba(255,255,255,.09);
  box-shadow: 0 8px 36px rgba(0,0,0,.5), inset 0 1px 0 rgba(255,255,255,.06);
  overflow: hidden;
}

/* Nav pills */
.browse-nav {
  flex-shrink: 0;
  display: flex; gap: .4rem; flex-wrap: wrap;
  padding: .65rem .75rem .6rem;
  border-bottom: 1px solid rgba(255,255,255,.07);
  background: rgba(255,255,255,.025);
}

.bnav-btn {
  display: flex; align-items: center; gap: .32rem;
  padding: .28rem .65rem;
  background: rgba(255,255,255,.05); border: 1px solid rgba(255,255,255,.09);
  border-radius: 20px;
  color: var(--muted); font-size: .72rem; font-weight: 600;
  cursor: pointer; transition: all .15s;
}
.bnav-btn:hover { color: var(--ink); background: rgba(255,255,255,.1); }
.bnav-active {
  color: var(--emerald);
  border-color: rgba(15,212,107,.32);
  background: rgba(15,212,107,.08);
  box-shadow: 0 0 10px rgba(15,212,107,.1);
}

/* Browse list */
.browse-list {
  flex: 1; overflow-y: auto; overflow-x: hidden;
  display: flex; flex-direction: column; gap: 3px;
  padding: .5rem .6rem;
}
.browse-list::-webkit-scrollbar { width: 4px; }
.browse-list::-webkit-scrollbar-track { background: transparent; }
.browse-list::-webkit-scrollbar-thumb { background: rgba(255,255,255,.1); border-radius: 2px; }

/* Browse item */
.bitem {
  display: flex; align-items: center; gap: .65rem;
  padding: .42rem .55rem;
  border-radius: 10px; border: 1px solid transparent;
  background: rgba(255,255,255,.03);
  cursor: pointer; transition: all .15s;
  text-align: left; color: inherit; width: 100%;
  flex-shrink: 0;
}
.bitem:hover {
  background: rgba(255,255,255,.08);
  border-color: rgba(255,255,255,.08);
}

.bitem-thumb {
  width: 44px; height: 44px; border-radius: 8px;
  overflow: hidden; flex-shrink: 0;
  background: rgba(255,255,255,.07);
  display: flex; align-items: center; justify-content: center;
}
.bitem-thumb-wide {
  width: 72px; height: 44px; border-radius: 6px; aspect-ratio: unset;
}
.bitem-thumb img { width: 100%; height: 100%; object-fit: cover; }
.bitem-ico { color: var(--faint); }

.bitem-info { flex: 1; min-width: 0; }
.bitem-title {
  font-size: .8rem; font-weight: 600; color: var(--ink);
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.bitem-sub {
  font-size: .68rem; color: var(--muted); margin-top: .08rem;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}

.bitem-badge {
  font-size: .6rem; font-weight: 700; color: var(--faint);
  background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.08);
  border-radius: 4px; padding: .1rem .35rem; flex-shrink: 0;
}

.live-dot {
  width: 7px; height: 7px; border-radius: 50%;
  background: #f87171; flex-shrink: 0;
  box-shadow: 0 0 6px rgba(248,113,113,.7);
  animation: live-blink 1.2s ease-in-out infinite;
}
@keyframes live-blink { 0%,100%{opacity:1} 50%{opacity:.2} }

/* Empty state */
.browse-empty {
  flex: 1;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: .8rem; color: var(--faint); font-size: .82rem;
  text-align: center; line-height: 1.55; padding: 1.5rem;
}
.empty-ico { opacity: .28; }

/* Launch button */
.launch-btn {
  display: flex; align-items: center; gap: .4rem;
  padding: .45rem 1.1rem; border-radius: 20px;
  border: 1px solid rgba(56,189,248,.28);
  background: rgba(56,189,248,.09);
  color: rgb(56,189,248); font-size: .78rem; font-weight: 600;
  cursor: pointer; transition: all .15s;
}
.launch-btn:hover { background: rgba(56,189,248,.18); }

@keyframes spin { to { transform: rotate(360deg); } }
</style>
