<template>
  <div class="trakt-page">

    <!-- ── Header ── -->
    <div class="trakt-header">
      <Tv2 :size="14" class="trakt-header-ico" />
      <span>Trakt</span>
      <button class="trakt-refresh-btn" @click="trakt.refresh()" :disabled="trakt.loading" title="Rafraîchir">
        <RefreshCw :size="13" :class="{ spin: trakt.loading }" />
      </button>
    </div>

    <!-- ── Non configuré ── -->
    <div v-if="!trakt.configured" class="trakt-empty">
      <Tv2 :size="36" class="trakt-empty-ico" />
      <p>Trakt non configuré</p>
      <span>Ajoutez votre Client ID et Client Secret dans les Paramètres.</span>
    </div>

    <!-- ── Connecté mais pas encore authentifié ── -->
    <div v-else-if="!trakt.connected && !trakt.loading" class="trakt-empty">
      <LogIn :size="36" class="trakt-empty-ico" />
      <p>Compte non connecté</p>
      <span>Utilisez le bouton "Connecter Trakt" dans les Paramètres.</span>
    </div>

    <!-- ── Chargement initial ── -->
    <div v-else-if="trakt.loading && !hasData" class="trakt-empty">
      <Loader2 :size="36" class="trakt-empty-ico spin" />
      <p>Chargement…</p>
    </div>

    <!-- ── Contenu ── -->
    <div v-else class="trakt-content">

      <!-- CETTE SEMAINE -->
      <div class="trakt-section cal-section">
        <div class="trakt-sec-head">
          <CalendarDays :size="12" />
          <span>Cette semaine</span>
          <span class="trakt-sec-count" v-if="totalEpisodes">{{ totalEpisodes }} épisode{{ totalEpisodes > 1 ? 's' : '' }}</span>
        </div>

        <div class="cal-grid">
          <div
            v-for="day in weekDays"
            :key="day.date"
            class="cal-col"
            :class="{ 'cal-col-today': day.isToday, 'cal-col-past': day.isPast }"
          >
            <div class="cal-day-head">
              <span class="cal-day-name">{{ day.name }}</span>
              <span class="cal-day-num">{{ day.num }}</span>
            </div>
            <div class="cal-episodes">
              <div
                v-for="ep in day.episodes"
                :key="ep.showTitle + ep.season + ep.episode"
                class="cal-ep"
              >
                <div class="cal-ep-show">{{ ep.showTitle }}</div>
                <div class="cal-ep-meta">
                  <span class="cal-ep-code">S{{ p2(ep.season) }}E{{ p2(ep.episode) }}</span>
                  <span v-if="ep.network" class="cal-ep-net">{{ ep.network }}</span>
                  <span v-if="localTime(ep.firstAired)" class="cal-ep-time">{{ localTime(ep.firstAired) }}</span>
                </div>
              </div>
              <div v-if="!day.episodes.length" class="cal-empty-day">—</div>
            </div>
          </div>
        </div>
      </div>

      <!-- À VOIR -->
      <div class="trakt-section upnext-section" v-if="trakt.upnext.length">
        <div class="trakt-sec-head">
          <PlayCircle :size="12" />
          <span>À voir</span>
          <span class="trakt-sec-count">{{ trakt.upnext.length }} série{{ trakt.upnext.length > 1 ? 's' : '' }}</span>
        </div>

        <div class="upnext-list">
          <div
            v-for="show in trakt.upnext"
            :key="show.showTitle"
            class="up-row"
          >
            <div class="up-ep-badge">S{{ p2(show.season) }}E{{ p2(show.episode) }}</div>

            <div class="up-body">
              <div class="up-show-title">{{ show.showTitle }}</div>
              <div class="up-ep-title" v-if="show.episodeTitle">{{ show.episodeTitle }}</div>
              <div class="up-progress-wrap">
                <div class="up-progress-bar">
                  <div class="up-progress-fill" :style="{ width: progressPct(show) + '%' }" />
                </div>
                <span class="up-progress-lbl">{{ show.completed }}/{{ show.aired }}</span>
              </div>
            </div>

            <button
              class="up-watch-btn"
              :class="{ 'up-watch-done': doneSet.has(show.showSlug), 'up-watch-loading': watchingSet.has(show.showSlug) }"
              :disabled="watchingSet.has(show.showSlug) || doneSet.has(show.showSlug)"
              @click="onMarkWatched(show)"
              title="Marquer comme vu sur Trakt"
            >
              <Check v-if="doneSet.has(show.showSlug)" :size="13" />
              <Loader2 v-else-if="watchingSet.has(show.showSlug)" :size="13" class="spin" />
              <span v-else>Vu</span>
            </button>
          </div>
        </div>
      </div>

    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive } from 'vue'
