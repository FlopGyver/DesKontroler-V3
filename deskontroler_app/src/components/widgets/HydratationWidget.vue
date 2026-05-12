<template>
  <div class="hydra-root" data-no-page-swipe @click="handleClick">

    <!-- ── OVERLAY RAPPEL ── -->
    <Transition name="reminder-fade">
      <div v-if="reminderActive" class="reminder-overlay" :class="{ confirmed: reminderConfirmed }">
        <template v-if="reminderConfirmed">
          <div class="reminder-drop">✅</div>
          <span class="reminder-title">Bien joué !</span>
          <span class="reminder-hint">Retour dans quelques secondes…</span>
        </template>
        <template v-else>
          <div class="reminder-drop">💧</div>
          <span class="reminder-title">Boire de l'eau !</span>
          <span class="reminder-hint">Tape pour valider +250ml</span>
          <div class="reminder-pulse-ring" />
        </template>
      </div>
    </Transition>

    <!-- ── Contenu normal ── -->
    <div class="hydra-content" :class="{ dimmed: reminderActive }">

      <!-- Timer jusqu'au prochain rappel -->
      <div class="hydra-timer" :class="{ soon: minutesLeft <= 5 && minutesLeft > 0 }">
        <div class="icon-chip-cyan small">
          <Bell :size="11" />
        </div>
        <span class="timer-lbl">
          <template v-if="minutesLeft <= 0">Boire !</template>
          <template v-else>{{ minutesLeft }}min</template>
        </span>
      </div>

      <!-- Goutte SVG -->
      <div class="drop-wrap">
        <svg class="drop-svg" viewBox="0 0 100 130" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <clipPath id="drop-clip">
              <path d="M50 8 C50 8, 8 62, 8 82 A42 42 0 0 0 92 82 C92 62, 50 8, 50 8Z" />
            </clipPath>
            <linearGradient id="water-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%"   stop-color="#22d3ee" />
              <stop offset="100%" stop-color="#0891b2" />
            </linearGradient>
          </defs>

          <!-- Fond -->
          <path
            d="M50 8 C50 8, 8 62, 8 82 A42 42 0 0 0 92 82 C92 62, 50 8, 50 8Z"
            fill="rgba(34,211,238,.08)"
            stroke="rgba(34,211,238,.3)"
            stroke-width="1.5"
          />

          <!-- Eau -->
          <rect
            x="0" :y="waterRectY"
            width="100" height="130"
            fill="url(#water-grad)"
            clip-path="url(#drop-clip)"
            style="transition: y .7s cubic-bezier(.4,0,.2,1);"
          />

          <!-- Vague -->
          <path
            v-if="hydraCount > 0"
            :d="`M8 ${waterRectY+2} Q30 ${waterRectY-3} 50 ${waterRectY+2} Q70 ${waterRectY+7} 92 ${waterRectY+2}`"
            fill="none" stroke="rgba(165,243,252,.55)" stroke-width="1.5"
            clip-path="url(#drop-clip)" style="transition: d .7s;"
          />

          <!-- % -->
          <text
            x="50" y="90"
            text-anchor="middle" dominant-baseline="middle"
            :fill="hydraCount > 4 ? '#fff' : 'rgba(34,211,238,.9)'"
            font-size="19" font-weight="800" font-family="system-ui"
          >{{ Math.round(fillPct) }}%</text>
        </svg>
      </div>

      <!-- Infos ml -->
      <div class="hydra-info">
        <span class="hydra-ml">{{ hydraCount * 250 }}<em>ml</em></span>
        <span class="hydra-sep">/</span>
        <span class="hydra-goal">2 000ml</span>
      </div>

      <!-- Hint -->
      <div class="hydra-hint">
        <Droplets :size="12" /> +250ml / tap
      </div>

    </div>

    <!-- Reset -->
    <button class="reset-btn" @click.stop="resetCount" title="Reset">
      <RotateCcw :size="12" />
    </button>

  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { Droplets, RotateCcw, Bell } from 'lucide-vue-next'
import { useConfigStore } from '@/stores/config'

const emit   = defineEmits<{ reminder: []; drank: [] }>()
const router = useRouter()
const config = useConfigStore()

const HYDRA_KEY     = 'desk-hydra-v1'
const LASTDRINK_KEY = 'desk-hydra-lastdrink'
const MAX_GLASSES   = 8
const REMIND_MS     = 60 * 60 * 1000
const DROP_TOP      = 10
const DROP_BOTTOM   = 124

// ── Compteur journalier ──────────────────────────────────
function loadCount(): number {
  try {
    const raw = localStorage.getItem(HYDRA_KEY)
    if (!raw) return 0
    const { count, date } = JSON.parse(raw)
    return date === new Date().toDateString() ? (count ?? 0) : 0
  } catch { return 0 }
}

