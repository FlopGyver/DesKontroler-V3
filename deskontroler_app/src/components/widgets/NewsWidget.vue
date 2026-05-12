<template>
  <div class="news-root" :style="{ '--news-rgb': currentRgb }">

    <!-- Icône décorative fond -->
    <Newspaper class="bg-icon" aria-hidden="true" :size="140" />

    <!-- ── Header ── -->
    <div class="news-header">
      <span class="news-label">Actus</span>
      <span v-if="current" class="hl-source">{{ current.source }}</span>
      <button class="refresh-btn" @click.stop="loadFeeds" :title="loading ? '…' : 'Rafraîchir'">
        <RefreshCw :size="13" :class="{ spinning: loading }" />
      </button>
    </div>

    <!-- ── Contenu swipeable ── -->
    <div
      class="news-swipe-area"
      @touchstart.passive="swipeStart"
      @touchmove.passive="swipeMove"
      @touchend="swipeEnd"
      @mousedown="mouseSwipeStart"
      @mousemove="mouseSwipeMove"
      @mouseup="mouseSwipeEnd"
      @mouseleave="mouseSwipeEnd"
      @click="openCurrent"
    >
      <!-- Loading -->
      <div v-if="loading && !headlines.length" class="news-state">
        <Loader2 :size="22" class="spin" />
      </div>

      <!-- Vide -->
      <div v-else-if="!headlines.length" class="news-state">
        <WifiOff :size="20" />
        <span>Flux indisponible</span>
      </div>

      <!-- Article actuel -->
      <Transition v-else :name="slideTransitionName" mode="out-in">
        <div :key="currentIdx" class="headline">
          <p class="hl-text">{{ current?.title }}</p>
        </div>
      </Transition>
    </div>

    <!-- ── Footer ── -->
    <div class="news-footer" v-if="headlines.length > 1">
      <button class="nav-arrow" @click.stop="prev" :disabled="currentIdx === 0">
        <ChevronLeft :size="14" />
      </button>
      <div class="news-dots">
        <span
          v-for="(_, i) in headlines.slice(0, 12)"
          :key="i"
          class="ndot"
          :class="{ active: i === currentIdx % Math.min(headlines.length, 12) }"
          @click.stop="goTo(i)"
        />
      </div>
      <button class="nav-arrow" @click.stop="next" :disabled="currentIdx >= headlines.length - 1">
        <ChevronRight :size="14" />
      </button>
    </div>

  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import {
  Newspaper, RefreshCw, Loader2, WifiOff,
  ChevronLeft, ChevronRight,
} from 'lucide-vue-next'

interface Headline { title: string; source: string; url: string }

const headlines  = ref<Headline[]>([])
const currentIdx = ref(0)
const loading    = ref(false)
const slideDir   = ref<'left' | 'right'>('left')

const slideTransitionName = computed(() => `slide-news-${slideDir.value}`)
const current = computed<Headline | null>(() =>
  headlines.value.length ? headlines.value[currentIdx.value % headlines.value.length] : null
)

// ── Couleur par source ────────────────────────────────────
function sourceRgb(source: string): string {
  const s = source.toLowerCase()
  if (s.includes('it-connect'))  return '0,140,255'       // bleu
  if (s.includes('korben'))      return '255,140,0'       // orange
  if (s.includes('politique'))   return '220,50,50'       // rouge
  if (s.includes('science'))     return '34,197,94'       // vert
  if (s.includes('monde'))       return '190,80,210'      // mauve
  if (s.includes('tech'))        return '200,170,0'       // jaune foncé
  return '140,140,160'
}
const currentRgb = computed(() => sourceRgb(current.value?.source ?? ''))

function next() {
  if (currentIdx.value < headlines.value.length - 1) { slideDir.value = 'left'; currentIdx.value++ }
}
function prev() {
  if (currentIdx.value > 0) { slideDir.value = 'right'; currentIdx.value-- }
}
function goTo(i: number) {
  slideDir.value = i > currentIdx.value ? 'left' : 'right'
  currentIdx.value = i
}

