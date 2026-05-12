<template>
  <div class="timer-page">

    <!-- ── Tabs ── -->
    <div class="tabs">
      <button class="tab" :class="{ active: tab === 'timers' }" @click="tab = 'timers'">
        <Timer :size="15" />
        <span>Minuteurs</span>
        <span v-if="timer.timers.length" class="tab-badge">{{ timer.timers.length }}</span>
      </button>
      <button class="tab" :class="{ active: tab === 'sw' }" @click="tab = 'sw'">
        <Watch :size="15" />
        <span>Chronomètre</span>
      </button>
    </div>

    <!-- ══════════ MINUTEURS ══════════ -->
    <div v-if="tab === 'timers'" class="pane">

      <!-- Setup (aucun timer actif) -->
      <div v-if="timer.timers.length === 0" class="setup-area">
        <div class="setup-icon"><Timer :size="36" /></div>
        <p class="setup-title">Nouveau minuteur</p>

        <div class="presets-row">
          <button v-for="p in PRESETS" :key="p" class="preset-btn" @click="timer.addTimer(p)">
            <span class="preset-num">{{ p }}</span>
            <span class="preset-unit">min</span>
          </button>
        </div>

        <div class="custom-block">
          <div class="custom-row">
            <button class="adj-btn" @click="adj(-10)" :disabled="customMin <= 10">−10</button>
            <button class="adj-btn" @click="adj(-5)"  :disabled="customMin <= 5">−5</button>
            <button class="adj-btn" @click="adj(-1)"  :disabled="customMin <= 1">−1</button>
            <div class="custom-display">
              <span class="custom-num">{{ customMin }}</span>
              <span class="custom-unit">min</span>
            </div>
            <button class="adj-btn" @click="adj(1)">+1</button>
            <button class="adj-btn" @click="adj(5)">+5</button>
            <button class="adj-btn" @click="adj(10)">+10</button>
          </div>
          <button class="start-btn" @click="timer.addTimer(customMin)">
            <Play :size="18" /> Démarrer
          </button>
        </div>
      </div>

      <!-- Timers actifs -->
      <div v-else class="active-area">

        <!-- Barre ajout rapide -->
        <div v-if="timer.timers.length < 4" class="addbar">
          <span class="addbar-label">Ajouter</span>
          <button v-for="p in PRESETS" :key="p" class="add-chip" @click="timer.addTimer(p)">
            {{ p }}<small>m</small>
          </button>
          <div class="add-custom">
            <button class="add-adj" @click="adj(-1)" :disabled="customMin <= 1">−</button>
            <span class="add-num">{{ customMin }}</span>
            <button class="add-adj" @click="adj(1)">+</button>
            <button class="add-go" @click="timer.addTimer(customMin)"><Play :size="11" /></button>
          </div>
        </div>

        <!-- Grille des timers -->
        <div class="timers-grid" :class="`cnt-${timer.timers.length}`">
          <div
            v-for="t in timer.timers" :key="t.id"
            class="timer-card"
            :class="{ urgent: t.running && t.secondsLeft <= 10 && !t.done, done: t.done, paused: !t.running && !t.done }"
          >
            <!-- Ring -->
            <div class="ring-wrap">
              <svg class="ring-svg" viewBox="0 0 160 160">
                <defs>
                  <linearGradient :id="`grad-${t.id}`" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%"   :stop-color="t.done ? '#0fd46b' : t.running && t.secondsLeft <= 10 ? '#ef4444' : '#00ffc3'" />
                    <stop offset="50%"  :stop-color="t.done ? '#0fd46b' : '#0099ff'" />
                    <stop offset="100%" :stop-color="t.done ? '#0fd46b' : t.running && t.secondsLeft <= 10 ? '#ef4444' : '#cc44ff'" />
                  </linearGradient>
                </defs>
                <circle class="ring-bg" cx="80" cy="80" r="68" />
                <circle class="ring-track" cx="80" cy="80" r="68"
                  :stroke="`url(#grad-${t.id})`"
                  :stroke-dasharray="CIRC"
                  :stroke-dashoffset="ringOff(t)"
                />
              </svg>
              <div class="ring-center">
                <span class="ring-time">{{ timer.clockOf(t.secondsLeft) }}</span>
                <span class="ring-state" :class="t.done ? 'rs-done' : t.running ? 'rs-run' : 'rs-pause'">
                  {{ t.done ? 'Terminé' : t.running ? 'En cours' : 'Pause' }}
                </span>
              </div>
            </div>

            <!-- Controls -->
            <div class="card-ctrl">
              <button class="ctrl-del" @click="timer.removeTimer(t.id)" title="Supprimer">
                <X :size="14" />
              </button>
              <template v-if="!t.done">
                <button class="ctrl-main" @click="t.running ? timer.pauseTimer(t.id) : timer.resumeTimer(t.id)">
                  <component :is="t.running ? Pause : Play" :size="16" />
                  {{ t.running ? 'Pause' : 'Reprendre' }}
                </button>
              </template>
              <template v-else>
                <button class="ctrl-extend" @click="timer.extendTimer(t.id, 5)">
                  <Plus :size="14" /> +5 min
                </button>
              </template>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ══════════ CHRONOMÈTRE ══════════ -->
    <div v-if="tab === 'sw'" class="pane sw-pane">

      <div class="sw-display">
        <span class="sw-time">{{ swClock }}</span>
        <div v-if="sw.laps.length > 0 || sw.running" class="sw-curtour">
          <span class="sw-tour-lbl">Tour {{ sw.laps.length + 1 }}</span>
          <span class="sw-tour-t">{{ lapClock }}</span>
        </div>
      </div>

      <div class="sw-ctrl">
        <button class="sw-sec-btn" @click="timer.swLap()" :disabled="!sw.running">
          <Flag :size="18" /><span>Tour</span>
        </button>
        <button class="sw-main-btn" @click="swToggle">
          <component :is="sw.running ? Pause : Play" :size="26" />
          <span>{{ sw.running ? 'Pause' : swElapsed > 0 ? 'Reprendre' : 'Start' }}</span>
        </button>
        <button class="sw-sec-btn" @click="timer.swReset()" :disabled="sw.running">
          <RotateCcw :size="18" /><span>Reset</span>
        </button>
      </div>

      <div v-if="sw.laps.length > 0" class="sw-laps">
        <div class="laps-head">
          <span>#</span><span>Tour</span><span>Total</span>
        </div>
        <div
          v-for="lap in [...sw.laps].reverse()" :key="lap.n"
          class="lap-row"
          :class="{ best: lap.n === bestLap, worst: lap.n === worstLap }"
        >
          <span class="lap-n">{{ lap.n }}</span>
          <span class="lap-split">{{ fmtMs(lap.split) }}</span>
          <span class="lap-total">{{ fmtMs(lap.elapsed) }}</span>
        </div>
      </div>
    </div>

  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { Play, Pause, X, Timer, Watch, Flag, RotateCcw, Plus } from 'lucide-vue-next'