const hydraCount = ref(loadCount())
watch(hydraCount, v => {
  localStorage.setItem(HYDRA_KEY, JSON.stringify({ count: v, date: new Date().toDateString() }))
})

const fillPct    = computed(() => Math.min(100, (hydraCount.value / MAX_GLASSES) * 100))
const waterRectY = computed(() => {
  const range = DROP_BOTTOM - DROP_TOP
  return DROP_BOTTOM - (fillPct.value / 100) * range
})

// ── Vérification PC en ligne ─────────────────────────────
const pcOnline = ref(false)
let _pcCheckIv: ReturnType<typeof setInterval> | null = null

async function checkPcOnline() {
  const url = config.settings.media_bridge_url || 'http://192.168.1.27:8080'
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), 1500)
  try {
    await fetch(url, { signal: ctrl.signal, mode: 'no-cors' })
    clearTimeout(t)
    pcOnline.value = true
  } catch {
    clearTimeout(t)
    pcOnline.value = false
  }
}

// ── Rappel 1h ───────────────────────────────────────────
const lastDrinkTime     = ref(parseInt(localStorage.getItem(LASTDRINK_KEY) || '0'))
const reminderActive    = ref(false)
const reminderConfirmed = ref(false)
const minutesLeft       = ref(0)
let _reminderInterval: ReturnType<typeof setInterval> | null = null
let _navTimeout: ReturnType<typeof setTimeout> | null = null

function updateReminder() {
  if (reminderConfirmed.value) return
  const elapsed   = Date.now() - lastDrinkTime.value
  const remaining = REMIND_MS - elapsed
  if (remaining <= 0) {
    minutesLeft.value = 0
    if (!reminderActive.value && pcOnline.value) {
      reminderActive.value = true
      emit('reminder')
    }
  } else {
    minutesLeft.value    = Math.ceil(remaining / 60000)
    reminderActive.value = false
  }
}

onMounted(async () => {
  if (!lastDrinkTime.value) {
    lastDrinkTime.value = Date.now()
    localStorage.setItem(LASTDRINK_KEY, String(lastDrinkTime.value))
  }
  await checkPcOnline()
  _pcCheckIv        = setInterval(checkPcOnline, 5 * 60_000)
  updateReminder()
  _reminderInterval = setInterval(updateReminder, 30_000)
})

onUnmounted(() => {
  if (_reminderInterval) clearInterval(_reminderInterval)
  if (_pcCheckIv)        clearInterval(_pcCheckIv)
  if (_navTimeout)       clearTimeout(_navTimeout)
})

// ── Actions ─────────────────────────────────────────────
function handleClick() {
  if (reminderActive.value && !reminderConfirmed.value) {
    // Valide la consommation, affiche confirmation 4s puis navigue vers météo
    if (hydraCount.value < MAX_GLASSES) hydraCount.value++
    lastDrinkTime.value = Date.now()
    localStorage.setItem(LASTDRINK_KEY, String(lastDrinkTime.value))
    minutesLeft.value    = Math.ceil(REMIND_MS / 60000)
    emit('drank')
    reminderConfirmed.value = true
    _navTimeout = setTimeout(() => {
      reminderActive.value    = false
      reminderConfirmed.value = false
      if (router.currentRoute.value.path === '/') router.push('/meteo')
    }, 4000)
  } else if (!reminderActive.value) {
    if (hydraCount.value < MAX_GLASSES) hydraCount.value++
    lastDrinkTime.value = Date.now()
    localStorage.setItem(LASTDRINK_KEY, String(lastDrinkTime.value))
    minutesLeft.value    = Math.ceil(REMIND_MS / 60000)
    emit('drank')
  }
}

function resetCount() {
  hydraCount.value        = 0
  lastDrinkTime.value     = Date.now()
  localStorage.setItem(LASTDRINK_KEY, String(lastDrinkTime.value))
  reminderActive.value    = false
  reminderConfirmed.value = false
  minutesLeft.value       = Math.ceil(REMIND_MS / 60000)
  if (_navTimeout) { clearTimeout(_navTimeout); _navTimeout = null }
}
</script>

<style scoped>
.hydra-root {
  position: relative;
  width: 100%; height: 100%;
  display: flex; flex-direction: column;
  align-items: center; justify-content: center;
  gap: 5px;
  padding: .6rem .4rem .5rem;
  cursor: pointer;
  overflow: hidden;
  box-sizing: border-box;
  z-index: 1;
}

/* ── Contenu ── */
.hydra-content {
  display: flex; flex-direction: column;
  align-items: center; width: 100%; flex: 1;
  gap: 5px; transition: opacity .3s;
  min-height: 0;
}
.hydra-content.dimmed { opacity: .15; }

