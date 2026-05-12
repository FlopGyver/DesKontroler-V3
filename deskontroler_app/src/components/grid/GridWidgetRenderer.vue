<template>
  <div class="gwr-root" :class="[bgClass, editMode ? 'gwr-editing' : '']" :style="bgStyle">

    <!-- Overlay edit mode -->
    <div v-if="editMode" class="gwr-overlay">
      <button class="gwr-del" @click.stop="$emit('delete')"><X :size="14" /></button>
      <span class="gwr-type-lbl">{{ typeLabel[w.type] ?? w.type }}</span>
      <button v-if="isConfigurable" class="gwr-edit" @click.stop="$emit('edit')">
        <Pencil :size="13" />
      </button>
    </div>

    <!-- ── button-mqtt ── -->
    <MqttButtonWidget v-if="w.type === 'button-mqtt'" :widget="w" :edit-mode="false" />

    <!-- ── button-ha ── -->
    <div v-else-if="w.type === 'button-ha'" class="gw-ha-btn"
      :class="haIsOn ? 'ha-btn-on' : ''" @click="toggleHa">
      <div class="gw-ha-btn-ico"><component :is="iconComponent" :size="24" /></div>
      <span class="gw-ha-btn-lbl">{{ w.label || w.entity_id }}</span>
    </div>

    <!-- ── clock ── -->
    <div v-else-if="w.type === 'clock'" class="gw-clock">
      <span class="gw-clock-time">{{ clockStr }}</span>
      <span class="gw-clock-date">{{ dateStr }}</span>
    </div>

    <!-- ── label ── -->
    <div v-else-if="w.type === 'label'" class="gw-label">
      {{ w.text || w.label || 'Texte' }}
    </div>

    <!-- ── iframe ── -->
    <iframe v-else-if="w.type === 'iframe'" :src="w.url" class="gw-iframe"
      sandbox="allow-scripts allow-same-origin" />

    <!-- ── ha-entity : valeur courante ── -->
    <div v-else-if="w.type === 'ha-entity' && w.displayMode !== 'chart'" class="gw-entity-state-view">
      <div class="gw-entity-icon-wrap"><component :is="iconComponent" :size="22" /></div>
      <div class="gw-entity-main">
        <div class="gw-entity-val">
          <span class="gw-entity-num">{{ entityNumeric }}</span>
          <span class="gw-entity-unit">{{ displayUnit }}</span>
        </div>
        <div class="gw-entity-lbl">{{ w.label || w.entity_id }}</div>
      </div>
    </div>

    <!-- ── ha-entity : courbe ── -->
    <div v-else-if="w.type === 'ha-entity' && w.displayMode === 'chart'" class="gw-entity-chart-view">
      <div class="gw-chart-header">
        <div class="gw-chart-icon-wrap"><component :is="iconComponent" :size="15" /></div>
        <span class="gw-chart-lbl">{{ w.label || w.entity_id }}</span>
        <span class="gw-chart-current">{{ entityNumeric }}<em>{{ displayUnit }}</em></span>
      </div>
      <div class="gw-chart-area">
        <svg v-if="chartPoints.length > 1" class="gw-sparkline" viewBox="0 0 200 60" preserveAspectRatio="none">
          <defs>
            <linearGradient id="spark-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%"   :stop-color="`rgb(${currentAccentRgb})`" stop-opacity=".6" />
              <stop offset="100%" :stop-color="`rgb(${currentAccentRgb})`" stop-opacity="0"  />
            </linearGradient>
          </defs>
          <path :d="sparklineFill" fill="url(#spark-grad)" opacity=".3" />
          <polyline :points="sparklinePoints" class="spark-line" />
          <circle v-if="lastPoint" :cx="lastPoint.x" :cy="lastPoint.y" r="3" class="spark-dot" />
        </svg>
        <div v-else-if="chartLoading" class="gw-chart-empty">Chargement…</div>
        <div v-else class="gw-chart-empty">Aucune donnée</div>
      </div>
      <div class="gw-chart-footer">
        <span>{{ chartMin }}{{ displayUnit }}</span>
        <span class="gw-chart-range-lbl">24h</span>
        <span>{{ chartMax }}{{ displayUnit }}</span>
      </div>
    </div>

    <!-- ── weather (mini) ── -->
    <WeatherInfoWidget v-else-if="w.type === 'weather'" />

    <!-- ── media (mini) ── -->
    <MediaWidget v-else-if="w.type === 'media'" />

    <!-- ── timer ── -->
    <div v-else-if="w.type === 'timer'" class="gw-timer">
      <span class="gw-timer-clock">{{ timer.timers[0] ? timer.clockOf(timer.timers[0].secondsLeft) : '00:00' }}</span>
      <span class="gw-timer-lbl">{{ timer.timers[0]?.running ? '▶ En cours' : 'Aucun timer' }}</span>
    </div>

    <!-- ── light ── -->
    <LightWidget v-else-if="w.type === 'light'" :widget="w" />

    <!-- ── cover ── -->
    <CoverWidget v-else-if="w.type === 'cover'" :widget="w" />

    <!-- ── fallback ── -->
    <div v-else class="gw-unknown">{{ w.type }}</div>

  </div>
