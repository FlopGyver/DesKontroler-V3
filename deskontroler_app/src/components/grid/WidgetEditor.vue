<template>
  <div class="we-backdrop" @click.self="$emit('cancel')">
    <div class="we-box">

      <div class="we-header">
        <span class="we-title">{{ TYPE_LABELS[props.widget.type] ?? props.widget.type }}</span>
        <button class="we-close" @click="$emit('cancel')"><X :size="15" /></button>
      </div>

      <div class="we-body">

        <!-- ── Communs : label + icône ── -->
        <template v-if="hasField('label')">
          <div class="we-field">
            <label>Libellé</label>
            <input v-model="form.label" class="we-input" placeholder="Mon widget" maxlength="30" />
          </div>
        </template>

        <template v-if="hasField('icon')">
          <div class="we-field">
            <label>Icône</label>
            <div class="we-icon-grid">
              <button
                v-for="ic in ICON_LIST"
                :key="ic"
                class="we-icon-btn"
                :class="{ selected: form.icon === ic }"
                @click="form.icon = ic"
                type="button"
                :title="ic"
              >
                <component :is="ICON_MAP[ic]" :size="16" />
              </button>
            </div>
          </div>
        </template>

        <!-- ── Couleur ── -->
        <template v-if="hasField('color')">
          <div class="we-field">
            <label>Couleur</label>
            <div class="we-colors">
              <button
                v-for="c in COLORS"
                :key="c.id"
                class="we-color-swatch"
                :class="{ selected: form.color === c.id }"
                :style="{ background: c.hex }"
                :title="c.label"
                @click="form.color = c.id"
                type="button"
              />
            </div>
          </div>
        </template>

        <!-- ── Entité HA ── -->
        <template v-if="hasField('entity_id')">
          <div class="we-field">
            <label>Entité Home Assistant</label>
            <input v-model="form.entity_id" class="we-input we-mono" placeholder="light.salon, sensor.temperature…" />
            <span class="we-hint">Nom exact visible dans HA → Paramètres → Entités</span>
          </div>
        </template>

        <!-- ── MQTT ── -->
        <template v-if="hasField('topic')">
          <div class="we-field">
            <label>Topic MQTT (commande)</label>
            <input v-model="form.topic" class="we-input we-mono" placeholder="homeassistant/.../control/xxx" />
          </div>
          <div class="we-row">
            <div class="we-field">
              <label>Payload ON</label>
              <input v-model="form.payload_on" class="we-input" placeholder="on" />
            </div>
            <div class="we-field">
              <label>Payload OFF</label>
              <input v-model="form.payload_off" class="we-input" placeholder="off" />
            </div>
          </div>
          <div class="we-field">
            <label>Topic état MQTT <em>(optionnel)</em></label>
            <input v-model="form.stateTopic" class="we-input we-mono" placeholder="homeassistant/.../state/xxx" />
          </div>
        </template>

        <!-- ── Texte (label widget) ── -->
        <template v-if="hasField('text')">
          <div class="we-field">
            <label>Texte affiché</label>
            <input v-model="form.text" class="we-input" placeholder="Mon texte…" />
          </div>
        </template>

        <!-- ── URL (iframe) ── -->
        <template v-if="hasField('url')">
          <div class="we-field">
            <label>URL</label>
            <input v-model="form.url" class="we-input we-mono" placeholder="https://…" />
          </div>
        </template>

        <!-- ── Mode d'affichage (ha-entity) ── -->
        <template v-if="hasField('displayMode')">
          <div class="we-field">
            <label>Affichage</label>
            <div class="we-toggle-group">
              <button
                v-for="m in DISPLAY_MODES"
                :key="m.value"
                class="we-toggle"
                :class="{ selected: form.displayMode === m.value }"
                @click="form.displayMode = m.value"
                type="button"
              >
                <component :is="m.icon" :size="13" />
                {{ m.label }}
              </button>
            </div>
          </div>
        </template>

        <!-- ── Unité de mesure ── -->
        <template v-if="hasField('unit')">
          <div class="we-field">
            <label>Unité <em>(laisser vide pour celle de HA)</em></label>
            <input v-model="form.unit" class="we-input" placeholder="°C, %, lux, W…" />
          </div>
        </template>

        <!-- ── Couleur de fond ── -->
        <template v-if="hasField('bgColor')">
          <div class="we-field">
            <label>Couleur de fond</label>
            <div class="we-colors">
              <button
                class="we-color-swatch we-color-auto"
                :class="{ selected: !form.bgColor }"
                @click="form.bgColor = ''"
                type="button"
                title="Auto"
              >Auto</button>
              <button
                v-for="c in BG_COLORS"
                :key="c.id"
                class="we-color-swatch"
                :class="{ selected: form.bgColor === c.id }"
                :style="{ background: c.hex }"
                :title="c.label"
                @click="form.bgColor = c.id"
                type="button"
              />
            </div>
          </div>
        </template>

      </div>

      <div class="we-footer">
        <button class="we-btn-ghost" @click="$emit('cancel')">Annuler</button>
        <button class="we-btn-primary" @click="save">
          <Check :size="14" /> Enregistrer
        </button>
      </div>

    </div>
  </div>
