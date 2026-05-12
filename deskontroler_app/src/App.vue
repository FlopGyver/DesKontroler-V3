<template>
  <div class="app-shell">

    <div class="galaxy-bg" aria-hidden="true" />
    <Transition name="wp-fade">
      <div v-if="currentWallpaper" :key="currentWallpaper" class="wallpaper-bg"
        :class="wallpaperDriftClass"
        :style="{ backgroundImage: `url('${currentWallpaper}')` }" aria-hidden="true" />
    </Transition>

    <!-- ═══════════ NAVBAR ═══════════ -->
    <nav class="topnav">
      <div class="nav-left" @click="onClockClick">
        <span class="clock-hm">{{ timeHM }}</span>
        <span class="clock-sec">{{ timeSec }}</span>
      </div>

      <div class="nav-center">
        <transition name="chip-swap" mode="out-in">
          <div v-if="statusChips.length" :key="statusKey" class="status-chips">
            <span v-for="c in statusChips" :key="c.key" class="status-chip" :class="c.cls">{{ c.text }}</span>
          </div>
          <div v-else-if="currentCenterType === 'print'" key="print-info" class="print-nav-info">
            <span class="pni-remaining">⏱ {{ printer.timeRemFmt }}</span>
            <span v-if="printer.estimatedEndHHMM" class="pni-end">→ {{ printer.estimatedEndHHMM }}</span>
          </div>
          <span v-else key="date" class="nav-date">{{ currentDate }}</span>
        </transition>
      </div>

      <div class="nav-right">
        <Transition name="batt-swap" mode="out-in">
          <div v-if="visibleItems.length" :key="battRotIdx" class="batteries">
            <span v-for="b in visibleItems" :key="b.label" class="batt-chip" :class="{ 'is-print': b.isPrint }">
              {{ b.icon }} <span class="batt-val">{{ b.value }}%</span>
            </span>
          </div>
        </Transition>
        <button class="nav-btn" @click="mixerOpen = true" title="Mixeur volume">
          <SlidersHorizontal :size="17" />
        </button>
        <button v-if="isEditablePage" class="nav-btn" :class="{ active: currentEditMode }" @click="toggleCurrentEdit">
          <component :is="currentEditMode ? Check : Pencil" :size="17" />
        </button>
        <button class="menu-btn" :class="{ open: menuOpen }" @click="toggleMenu">
          <component :is="menuOpen ? X : Menu" :size="20" />
        </button>
      </div>
    </nav>

    <!-- ═══════════ OFFLINE BANNER ═══════════ -->
    <transition name="banner-slide">
      <div v-if="!backendOnline" class="offline-banner">
        <WifiOff :size="14" />
        Serveur backend inaccessible — données en cache
        <button class="offline-retry" @click="checkHealth"><RefreshCw :size="12" /></button>
      </div>
    </transition>

    <!-- ═══════════ CONTENU + SWIPE ═══════════ -->
    <main class="app-content"
      @touchstart.passive="onTouchStart"
      @touchmove.passive="onTouchMove"
      @touchend="onTouchEnd"
    >
      <router-view v-slot="{ Component }">
        <component :is="Component" :key="route.path" />
      </router-view>
    </main>

    <!-- ═══════════ MENU OVERLAY ═══════════ -->
    <transition name="menu-up">
      <div v-if="menuOpen" class="menu-overlay" @click.self="menuOpen = false">
        <div class="menu-sheet">

          <!-- Header menu -->
          <div class="menu-sheet-header">
            <span class="menu-sheet-title">Navigation</span>
            <button class="menu-sheet-close" @click="menuOpen = false"><X :size="16" /></button>
          </div>

          <!-- Pages (non-settings) -->
          <div class="menu-pages">
            <div
              v-for="(p, idx) in navPages"
              :key="p.id"
              class="menu-tile-wrap"
            >
              <button
                class="menu-tile"
                :class="{ active: route.path === p.route }"
                @click="navigate(p.route)"
              >
                <div class="menu-tile-ico-wrap">
                  <component :is="getIcon(p.icon)" :size="26" />
                </div>
                <span class="menu-tile-lbl">{{ p.title }}</span>
              </button>
              <!-- Contrôles gérer -->
              <div v-if="menuEditMode && !p.system" class="menu-tile-mgr">
                <button class="mgr-btn" :disabled="idx === 0" @click.stop="config.movePage(p.id, -1)">
                  <ChevronUp :size="11" />
                </button>
                <button class="mgr-btn danger" @click.stop="deletePage(p.id)">
                  <X :size="11" />
                </button>
                <button class="mgr-btn" :disabled="idx === navPages.length - 1" @click.stop="config.movePage(p.id, 1)">
                  <ChevronDown :size="11" />
                </button>
              </div>
            </div>

            <!-- Ajouter une page (mode gérer seulement) -->
            <div v-if="menuEditMode" class="menu-tile-wrap">
              <button class="menu-tile menu-tile-add" @click="openCreatePage">
                <div class="menu-tile-ico-wrap menu-tile-ico-add">
                  <Plus :size="22" />
                </div>
                <span class="menu-tile-lbl">Nouvelle page</span>
              </button>
            </div>
          </div>

          <!-- Footer : Settings + edit toggle -->
          <div class="menu-footer">
            <button
              class="menu-footer-btn"
              :class="{ active: menuEditMode }"
              @click="menuEditMode = !menuEditMode"
            >
              <component :is="menuEditMode ? Check : Pencil" :size="14" />
              {{ menuEditMode ? 'Terminé' : 'Gérer' }}
            </button>
            <button class="menu-footer-btn menu-wp-btn" @click="menuOpen = false; wallpaperOpen = true">
              <Image :size="14" /> Fond d'écran
            </button>
            <button class="menu-settings-btn" @click="navigate('/settings')">
              <Settings :size="16" />
              Paramètres
            </button>
          </div>

        </div>
      </div>
    </transition>

    <!-- ═══════════ CRÉER UNE PAGE ═══════════ -->
    <transition name="fade">
      <div v-if="createPageOpen" class="cp-overlay" @click.self="createPageOpen = false">
        <div class="cp-box">
          <div class="cp-header">
            <span>Nouvelle page</span>
            <button class="cp-close" @click="createPageOpen = false"><X :size="16" /></button>
          </div>
          <div class="cp-field">
            <label>Nom</label>
            <input v-model="newPageTitle" class="cp-input" placeholder="Ma page" maxlength="24" autofocus />
          </div>
          <div class="cp-field">
            <label>Icône</label>
            <div class="cp-icons">
              <button
                v-for="ic in PAGE_ICONS"
                :key="ic"
                class="cp-icon-btn"
                :class="{ selected: newPageIcon === ic }"
                @click="newPageIcon = ic"
              >
                <component :is="getIcon(ic)" :size="20" />
              </button>
            </div>
          </div>
          <button class="btn btn-primary cp-create" :disabled="!newPageTitle.trim()" @click="createPage">
            <Plus :size="16" /> Créer
          </button>
        </div>
      </div>
    </transition>

    <!-- Timer modal global -->
    <TimerModal v-if="timerStore.showModal" />

    <!-- Mixer modal global -->
    <VolumeMixerModal v-if="mixerOpen" @close="mixerOpen = false" />

    <!-- Wallpaper modal -->
    <WallpaperModal v-if="wallpaperOpen" @close="wallpaperOpen = false" />

  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  Menu, X, Check, Pencil, Plus, Settings, Image,
  Home, House, Cloud, Music, Smartphone, Timer,
  Box, Wrench, LayoutGrid, Star, Zap, Heart,
  BookOpen, Coffee, Gamepad2, Camera, Cpu, Sofa, Server,
  ChevronUp, ChevronDown, WifiOff, RefreshCw, SlidersHorizontal,
} from 'lucide-vue-next'
import type { Component } from 'vue'
import { useConfigStore }   from '@/stores/config'
import { useMqttStore }     from '@/stores/mqtt'
import { useTimerStore }    from '@/stores/timer'
import { useUiStore }       from '@/stores/ui'
import { useHaStore }       from '@/stores/ha'
import { usePrinterStore }  from '@/stores/printer'
import TimerModal        from '@/components/modals/TimerModal.vue'
import VolumeMixerModal  from '@/components/modals/VolumeMixerModal.vue'
import WallpaperModal    from '@/components/modals/WallpaperModal.vue'