</template>

<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted, watch } from 'vue'
import {
  X, Pencil, Circle, ToggleLeft, Lightbulb, Thermometer,
  Clock, Globe, Music, Timer, Wifi, Home,
  Flame, Layers, Volume2, BarChart2,
  Wrench, LampDesk, LampCeiling, Power, Fan,
  Droplets, Star, Zap,
} from 'lucide-vue-next'
import type { WidgetConfig } from '@/types'
import { useHaStore }    from '@/stores/ha'
import { useTimerStore } from '@/stores/timer'
import MqttButtonWidget  from '@/components/widgets/MqttButtonWidget.vue'
import WeatherInfoWidget from '@/components/widgets/WeatherInfoWidget.vue'
import MediaWidget       from '@/components/widgets/MediaWidget.vue'
import CoverWidget       from '@/components/widgets/CoverWidget.vue'
import LightWidget       from '@/components/widgets/LightWidget.vue'

const props = defineProps<{ widget: WidgetConfig; editMode: boolean }>()
defineEmits<{ (e: 'delete'): void; (e: 'edit'): void }>()

const w     = computed(() => props.widget)
const ha    = useHaStore()
const timer = useTimerStore()

// ── Icons ─────────────────────────────────────────────────
const WIDGET_ICONS: Record<string, unknown> = {
  Circle, ToggleLeft, Lightbulb, Thermometer, Clock, Globe,
  Music, Timer, Wifi, Home, Flame, Layers, Volume2,
  BarChart2, Wrench, LampDesk, LampCeiling, Power, Fan,
  Droplets, Star, Zap, X,
}
const iconComponent = computed(() => WIDGET_ICONS[w.value.icon ?? 'Circle'] ?? Circle)

const typeLabel: Record<string, string> = {
  'button-mqtt': 'Bouton MQTT', 'button-ha': 'Bouton HA',
  'clock': 'Horloge', 'label': 'Texte', 'iframe': 'iFrame',
  'ha-entity': 'Entité HA', 'weather': 'Météo', 'media': 'Média', 'timer': 'Timer',
  'cover': 'Volet', 'light': 'Lumière',
}
const CONFIGURABLE_TYPES = new Set(['button-mqtt','button-ha','ha-entity','label','iframe','clock','cover','light'])
const isConfigurable = computed(() => CONFIGURABLE_TYPES.has(w.value.type))

// ── Couleur de fond / accent ─────────────────────────────
const COLOR_RGBA: Record<string, string> = {
  green:  '15,212,107',
  blue:   '56,189,248',
  purple: '167,139,250',
  amber:  '251,191,36',
  rose:   '251,113,133',
  cyan:   '34,211,238',
}
const bgClass = computed(() => '')
const bgStyle = computed((): Record<string, string> => {
  const c = w.value.bgColor
  if (!c) return {}
  const rgb = COLOR_RGBA[c] ?? '200,210,230'
  return { '--accent-rgb': rgb }
})
const currentAccentRgb = computed(() => COLOR_RGBA[w.value.bgColor ?? ''] ?? '15,212,107')

// ── HA entity ─────────────────────────────────────────────
const haEntity = computed(() => w.value.entity_id ? ha.entities[w.value.entity_id] : undefined)
const haIsOn   = computed(() => haEntity.value?.state === 'on')