</template>

<script setup lang="ts">
import { reactive } from 'vue'
import { X, Check, Activity, BarChart2 as BarChart2Icon } from 'lucide-vue-next'
import {
  Lightbulb, LampDesk, LampCeiling, Thermometer, Droplets,
  Wrench, Volume2, Wifi, Fan, Tv, Monitor, Coffee,
  Star, Zap, Bell, Lock, Power, Music, Camera, Home,
  Flame, BarChart2, Layers, SlidersHorizontal, Timer,
  Globe, Cpu, Heart,
} from 'lucide-vue-next'
import type { Component } from 'vue'
import type { WidgetConfig } from '@/types'

const props = defineProps<{ widget: WidgetConfig }>()
const emit  = defineEmits<{ save: [WidgetConfig]; cancel: [] }>()

// ── Métadonnées par type ────────────────────────────────────
const TYPE_LABELS: Record<string, string> = {
  'button-mqtt': 'Bouton MQTT',
  'button-ha':   'Bouton Home Assistant',
  'ha-entity':   'Entité HA',
  'clock':       'Horloge',
  'label':       'Texte',
  'iframe':      'iFrame',
  'weather':     'Météo',
  'media':       'Média',
  'timer':       'Timer',
  'hydration':   'Hydratation',
  'news':        'Actualités',
  'cover':       'Volet roulant',
  'light':       'Lumière',
}

// Champs disponibles par type
const TYPE_FIELDS: Record<string, string[]> = {
  'button-mqtt': ['label', 'icon', 'color', 'topic', 'entity_id', 'bgColor'],
  'button-ha':   ['label', 'icon', 'entity_id', 'bgColor'],
  'ha-entity':   ['label', 'icon', 'entity_id', 'displayMode', 'unit', 'bgColor'],
  'clock':       ['bgColor'],
  'label':       ['text', 'bgColor'],
  'iframe':      ['url'],
  'weather':     [],
  'media':       [],
  'timer':       [],
  'hydration':   [],
  'news':        [],
  'cover':       ['label', 'entity_id'],
  'light':       ['label', 'entity_id', 'bgColor'],
}

// Modes d'affichage ha-entity
const DISPLAY_MODES = [
  { value: 'state', label: 'Valeur',  icon: Activity },
  { value: 'chart', label: 'Courbe',  icon: BarChart2Icon },
] as const

// Couleurs de fond
const BG_COLORS = [
  { id: 'green',  label: 'Vert',    hex: 'rgba(15,212,107,.15)'  },
  { id: 'blue',   label: 'Bleu',    hex: 'rgba(56,189,248,.15)'  },
  { id: 'purple', label: 'Violet',  hex: 'rgba(167,139,250,.15)' },
  { id: 'amber',  label: 'Ambre',   hex: 'rgba(251,191,36,.15)'  },
  { id: 'rose',   label: 'Rose',    hex: 'rgba(251,113,133,.15)' },
  { id: 'cyan',   label: 'Cyan',    hex: 'rgba(34,211,238,.15)'  },
]