const config     = useConfigStore()
const mqtt       = useMqttStore()
const timerStore = useTimerStore()
const ui         = useUiStore()
const ha         = useHaStore()
const printer    = usePrinterStore()
const route      = useRoute()
const router     = useRouter()

// ── Horloge ──────────────────────────────────────────────
const now = ref(new Date())
let _clockIv: ReturnType<typeof setInterval>
const timeHM     = computed(() => now.value.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }))
const timeSec    = computed(() => String(now.value.getSeconds()).padStart(2, '0'))
const currentDate = computed(() => now.value.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }))

// ── Edit mode navbar ─────────────────────────────────────
const isEditablePage  = computed(() => route.path === '/' || route.path.startsWith('/page/'))
const currentEditMode = computed(() => route.path === '/' ? ui.homeEditMode : ui.gridEditMode)
function toggleCurrentEdit() {
  if (route.path === '/') ui.toggleHomeEdit()
  else ui.toggleGridEdit()
}

// ── Menu ─────────────────────────────────────────────────
const menuOpen     = ref(false)
const menuEditMode = ref(false)

// Pages visibles dans le menu (tout sauf settings)
const navPages = computed(() =>
  config.enabledPages.filter(p => p.id !== 'settings')
)

function toggleMenu() {
  menuOpen.value = !menuOpen.value
  if (!menuOpen.value) menuEditMode.value = false
  if (menuOpen.value && ui.homeEditMode) ui.toggleHomeEdit()
}