async function openCurrent() {
  const url = current.value?.url
  if (!url) return
  try {
    await fetch('/api/open-url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    })
  } catch { /* ignore */ }
}

let _tStartX = 0
function swipeStart(e: TouchEvent) { _tStartX = e.touches[0].clientX }
function swipeMove(_e: TouchEvent) {}
function swipeEnd(e: TouchEvent) {
  const dx = e.changedTouches[0].clientX - _tStartX
  if (dx < -45) next(); else if (dx > 45) prev()
}
let _mStartX = 0, _mDragging = false
function mouseSwipeStart(e: MouseEvent) { _mStartX = e.clientX; _mDragging = true }
function mouseSwipeMove(_e: MouseEvent) {}
function mouseSwipeEnd(e: MouseEvent) {
  if (!_mDragging) return
  _mDragging = false
  const dx = e.clientX - _mStartX
  if (dx < -45) next(); else if (dx > 45) prev()
}

const RSS_FEEDS = [
  { url: 'https://www.franceinfo.fr/internet.rss',  source: 'FInfo Tech',      max: 3 },
  { url: 'https://www.franceinfo.fr/sciences.rss',  source: 'FInfo Sciences',  max: 2 },
  { url: 'https://www.franceinfo.fr/monde.rss',     source: 'FInfo Monde',     max: 2 },
  { url: 'https://www.franceinfo.fr/politique.rss', source: 'FInfo Politique', max: 2 },
  { url: 'https://korben.info/feed',                source: 'Korben',          max: 4 },
  { url: 'https://www.it-connect.fr/feed/',         source: 'IT-Connect',      max: 3 },
]

function getItemUrl(item: Element): string {
  const link = item.querySelector('link')
  if (link?.textContent?.trim()) return link.textContent.trim()
  const href = link?.getAttribute('href')
  if (href) return href
  const guid = item.querySelector('guid')
  if (guid?.getAttribute('isPermaLink') !== 'false' && guid?.textContent?.trim()) return guid.textContent.trim()
  return ''
}

async function loadFeeds() {
  loading.value = true
  const all: Headline[] = []
  for (const feed of RSS_FEEDS) {
    try {
      const res = await fetch(`/api/rss?url=${encodeURIComponent(feed.url)}`)
      if (!res.ok) continue
      const doc = new DOMParser().parseFromString(await res.text(), 'text/xml')
      let count = 0
      doc.querySelectorAll('item, entry').forEach(item => {
        if (count >= feed.max) return
        const raw   = item.querySelector('title')?.textContent?.trim() ?? ''
        const title = raw.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]+>/g, '').trim()
        if (title.length > 8) { all.push({ title, source: feed.source, url: getItemUrl(item) }); count++ }
      })
    } catch { /* ignore */ }
  }
  headlines.value = all; currentIdx.value = 0; loading.value = false
}

let _rotate:  ReturnType<typeof setInterval> | null = null
let _refresh: ReturnType<typeof setInterval> | null = null

onMounted(() => {
  loadFeeds()
  _rotate  = setInterval(() => { if (headlines.value.length > 1) { slideDir.value = 'left'; currentIdx.value = (currentIdx.value + 1) % headlines.value.length } }, 12000)
  _refresh = setInterval(loadFeeds, 30 * 60 * 1000)
})
onUnmounted(() => {
  if (_rotate)  clearInterval(_rotate)
  if (_refresh) clearInterval(_refresh)
})
</script>

<style scoped>
/* ══════════════════════════════════════════════════════
   NEWS CARD — fond orange profond, style météo
   ══════════════════════════════════════════════════════ */

/* Couleur accent dynamique par source (overridée via :style) */
.news-root { --news-rgb: 140,140,160; }

.news-root {
  width: 100%; height: 100%;
  display: flex; flex-direction: column;
  gap: 6px;
  padding: .75rem .8rem .6rem;
  overflow: hidden;
  box-sizing: border-box;
  position: relative;
  border-radius: var(--radius);
  /* Fond neutre semi-transparent — la couleur vient de --news-rgb, le fond galaxie perce */
  background: linear-gradient(165deg, rgba(10,10,13,0.72) 0%, rgba(6,6,7,0.68) 55%, rgba(4,4,5,0.62) 100%);
  color: rgba(255,255,255,.92);
  transition: --news-rgb .4s;
  box-shadow: 0 4px 20px rgba(0,0,0,.55), inset 0 1px 0 rgba(255,255,255,.05);
}