function hasField(f: string): boolean {
  return (TYPE_FIELDS[props.widget.type] ?? []).includes(f)
}

// ── Icônes ─────────────────────────────────────────────────
const ICON_MAP: Record<string, Component> = {
  Lightbulb, LampDesk, LampCeiling, Thermometer, Droplets,
  Wrench, Volume2, Wifi, Fan, Tv, Monitor, Coffee,
  Star, Zap, Bell, Lock, Power, Music, Camera, Home,
  Flame, BarChart2, Layers, SlidersHorizontal, Timer,
  Globe, Cpu, Heart,
}
const ICON_LIST = Object.keys(ICON_MAP)

// ── Couleurs ────────────────────────────────────────────────
const COLORS = [
  { id: 'green',  label: 'Vert',   hex: '#0fd46b' },
  { id: 'blue',   label: 'Bleu',   hex: '#38bdf8' },
  { id: 'purple', label: 'Violet', hex: '#a78bfa' },
  { id: 'amber',  label: 'Ambre',  hex: '#fbbf24' },
  { id: 'rose',   label: 'Rose',   hex: '#fb7185' },
  { id: 'cyan',   label: 'Cyan',   hex: '#22d3ee' },
]

// ── Formulaire ──────────────────────────────────────────────
const form = reactive({
  label:       props.widget.label       ?? '',
  icon:        props.widget.icon        ?? 'Power',
  color:       props.widget.color       ?? 'green',
  entity_id:   props.widget.entity_id   ?? '',
  topic:       props.widget.topic       ?? '',
  payload_on:  props.widget.payload_on  ?? 'on',
  payload_off: props.widget.payload_off ?? 'off',
  stateTopic:  props.widget.stateTopic  ?? '',
  text:        props.widget.text        ?? '',
  url:         props.widget.url         ?? '',
  displayMode: (props.widget.displayMode ?? 'state') as 'state' | 'chart',
  unit:        props.widget.unit        ?? '',
  bgColor:     props.widget.bgColor     ?? '',
})

function save() {
  emit('save', {
    ...props.widget,
    label:       form.label.trim()       || undefined,
    icon:        form.icon               || undefined,
    color:       form.color              || undefined,
    entity_id:   form.entity_id.trim()   || undefined,
    topic:       form.topic.trim()       || undefined,
    payload_on:  form.payload_on.trim()  || undefined,
    payload_off: form.payload_off.trim() || undefined,
    stateTopic:  form.stateTopic.trim()  || undefined,
    text:        form.text.trim()        || undefined,
    url:         form.url.trim()         || undefined,
    displayMode: form.displayMode        || undefined,
    unit:        form.unit.trim()        || undefined,
    bgColor:     form.bgColor            || undefined,
  })
}
</script>

<style scoped>
.we-backdrop {
  position: fixed; inset: 0; z-index: 600;
  background: rgba(0,0,0,.75);
  display: flex; align-items: center; justify-content: center;
}

.we-box {
  background: rgba(12,16,14,.98);
  border: 1px solid rgba(255,255,255,.1);
  border-radius: 18px;
  width: min(420px, 94vw);
  max-height: 88vh;
  display: flex; flex-direction: column;
  overflow: hidden;
}

/* ── Header ── */
.we-header {
  display: flex; align-items: center; justify-content: space-between;
  padding: .85rem 1rem;
  border-bottom: 1px solid rgba(255,255,255,.07);
  flex-shrink: 0;
}
.we-title { font-size: .92rem; font-weight: 700; color: var(--ink); }
.we-close {
  width: 28px; height: 28px; border-radius: 50%; border: none;
  background: rgba(255,255,255,.07); color: var(--muted);
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; transition: background .15s;
}
.we-close:hover { background: rgba(255,255,255,.14); color: var(--ink); }

/* ── Body ── */
.we-body {
  flex: 1; overflow-y: auto;
  padding: .85rem 1rem;
  display: flex; flex-direction: column; gap: .75rem;
}

