<template>
  <div class="lw-root" :class="isOn ? 'lw-on' : 'lw-off'" @click="toggle">
    <div class="lw-glow" />
    <div class="lw-shimmer" />

    <!-- Icône en fond -->
    <Lightbulb class="lw-bg-icon" :size="90" />

    <!-- Header -->
    <div class="lw-header">
      <div class="lw-icon-wrap">
        <Lightbulb :size="16" />
      </div>
      <div class="lw-info">
        <span class="lw-name">{{ widget.label || widget.entity_id }}</span>
        <div class="lw-state-row">
          <span class="lw-dot" />
          <span class="lw-state-txt">{{ stateLabel }}</span>
          <span v-if="isOn && hasBrightness" class="lw-pct">{{ brightnessPercent }}%</span>
        </div>
      </div>
      <div class="lw-toggle" @click.stop="toggle">
        <Power :size="14" />
      </div>
    </div>

    <!-- Slider luminosité -->
    <div v-if="isOn && hasBrightness" class="lw-slider-wrap" @click.stop>
      <Sun :size="11" class="lw-slider-ico" />
      <input
        type="range" class="lw-slider"
        min="0" max="100" step="5"
        :value="brightnessPercent"
        @change="onBrightnessChange"
      />
    </div>

    <!-- Barre accent -->
    <div class="lw-bar" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Lightbulb, Power, Sun } from 'lucide-vue-next'
import { useHaStore } from '@/stores/ha'
import type { WidgetConfig } from '@/types'

const props = defineProps<{ widget: WidgetConfig }>()
const ha = useHaStore()

const entity  = computed(() => ha.entities[props.widget.entity_id ?? ''])
const isOn    = computed(() => entity.value?.state === 'on')
const attrs   = computed(() => (entity.value?.attributes ?? {}) as Record<string, unknown>)

const brightness = computed(() => {
  const b = attrs.value.brightness
  return typeof b === 'number' ? b : null
})

const hasBrightness = computed(() => brightness.value !== null)

const brightnessPercent = computed(() =>
  brightness.value !== null ? Math.round((brightness.value / 255) * 100) : 0
)

const stateLabel = computed(() => {
  if (entity.value?.state === 'on')  return isOn.value && hasBrightness.value ? 'Allumée' : 'Allumée'
  if (entity.value?.state === 'off') return 'Éteinte'
  return 'Inconnu'
})

function toggle() {
  if (!props.widget.entity_id) return
  ha.toggle(props.widget.entity_id)
}

function onBrightnessChange(e: Event) {
  const pct = parseInt((e.target as HTMLInputElement).value)
  const val = Math.round((pct / 100) * 255)
  ha.callService('light', 'turn_on', {
    entity_id: props.widget.entity_id,
    brightness: val,
  })
}
</script>

<style scoped>
.lw-root {
  width: 100%; height: 100%;
  display: flex; flex-direction: column;
  padding: .55rem .65rem .5rem;
  gap: .4rem;
  box-sizing: border-box;
  position: relative;
  overflow: hidden;
  cursor: pointer;
  transition: background .25s;
}

/* ── États ── */
.lw-on  { --lw-rgb: 251,191,36; }
.lw-off { --lw-rgb: 120,130,150; }

/* Lueur radiale */
.lw-glow {
  position: absolute; inset: 0;
  background: radial-gradient(ellipse at 30% 40%, rgba(var(--lw-rgb),.12) 0%, transparent 65%);
  pointer-events: none;
  transition: background .4s;
}

/* Shimmer haut */
.lw-shimmer {
  position: absolute; top: 0; left: 0; right: 0; height: 40%;
  background: linear-gradient(to bottom, rgba(255,255,255,.05), transparent);
  pointer-events: none;
}

/* Icône décorative en fond */
.lw-bg-icon {
  position: absolute;
  right: -12px; top: 50%;
  transform: translateY(-50%) rotate(-8deg);
  opacity: .07;
  color: rgb(var(--lw-rgb));
  pointer-events: none;
  transition: color .4s;
}

/* ── Header ── */
.lw-header {
  display: flex; align-items: center; gap: .4rem;
  position: relative; z-index: 2;
}

.lw-icon-wrap {
  width: 28px; height: 28px; border-radius: 8px; flex-shrink: 0;
  background: rgba(var(--lw-rgb),.15); border: 1px solid rgba(var(--lw-rgb),.28);
  display: flex; align-items: center; justify-content: center;
  color: rgb(var(--lw-rgb));
  box-shadow: 0 0 10px rgba(var(--lw-rgb),.22);
  transition: all .25s;
}
.lw-on .lw-icon-wrap { box-shadow: 0 0 14px rgba(var(--lw-rgb),.4); }

.lw-info { flex: 1; min-width: 0; }
.lw-name {
  display: block; font-size: .72rem; font-weight: 700; color: var(--ink);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.lw-state-row { display: flex; align-items: center; gap: .25rem; margin-top: .05rem; }
.lw-dot {
  width: 5px; height: 5px; border-radius: 50%; flex-shrink: 0;
  background: var(--faint); transition: all .25s;
}
.lw-on .lw-dot { background: rgb(var(--lw-rgb)); box-shadow: 0 0 5px rgba(var(--lw-rgb),.7); }
.lw-state-txt { font-size: .59rem; color: var(--muted); }
.lw-pct {
  font-size: .59rem; font-weight: 700; color: rgb(var(--lw-rgb));
  margin-left: .2rem; font-variant-numeric: tabular-nums;
}

/* Bouton power */
.lw-toggle {
  width: 26px; height: 26px; border-radius: 7px; flex-shrink: 0;
  border: 1px solid rgba(var(--lw-rgb),.25);
  background: rgba(var(--lw-rgb),.1);
  display: flex; align-items: center; justify-content: center;
  color: rgb(var(--lw-rgb));
  transition: all .15s;
}
.lw-toggle:hover { background: rgba(var(--lw-rgb),.22); }
.lw-on .lw-toggle { box-shadow: 0 0 8px rgba(var(--lw-rgb),.3); }

/* ── Slider luminosité ── */
.lw-slider-wrap {
  display: flex; align-items: center; gap: .4rem;
  position: relative; z-index: 2;
}
.lw-slider-ico { color: rgb(var(--lw-rgb)); opacity: .7; flex-shrink: 0; }
.lw-slider {
  flex: 1; height: 4px; border-radius: 2px;
  appearance: none; background: rgba(var(--lw-rgb),.18);
  cursor: pointer; accent-color: rgb(var(--lw-rgb));
}
.lw-slider::-webkit-slider-thumb {
  appearance: none;
  width: 14px; height: 14px; border-radius: 50%;
  background: rgb(var(--lw-rgb));
  box-shadow: 0 0 6px rgba(var(--lw-rgb),.5);
}

/* Ligne top */
.lw-root::before {
  content: '';
  position: absolute; top: 0; left: 6%; right: 6%; height: 1px;
  background: linear-gradient(90deg, transparent, rgba(var(--lw-rgb),.6), transparent);
  pointer-events: none; transition: background .4s;
}

/* Barre accent bas */
.lw-bar {
  position: absolute; bottom: 0; left: 8%; right: 8%; height: 1.5px;
  background: linear-gradient(90deg, transparent, rgba(var(--lw-rgb),.4), transparent);
  transition: background .4s;
}
</style>