const entityNumeric = computed(() => {
  const raw = haEntity.value?.state
  if (!raw || raw === 'unavailable' || raw === 'unknown') return '—'
  const n = parseFloat(raw)
  return isNaN(n) ? raw : (Number.isInteger(n) ? String(n) : n.toFixed(1))
})

const displayUnit = computed(() => {
  if (w.value.unit) return w.value.unit
  return (haEntity.value?.attributes as Record<string, unknown>)?.unit_of_measurement as string ?? ''
})

function toggleHa() {
  if (!w.value.entity_id) return
  ha.toggle(w.value.entity_id)
}

// ── Sparkline chart ───────────────────────────────────────
interface ChartPoint { t: number; v: number }
const chartData    = ref<ChartPoint[]>([])
const chartLoading = ref(false)

async function loadChart() {
  if (!w.value.entity_id) return
  chartLoading.value = true
  chartData.value = await ha.fetchHistory(w.value.entity_id, 24)
  chartLoading.value = false
}

// Coordonnées SVG (viewBox 200×60)
const chartPoints = computed(() => chartData.value)

const chartMin = computed(() => {
  if (!chartPoints.value.length) return '—'
  return Math.min(...chartPoints.value.map(p => p.v)).toFixed(1)
})
const chartMax = computed(() => {
  if (!chartPoints.value.length) return '—'
  return Math.max(...chartPoints.value.map(p => p.v)).toFixed(1)
})

const sparklinePoints = computed(() => {
  const pts = chartPoints.value
  if (pts.length < 2) return ''
  const tMin = pts[0].t, tMax = pts[pts.length - 1].t
  const vMin = Math.min(...pts.map(p => p.v))
  const vMax = Math.max(...pts.map(p => p.v))
  const vRange = vMax - vMin || 1
  return pts.map(p => {
    const x = ((p.t - tMin) / (tMax - tMin)) * 196 + 2
    const y = 56 - ((p.v - vMin) / vRange) * 52
    return `${x.toFixed(1)},${y.toFixed(1)}`
  }).join(' ')
})

const sparklineFill = computed(() => {
  const pts = chartPoints.value
  if (pts.length < 2) return ''
  const tMin = pts[0].t, tMax = pts[pts.length - 1].t
  const vMin = Math.min(...pts.map(p => p.v))
  const vMax = Math.max(...pts.map(p => p.v))
  const vRange = vMax - vMin || 1
  const coords = pts.map(p => {
    const x = ((p.t - tMin) / (tMax - tMin)) * 196 + 2
    const y = 56 - ((p.v - vMin) / vRange) * 52
    return `${x.toFixed(1)},${y.toFixed(1)}`
  })
  return `M${coords[0]} L${coords.slice(1).join(' L')} L${(196 + 2).toFixed(1)},60 L2,60 Z`
})

const lastPoint = computed(() => {
  const pts = chartPoints.value
  if (pts.length < 2) return null
  const p    = pts[pts.length - 1]
  const tMin = pts[0].t, tMax = pts[pts.length - 1].t
  const vMin = Math.min(...pts.map(q => q.v))
  const vMax = Math.max(...pts.map(q => q.v))
  const vRange = vMax - vMin || 1
  return {
    x: ((p.t - tMin) / (tMax - tMin)) * 196 + 2,
    y: 56 - ((p.v - vMin) / vRange) * 52,
  }
})