function navigate(path: string) {
  menuOpen.value     = false
  menuEditMode.value = false
  router.push(path)
}

function deletePage(id: string) {
  const page = config.pages.find(p => p.id === id)
  if (page && route.path === page.route) router.push('/')
  config.removePage(id)
}

// ── Icônes ───────────────────────────────────────────────
const ICON_MAP: Record<string, Component> = {
  Home, House, Cloud, Music, Smartphone, Timer, Printer: Box, Box, Settings,
  Wrench, LayoutGrid, Star, Zap, Heart, BookOpen, Coffee, Gamepad2,
  Camera, Cpu, Sofa, Server,
}
function getIcon(name: string): Component {
  return ICON_MAP[name] ?? Home
}

// ── Créer page ───────────────────────────────────────────
const PAGE_ICONS = ['LayoutGrid','Star','Zap','Heart','BookOpen','Coffee','Gamepad2','Camera','Cpu','Wrench','Music','Cloud']
const createPageOpen = ref(false)
const newPageTitle   = ref('')
const newPageIcon    = ref('LayoutGrid')

function openCreatePage() {
  menuOpen.value       = false
  menuEditMode.value   = false
  newPageTitle.value   = ''
  newPageIcon.value    = 'LayoutGrid'
  createPageOpen.value = true
}

async function createPage() {
  const title = newPageTitle.value.trim()
  if (!title) return
  const id = `page-${Date.now()}`
  config.addPage({
    id,
    title,
    icon:      newPageIcon.value,
    component: 'GridView',
    route:     `/page/${id}`,
    enabled:   true,
    system:    false,
    widgets:   [],
    cols:      4,
  })
  createPageOpen.value = false
  await router.push(`/page/${id}`)
}

// ── Chips statut ─────────────────────────────────────────
const statusChips = computed(() => {
  const chips: { key: string; text: string; cls?: string }[] = []
  const n = mqtt.phone.notifications.length
  if (n) chips.push({ key: 'notifs', text: `${n} notif${n > 1 ? 's' : ''}`, cls: 'chip-notif' })
  const t = timerStore.timers.find(t => t.running)
  if (t) chips.push({ key: 'timer', text: `⏱ ${timerStore.clockOf(t.secondsLeft)}`, cls: 'chip-timer' })
  return chips
})
const statusKey = computed(() => statusChips.value.map(c => c.key).join('-'))

// ── Batteries + pastille print (rotation 2 par 2) ────────
const battRotIdx = ref(0)
let _battTimer:   ReturnType<typeof setInterval> | null = null
let _centerTimer: ReturnType<typeof setInterval> | null = null

const allRotatingItems = computed(() => {
  const items: { label: string; icon: string; value: number; isPrint?: boolean }[] = (
    [
      { label: 'phone',   icon: '📱', value: mqtt.phone.battery },
      { label: 'mouse',   icon: '🖱️',  value: mqtt.peripherals.mouseBattery },
      { label: 'headset', icon: '🎧', value: mqtt.peripherals.headsetBattery },
    ] as { label: string; icon: string; value: number | null }[]
  ).filter(b => b.value != null).map(b => ({ label: b.label, icon: b.icon, value: b.value as number }))
  if (printer.isPrinting) {
    items.push({ label: 'print', icon: '🖨️', value: Math.floor(printer.data.progress), isPrint: true })
  }
  return items
})