import { useTimerStore } from '@/stores/timer'
import type { TimerItem } from '@/stores/timer'

const timer = useTimerStore()
const tab   = ref<'timers' | 'sw'>('timers')

const PRESETS   = [5, 10, 15, 20, 30, 45]
const R         = 68
const CIRC      = +(2 * Math.PI * R).toFixed(2)
const customMin = ref(20)

function adj(d: number) { customMin.value = Math.max(1, Math.min(240, customMin.value + d)) }

function ringOff(t: TimerItem) {
  if (!t.totalSeconds) return 0
  return CIRC * (1 - Math.min(1, Math.max(0, t.secondsLeft / t.totalSeconds)))
}

const sw        = computed(() => timer.sw)
const swElapsed = computed(() => timer.swElapsed)
function swToggle() { sw.value.running ? timer.swPause() : timer.swStart() }

function fmtMs(ms: number) {
  const m  = Math.floor(ms / 60_000)
  const s  = Math.floor((ms % 60_000) / 1_000)
  const cs = Math.floor((ms % 1_000) / 10)
  const p  = (n: number) => String(n).padStart(2, '0')
  return `${p(m)}:${p(s)}.${p(cs)}`
}

const swClock = computed(() => {
  const ms = swElapsed.value
  const h  = Math.floor(ms / 3_600_000)
  const m  = Math.floor((ms % 3_600_000) / 60_000)
  const s  = Math.floor((ms % 60_000) / 1_000)
  const cs = Math.floor((ms % 1_000) / 10)
  const p  = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${p(m)}:${p(s)}.${p(cs)}` : `${p(m)}:${p(s)}.${p(cs)}`
})

const lapClock = computed(() => {
  const prev = sw.value.laps.length ? sw.value.laps[sw.value.laps.length - 1].elapsed : 0
  return fmtMs(Math.max(0, swElapsed.value - prev))
})

const bestLap = computed(() => {
  const l = sw.value.laps; if (l.length < 2) return -1
  return l.reduce((b, x) => x.split < l[b - 1].split ? x.n : b, l[0].n)
})
const worstLap = computed(() => {
  const l = sw.value.laps; if (l.length < 2) return -1
  return l.reduce((w, x) => x.split > l[w - 1].split ? x.n : w, l[0].n)
})
</script>

<style scoped>
.timer-page {
  height: 100%; display: flex; flex-direction: column;
  overflow: hidden; padding: 0 .5rem .5rem;
}

/* ── Tabs ── */
.tabs {
  display: flex; gap: .4rem; flex-shrink: 0;
  padding: .5rem 0 .6rem;
}
.tab {
  display: flex; align-items: center; gap: .45rem;
  padding: .5rem 1.2rem; border-radius: 30px;
  background: rgba(255,255,255,.05); border: 1px solid rgba(255,255,255,.08);
  color: var(--muted); font-size: .84rem; font-weight: 600;
  cursor: pointer; transition: all .18s;
}
.tab:hover { background: rgba(255,255,255,.1); color: var(--ink); }
.tab.active {
  background: rgba(var(--violet-rgb),.14);
  border-color: rgba(var(--violet-rgb),.35);
  color: rgb(var(--violet-rgb));
}
.tab-badge {
  width: 18px; height: 18px; border-radius: 50%;
  background: rgb(var(--violet-rgb)); color: #fff;
  font-size: .6rem; font-weight: 800;
  display: flex; align-items: center; justify-content: center;
}

/* ── Pane ── */
.pane { flex: 1; min-height: 0; display: flex; flex-direction: column; overflow: hidden; }

/* ══ SETUP ══ */
.setup-area {
  flex: 1; display: flex; flex-direction: column; align-items: center;
  justify-content: center; gap: 1.2rem; max-width: 480px; margin: 0 auto; width: 100%;
}
.setup-icon {
  width: 80px; height: 80px; border-radius: 50%;
  background: rgba(var(--violet-rgb),.1); border: 2px solid rgba(var(--violet-rgb),.2);
  display: flex; align-items: center; justify-content: center;
  color: rgba(var(--violet-rgb),.6);
}
.setup-title { font-size: 1.25rem; font-weight: 800; color: var(--ink); margin: 0; }

.presets-row {
  display: grid; grid-template-columns: repeat(6, 1fr); gap: .5rem; width: 100%;
}
.preset-btn {
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: .15rem; padding: .85rem .3rem;
  background: rgba(18, 22, 36, 0.70); border: 1px solid rgba(255,255,255,.12);
  border-radius: 14px; cursor: pointer; transition: all .18s;
}
.preset-btn:hover {
  background: rgba(var(--violet-rgb),.12); border-color: rgba(var(--violet-rgb),.3);
  transform: translateY(-2px);
}
.preset-num  { font-size: 1.5rem; font-weight: 800; color: var(--ink); line-height: 1; }
.preset-unit { font-size: .58rem; color: var(--muted); font-weight: 600; text-transform: uppercase; letter-spacing: .06em; }

.custom-block {
  width: 100%; background: rgba(10, 13, 22, 0.68);
  border: 1px solid rgba(255,255,255,.11); border-radius: 16px;
  padding: 1rem;  display: flex; flex-direction: column; gap: .85rem;
}
.custom-row { display: flex; align-items: center; gap: .4rem; }
.adj-btn {
  padding: .5rem .7rem; border-radius: 10px;
  background: rgba(255,255,255,.07); border: 1px solid rgba(255,255,255,.1);
  color: var(--muted); font-size: .82rem; font-weight: 700; cursor: pointer; transition: all .15s;
}
.adj-btn:hover:not(:disabled) { background: rgba(255,255,255,.14); color: var(--ink); }
.adj-btn:disabled { opacity: .2; cursor: not-allowed; }
.custom-display {
  flex: 1; text-align: center; display: flex; align-items: baseline; justify-content: center; gap: .3rem;
}
.custom-num  { font-size: 2.8rem; font-weight: 800; color: var(--ink); line-height: 1; font-variant-numeric: tabular-nums; }
.custom-unit { font-size: .9rem; font-weight: 600; color: var(--muted); }

.start-btn {
  display: flex; align-items: center; justify-content: center; gap: .5rem;
  width: 100%; padding: .85rem; border-radius: 12px;
  background: linear-gradient(135deg, rgb(var(--violet-rgb)), #0099ff);
  color: #fff; font-size: 1rem; font-weight: 700; border: none;
  cursor: pointer; transition: all .2s;
  box-shadow: 0 4px 20px rgba(var(--violet-rgb),.35);
}
.start-btn:hover { opacity: .9; transform: translateY(-1px); box-shadow: 0 6px 28px rgba(var(--violet-rgb),.5); }
.start-btn:active { transform: scale(.97); }

/* ══ ACTIF ══ */
.active-area { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: .5rem; overflow: hidden; }

.addbar {
  display: flex; align-items: center; gap: .4rem; flex-shrink: 0;
  background: rgba(10, 13, 22, 0.68); border: 1px solid rgba(255,255,255,.11);
  border-radius: 12px; padding: .45rem .7rem; flex-wrap: wrap;
}
.addbar-label { font-size: .62rem; color: var(--faint); font-weight: 700; text-transform: uppercase; letter-spacing: .06em; }
.add-chip {
  background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.1);
  border-radius: 20px; color: var(--muted); font-size: .78rem; font-weight: 700;
  padding: .25rem .6rem; cursor: pointer; transition: all .15s;
}
.add-chip small { font-size: .6rem; }
.add-chip:hover { background: rgba(var(--violet-rgb),.12); border-color: rgba(var(--violet-rgb),.3); color: rgb(var(--violet-rgb)); }
.add-custom { display: flex; align-items: center; gap: .28rem; margin-left: auto; }
.add-adj {
  width: 22px; height: 22px; border-radius: 50%;
  background: rgba(255,255,255,.07); border: 1px solid rgba(255,255,255,.1);
  color: var(--muted); font-size: .78rem; font-weight: 700;
  cursor: pointer; display: flex; align-items: center; justify-content: center; transition: all .15s;
}
.add-adj:hover:not(:disabled) { background: rgba(255,255,255,.15); color: var(--ink); }
.add-adj:disabled { opacity: .25; cursor: not-allowed; }
.add-num { font-size: .82rem; font-weight: 700; color: var(--ink); min-width: 24px; text-align: center; font-variant-numeric: tabular-nums; }
.add-go {
  width: 22px; height: 22px; border-radius: 50%; border: none;
  background: rgb(var(--violet-rgb)); color: #fff;
  display: flex; align-items: center; justify-content: center; cursor: pointer; transition: all .15s;
}
.add-go:hover { opacity: .85; }

/* Grille timers */
.timers-grid { flex: 1; display: grid; gap: .6rem; min-height: 0; }
.cnt-1 { grid-template-columns: 1fr; max-width: 340px; margin: 0 auto; width: 100%; }
.cnt-2 { grid-template-columns: 1fr 1fr; }
.cnt-3, .cnt-4 { grid-template-columns: 1fr 1fr; }

.timer-card {
  display: flex; flex-direction: column; align-items: center;
  gap: .6rem; padding: .9rem .7rem .75rem;
  border-radius: 20px; border: 1px solid rgba(255,255,255,.11);
  background: rgba(10, 13, 22, 0.70);
  transition: all .3s;
}
.timer-card.urgent {
  background: rgba(239,68,68,.06); border-color: rgba(239,68,68,.25);
  box-shadow: 0 0 24px rgba(239,68,68,.2);
}
.timer-card.done {
  background: rgba(15,212,107,.05); border-color: rgba(15,212,107,.22);
  box-shadow: 0 0 20px rgba(15,212,107,.15);
}
.timer-card.paused {
  background: rgba(251,191,36,.04); border-color: rgba(251,191,36,.18);
}

/* Ring */
.ring-wrap {
  position: relative; width: 100%; max-width: 180px; aspect-ratio: 1;
  display: flex; align-items: center; justify-content: center;
}
.cnt-3 .ring-wrap, .cnt-4 .ring-wrap { max-width: 148px; }
.ring-svg { position: absolute; inset: 0; width: 100%; height: 100%; transform: rotate(-90deg); }
.ring-bg    { fill: none; stroke: rgba(255,255,255,.06); stroke-width: 8; }
.ring-track { fill: none; stroke-width: 8; stroke-linecap: round; transition: stroke-dashoffset .9s linear; filter: drop-shadow(0 0 5px rgba(0,255,195,.4)); }
.timer-card.urgent .ring-track { filter: drop-shadow(0 0 6px rgba(239,68,68,.6)); }
.ring-center {
  position: relative; z-index: 1;
  display: flex; flex-direction: column; align-items: center; gap: .2rem;
}
.ring-time  { font-size: clamp(1.3rem, 5vw, 2rem); font-weight: 800; color: var(--ink); font-variant-numeric: tabular-nums; letter-spacing: -.03em; line-height: 1; }
.cnt-1 .ring-time { font-size: clamp(2rem, 9vw, 3.2rem); }
.ring-state { font-size: .6rem; font-weight: 700; padding: .14rem .5rem; border-radius: 20px; letter-spacing: .04em; }
.rs-run   { background: rgba(0,255,195,.1); border: 1px solid rgba(0,255,195,.28); color: #00ffc3; }
.rs-pause { background: rgba(251,191,36,.1); border: 1px solid rgba(251,191,36,.28); color: #fbbf24; }
.rs-done  { background: rgba(15,212,107,.12); border: 1px solid rgba(15,212,107,.3); color: var(--emerald); }

/* Controls */
.card-ctrl { display: flex; align-items: center; gap: .4rem; width: 100%; }
.ctrl-del {
  width: 34px; height: 34px; border-radius: 10px; flex-shrink: 0;
  background: rgba(255,255,255,.05); border: 1px solid rgba(255,255,255,.09);
  color: var(--muted); display: flex; align-items: center; justify-content: center;
  cursor: pointer; transition: all .15s;
}
.ctrl-del:hover { background: rgba(239,68,68,.14); border-color: rgba(239,68,68,.3); color: #f87171; }
.ctrl-main {
  flex: 1; display: flex; align-items: center; justify-content: center; gap: .35rem;
  padding: .55rem .8rem; border-radius: 10px; border: none;
  background: linear-gradient(135deg, rgb(var(--violet-rgb)), #0099ff);
  color: #fff; font-size: .8rem; font-weight: 700; cursor: pointer; transition: all .15s;
  box-shadow: 0 2px 12px rgba(var(--violet-rgb),.3);
}
.ctrl-main:hover { opacity: .9; }
.ctrl-extend {
  flex: 1; display: flex; align-items: center; justify-content: center; gap: .3rem;
  padding: .55rem .8rem; border-radius: 10px;
  background: rgba(15,212,107,.1); border: 1px solid rgba(15,212,107,.3);
  color: var(--emerald); font-size: .8rem; font-weight: 700; cursor: pointer; transition: all .15s;
}
.ctrl-extend:hover { background: rgba(15,212,107,.2); }

/* ══ CHRONOMÈTRE ══ */
.sw-pane { align-items: center; justify-content: center; gap: 1rem; padding: 1rem 0; }

.sw-display { display: flex; flex-direction: column; align-items: center; gap: .4rem; }
.sw-time {
  font-size: clamp(3.5rem, 15vw, 6rem); font-weight: 800;
  font-variant-numeric: tabular-nums; letter-spacing: -.05em;
  background: linear-gradient(135deg, #00ffc3, #0099ff, #cc44ff);
  -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text;
  line-height: 1;
}
.sw-curtour { display: flex; align-items: center; gap: .65rem; }
.sw-tour-lbl { font-size: .82rem; color: var(--muted); font-weight: 600; }
.sw-tour-t   { font-size: .88rem; color: var(--ink); font-weight: 700; font-variant-numeric: tabular-nums; }

.sw-ctrl { display: flex; gap: .85rem; align-items: center; }
.sw-sec-btn, .sw-main-btn {
  display: flex; flex-direction: column; align-items: center; gap: .28rem;
  border: none; border-radius: 16px; cursor: pointer; transition: all .18s;
  font-size: .75rem; font-weight: 700;
}
.sw-sec-btn {
  padding: .9rem 1.4rem;
  background: rgba(255,255,255,.07); border: 1px solid rgba(255,255,255,.12); color: var(--muted);
}
.sw-sec-btn:hover:not(:disabled) { background: rgba(255,255,255,.14); color: var(--ink); }
.sw-sec-btn:disabled { opacity: .3; cursor: not-allowed; }
.sw-main-btn {
  padding: 1.1rem 2.6rem; min-width: 150px;
  background: linear-gradient(135deg, rgb(var(--violet-rgb)), #0099ff);
  color: #fff; box-shadow: 0 0 28px rgba(var(--violet-rgb),.4), 0 4px 12px rgba(0,0,0,.4);
}
.sw-main-btn:hover { opacity: .9; transform: translateY(-1px); }
.sw-main-btn:active, .sw-sec-btn:active { transform: scale(.96); }

/* Laps */
.sw-laps {
  width: 100%; max-width: 460px; flex-shrink: 1; overflow-y: auto;
  background: rgba(255,255,255,.025); border: 1px solid rgba(255,255,255,.07);
  border-radius: 14px; max-height: 220px;
}
.laps-head {
  display: grid; grid-template-columns: 32px 1fr 1fr;
  padding: .4rem .9rem;
  font-size: .6rem; font-weight: 700; text-transform: uppercase; letter-spacing: .07em; color: var(--faint);
  border-bottom: 1px solid rgba(255,255,255,.06);
  position: sticky; top: 0; background: rgba(10,14,12,.95);
}
.lap-row {
  display: grid; grid-template-columns: 32px 1fr 1fr;
  padding: .5rem .9rem;
  border-bottom: 1px solid rgba(255,255,255,.04);
  font-variant-numeric: tabular-nums; font-size: .84rem; color: var(--ink);
}
.lap-row:last-child { border-bottom: none; }
.lap-row.best  { background: rgba(15,212,107,.07); }
.lap-row.worst { background: rgba(239,68,68,.06); }
.lap-n { color: var(--muted); font-weight: 600; }
.lap-split { font-weight: 700; }
.lap-row.best  .lap-split { color: var(--emerald); }
.lap-row.worst .lap-split { color: #f87171; }
.lap-total { color: var(--muted); font-size: .78rem; }
</style>