/* ── Icône décorative fond ── */
.bg-icon {
  position: absolute;
  bottom: 8px; right: -12px;
  width: 140px !important; height: 140px !important;
  opacity: .07;
  color: rgba(255,255,255,1);
  pointer-events: none;
  z-index: 0;
  stroke-width: 1.1;
}

/* ── Header ── */
.news-header {
  display: flex; align-items: center; gap: 6px; flex-shrink: 0;
  position: relative; z-index: 1;
}
.news-label {
  font-size: .78rem; font-weight: 800;
  color: rgba(255,255,255,.5);
  text-transform: uppercase; letter-spacing: .07em;
  flex-shrink: 0;
}
/* Le chip source dans le header remplace l'icône ext */
.news-header .hl-source { font-size: .6rem; padding: .12rem .45rem; }
.refresh-btn {
  background: none; border: none;
  color: rgba(255,255,255,.25);
  cursor: pointer; padding: 2px; border-radius: 4px;
  display: flex; align-items: center; transition: color .15s;
  margin-left: auto;
}
.refresh-btn:hover { color: rgb(var(--news-rgb)); }

/* ── Swipe area ── */
.news-swipe-area {
  flex: 1; min-height: 0;
  overflow: hidden;
  display: flex; align-items: flex-start;
  cursor: pointer;
  border-radius: 10px;
  padding: 4px; margin: -4px;
  transition: background .15s;
  user-select: none;
  position: relative; z-index: 1;
}
.news-swipe-area:hover { background: rgba(255,255,255,.03); }

.news-state {
  width: 100%;
  display: flex; flex-direction: column;
  align-items: center; justify-content: center;
  gap: 5px; color: rgba(255,255,255,.3); font-size: .85rem;
}

/* ── Headline ── */
.headline { display: flex; flex-direction: column; gap: 6px; width: 100%; }
.hl-meta  { display: flex; align-items: center; gap: 5px; }

.hl-source {
  display: inline-flex; align-items: center;
  padding: .15rem .5rem;
  background: rgba(var(--news-rgb), .15);
  border: 1px solid rgba(var(--news-rgb), .28);
  border-radius: 20px;
  font-size: .65rem; font-weight: 800;
  color: rgb(var(--news-rgb));
  text-transform: uppercase; letter-spacing: .07em;
}
.ext-ico { color: rgba(255,255,255,.3); }

.hl-text {
  font-size: .92rem; color: rgba(255,255,255,.88);
  line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 5;
  -webkit-box-orient: vertical;
  overflow: hidden;
  text-shadow: 0 1px 4px rgba(0,0,0,.4);
}

/* ── Footer ── */
.news-footer {
  display: flex; align-items: center; gap: 5px; flex-shrink: 0;
  position: relative; z-index: 1;
}
.nav-arrow {
  background: rgba(var(--news-rgb), .12);
  border: 1px solid rgba(var(--news-rgb), .22);
  color: rgb(var(--news-rgb));
  width: 26px; height: 26px; border-radius: 8px;
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; transition: all .15s; flex-shrink: 0;
}
.nav-arrow:hover:not(:disabled) { background: rgba(var(--news-rgb), .25); }
.nav-arrow:disabled { opacity: .25; cursor: default; }

.news-dots { flex: 1; display: flex; gap: 3px; justify-content: center; flex-wrap: wrap; }
.ndot {
  width: 5px; height: 5px; border-radius: 50%;
  background: rgba(var(--news-rgb), .22);
  cursor: pointer; transition: all .2s;
}
.ndot.active {
  width: 14px; border-radius: 3px;
  background: rgb(var(--news-rgb));
  box-shadow: 0 0 8px rgba(var(--news-rgb), .5);
}

/* ── Transitions slide ── */
.slide-news-left-enter-active, .slide-news-left-leave-active,
.slide-news-right-enter-active,.slide-news-right-leave-active { transition: all .28s ease; }
.slide-news-left-enter-from  { opacity: 0; transform: translateX(30px); }
.slide-news-left-leave-to    { opacity: 0; transform: translateX(-30px); }
.slide-news-right-enter-from { opacity: 0; transform: translateX(-30px); }
.slide-news-right-leave-to   { opacity: 0; transform: translateX(30px); }

/* ── Spin ── */
@keyframes spin { to { transform: rotate(360deg); } }
.spin, .spinning { animation: spin 1.2s linear infinite; }
</style>