const visibleItems = computed(() => {
  const all = allRotatingItems.value
  if (!all.length) return []
  if (all.length <= 2) return all
  const i = battRotIdx.value % all.length
  return [all[i], all[(i + 1) % all.length]]
})

// ── Rotation centre (date ↔ infos print toutes les 60s) ──
const centerRotIdx = ref(0)

const centerItems = computed(() => {
  const items: ('date' | 'print')[] = ['date']
  if (printer.isPrinting || printer.isPaused) items.push('print')
  return items
})
const currentCenterType = computed(() => centerItems.value[centerRotIdx.value % centerItems.value.length])

// ── Mixer ─────────────────────────────────────────────────
const mixerOpen      = ref(false)
const wallpaperOpen  = ref(false)

// ── Wallpaper ─────────────────────────────────────────────
const currentWallpaper    = ref('')
const wallpaperDriftClass = ref('')
let _wallpaperTimer: ReturnType<typeof setInterval> | null = null

const _DRIFT = ['drift-n','drift-ne','drift-e','drift-se','drift-s','drift-sw','drift-w','drift-nw']

function _pickRandomWallpaper() {
  const list = config.settings.wallpapers
  if (!list.length) { currentWallpaper.value = ''; wallpaperDriftClass.value = ''; return }
  currentWallpaper.value    = list[Math.floor(Math.random() * list.length)]
  wallpaperDriftClass.value = _DRIFT[Math.floor(Math.random() * _DRIFT.length)]
}

function _applyWallpaper() {
  const { wallpaperMode, wallpapers, wallpaperFixed } = config.settings
  if (wallpaperMode === 'none' || !wallpapers.length) {
    currentWallpaper.value = ''; wallpaperDriftClass.value = ''; return
  }
  if (wallpaperMode === 'fixed') {
    currentWallpaper.value = wallpaperFixed || ''; wallpaperDriftClass.value = ''; return
  }
  _pickRandomWallpaper()
}

function _startWallpaperTimer() {
  if (_wallpaperTimer) { clearInterval(_wallpaperTimer); _wallpaperTimer = null }
  if (config.settings.wallpaperMode !== 'random') return
  const ms = (config.settings.wallpaperInterval || 30) * 60_000
  _wallpaperTimer = setInterval(_pickRandomWallpaper, ms)
}

watch(() => config.settings.wallpaperMode,     () => { _applyWallpaper(); _startWallpaperTimer() })
watch(() => config.settings.wallpaperFixed,    _applyWallpaper)
watch(() => config.settings.wallpaperInterval, _startWallpaperTimer)
watch(() => config.settings.wallpapers,        _applyWallpaper)

// ── Santé backend ────────────────────────────────────────
const backendOnline  = ref(true)
let _healthIv:        ReturnType<typeof setInterval>
let _healthFailCount = 0   // affiche la bannière après 2 échecs consécutifs

async function checkHealth() {
  try {
    const ctrl = new AbortController()
    const tid  = setTimeout(() => ctrl.abort(), 4000)
    const res  = await fetch('/api/health', { signal: ctrl.signal })
    clearTimeout(tid)
    if (res.ok) { _healthFailCount = 0; backendOnline.value = true }
    else if (++_healthFailCount >= 2) backendOnline.value = false
  } catch {
    if (++_healthFailCount >= 2) backendOnline.value = false
  }
}

// ── Wake Lock (empêche l'écran de s'éteindre) ────────────
let _wakeLock: WakeLockSentinel | null = null
async function acquireWakeLock() {
  if (!('wakeLock' in navigator)) return
  try {
    _wakeLock = await navigator.wakeLock.request('screen')
    _wakeLock.addEventListener('release', () => {
      if (document.visibilityState === 'visible') acquireWakeLock()
    })
  } catch { /* permission refusée ou non supporté */ }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') acquireWakeLock()
})

// ── Double-tap horloge → Home ─────────────────────────────
let _lastClockTap = 0
function onClockClick() {
  const now = Date.now()
  if (now - _lastClockTap < 350) router.push('/')
  _lastClockTap = now
}

// ── Swipe entre pages ─────────────────────────────────────
let _swX = 0
let _swY = 0
let _swActive      = false
let _swBlockedUntil = 0   // timestamp : ignore les touches juste après une navigation
let _swTarget: Element | null = null

