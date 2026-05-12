<template>
  <div class="cover-root" :class="stateClass">

    <!-- ── Header ── -->
    <div class="cover-header">
      <div class="cover-icon-wrap">
        <component :is="coverIcon" :size="15" />
      </div>
      <div class="cover-info">
        <span class="cover-label">{{ widget.label || widget.entity_id }}</span>
        <div class="cover-state-row">
          <span class="state-dot" />
          <span class="cover-state-txt">{{ stateLabel }}</span>
        </div>
      </div>
      <span class="cover-pct-badge" @click.stop="sliderOpen = !sliderOpen">
        {{ position }}<em>%</em>
      </span>
    </div>

    <!-- ── Track vertical ── -->
    <div class="cover-visual" @click="sliderOpen = !sliderOpen">
      <div class="cover-track">
        <!-- Zone fermée : lamelles en haut -->
        <div class="cv-slats" :style="{ height: `${100 - position}%` }" />
        <!-- Zone ouverte : gradient coloré en bas -->
        <div class="cv-open"  :style="{ height: `${position}%` }" />
        <!-- Ligne de position lumineuse -->
        <div class="cv-line"  :style="{ top: `${100 - position}%` }">
          <span class="cv-line-pct">{{ position }}<em>%</em></span>
        </div>
      </div>
    </div>

    <!-- ── Slider (au tap) ── -->
    <div v-if="sliderOpen" class="cover-slider-wrap">
      <span class="slider-lbl">100%</span>
      <input
        type="range" class="cover-slider"
        min="0" max="100" step="5"
        :value="position"
        @change="onSliderChange"
      />
      <span class="slider-lbl">0%</span>
    </div>

    <!-- ── Boutons ── -->
    <div class="cover-btns">
      <button class="cbtn cbtn-up"   @click.stop="openCover"  title="Ouvrir">
        <ChevronUp :size="17" />
      </button>
      <button class="cbtn cbtn-stop" @click.stop="stopCover"  title="Stop">
        <Square :size="9" />
      </button>
      <button class="cbtn cbtn-down" @click.stop="closeCover" title="Fermer">
        <ChevronDown :size="17" />
      </button>
    </div>

  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { ChevronUp, ChevronDown, Square, PanelTop, PanelBottom } from 'lucide-vue-next'
import type { Component } from 'vue'
import { useHaStore } from '@/stores/ha'
import type { WidgetConfig } from '@/types'

const props = defineProps<{ widget: WidgetConfig }>()
const ha = useHaStore()

const sliderOpen = ref(false)

const entity   = computed(() => ha.entities[props.widget.entity_id ?? ''])
const state    = computed(() => entity.value?.state ?? 'unavailable')
const attrs    = computed(() => (entity.value?.attributes ?? {}) as Record<string, unknown>)

const position = computed(() => {
  const p = attrs.value.current_position
  return typeof p === 'number' ? Math.round(p) : (state.value === 'open' ? 100 : 0)
})

const stateLabel = computed(() => {
  switch (state.value) {
    case 'open':    return 'Ouvert'
    case 'closed':  return 'Fermé'
    case 'opening': return 'Ouverture…'
    case 'closing': return 'Fermeture…'
    default:        return 'Inconnu'
  }
})

const stateClass = computed(() => {
  if (state.value === 'open')                                   return 'state-open'
  if (state.value === 'closed')                                 return 'state-closed'
  if (state.value === 'opening' || state.value === 'closing')   return 'state-moving'
  return ''
})

const coverIcon = computed<Component>(() =>
  position.value > 50 ? PanelTop : PanelBottom
)

function openCover()  { ha.callService('cover', 'open_cover',  { entity_id: props.widget.entity_id }) }
function closeCover() { ha.callService('cover', 'close_cover', { entity_id: props.widget.entity_id }) }
function stopCover()  { ha.callService('cover', 'stop_cover',  { entity_id: props.widget.entity_id }) }

function onSliderChange(e: Event) {
  const val = parseInt((e.target as HTMLInputElement).value)
  ha.callService('cover', 'set_cover_position', { entity_id: props.widget.entity_id, position: val })
}
</script>

<style scoped>
/* ── Root ── */
.cover-root {
  width: 100%; height: 100%;
  display: flex; flex-direction: column;
  padding: .55rem .6rem .5rem;
  gap: .45rem;
  background: transparent;
  border-radius: var(--radius);
  box-sizing: border-box;
}

/* ══════════════════
   HEADER
   ══════════════════ */
.cover-header {
  display: flex; align-items: center; gap: .4rem; flex-shrink: 0;
}