/* ── Timer ── */
.hydra-timer {
  display: flex; align-items: center; gap: 5px;
  padding: .2rem .55rem;
  background: rgba(var(--cyan-rgb), .1);
  border: 1px solid rgba(var(--cyan-rgb), .2);
  border-radius: 20px;
  flex-shrink: 0;
}
.hydra-timer.soon {
  background: rgba(251,191,36,.12);
  border-color: rgba(251,191,36,.3);
}
.hydra-timer.soon .timer-lbl { color: #fbbf24; }
.timer-lbl { font-size: .72rem; font-weight: 700; color: rgb(var(--cyan-rgb)); }

/* ── Goutte ── */
.drop-wrap {
  flex: 1; min-height: 0;
  display: flex; align-items: center; justify-content: center;
  width: 100%;
}
.drop-svg {
  max-height: 100%; max-width: 100%;
  height: 100%; width: auto;
  filter: drop-shadow(0 2px 12px rgba(34,211,238,.25));
}

/* ── Infos ── */
.hydra-info {
  display: flex; align-items: baseline; gap: 4px;
  font-variant-numeric: tabular-nums; flex-shrink: 0;
}
.hydra-ml {
  font-size: 1rem; font-weight: 800; color: var(--ink);
}
.hydra-ml em { font-style: normal; font-size: .65rem; color: var(--muted); margin-left: 1px; }
.hydra-sep  { font-size: .72rem; color: var(--faint); }
.hydra-goal { font-size: .72rem; color: var(--faint); font-weight: 600; }

/* ── Hint ── */
.hydra-hint {
  display: flex; align-items: center; gap: 3px;
  font-size: .68rem; color: var(--faint); flex-shrink: 0;
}
.hydra-hint svg { color: rgb(var(--cyan-rgb)); }

/* ── Icon chip cyan ── */
.icon-chip-cyan {
  --tile-rgb: var(--cyan-rgb);
  width: 30px; height: 30px; border-radius: 9px;
  background: rgba(var(--tile-rgb), .18);
  border: 1px solid rgba(var(--tile-rgb), .28);
  display: flex; align-items: center; justify-content: center;
  color: rgb(var(--tile-rgb));
}
.icon-chip-cyan.small { width: 20px; height: 20px; border-radius: 6px; }

/* ── Reset ── */
.reset-btn {
  position: absolute; top: 7px; right: 7px;
  background: none; border: none;
  color: var(--faint); cursor: pointer;
  padding: 3px; border-radius: 5px;
  display: flex; align-items: center; z-index: 10;
  transition: color .15s, background .15s;
}
.reset-btn:hover { color: var(--danger); background: rgba(239,68,68,.1); }

/* ══════════════════════════════════
   OVERLAY RAPPEL
   ══════════════════════════════════ */
.reminder-overlay {
  position: absolute; inset: 0; z-index: 20;
  display: flex; flex-direction: column;
  align-items: center; justify-content: center;
  gap: .6rem;
  background: radial-gradient(
    ellipse at center,
    rgba(34,211,238,.18) 0%,
    rgba(8,145,178,.08) 100%
  );
  cursor: pointer;
}
.reminder-drop {
  font-size: 2.6rem; line-height: 1;
  animation: drop-bounce .8s ease-in-out infinite alternate;
}
@keyframes drop-bounce {
  from { transform: translateY(-4px); }
  to   { transform: translateY(4px); }
}
.reminder-title {
  font-size: 1rem; font-weight: 800;
  color: rgb(var(--cyan-rgb));
  text-shadow: 0 0 20px rgba(34,211,238,.5);
  letter-spacing: -.01em;
}
.reminder-hint {
  font-size: .75rem; color: var(--muted);
}
.reminder-pulse-ring {
  position: absolute; inset: 8px;
  border-radius: calc(var(--radius) - 4px);
  border: 2px solid rgba(34,211,238,.5);
  animation: ring-pulse 1.8s ease-in-out infinite;
  pointer-events: none;
}
@keyframes ring-pulse {
  0%,100% { opacity: .4; transform: scale(1); }
  50%     { opacity: .9; transform: scale(1.01); }
}

.reminder-overlay.confirmed {
  background: radial-gradient(
    ellipse at center,
    rgba(15,212,107,.20) 0%,
    rgba(8,100,50,.08) 100%
  );
}
.reminder-overlay.confirmed .reminder-title { color: var(--emerald); }

/* ── Reminder transition ── */
.reminder-fade-enter-active, .reminder-fade-leave-active { transition: opacity .3s ease; }
.reminder-fade-enter-from, .reminder-fade-leave-to { opacity: 0; }
</style>