// Après toute navigation : bloquer le swipe 350 ms (ghost-touch prevention)
watch(() => route.path, () => {
  _swX            = 0
  _swY            = 0
  _swActive        = false
  _swBlockedUntil  = Date.now() + 350
})

function onTouchStart(e: TouchEvent) {
  if (Date.now() < _swBlockedUntil) return   // ignore ghost touches post-navigation
  _swX      = e.touches[0].clientX
  _swY      = e.touches[0].clientY
  _swActive = true
  _swTarget = e.target as Element
}
function onTouchMove(_e: TouchEvent) { /* nothing — passive */ }
function onTouchEnd(e: TouchEvent) {
  if (!_swActive) return
  _swActive = false
  if (_swTarget?.closest('[data-no-page-swipe]')) return
  const dx = e.changedTouches[0].clientX - _swX
  const dy = e.changedTouches[0].clientY - _swY
  if (Math.abs(dx) < 60 || Math.abs(dy) > Math.abs(dx) * 0.7) return
  const ordered = navPages.value
  const n       = ordered.length
  if (n < 2) return
  const cur = ordered.findIndex(p => p.route === route.path)
  if (cur < 0) return
  if (dx < 0) router.push(ordered[(cur + 1) % n].route)
  else         router.push(ordered[(cur - 1 + n) % n].route)
}

// ── Lifecycle ─────────────────────────────────────────────
onMounted(async () => {
  await config.loadConfig()
  mqtt.connect()
  ha.connect()
  timerStore.init()
  _clockIv     = setInterval(() => { now.value = new Date() }, 1000)
  _battTimer   = setInterval(() => { battRotIdx.value++ }, 3500)
  _centerTimer = setInterval(() => { centerRotIdx.value++ }, 60_000)
  _applyWallpaper()
  _startWallpaperTimer()
  checkHealth()
  _healthIv = setInterval(checkHealth, 30_000)
  acquireWakeLock()
})
onUnmounted(() => {
  clearInterval(_clockIv)
  clearInterval(_healthIv)
  if (_battTimer)     clearInterval(_battTimer)
  if (_centerTimer)  clearInterval(_centerTimer)
  if (_wallpaperTimer) clearInterval(_wallpaperTimer)
  mqtt.disconnect()
  ha.disconnect()
})
</script>

<style scoped>
/* ── Shell ── */
.app-content { height: 100%; overflow: hidden; position: relative; z-index: 1; }

/* ── Wallpaper ── */
.wallpaper-bg {
  position: fixed; inset: 0; z-index: 0;
  background-size: cover; background-position: center; background-repeat: no-repeat;
  transform: scale(1.1); /* marge pour le drift sans bords visibles */
}
.wallpaper-bg::after {
  content: ''; position: absolute; inset: 0;
  background: rgba(0,0,0,.62);
}
.wp-fade-enter-active { transition: opacity 1.5s ease; }
.wp-fade-leave-active { transition: opacity 1s ease; }
.wp-fade-enter-from, .wp-fade-leave-to { opacity: 0; }

/* ── Ken Burns drift (mode aléatoire) ── */
@keyframes kb-n  { from { transform: scale(1.1) translateY(0)     } to { transform: scale(1.1) translateY(-5%)      } }
@keyframes kb-ne { from { transform: scale(1.1) translate(0,0)    } to { transform: scale(1.1) translate(4%,-4%)     } }
@keyframes kb-e  { from { transform: scale(1.1) translateX(0)     } to { transform: scale(1.1) translateX(5%)       } }
@keyframes kb-se { from { transform: scale(1.1) translate(0,0)    } to { transform: scale(1.1) translate(4%,4%)      } }
@keyframes kb-s  { from { transform: scale(1.1) translateY(0)     } to { transform: scale(1.1) translateY(5%)       } }
@keyframes kb-sw { from { transform: scale(1.1) translate(0,0)    } to { transform: scale(1.1) translate(-4%,4%)     } }
@keyframes kb-w  { from { transform: scale(1.1) translateX(0)     } to { transform: scale(1.1) translateX(-5%)      } }
@keyframes kb-nw { from { transform: scale(1.1) translate(0,0)    } to { transform: scale(1.1) translate(-4%,-4%)    } }