.cover-icon-wrap {
  width: 28px; height: 28px; border-radius: 8px; flex-shrink: 0;
  background: rgba(56,189,248,.12); border: 1px solid rgba(56,189,248,.24);
  display: flex; align-items: center; justify-content: center;
  color: rgb(56,189,248);
  box-shadow: 0 0 10px rgba(56,189,248,.18);
  transition: all .25s;
}
.state-open   .cover-icon-wrap { background: rgba(15,212,107,.15); border-color: rgba(15,212,107,.3);  color: var(--emerald); box-shadow: 0 0 12px rgba(15,212,107,.22); }
.state-closed .cover-icon-wrap { background: rgba(167,139,250,.12); border-color: rgba(167,139,250,.28); color: #a78bfa; box-shadow: 0 0 10px rgba(167,139,250,.18); }
.state-moving .cover-icon-wrap { background: rgba(251,191,36,.12); border-color: rgba(251,191,36,.28); color: #fbbf24; box-shadow: 0 0 10px rgba(251,191,36,.18); }

.cover-info { flex: 1; min-width: 0; }
.cover-label {
  font-size: .72rem; font-weight: 700; color: var(--ink);
  display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}

.cover-state-row { display: flex; align-items: center; gap: .28rem; }
.state-dot {
  width: 5px; height: 5px; border-radius: 50%; flex-shrink: 0;
  background: var(--faint); transition: all .25s;
}
.state-open   .state-dot { background: var(--emerald); box-shadow: 0 0 5px var(--emerald); }
.state-closed .state-dot { background: #a78bfa;         box-shadow: 0 0 5px #a78bfa; }
.state-moving .state-dot { background: #fbbf24;         box-shadow: 0 0 5px #fbbf24; }

.cover-state-txt { font-size: .6rem; color: var(--muted); }

.cover-pct-badge {
  font-size: .78rem; font-weight: 800; color: var(--muted);
  font-variant-numeric: tabular-nums; cursor: pointer; flex-shrink: 0;
  padding: .12rem .28rem; border-radius: 6px;
  transition: background .15s, color .15s;
}
.cover-pct-badge em { font-style: normal; font-size: .58rem; }
.cover-pct-badge:hover { background: rgba(255,255,255,.08); color: var(--ink); }

/* ══════════════════
   TRACK VERTICAL
   ══════════════════ */
.cover-visual {
  flex: 1; min-height: 0;
  cursor: pointer;
}

.cover-track {
  width: 100%; height: 100%;
  border-radius: 10px;
  overflow: hidden;
  position: relative;
  background: rgba(0,0,0,.35);
  border: 1px solid rgba(255,255,255,.07);
  box-shadow: inset 0 2px 10px rgba(0,0,0,.45), inset 0 0 0 1px rgba(255,255,255,.03);
}

/* Zone fermée (lamelles en haut) */
.cv-slats {
  position: absolute; top: 0; left: 0; right: 0;
  background: repeating-linear-gradient(
    180deg,
    rgba(255,255,255,.045) 0px,
    rgba(255,255,255,.045) 2px,
    transparent 2px,
    transparent 9px
  );
  transition: height .5s cubic-bezier(.4,0,.2,1);
}

/* Zone ouverte (gradient lumineux, bas) */
.cv-open {
  position: absolute; bottom: 0; left: 0; right: 0;
  background: linear-gradient(to top, rgba(56,189,248,.30) 0%, rgba(56,189,248,.08) 100%);
  transition: height .5s cubic-bezier(.4,0,.2,1);
}
.state-open   .cv-open { background: linear-gradient(to top, rgba(15,212,107,.28) 0%, rgba(15,212,107,.06) 100%); }
.state-closed .cv-open { background: linear-gradient(to top, rgba(167,139,250,.22) 0%, rgba(167,139,250,.05) 100%); }

/* Ligne lumineuse de position */
.cv-line {
  position: absolute; left: 0; right: 0; height: 2px;
  background: rgba(56,189,248,.85);
  box-shadow: 0 0 10px rgba(56,189,248,.7), 0 0 2px #fff;
  transition: top .5s cubic-bezier(.4,0,.2,1);
  display: flex; align-items: flex-start; justify-content: flex-end;
}
.state-open   .cv-line { background: rgba(15,212,107,.9);   box-shadow: 0 0 10px rgba(15,212,107,.65), 0 0 2px #fff; }
.state-closed .cv-line { background: rgba(167,139,250,.85); box-shadow: 0 0 10px rgba(167,139,250,.6), 0 0 2px #fff; }

/* Label % collé à la ligne */
.cv-line-pct {
  font-size: .62rem; font-weight: 800;
  color: #fff;
  background: rgba(0,0,0,.55);
  border-radius: 0 0 5px 5px;
  padding: 1px 5px 2px;
  line-height: 1.3;
  white-space: nowrap;
  margin-right: .5rem;
}
.cv-line-pct em { font-style: normal; font-size: .54rem; opacity: .8; }

/* ══════════════════
   SLIDER
   ══════════════════ */
.cover-slider-wrap {
  display: flex; align-items: center; gap: .4rem; flex-shrink: 0;
}
.slider-lbl { font-size: .58rem; color: var(--faint); flex-shrink: 0; }
.cover-slider {
  flex: 1; height: 4px; border-radius: 2px;
  appearance: none; background: rgba(255,255,255,.12);
  cursor: pointer; accent-color: rgb(56,189,248);
}
.cover-slider::-webkit-slider-thumb {
  appearance: none;
  width: 16px; height: 16px; border-radius: 50%;
  background: rgb(56,189,248);
  box-shadow: 0 0 8px rgba(56,189,248,.5);
}

/* ══════════════════
   BOUTONS
   ══════════════════ */
.cover-btns {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  gap: .3rem;
  flex-shrink: 0;
}

.cbtn {
  height: 34px; border-radius: 9px;
  border: 1px solid rgba(255,255,255,.1);
  background: rgba(255,255,255,.06);
  color: var(--muted);
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; transition: all .15s;
}
.cbtn:active { transform: scale(.93); }

.cbtn-up:hover   { background: rgba(15,212,107,.16); border-color: rgba(15,212,107,.32); color: var(--emerald); }
.cbtn-down:hover { background: rgba(56,189,248,.16); border-color: rgba(56,189,248,.32); color: rgb(56,189,248); }

.cbtn-stop {
  width: 34px;
  background: rgba(239,68,68,.08);
  border-color: rgba(239,68,68,.2);
  color: #f87171;
}
.cbtn-stop:hover { background: rgba(239,68,68,.2); border-color: rgba(239,68,68,.35); color: #fca5a5; }
</style>
