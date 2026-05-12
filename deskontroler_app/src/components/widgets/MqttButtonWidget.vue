<template>
  <div
    class="mqtt-btn"
    :class="[colorClass, { on: isOn, pending, editing: editMode }]"
    @click="handleClick"
  >
    <!-- Icône -->
    <component :is="iconComponent" class="btn-icon" :size="26" />

    <!-- Barre ON en bas -->
    <span class="on-bar" />

    <!-- Overlay edit -->
    <div v-if="editMode" class="edit-overlay" @click.stop>
      <button class="edit-action" @click.stop="$emit('edit')"><Pencil :size="10" /></button>
      <button class="edit-action danger" @click.stop="$emit('delete')"><Trash2 :size="10" /></button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted, inject } from 'vue'
import { Pencil, Trash2 } from 'lucide-vue-next'
import {
  Key, LampDesk, LampCeiling, Layers, Volume2, BarChart2,
  Lightbulb, Wrench, Printer, SlidersHorizontal,
  Power, Wifi, Fan, Thermometer, Music, Tv, Monitor,
  Coffee, Star, Zap, Bell, Lock, Unlock, Eye, Camera,
} from 'lucide-vue-next'
import type { Component } from 'vue'
import { useMqttStore }    from '@/stores/mqtt'
import { useHaStore }      from '@/stores/ha'
import { useConfigStore }  from '@/stores/config'
import type { WidgetConfig, AppSettings } from '@/types'

const props = defineProps<{ widget: WidgetConfig; editMode: boolean }>()
defineEmits<{ edit: []; delete: [] }>()

const mqtt      = useMqttStore()
const ha        = useHaStore()
const config    = useConfigStore()
const openMixer = inject<() => void>('openMixer')

// Mapping widget ID → clé de setting pour l'entity_id HA
const _SETTING_KEY: Record<string, keyof AppSettings> = {
  'w-btn-workshop': 'ha_btn_workshop',
  'w-btn-flo':      'ha_btn_flo',
  'w-btn-laura':    'ha_btn_laura',
  'w-btn-bureau':   'ha_btn_bureau',
  'w-btn-sono':     'ha_btn_sono',
  'w-btn-printer':  'ha_btn_printer',
}

// entity_id effectif : widget config > setting dédié
const effectiveEntityId = computed(() => {
  if (props.widget.entity_id) return props.widget.entity_id
  const key = _SETTING_KEY[props.widget.id]
  return key ? (config.settings[key] as string) || '' : ''
})

const ICON_MAP: Record<string, Component> = {
  Key, LampDesk, LampCeiling, Layers, Volume2, BarChart2,
  Lightbulb, Wrench, Printer, SlidersHorizontal,
  Power, Wifi, Fan, Thermometer, Music, Tv, Monitor,
  Coffee, Star, Zap, Bell, Lock, Unlock, Eye, Camera,
}

const iconComponent = computed<Component>(() =>
  props.widget.icon ? (ICON_MAP[props.widget.icon] ?? Power) : Power
)

const isMixer = computed(() => props.widget.action === 'mixer')

const colorClass = computed(() => {
  if (isMixer.value) return 'accent-violet'
  if (props.widget.color === 'purple') return 'accent-amber'
  return 'accent-green'
})

// ── État local (fallback MQTT stateTopic ou optimiste) ──
const _isOnLocal = ref(false)
const pending    = ref(false)
let   _pendingTimer: ReturnType<typeof setTimeout> | null = null

// ── État HA en temps réel (source de vérité si entity_id configuré) ──
const haRawState = computed(() => {
  const eid = effectiveEntityId.value
  if (!eid) return undefined
  return ha.entities[eid]?.state
})

const haIsOn = computed<boolean | null>(() => {
  if (!effectiveEntityId.value) return null
  if (haRawState.value === undefined) return null
  return haRawState.value === 'on'
})

// ── isOn final : HA > stateTopic MQTT > optimiste ──
const isOn = computed(() => haIsOn.value ?? _isOnLocal.value)

const hasStateFeedback = computed(() => !!props.widget.stateTopic || !!props.widget.entity_id)

// Quand l'état HA répond, couper le pending
watch(haIsOn, () => {
  if (pending.value) {
    pending.value = false
    if (_pendingTimer) { clearTimeout(_pendingTimer); _pendingTimer = null }
  }
})

onMounted(() => {
  const { stateTopic, payload_on } = props.widget
  if (stateTopic) {
    mqtt.onTopic(stateTopic, (_t, payload) => {
      _isOnLocal.value = payload.trim().toLowerCase() === (payload_on ?? 'on').toLowerCase()
      pending.value = false
      if (_pendingTimer) { clearTimeout(_pendingTimer); _pendingTimer = null }
    })
    mqtt.subscribe(stateTopic)
  }
})