.wallpaper-bg.drift-n  { animation: kb-n  22s ease-in-out infinite alternate; }
.wallpaper-bg.drift-ne { animation: kb-ne 25s ease-in-out infinite alternate; }
.wallpaper-bg.drift-e  { animation: kb-e  20s ease-in-out infinite alternate; }
.wallpaper-bg.drift-se { animation: kb-se 28s ease-in-out infinite alternate; }
.wallpaper-bg.drift-s  { animation: kb-s  23s ease-in-out infinite alternate; }
.wallpaper-bg.drift-sw { animation: kb-sw 26s ease-in-out infinite alternate; }
.wallpaper-bg.drift-w  { animation: kb-w  21s ease-in-out infinite alternate; }
.wallpaper-bg.drift-nw { animation: kb-nw 24s ease-in-out infinite alternate; }
.menu-wp-btn { color: var(--muted); }

/* ── Offline banner ── */
.offline-banner {
  flex-shrink: 0;
  display: flex; align-items: center; justify-content: center; gap: .5rem;
  padding: .32rem 1rem;
  background: rgba(239,68,68,.12);
  border-bottom: 1px solid rgba(239,68,68,.25);
  color: #f87171;
  font-size: .75rem; font-weight: 600;
  position: relative; z-index: 10;
}
.offline-retry {
  margin-left: .4rem;
  width: 22px; height: 22px; border-radius: 50%;
  border: 1px solid rgba(239,68,68,.3);
  background: rgba(239,68,68,.1);
  color: #f87171;
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; transition: background .15s;
}
.offline-retry:hover { background: rgba(239,68,68,.22); }

.banner-slide-enter-active, .banner-slide-leave-active { transition: all .25s ease; }
.banner-slide-enter-from, .banner-slide-leave-to { opacity: 0; transform: translateY(-100%); max-height: 0; }

/* ── Navbar ── */
.nav-left { display: flex; align-items: baseline; gap: .15rem; flex-shrink: 0; }
.clock-hm  { font-size: 1.8rem; font-weight: 700; color: var(--ink); font-variant-numeric: tabular-nums; letter-spacing: -.03em; line-height: 1; }
.clock-sec { font-size: .78rem; font-weight: 400; color: var(--muted); font-variant-numeric: tabular-nums; }