/* ── Fields ── */
.we-field {
  display: flex; flex-direction: column; gap: .3rem;
}
.we-field label {
  font-size: .72rem; font-weight: 700;
  color: var(--muted); text-transform: uppercase; letter-spacing: .05em;
}
.we-field label em { font-style: normal; font-weight: 400; text-transform: none; opacity: .7; }

.we-row {
  display: grid; grid-template-columns: 1fr 1fr; gap: .55rem;
}

.we-input {
  background: rgba(0,0,0,.4);
  border: 1px solid rgba(255,255,255,.1);
  border-radius: 8px;
  color: var(--ink); padding: .5rem .75rem;
  font-size: .85rem; outline: none;
  transition: border-color .15s;
  width: 100%; box-sizing: border-box;
}
.we-input:focus { border-color: rgba(15,212,107,.4); }
.we-mono { font-family: ui-monospace, Consolas, monospace; font-size: .78rem; }

.we-hint {
  font-size: .68rem; color: var(--faint); line-height: 1.4;
}

/* ── Icon grid ── */
.we-icon-grid {
  display: grid; grid-template-columns: repeat(8, 1fr); gap: 4px;
}
.we-icon-btn {
  aspect-ratio: 1;
  background: rgba(255,255,255,.05);
  border: 1px solid rgba(255,255,255,.08);
  border-radius: 7px;
  display: flex; align-items: center; justify-content: center;
  color: var(--muted); cursor: pointer;
  transition: all .12s;
}
.we-icon-btn:hover { background: rgba(255,255,255,.1); color: var(--ink); }
.we-icon-btn.selected {
  background: rgba(15,212,107,.15);
  border-color: rgba(15,212,107,.35);
  color: var(--emerald);
}

/* ── Colors ── */
.we-colors { display: flex; gap: 7px; flex-wrap: wrap; align-items: center; }
.we-color-swatch {
  width: 26px; height: 26px; border-radius: 50%;
  border: 2px solid transparent; cursor: pointer;
  transition: transform .12s, border-color .12s;
}
.we-color-swatch:hover    { transform: scale(1.15); }
.we-color-swatch.selected { border-color: #fff; transform: scale(1.15); }
.we-color-auto {
  background: rgba(255,255,255,.07);
  font-size: .65rem; font-weight: 700; color: var(--muted);
  border-radius: 20px; width: auto; padding: 0 .5rem; height: 26px;
  display: flex; align-items: center;
}
.we-color-auto.selected { border-color: var(--emerald); color: var(--emerald); }

/* ── Toggle group ── */
.we-toggle-group { display: flex; gap: 4px; }
.we-toggle {
  flex: 1; display: flex; align-items: center; justify-content: center; gap: 5px;
  padding: .4rem .6rem;
  background: rgba(255,255,255,.05);
  border: 1px solid rgba(255,255,255,.08);
  border-radius: 8px; color: var(--muted);
  font-size: .78rem; font-weight: 600; cursor: pointer;
  transition: all .12s;
}
.we-toggle:hover   { background: rgba(255,255,255,.09); color: var(--ink); }
.we-toggle.selected {
  background: rgba(15,212,107,.12);
  border-color: rgba(15,212,107,.3);
  color: var(--emerald);
}

/* ── Footer ── */
.we-footer {
  display: flex; justify-content: flex-end; gap: .5rem;
  padding: .75rem 1rem;
  border-top: 1px solid rgba(255,255,255,.07);
  flex-shrink: 0;
}
.we-btn-ghost {
  background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.1);
  color: var(--muted); padding: .4rem .85rem;
  border-radius: 8px; font-size: .82rem; cursor: pointer;
  transition: all .15s;
}
.we-btn-ghost:hover { color: var(--ink); background: rgba(255,255,255,.1); }
.we-btn-primary {
  background: var(--emerald); border: none; color: #031a0e;
  padding: .4rem .95rem; border-radius: 8px;
  font-size: .82rem; font-weight: 700; cursor: pointer;
  display: flex; align-items: center; gap: .35rem;
  transition: background .15s;
}
.we-btn-primary:hover { background: #14f07a; }
</style>