import { Tv2, RefreshCw, CalendarDays, PlayCircle, LogIn, Loader2, Check } from 'lucide-vue-next'
import { useTraktStore } from '@/stores/trakt'
import type { TraktUpNextItem } from '@/stores/trakt'

const trakt = useTraktStore()

onMounted(() => trakt.start())
onUnmounted(() => trakt.stop())

const hasData = computed(() => trakt.calendar.length > 0 || trakt.upnext.length > 0)

const totalEpisodes = computed(() =>
  trakt.calendar.reduce((acc, d) => acc + d.episodes.length, 0)
)

// ── Helpers ───────────────────────────────────────────────────

function p2(n: number) { return String(n).padStart(2, '0') }

function localTime(iso: string): string {
  if (!iso || !iso.includes('T')) return ''
  try {
    const d = new Date(iso)
    if (d.getUTCHours() === 0 && d.getUTCMinutes() === 0) return ''
    return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  } catch { return '' }
}

// Générer les 7 jours à partir d'aujourd'hui en UTC
// (le backend groupe first_aired par date UTC → on doit matcher en UTC)
const weekDays = computed(() => {
  const days = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam']
  const today = new Date()
  today.setUTCHours(0, 0, 0, 0)
  const result = []
  for (let i = 0; i < 7; i++) {
    const d = new Date(today)
    d.setUTCDate(d.getUTCDate() + i)
    const dateStr = d.toISOString().split('T')[0]
    const calDay  = trakt.calendar.find(c => c.date === dateStr)
    result.push({
      date:     dateStr,
      name:     days[d.getUTCDay()],
      num:      d.getUTCDate(),
      isToday:  i === 0,
      isPast:   false,
      episodes: calDay?.episodes ?? [],
    })
  }
  return result
})

function progressPct(s: TraktUpNextItem) {
  return s.aired > 0 ? Math.round((s.completed / s.aired) * 100) : 0
}

// ── Marquer comme vu ─────────────────────────────────────────

const watchingSet = reactive(new Set<string>())
const doneSet     = reactive(new Set<string>())

async function onMarkWatched(show: TraktUpNextItem) {
  if (watchingSet.has(show.showSlug) || doneSet.has(show.showSlug)) return
  watchingSet.add(show.showSlug)
  const ok = await trakt.markWatched(show.showSlug, show.season, show.episode)
  watchingSet.delete(show.showSlug)
  if (ok) doneSet.add(show.showSlug)
}
</script>

<style scoped>
/* ══════════════════════════════════════════════
   PAGE
   ══════════════════════════════════════════════ */
.trakt-page {
  height: 100%;
  display: flex;
  flex-direction: column;
  padding: 8px;
  gap: 7px;
  overflow: hidden;
  box-sizing: border-box;
}

