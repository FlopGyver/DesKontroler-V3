<template>
  <div class="modal-backdrop" @click.self="$emit('cancel')">
    <div class="modal">
      <header class="modal-header">
        <h2>{{ isNew ? 'Nouveau bouton' : 'Modifier le bouton' }}</h2>
        <button class="close-btn" @click="$emit('cancel')"><X :size="16" /></button>
      </header>

      <div class="modal-body">

        <!-- ── Label ── -->
        <label class="field">
          <span class="field-label">Label</span>
          <input v-model="form.label" class="field-input" placeholder="Ex: Workshop" maxlength="20" />
        </label>

        <!-- ── Icône ── -->
        <label class="field">
          <span class="field-label">Icône</span>
          <div class="icon-grid">
            <button
              v-for="ic in ICONS"
              :key="ic.name"
              class="icon-option"
              :class="{ selected: form.icon === ic.name }"
              :title="ic.name"
              @click="form.icon = ic.name"
              type="button"
            >
              <component :is="ic.component" :size="16" />
            </button>
          </div>
        </label>

        <!-- ── Couleur ── -->
        <label class="field">
          <span class="field-label">Couleur</span>
          <div class="color-grid">
            <button
              v-for="c in COLORS"
              :key="c.id"
              class="color-swatch"
              :class="{ selected: form.color === c.id }"
              :style="{ background: c.hex }"
              :title="c.label"
              @click="form.color = c.id"
              type="button"
            />
          </div>
        </label>

        <!-- ── Action ── -->
        <label class="field">
          <span class="field-label">Action spéciale</span>
          <select v-model="form.action" class="field-input">
            <option value="">Aucune (MQTT)</option>
            <option value="mixer">Ouvrir le mixeur</option>
          </select>
        </label>

        <!-- ── MQTT fields (masqués si action spéciale) ── -->
        <template v-if="!form.action">
          <label class="field">
            <span class="field-label">Topic MQTT</span>
            <input v-model="form.topic" class="field-input" placeholder="homeassistant/.../control/xxx" />
          </label>

          <div class="field-row">
            <label class="field">
              <span class="field-label">Payload ON</span>
              <input v-model="form.payload_on" class="field-input" placeholder="on" />
            </label>
            <label class="field">
              <span class="field-label">Payload OFF</span>
              <input v-model="form.payload_off" class="field-input" placeholder="off" />
            </label>
          </div>

          <label class="field">
            <span class="field-label">Topic état MQTT (optionnel)</span>
            <input v-model="form.stateTopic" class="field-input" placeholder="homeassistant/.../state/xxx" />
          </label>

          <label class="field">
            <span class="field-label">Entité Home Assistant (sync état)</span>
            <input v-model="form.entity_id" class="field-input" placeholder="light.salon, switch.bureau…" />
            <span class="field-hint">Si renseigné, l'état du bouton suit l'entité HA en temps réel (interrupteur physique, appli HA…)</span>
          </label>
        </template>

      </div>

      <footer class="modal-footer">
        <button class="btn-ghost" @click="$emit('cancel')">Annuler</button>
        <button class="btn-primary" @click="save" :disabled="!isValid">
          <Check :size="14" /> {{ isNew ? 'Créer' : 'Enregistrer' }}
        </button>
      </footer>
    </div>
  </div>
</template>

<script setup lang="ts">
import { reactive, computed } from 'vue'
import { X, Check } from 'lucide-vue-next'
import {
  Lightbulb, Wrench, Printer, Volume2, SlidersHorizontal,
  Power, Wifi, Fan, Thermometer, Music, Tv, Monitor,
  Coffee, Star, Zap, Bell, Lock, Unlock, Eye, Camera,
} from 'lucide-vue-next'
import type { Component } from 'vue'
import type { WidgetConfig } from '@/types'

// ── Props & emits ──────────────────────────────────────────
const props = defineProps<{
  widget: WidgetConfig | null   // null = création
}>()

const emit = defineEmits<{
  save:   [widget: WidgetConfig]
  cancel: []
}>()

// ── Icônes disponibles ─────────────────────────────────────
const ICONS: { name: string; component: Component }[] = [
  { name: 'Lightbulb',        component: Lightbulb },
  { name: 'Wrench',           component: Wrench },
  { name: 'Printer',          component: Printer },
  { name: 'Volume2',          component: Volume2 },
  { name: 'SlidersHorizontal',component: SlidersHorizontal },
  { name: 'Power',            component: Power },
  { name: 'Wifi',             component: Wifi },
  { name: 'Fan',              component: Fan },
  { name: 'Thermometer',      component: Thermometer },
  { name: 'Music',            component: Music },
  { name: 'Tv',               component: Tv },
  { name: 'Monitor',          component: Monitor },
  { name: 'Coffee',           component: Coffee },
  { name: 'Star',             component: Star },
  { name: 'Zap',              component: Zap },
  { name: 'Bell',             component: Bell },
  { name: 'Lock',             component: Lock },
  { name: 'Unlock',           component: Unlock },
  { name: 'Eye',              component: Eye },
  { name: 'Camera',           component: Camera },
]