onUnmounted(() => {
  if (_pendingTimer) clearTimeout(_pendingTimer)
})

function handleClick() {
  if (props.editMode) return
  if (props.widget.action === 'mixer') { openMixer?.(); return }
  const { topic, payload_on, payload_off } = props.widget
  if (!topic) return

  const currentlyOn = isOn.value

  if (hasStateFeedback.value) {
    // Source de vérité externe (HA ou stateTopic) → on publie, l'état revient tout seul
    pending.value = true
    if (_pendingTimer) clearTimeout(_pendingTimer)
    // Si HA est connecté, la mise à jour arrive via WebSocket en <1s
    _pendingTimer = setTimeout(() => { pending.value = false }, 3000)
    mqtt.publish(topic, currentlyOn ? (payload_off ?? 'off') : (payload_on ?? 'on'))
  } else {
    // Pas de feedback : toggle optimiste local
    _isOnLocal.value = !currentlyOn
    mqtt.publish(topic, !currentlyOn ? (payload_on ?? 'on') : (payload_off ?? 'off'))
  }
}
</script>

<style scoped>
/* ══════════════════════════════════════
   BOUTON MQTT — flat, icône seule, glow ON
   ══════════════════════════════════════ */

/* ── Variables accent par classe ── */
.accent-green  { --btn-rgb: var(--green-rgb);  --btn-color: rgb(var(--green-rgb)); }
.accent-amber  { --btn-rgb: 251,191,36;        --btn-color: rgb(251,191,36); }
.accent-violet { --btn-rgb: var(--violet-rgb); --btn-color: rgb(var(--violet-rgb)); }

/* ── Base bouton ── */
.mqtt-btn {
  flex: 1; height: 100%; min-width: 0;
  position: relative;
  display: flex;
  align-items: center; justify-content: center;
  background: rgba(18, 22, 36, 0.72);
  border: 1px solid rgba(255,255,255,.13);
  border-radius: var(--radius);
  cursor: pointer; user-select: none;
  overflow: hidden;
  transition: background .2s, box-shadow .2s;
  box-shadow: 0 4px 18px rgba(0,0,0,.55), inset 0 1px 0 rgba(255,255,255,.07);
}

/* ── Mixeur : violet permanent (action spéciale, pas MQTT) ── */
.mqtt-btn.accent-violet {
  background: rgba(var(--violet-rgb), .09);
  border-color: rgba(var(--violet-rgb), .22);
}

/* ── Icône ── */
.btn-icon {
  color: rgba(255,255,255,.22);
  transition: color .2s, filter .2s;
  position: relative; z-index: 1;
}

/* Mixeur : icône toujours à pleine visibilité violet */
.mqtt-btn.accent-violet .btn-icon {
  color: rgba(var(--violet-rgb), .7);
}

/* ── Barre du bas ── */
.on-bar {
  position: absolute;
  bottom: 0; left: 18%; right: 18%;
  height: 2px;
  border-radius: 2px 2px 0 0;
  background: var(--btn-color);
  opacity: 0;
  transition: opacity .2s;
}

/* ── État ON ── */
.mqtt-btn.on {
  background: rgba(var(--btn-rgb), .10);
  border-color: rgba(var(--btn-rgb), .28);
  box-shadow: 0 0 20px rgba(var(--btn-rgb), .10);
}
.mqtt-btn.on .btn-icon {
  color: var(--btn-color);
  filter: drop-shadow(0 0 7px rgba(var(--btn-rgb), .55));
}
.mqtt-btn.on .on-bar {
  opacity: 1;
}

/* ── Pending (commande envoyée, retour MQTT attendu) ── */
.mqtt-btn.pending .on-bar {
  opacity: 1;
  animation: bar-pulse .6s ease-in-out infinite;
}
.mqtt-btn.pending .btn-icon {
  color: rgba(255,255,255,.45);
}
@keyframes bar-pulse { 0%,100% { opacity: .2 } 50% { opacity: .85 } }

/* ── Edit ── */
.mqtt-btn.editing { cursor: default; border-style: dashed; }
.edit-overlay {
  position: absolute; inset: 0;
  background: rgba(0,0,0,.65);
  display: flex; flex-direction: column;
  align-items: center; justify-content: center; gap: 5px;
  z-index: 10;
}
.edit-action {
  width: 26px; height: 26px; border-radius: 7px;
  border: 1px solid var(--border);
  background: var(--surface); color: var(--muted);
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; transition: all .15s;
}
.edit-action:hover        { color: var(--ink); border-color: var(--emerald); }
.edit-action.danger:hover { color: #f87171; border-color: #f87171; }
</style>