/* ── Header ─────────────────────────────────── */
.trakt-header {
  flex-shrink: 0;
  display: flex; align-items: center; gap: .5rem;
  padding: .45rem .85rem;
  border-radius: 12px;
  background: rgba(6,8,17,.6);
  border: 1px solid rgba(255,255,255,.09);
  font-size: .68rem; font-weight: 800;
  color: rgba(255,255,255,.65);
  text-transform: uppercase; letter-spacing: .1em;
}
.trakt-header-ico { color: rgba(139,92,246,.8); }
.trakt-refresh-btn {
  margin-left: auto;
  width: 28px; height: 28px; border-radius: 7px;
  border: 1px solid rgba(255,255,255,.1); background: rgba(255,255,255,.06);
  display: flex; align-items: center; justify-content: center;
  color: var(--muted); cursor: pointer; transition: all .15s;
}
.trakt-refresh-btn:hover { background: rgba(255,255,255,.12); color: var(--ink); }
.trakt-refresh-btn:disabled { opacity: .4; cursor: default; }

/* ── États vides ─────────────────────────────── */
.trakt-empty {
  flex: 1;
  display: flex; flex-direction: column;
  align-items: center; justify-content: center;
  gap: .6rem; color: var(--muted); text-align: center;
}
.trakt-empty-ico { opacity: .25; }
.trakt-empty p  { font-size: .92rem; font-weight: 700; color: var(--ink); margin: 0; }
.trakt-empty span { font-size: .75rem; opacity: .55; max-width: 280px; }

/* ── Contenu ─────────────────────────────────── */
.trakt-content {
  flex: 1; min-height: 0;
  display: flex; flex-direction: column;
  gap: 7px;
}

/* ── Section générique ───────────────────────── */
.trakt-section {
  display: flex; flex-direction: column;
  border-radius: 14px;
  background: rgba(6,8,17,.55);
  border: 1px solid rgba(255,255,255,.08);
  overflow: hidden;
}

.trakt-sec-head {
  flex-shrink: 0;
  display: flex; align-items: center; gap: .4rem;
  padding: .38rem .8rem;
  background: rgba(255,255,255,.025);
  border-bottom: 1px solid rgba(255,255,255,.06);
  font-size: .62rem; font-weight: 800;
  color: rgba(255,255,255,.55);
  text-transform: uppercase; letter-spacing: .08em;
}
.trakt-sec-count {
  margin-left: auto;
  font-size: .58rem; font-weight: 700;
  color: rgba(139,92,246,.8);
  background: rgba(139,92,246,.1);
  border: 1px solid rgba(139,92,246,.2);
  border-radius: 10px; padding: .08rem .4rem;
}

/* ══════════════════════════════════════════════
   CALENDRIER
   ══════════════════════════════════════════════ */
.cal-section { flex: 3; min-height: 0; }

.cal-grid {
  flex: 1; min-height: 0;
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 0;
  overflow: hidden;
}

.cal-col {
  display: flex; flex-direction: column;
  border-right: 1px solid rgba(255,255,255,.05);
  min-width: 0;
}
.cal-col:last-child { border-right: none; }

.cal-col-today .cal-day-head {
  background: rgba(139,92,246,.12);
  border-bottom-color: rgba(139,92,246,.3);
}
.cal-col-today .cal-day-name { color: rgb(167,139,250); }
.cal-col-today .cal-day-num  { color: rgb(167,139,250); }

.cal-col-past { opacity: .5; }

.cal-day-head {
  flex-shrink: 0;
  display: flex; flex-direction: column; align-items: center;
  padding: .35rem .2rem;
  border-bottom: 1px solid rgba(255,255,255,.06);
  background: rgba(255,255,255,.02);
}
.cal-day-name {
  font-size: .58rem; font-weight: 800;
  text-transform: uppercase; letter-spacing: .07em;
  color: var(--muted);
}
.cal-day-num {
  font-size: .9rem; font-weight: 800;
  color: var(--ink); line-height: 1.1;
}

.cal-episodes {
  flex: 1; min-height: 0;
  display: flex; flex-direction: column;
  gap: 4px;
  padding: 5px 4px;
  overflow-y: auto;
}
.cal-episodes::-webkit-scrollbar { width: 2px; }
.cal-episodes::-webkit-scrollbar-thumb { background: rgba(255,255,255,.1); border-radius: 2px; }