// ── Clock ─────────────────────────────────────────────────
const _now    = ref(new Date())
let   _clockIv: ReturnType<typeof setInterval> | null = null
const clockStr = computed(() => {
  const d = _now.value
  return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}:${String(d.getSeconds()).padStart(2,'0')}`
})
const dateStr = computed(() =>
  _now.value.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })
)

onMounted(() => {
  if (w.value.type === 'clock') _clockIv = setInterval(() => { _now.value = new Date() }, 1000)
  if (w.value.type === 'ha-entity' && w.value.displayMode === 'chart') loadChart()
})
onUnmounted(() => { if (_clockIv) clearInterval(_clockIv) })

// Recharger si entity_id ou displayMode change
watch(() => [w.value.entity_id, w.value.displayMode], () => {
  if (w.value.type === 'ha-entity' && w.value.displayMode === 'chart') loadChart()
})
</script>

<style scoped>
/* ── Tile glass shell ────────────────────────────────────── */
.gwr-root {
  --accent-rgb: 200, 210, 230;

  width: 100%; height: 100%;
  position: relative;
  display: flex; align-items: stretch;
  border-radius: var(--radius);
  overflow: hidden;

  background: linear-gradient(
    145deg,
    rgba(var(--accent-rgb), .11) 0%,
    rgba(var(--accent-rgb), .04) 52%,
    rgba(5, 8, 15, .55) 100%
  );
  border: 1px solid rgba(var(--accent-rgb), .22);
  box-shadow:
    0 4px 28px rgba(0,0,0,.55),
    0 0 0 1px rgba(var(--accent-rgb), .07),
    inset 0 1px 0 rgba(255,255,255,.08);

  transition: border-color .2s, box-shadow .2s;
}

/* Top reflection shimmer */
.gwr-root::before {
  content: '';
  position: absolute;
  top: 0; left: 0; right: 0; height: 45%;
  background: linear-gradient(to bottom, rgba(255,255,255,.05) 0%, transparent 100%);
  pointer-events: none; z-index: 0; border-radius: inherit;
}

/* Accent glow line across the top */
.gwr-root::after {
  content: '';
  position: absolute;
  top: 0; left: 6%; right: 6%; height: 1px;
  background: linear-gradient(90deg, transparent, rgba(var(--accent-rgb), .65), transparent);
  pointer-events: none; z-index: 1;
}

/* ── Overlay edit ── */
.gwr-overlay {
  position: absolute; inset: 0; z-index: 20;
  background: rgba(0,0,0,.5);
  border-radius: inherit;
  display: flex; align-items: center; justify-content: center;
  gap: .5rem; pointer-events: auto;
}
.gwr-del {
  position: absolute; top: 6px; right: 6px;
  width: 26px; height: 26px;
  background: rgba(239,68,68,.8); border: none; border-radius: 50%;
  color: #fff; cursor: pointer; display: flex; align-items: center; justify-content: center;
}
.gwr-del:hover { background: rgba(239,68,68,1); }
.gwr-edit {
  position: absolute; top: 6px; left: 6px;
  width: 26px; height: 26px;
  background: rgba(15,212,107,.8); border: none; border-radius: 50%;
  color: #031a0e; cursor: pointer; display: flex; align-items: center; justify-content: center;
}
.gwr-edit:hover { background: var(--emerald); }
.gwr-type-lbl {
  font-size: .72rem; font-weight: 700; color: rgba(255,255,255,.85);
  text-transform: uppercase; letter-spacing: .05em;
}

/* ── HA Button ── */
.gw-ha-btn {
  flex: 1; display: flex; flex-direction: column;
  align-items: center; justify-content: center; gap: .4rem;
  border: none; cursor: pointer; border-radius: var(--radius);
  background: transparent;
  color: var(--muted); transition: all .18s;
}
.gw-ha-btn:hover { background: rgba(255,255,255,.05); color: var(--ink); }
.gw-ha-btn-ico {
  width: 44px; height: 44px; border-radius: 12px;
  background: rgba(var(--accent-rgb), .09); border: 1px solid rgba(var(--accent-rgb), .18);
  color: rgba(var(--accent-rgb), .65);
  display: flex; align-items: center; justify-content: center;
  transition: all .18s;
}
.gw-ha-btn-lbl { font-size: .78rem; font-weight: 600; }
.ha-btn-on { color: rgb(var(--accent-rgb)); background: rgba(var(--accent-rgb), .06); }
.ha-btn-on .gw-ha-btn-ico {
  background: rgba(var(--accent-rgb), .18); border-color: rgba(var(--accent-rgb), .38);
  color: rgb(var(--accent-rgb));
  box-shadow: 0 0 18px rgba(var(--accent-rgb), .28), inset 0 1px 0 rgba(255,255,255,.1);
}

/* ── Clock ── */
.gw-clock {
  flex: 1; display: flex; flex-direction: column;
  align-items: center; justify-content: center; gap: .2rem;
}
.gw-clock-time {
  font-size: clamp(1.6rem, 6vw, 3rem); font-weight: 800;
  color: var(--ink); font-variant-numeric: tabular-nums;
  letter-spacing: -.03em; line-height: 1;
}
.gw-clock-date { font-size: .78rem; color: var(--muted); text-transform: capitalize; }

/* ── Label ── */
.gw-label {
  flex: 1; display: flex; align-items: center; justify-content: center;
  font-size: 1rem; font-weight: 600; color: var(--ink);
  text-align: center; padding: .5rem;
}

/* ── iFrame ── */
.gw-iframe { flex: 1; width: 100%; border: none; border-radius: var(--radius); }

/* ── HA Entity — vue état ── */
.gw-entity-state-view {
  flex: 1; display: flex; align-items: center; gap: .75rem;
  padding: .6rem .85rem;
}
.gw-entity-icon-wrap {
  width: 40px; height: 40px; border-radius: 11px; flex-shrink: 0;
  background: rgba(var(--accent-rgb), .14); border: 1px solid rgba(var(--accent-rgb), .25);
  display: flex; align-items: center; justify-content: center;
  color: rgb(var(--accent-rgb));
  box-shadow: 0 0 12px rgba(var(--accent-rgb), .18), inset 0 1px 0 rgba(255,255,255,.09);
}
.gw-entity-main { min-width: 0; }
.gw-entity-val  { display: flex; align-items: baseline; gap: .2rem; }
.gw-entity-num  { font-size: 1.5rem; font-weight: 800; color: rgb(var(--accent-rgb)); line-height: 1; font-variant-numeric: tabular-nums; text-shadow: 0 0 20px rgba(var(--accent-rgb), .4); }
.gw-entity-unit { font-size: .85rem; color: rgba(var(--accent-rgb), .7); font-weight: 600; }
.gw-entity-lbl  { font-size: .7rem; color: var(--faint); margin-top: .12rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

/* ── HA Entity — vue courbe ── */
.gw-entity-chart-view {
  flex: 1; display: flex; flex-direction: column;
  padding: .55rem .75rem .4rem; gap: .2rem; min-height: 0;
}
.gw-chart-header {
  display: flex; align-items: center; gap: .4rem; flex-shrink: 0;
}
.gw-chart-icon-wrap {
  width: 24px; height: 24px; border-radius: 7px;
  background: rgba(var(--accent-rgb), .12); border: 1px solid rgba(var(--accent-rgb), .22);
  display: flex; align-items: center; justify-content: center;
  color: rgb(var(--accent-rgb)); flex-shrink: 0;
}
.gw-chart-lbl { font-size: .72rem; color: var(--muted); flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.gw-chart-current {
  font-size: .95rem; font-weight: 800; color: rgb(var(--accent-rgb));
  font-variant-numeric: tabular-nums; flex-shrink: 0;
  text-shadow: 0 0 14px rgba(var(--accent-rgb), .35);
}
.gw-chart-current em { font-style: normal; font-size: .7rem; color: var(--muted); margin-left: 1px; }

.gw-chart-area { flex: 1; min-height: 0; display: flex; align-items: stretch; }
.gw-sparkline { width: 100%; height: 100%; overflow: visible; }
.spark-line {
  fill: none;
  stroke: rgb(var(--accent-rgb));
  stroke-width: 1.5;
  stroke-linecap: round;
  stroke-linejoin: round;
  vector-effect: non-scaling-stroke;
}
.spark-fill {
  fill: url(#spark-grad);
  opacity: .25;
}
.spark-dot {
  fill: rgb(var(--accent-rgb));
  filter: drop-shadow(0 0 3px rgba(var(--accent-rgb), .7));
}

.gw-chart-footer {
  display: flex; justify-content: space-between; align-items: center;
  font-size: .62rem; color: var(--faint); flex-shrink: 0;
}
.gw-chart-range-lbl { color: var(--faint); }

.gw-chart-empty {
  flex: 1; display: flex; align-items: center; justify-content: center;
  font-size: .72rem; color: var(--faint);
}

/* ── Timer ── */
.gw-timer {
  flex: 1; display: flex; flex-direction: column;
  align-items: center; justify-content: center; gap: .25rem;
}
.gw-timer-clock {
  font-size: clamp(1.8rem, 7vw, 3.5rem); font-weight: 800;
  font-variant-numeric: tabular-nums; color: var(--emerald);
  letter-spacing: -.03em; line-height: 1;
}
.gw-timer-lbl { font-size: .72rem; color: var(--muted); }

/* ── Unknown ── */
.gw-unknown {
  flex: 1; display: flex; align-items: center; justify-content: center;
  color: var(--faint); font-size: .8rem;
}
</style>