.nav-center {
  flex: 1; display: flex; align-items: center; justify-content: center;
  min-width: 0; overflow: hidden; position: relative; z-index: 1;
}
.nav-date { font-size: .88rem; font-weight: 500; color: var(--muted); text-transform: capitalize; white-space: nowrap; }
.status-chips { display: flex; gap: .35rem; align-items: center; }
.status-chip {
  padding: .22rem .6rem; border-radius: 20px;
  font-size: .74rem; font-weight: 600;
  background: rgba(255,255,255,.07); border: 1px solid rgba(255,255,255,.12); color: var(--muted);
}
.chip-notif { background: rgba(251,191,36,.1); border-color: rgba(251,191,36,.24); color: #fbbf24; }
.chip-timer { background: rgba(15,212,107,.1); border-color: rgba(15,212,107,.24); color: var(--emerald); font-variant-numeric: tabular-nums; }

.nav-right { flex-shrink: 0; display: flex; align-items: center; gap: .5rem; }
.batteries { display: flex; gap: .35rem; align-items: center; }
.batt-chip {
  display: flex; align-items: center; gap: .2rem;
  background: rgba(20, 24, 38, 0.72); border-radius: 20px;
  border: 1px solid rgba(255,255,255,.13);
  padding: .22rem .55rem; font-size: .82rem;
}
.batt-val { font-size: .74rem; font-weight: 600; color: var(--muted); font-variant-numeric: tabular-nums; }

.nav-btn {
  width: 36px; height: 36px; border-radius: 10px;
  border: 1px solid rgba(255,255,255,.12);
  background: rgba(20, 24, 38, 0.72); color: var(--muted);
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; transition: background .15s, color .15s;
}
.nav-btn:hover { background: rgba(32, 38, 58, 0.85); color: var(--ink); }
.nav-btn.active { background: var(--emerald); color: #031a0e; border-color: var(--emerald); }

.menu-btn {
  width: 40px; height: 40px; border-radius: 10px;
  border: 1px solid rgba(255,255,255,.13);
  background: rgba(20, 24, 38, 0.78); color: var(--muted);
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; transition: background .15s, color .15s;
}
.menu-btn:hover, .menu-btn.open { background: rgba(32, 38, 58, 0.90); color: var(--ink); }

/* ── Transition page ── */
.page-fade-enter-active, .page-fade-leave-active { transition: opacity .18s ease; }
.page-fade-enter-from, .page-fade-leave-to { opacity: 0; }

/* ── Chip swap ── */
.chip-swap-enter-active, .chip-swap-leave-active { transition: opacity .18s ease; }
.chip-swap-enter-from, .chip-swap-leave-to { opacity: 0; }

/* ── Battery rotation ── */
.batt-swap-enter-active { transition: all .35s cubic-bezier(.34,1.56,.64,1); }
.batt-swap-leave-active { transition: all .2s ease; }
.batt-swap-enter-from   { opacity: 0; transform: translateY(10px); }
.batt-swap-leave-to     { opacity: 0; transform: translateY(-8px); }

.batt-chip.is-print {
  background: rgba(139,92,246,.14);
  border: 1px solid rgba(139,92,246,.38);
  color: rgb(167,139,250);
}

/* ── Print nav info ── */
.print-nav-info { display: flex; align-items: center; gap: .55rem; }
.pni-remaining  { font-size: .82rem; font-weight: 700; color: rgb(167,139,250); font-variant-numeric: tabular-nums; }
.pni-end        { font-size: .78rem; font-weight: 600; color: var(--muted); font-variant-numeric: tabular-nums; }

/* ══════════ MENU BOTTOM SHEET ══════════ */
.menu-overlay {
  position: fixed; inset: 0; z-index: 150;
  background: rgba(0,0,0,.6);
  display: flex; align-items: flex-end;
}

.menu-sheet {
  width: 100%;
  background: rgba(8, 11, 16, 0.96);
  border-top: 1px solid rgba(255,255,255,.12);
  border-radius: 20px 20px 0 0;
  padding: 1rem 1rem .5rem;
  display: flex; flex-direction: column; gap: .75rem;
  max-height: 75vh;
}

.menu-sheet-header {
  display: flex; align-items: center; justify-content: space-between;
  padding-bottom: .25rem;
  border-bottom: 1px solid rgba(255,255,255,.06);
}
.menu-sheet-title { font-size: .82rem; font-weight: 700; color: var(--muted); text-transform: uppercase; letter-spacing: .06em; }
.menu-sheet-close {
  width: 28px; height: 28px; border-radius: 50%; border: none;
  background: rgba(255,255,255,.07); color: var(--muted);
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; transition: background .15s;
}
.menu-sheet-close:hover { background: rgba(255,255,255,.14); color: var(--ink); }

.menu-pages {
  display: grid; grid-template-columns: repeat(4, 1fr);
  gap: .55rem; overflow-y: auto;
}

.menu-tile-wrap {
  position: relative; display: flex; flex-direction: column; gap: 3px;
}

/* Contrôles gestion (↑ ✕ ↓) */
.menu-tile-mgr {
  display: flex; justify-content: center; gap: 3px;
}
.mgr-btn {
  width: 20px; height: 20px; border-radius: 5px; border: none;
  background: rgba(255,255,255,.08); color: var(--muted);
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; transition: all .12s;
}
.mgr-btn:hover:not(:disabled) { background: rgba(255,255,255,.15); color: var(--ink); }
.mgr-btn.danger:hover:not(:disabled) { background: rgba(239,68,68,.6); color: #fff; }
.mgr-btn:disabled { opacity: .25; cursor: not-allowed; }

.menu-tile {
  display: flex; flex-direction: column; align-items: center;
  gap: .45rem; padding: .85rem .4rem .75rem;
  background: rgba(18, 22, 36, 0.72);
  border: 1px solid rgba(255,255,255,.12);
  border-radius: 14px; color: var(--muted);
  text-decoration: none; cursor: pointer;
  transition: background .15s, border-color .15s, color .15s;
  position: relative;
}
.menu-tile:hover { background: rgba(30, 36, 54, 0.85); color: var(--ink); border-color: rgba(255,255,255,.18); }
.menu-tile.active {
  background: rgba(15,212,107,.1); border-color: rgba(15,212,107,.25); color: var(--emerald);
}
.menu-tile-ico-wrap {
  width: 46px; height: 46px; border-radius: 12px;
  background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.08);
  display: flex; align-items: center; justify-content: center;
  transition: background .15s;
}
.menu-tile:hover .menu-tile-ico-wrap { background: rgba(255,255,255,.11); }
.menu-tile.active .menu-tile-ico-wrap { background: rgba(15,212,107,.15); border-color: rgba(15,212,107,.3); }
.menu-tile-ico-add { background: rgba(15,212,107,.08); border-color: rgba(15,212,107,.2); color: var(--emerald); }
.menu-tile-add { border-style: dashed; }

.menu-tile-lbl { font-size: .72rem; font-weight: 600; text-align: center; line-height: 1.2; }


/* Footer */
.menu-footer {
  display: flex; gap: .55rem; align-items: center;
  padding-top: .4rem; border-top: 1px solid rgba(255,255,255,.06);
  padding-bottom: max(.5rem, env(safe-area-inset-bottom));
}
.menu-footer-btn {
  display: flex; align-items: center; gap: .4rem;
  padding: .45rem .9rem;
  background: rgba(255,255,255,.07); border: 1px solid rgba(255,255,255,.1);
  border-radius: 20px; color: var(--muted);
  font-size: .78rem; font-weight: 600; cursor: pointer; transition: all .15s;
}
.menu-footer-btn:hover { background: rgba(255,255,255,.12); color: var(--ink); }
.menu-footer-btn.active { background: rgba(15,212,107,.12); border-color: rgba(15,212,107,.28); color: var(--emerald); }

.menu-settings-btn {
  margin-left: auto;
  display: flex; align-items: center; gap: .4rem;
  padding: .45rem 1rem;
  background: rgba(255,255,255,.07); border: 1px solid rgba(255,255,255,.1);
  border-radius: 20px; color: var(--muted); text-decoration: none;
  font-size: .78rem; font-weight: 600; transition: all .15s;
  cursor: pointer;
}
.menu-settings-btn:hover { background: rgba(255,255,255,.12); color: var(--ink); }

/* ── Menu animation (léger pour Raspberry Pi) ── */
.menu-up-enter-active { transition: opacity .12s ease; }
.menu-up-leave-active { transition: opacity .1s ease; pointer-events: none; }
.menu-up-enter-from, .menu-up-leave-to { opacity: 0; }

/* ── Fade générique ── */
.fade-enter-active, .fade-leave-active { transition: opacity .2s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; }

/* ══════════ CRÉER PAGE ══════════ */
.cp-overlay {
  position: fixed; inset: 0; z-index: 200;
  background: rgba(0,0,0,.75);
  display: flex; align-items: center; justify-content: center;
}
.cp-box {
  background: rgba(12,16,14,.97);
  border: 1px solid rgba(255,255,255,.1);
  border-radius: 20px; padding: 1.5rem;
  width: min(380px, 90vw);
  display: flex; flex-direction: column; gap: 1rem;
  box-shadow: 0 20px 60px rgba(0,0,0,.5);
}
.cp-header {
  display: flex; align-items: center; justify-content: space-between;
  font-size: .95rem; font-weight: 700; color: var(--ink);
}
.cp-close {
  width: 28px; height: 28px; border-radius: 50%; border: none;
  background: rgba(255,255,255,.07); color: var(--muted);
  display: flex; align-items: center; justify-content: center; cursor: pointer;
}
.cp-close:hover { background: rgba(255,255,255,.14); color: var(--ink); }
.cp-field { display: flex; flex-direction: column; gap: .45rem; }
.cp-field label { font-size: .75rem; font-weight: 700; color: var(--muted); text-transform: uppercase; letter-spacing: .05em; }
.cp-input {
  width: 100%; background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.1);
  border-radius: var(--radius-sm); padding: .65rem .9rem;
  color: var(--ink); font-size: .95rem; outline: none; transition: border-color .15s;
}
.cp-input:focus { border-color: var(--emerald); }
.cp-icons { display: flex; flex-wrap: wrap; gap: .4rem; }
.cp-icon-btn {
  width: 40px; height: 40px; border-radius: 10px; border: 1px solid rgba(255,255,255,.08);
  background: rgba(255,255,255,.05); color: var(--muted);
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; transition: all .15s;
}
.cp-icon-btn:hover { background: rgba(255,255,255,.12); color: var(--ink); }
.cp-icon-btn.selected { background: rgba(15,212,107,.15); border-color: rgba(15,212,107,.35); color: var(--emerald); }
.cp-create { width: 100%; gap: .45rem; padding: .75rem; }
.cp-create:disabled { opacity: .4; cursor: not-allowed; }
</style>