.cal-ep {
  border-radius: 7px;
  padding: .42rem .45rem;
  background: rgba(139,92,246,.08);
  border: 1px solid rgba(139,92,246,.18);
  cursor: default;
  transition: background .15s;
}
.cal-ep:hover { background: rgba(139,92,246,.14); }

.cal-ep-show {
  font-size: .72rem; font-weight: 700;
  color: var(--ink);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}

.cal-ep-meta {
  display: flex; align-items: center; gap: .28rem;
  margin-top: 2px; flex-wrap: wrap;
}
.cal-ep-code {
  font-size: .63rem; font-weight: 800;
  color: rgba(139,92,246,.9);
  font-variant-numeric: tabular-nums;
}
.cal-ep-net {
  font-size: .58rem; color: var(--faint);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  max-width: 70px;
}
.cal-ep-time {
  font-size: .58rem; color: var(--muted);
  margin-left: auto; flex-shrink: 0;
}

.cal-empty-day {
  color: var(--faint); font-size: .7rem;
  text-align: center; padding: .6rem 0;
}

/* ══════════════════════════════════════════════
   À VOIR
   ══════════════════════════════════════════════ */
.upnext-section { flex: 2; min-height: 0; }

.upnext-list {
  flex: 1; min-height: 0;
  display: flex; flex-direction: column;
  gap: 0;
  overflow-y: auto;
  padding: 4px 0;
}
.upnext-list::-webkit-scrollbar { width: 2px; }
.upnext-list::-webkit-scrollbar-thumb { background: rgba(255,255,255,.1); border-radius: 2px; }

.up-row {
  display: flex; align-items: center; gap: .6rem;
  padding: .45rem .7rem;
  border-bottom: 1px solid rgba(255,255,255,.04);
  transition: background .12s;
}
.up-row:last-child { border-bottom: none; }
.up-row:hover { background: rgba(255,255,255,.03); }

.up-ep-badge {
  flex-shrink: 0;
  font-size: .63rem; font-weight: 800;
  color: rgb(167,139,250);
  background: rgba(139,92,246,.12);
  border: 1px solid rgba(139,92,246,.25);
  border-radius: 6px;
  padding: .18rem .45rem;
  font-variant-numeric: tabular-nums;
  min-width: 56px; text-align: center;
}

.up-body {
  flex: 1; min-width: 0;
  display: flex; flex-direction: column; gap: .1rem;
}

.up-show-title {
  font-size: .78rem; font-weight: 800;
  color: var(--ink);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}

.up-ep-title {
  font-size: .63rem; color: var(--muted);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}

.up-progress-wrap {
  display: flex; align-items: center; gap: .3rem; margin-top: 2px;
}
.up-progress-bar {
  flex: 1; height: 3px; border-radius: 2px;
  background: rgba(255,255,255,.08);
  overflow: hidden;
}
.up-progress-fill {
  height: 100%; border-radius: 2px;
  background: linear-gradient(90deg, rgba(139,92,246,.6), rgb(139,92,246));
  transition: width .4s ease;
}
.up-progress-lbl {
  font-size: .58rem; font-weight: 700; color: var(--faint);
  font-variant-numeric: tabular-nums; flex-shrink: 0;
}

.up-watch-btn {
  flex-shrink: 0;
  height: 28px; min-width: 44px;
  border-radius: 7px;
  border: 1px solid rgba(139,92,246,.3);
  background: rgba(139,92,246,.1);
  color: rgb(167,139,250);
  font-size: .65rem; font-weight: 700;
  cursor: pointer;
  display: flex; align-items: center; justify-content: center; gap: .2rem;
  transition: all .15s;
}
.up-watch-btn:hover:not(:disabled) {
  background: rgba(139,92,246,.22);
  border-color: rgba(139,92,246,.5);
}
.up-watch-btn:disabled { cursor: default; }
.up-watch-done {
  background: rgba(16,185,129,.1);
  border-color: rgba(16,185,129,.3);
  color: rgb(52,211,153);
}
.up-watch-loading { opacity: .6; }

/* ── Utilitaire ─────────────────────────────── */
.spin { animation: spin .8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
</style>