// ── Couleurs disponibles ───────────────────────────────────
const COLORS = [
  { id: 'green',  label: 'Vert',   hex: '#19a463' },
  { id: 'purple', label: 'Violet', hex: '#8b5cf6' },
  { id: 'blue',   label: 'Bleu',   hex: '#3b82f6' },
  { id: 'orange', label: 'Orange', hex: '#f97316' },
  { id: 'red',    label: 'Rouge',  hex: '#ef4444' },
  { id: 'yellow', label: 'Jaune',  hex: '#eab308' },
  { id: 'pink',   label: 'Rose',   hex: '#ec4899' },
]

// ── Formulaire ─────────────────────────────────────────────
const isNew = computed(() => !props.widget)

const form = reactive({
  label:       props.widget?.label      ?? '',
  icon:        props.widget?.icon       ?? 'Power',
  color:       props.widget?.color      ?? 'green',
  action:      props.widget?.action     ?? '' as '' | 'mixer',
  topic:       props.widget?.topic      ?? '',
  payload_on:  props.widget?.payload_on  ?? 'on',
  payload_off: props.widget?.payload_off ?? 'off',
  stateTopic:  props.widget?.stateTopic  ?? '',
  entity_id:   props.widget?.entity_id   ?? '',
})

const isValid = computed(() => {
  if (!form.label.trim()) return false
  if (!form.action && !form.topic.trim()) return false
  return true
})

// ── Save ───────────────────────────────────────────────────
function save() {
  if (!isValid.value) return

  const widget: WidgetConfig = {
    ...(props.widget ?? {}),
    id:          props.widget?.id ?? `w-btn-${Date.now()}`,
    type:        'button-mqtt',
    pos:         props.widget?.pos ?? { x: 0, y: 99, w: 1, h: 2 },
    minW:        1,
    minH:        1,
    label:       form.label.trim(),
    icon:        form.icon,
    color:       form.color,
    action:      form.action || undefined,
    topic:       form.action ? '' : form.topic.trim(),
    payload_on:  form.action ? '' : form.payload_on.trim(),
    payload_off: form.action ? '' : form.payload_off.trim(),
    stateTopic:  form.stateTopic.trim() || undefined,
    entity_id:   form.entity_id.trim() || undefined,
  }

  emit('save', widget)
}
</script>

<style scoped>
/* ── Backdrop ── */
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,.6);
  
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 200;
}

/* ── Modal ── */
.modal {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  width: min(440px, 92vw);
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

/* ── Header ── */
.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: .75rem 1rem;
  border-bottom: 1px solid var(--border);
}
.modal-header h2 {
  font-size: .9rem;
  font-weight: 600;
  color: var(--ink);
  margin: 0;
}
.close-btn {
  background: none;
  border: none;
  color: var(--muted);
  cursor: pointer;
  padding: 2px;
  border-radius: 4px;
  display: flex;
  align-items: center;
  transition: color .15s;
}
.close-btn:hover { color: var(--ink); }

/* ── Body ── */
.modal-body {
  flex: 1;
  overflow-y: auto;
  padding: .75rem 1rem;
  display: flex;
  flex-direction: column;
  gap: .7rem;
}

/* ── Fields ── */
.field {
  display: flex;
  flex-direction: column;
  gap: .25rem;
}
.field-label {
  font-size: .7rem;
  font-weight: 600;
  color: var(--muted);
  text-transform: uppercase;
  letter-spacing: .04em;
}
.field-input {
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: 6px;
  color: var(--ink);
  padding: .4rem .6rem;
  font-size: .8rem;
  outline: none;
  transition: border-color .15s;
}
.field-input:focus { border-color: var(--emerald-dim); }

.field-hint {
  font-size: .68rem;
  color: var(--faint);
  line-height: 1.4;
}

.field-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: .5rem;
}

/* ── Icon grid ── */
.icon-grid {
  display: grid;
  grid-template-columns: repeat(10, 1fr);
  gap: 4px;
}
.icon-option {
  aspect-ratio: 1;
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: 6px;
  display: flex; align-items: center; justify-content: center;
  color: var(--muted);
  cursor: pointer;
  transition: all .15s;
}
.icon-option:hover { border-color: var(--emerald-dim); color: var(--ink); }
.icon-option.selected {
  background: color-mix(in srgb, var(--emerald) 15%, var(--card));
  border-color: var(--emerald);
  color: var(--emerald);
}

/* ── Color grid ── */
.color-grid {
  display: flex;
  gap: 6px;
}
.color-swatch {
  width: 24px; height: 24px;
  border-radius: 50%;
  border: 2px solid transparent;
  cursor: pointer;
  transition: transform .1s, border-color .1s;
}
.color-swatch:hover    { transform: scale(1.15); }
.color-swatch.selected { border-color: #fff; transform: scale(1.15); }

/* ── Footer ── */
.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: .5rem;
  padding: .75rem 1rem;
  border-top: 1px solid var(--border);
}

.btn-ghost {
  background: none;
  border: 1px solid var(--border);
  color: var(--muted);
  padding: .35rem .8rem;
  border-radius: 6px;
  font-size: .8rem;
  cursor: pointer;
  transition: all .15s;
}
.btn-ghost:hover { color: var(--ink); border-color: var(--ink); }

.btn-primary {
  background: var(--emerald);
  border: none;
  color: #fff;
  padding: .35rem .9rem;
  border-radius: 6px;
  font-size: .8rem;
  font-weight: 600;
  cursor: pointer;
  display: flex; align-items: center; gap: 4px;
  transition: background .15s;
}
.btn-primary:hover    { background: #16c074; }
.btn-primary:disabled { opacity: .4; cursor: not-allowed; }
</style>
