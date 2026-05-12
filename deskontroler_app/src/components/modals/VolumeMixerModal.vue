<template>
  <Teleport to="body">
    <div class="vm-overlay">
      <div class="vm-panel">

        <!-- ── Header ── -->
        <div class="vm-header">
          <SlidersHorizontal :size="20" class="vm-hico" />
          <span class="vm-htitle">Mixeur Volume</span>
          <div v-if="!editing" class="vm-conn-dot" :class="mqtt.connected ? 'vm-conn-ok' : 'vm-conn-off'" :title="mqtt.connected ? 'MQTT connecté' : 'MQTT hors ligne'" />
          <button class="vm-hbtn" :class="{ active: editing }" @click="editing = !editing" title="Configurer les canaux">
            <Settings :size="17" />
          </button>
          <button class="vm-hbtn vm-hclose" @click="$emit('close')">
            <X :size="20" />
          </button>
        </div>

        <!-- ════════════════════════════
             MODE NORMAL : FADERS
             ════════════════════════════ -->
        <div v-if="!editing" class="vm-body">

          <div v-for="ch in channels" :key="ch.id" class="vm-ch">

            <!-- Valeur numérique -->
            <div class="vm-val-wrap">
              <span class="vm-val">{{ ch.value }}</span>
              <span class="vm-val-unit">%</span>
            </div>

            <!-- Slider vertical -->
            <div class="vm-track-wrap">
              <input
                type="range"
                min="0" max="100" step="1"
                class="vm-slider"
                :style="{ '--pct': ch.value + '%' }"
                v-model.number="ch.value"
                @input="onInput(ch)"
              />
            </div>

            <!-- Mute -->
            <button
              class="vm-mute"
              :class="{ muted: ch.value === 0 }"
              @click="toggleMute(ch)"
              :title="ch.value === 0 ? 'Rétablir' : 'Couper le son'"
            >
              <VolumeX v-if="ch.value === 0" :size="22" />
              <Volume2 v-else :size="22" />
            </button>

            <!-- Label -->
            <span class="vm-lbl">{{ ch.label }}</span>

          </div>

          <div v-if="!channels.length" class="vm-empty">
            <SlidersHorizontal :size="44" class="vm-empty-ico" />
            <span>Aucun canal configuré</span>
            <span class="vm-empty-sub">Appuyez sur ⚙ pour ajouter des canaux</span>
          </div>

        </div>

        <!-- ════════════════════════════
             MODE ÉDITION
             ════════════════════════════ -->
        <div v-else class="vm-edit">

          <div class="vm-edit-list">
            <div class="vm-erow vm-erow-hdr">
              <span>Nom</span>
              <span>Topic MQTT (publish)</span>
              <span>Topic retour (optionnel)</span>
              <span />
            </div>
            <div v-for="(ch, i) in channels" :key="ch.id" class="vm-erow">
              <input v-model="ch.label" class="vm-einput" placeholder="Master" />
              <input v-model="ch.topic" class="vm-einput vm-mono" placeholder="desk/volume/master" />
              <input v-model="ch.stateTopic" class="vm-einput vm-mono" placeholder="desk/volume/master/state" />
              <button class="vm-edel" @click="removeChannel(i)"><Trash2 :size="15" /></button>
            </div>
          </div>

          <div class="vm-edit-footer">
            <button class="vm-add-btn" @click="addChannel">
              <Plus :size="15" /> Ajouter un canal
            </button>
            <button class="btn btn-primary vm-save-btn" @click="saveChannels">
              <Check :size="15" /> Enregistrer
            </button>
          </div>

        </div>

      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, onUnmounted } from 'vue'
import {
  SlidersHorizontal, Settings, X, Trash2, Plus, Check, Volume2, VolumeX,
} from 'lucide-vue-next'
import { useMqttStore } from '@/stores/mqtt'

defineEmits<{ close: [] }>()

const mqtt = useMqttStore()

interface Channel {
  id: string
  label: string
  topic: string
  stateTopic: string
  value: number
  _prev: number
}

const STORAGE_KEY = 'desk-mixer-v2'

const DEFAULT_CHANNELS: Channel[] = [
  { id: 'master',  label: 'Master',   topic: 'homeassistant/deskontroler/volume/master',  stateTopic: 'homeassistant/deskontroler/volume/master/state',  value: 80, _prev: 80 },
  { id: 'music',   label: 'Musique',  topic: 'homeassistant/deskontroler/volume/music',   stateTopic: 'homeassistant/deskontroler/volume/music/state',   value: 70, _prev: 70 },
  { id: 'discord', label: 'Discord',  topic: 'homeassistant/deskontroler/volume/discord', stateTopic: 'homeassistant/deskontroler/volume/discord/state', value: 60, _prev: 60 },
  { id: 'browser', label: 'Browser',  topic: 'homeassistant/deskontroler/volume/browser', stateTopic: 'homeassistant/deskontroler/volume/browser/state', value: 50, _prev: 50 },
  { id: 'system',  label: 'Système',  topic: 'homeassistant/deskontroler/volume/system',  stateTopic: 'homeassistant/deskontroler/volume/system/state',  value: 40, _prev: 40 },
]

function load(): Channel[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Channel[]
      return parsed.map(c => ({ ...c, stateTopic: c.stateTopic ?? '', _prev: c._prev ?? c.value }))
    }
  } catch { /* ignore */ }
  return DEFAULT_CHANNELS.map(c => ({ ...c }))
}

const channels = reactive<Channel[]>(load())
const editing  = ref(false)

// ── Publish ──────────────────────────────────────────────
function onInput(ch: Channel) {
  if (ch.value > 0) ch._prev = ch.value
  mqtt.publish(ch.topic, String(ch.value))
}

function toggleMute(ch: Channel) {
  if (ch.value > 0) {
    ch._prev = ch.value
    ch.value = 0
  } else {
    ch.value = ch._prev || 80
  }
  mqtt.publish(ch.topic, String(ch.value))
}

// ── Subscribe (retour Python script) ────────────────────
type Handler = (t: string, p: string) => void
const _activeHandlers: { topic: string; fn: Handler }[] = []

function subscribeAll() {
  for (const ch of channels) {
    if (!ch.stateTopic) continue
    const fn: Handler = (_t, payload) => {
      const v = parseInt(payload)
      if (!isNaN(v)) ch.value = Math.max(0, Math.min(100, v))
    }
    _activeHandlers.push({ topic: ch.stateTopic, fn })
    mqtt.onTopic(ch.stateTopic, fn)
    mqtt.subscribe(ch.stateTopic)
  }
}

function unsubscribeAll() {
  for (const { topic, fn } of _activeHandlers) {
    mqtt.offTopic(topic, fn)
    mqtt.unsubscribe(topic)
  }
  _activeHandlers.length = 0
}

// ── Édition ──────────────────────────────────────────────
function addChannel() {
  channels.push({
    id: `ch-${Date.now()}`, label: 'Nouveau',
    topic: '', stateTopic: '', value: 50, _prev: 50,
  })
}
function removeChannel(i: number) { channels.splice(i, 1) }

function saveChannels() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(channels))
  editing.value = false
  unsubscribeAll()
  subscribeAll()
}

const SYNC_TOPIC = 'homeassistant/deskontroler/volume/sync_request'

onMounted(() => {
  subscribeAll()
  // Demande les niveaux actuels au bridge Python
  mqtt.publish(SYNC_TOPIC, '1')
})
onUnmounted(() => unsubscribeAll())
</script>

<style scoped>
/* ════════════════════════════════════
   OVERLAY PLEIN ÉCRAN
   ════════════════════════════════════ */
.vm-overlay {
  position: fixed;
  inset: 0;
  z-index: 9999;
  background: rgba(5, 8, 15, 0.97);
  display: flex;
  flex-direction: column;
}

.vm-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
}

/* ════════════════════════════════════
   HEADER
   ════════════════════════════════════ */
.vm-header {
  display: flex;
  align-items: center;
  gap: .6rem;
  padding: .85rem 1.25rem;
  border-bottom: 1px solid rgba(255,255,255,.08);
  background: rgba(255,255,255,.025);
  flex-shrink: 0;
}

.vm-hico {
  color: var(--emerald);
  flex-shrink: 0;
}

.vm-htitle {
  flex: 1;
  font-size: 1rem;
  font-weight: 700;
  color: var(--ink);
}

.vm-conn-dot {
  width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0;
}
.vm-conn-ok  { background: var(--emerald); box-shadow: 0 0 7px var(--emerald); }
.vm-conn-off { background: var(--faint); }

.vm-hbtn {
  width: 40px; height: 40px; border-radius: 10px;
  border: 1px solid rgba(255,255,255,.1);
  background: rgba(255,255,255,.07);
  color: var(--muted);
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; flex-shrink: 0;
  transition: all .15s;
}
.vm-hbtn:hover { background: rgba(255,255,255,.14); color: var(--ink); }
.vm-hbtn.active { background: rgba(var(--amber-rgb),.15); border-color: rgba(var(--amber-rgb),.35); color: rgb(var(--amber-rgb)); }
.vm-hclose:hover { background: rgba(239,68,68,.15); border-color: rgba(239,68,68,.3); color: #f87171; }

/* ════════════════════════════════════
   CORPS — FADERS
   ════════════════════════════════════ */
.vm-body {
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: stretch;
  padding: 1.25rem 1rem 1.5rem;
  gap: .25rem;
  overflow-x: auto;
}

/* ── Canal ── */
.vm-ch {
  flex: 1;
  min-width: 80px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: .85rem;
  padding: .5rem;
  border-radius: 16px;
  background: rgba(255,255,255,.02);
  border: 1px solid rgba(255,255,255,.06);
  transition: background .2s;
}
.vm-ch:hover { background: rgba(255,255,255,.04); }

/* Valeur */
.vm-val-wrap {
  display: flex;
  align-items: baseline;
  gap: .15rem;
  min-height: 2.8rem;
  align-items: flex-end;
  justify-content: center;
}
.vm-val {
  font-size: 2.2rem;
  font-weight: 800;
  color: var(--ink);
  line-height: 1;
  font-variant-numeric: tabular-nums;
  letter-spacing: -.04em;
}
.vm-val-unit {
  font-size: .85rem;
  font-weight: 600;
  color: var(--muted);
  margin-bottom: .18rem;
}

/* Slider vertical */
.vm-track-wrap {
  flex: 1;
  display: flex;
  align-items: stretch;
  justify-content: center;
  padding: 22px 0;
  min-height: 120px;
}

.vm-slider {
  writing-mode: vertical-lr;
  direction: rtl;
  -webkit-appearance: none;
  appearance: none;
  width: 10px;
  /* align-items: stretch lets the slider fill the track-wrap height */
  height: 100%;
  border-radius: 5px;
  outline: none;
  cursor: pointer;
  /* none = block browser scroll/zoom gestures so the slider handles all touch */
  touch-action: none;
  background: linear-gradient(
    to top,
    var(--emerald) 0%,
    var(--emerald) var(--pct),
    rgba(255, 255, 255, .1) var(--pct),
    rgba(255, 255, 255, .1) 100%
  );
  box-shadow: inset 0 0 6px rgba(0,0,0,.4);
  transition: background .05s;
}

.vm-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: #fff;
  border: none;
  box-shadow: 0 3px 14px rgba(0,0,0,.55), 0 1px 3px rgba(0,0,0,.3);
  cursor: grab;
  transition: transform .1s, box-shadow .1s;
}
.vm-slider::-webkit-slider-thumb:active {
  cursor: grabbing;
  transform: scaleX(1.08);
  box-shadow: 0 4px 20px rgba(0,0,0,.7), 0 0 0 3px rgba(var(--emerald-rgb, 15,212,107),.3);
}

/* Mute */
.vm-mute {
  width: 52px; height: 52px; border-radius: 14px;
  border: 1px solid rgba(255,255,255,.1);
  background: rgba(255,255,255,.06);
  color: var(--muted);
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; flex-shrink: 0;
  transition: all .15s;
}
.vm-mute:hover { background: rgba(255,255,255,.12); color: var(--ink); }
.vm-mute.muted {
  background: rgba(239,68,68,.15);
  border-color: rgba(239,68,68,.35);
  color: #f87171;
}

/* Label */
.vm-lbl {
  font-size: .78rem;
  font-weight: 700;
  color: var(--muted);
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}

/* Vide */
.vm-empty {
  flex: 1;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: .75rem; color: var(--faint);
}
.vm-empty-ico { opacity: .35; }
.vm-empty-sub { font-size: .78rem; color: var(--faint); }

/* ════════════════════════════════════
   MODE ÉDITION
   ════════════════════════════════════ */
.vm-edit {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 1rem 1.25rem;
  gap: .75rem;
}

.vm-edit-list {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: .5rem;
}

.vm-erow {
  display: grid;
  grid-template-columns: 120px 1fr 1fr 40px;
  gap: .5rem;
  align-items: center;
}
.vm-erow-hdr {
  font-size: .65rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: .07em;
  color: var(--faint);
  padding: 0 .25rem;
}

.vm-einput {
  background: rgba(255,255,255,.06);
  border: 1px solid rgba(255,255,255,.1);
  border-radius: 8px;
  color: var(--ink);
  padding: .55rem .75rem;
  font-size: .82rem;
  outline: none;
  transition: border-color .15s;
}
.vm-einput:focus { border-color: rgba(255,255,255,.25); }
.vm-mono { font-family: ui-monospace, Consolas, monospace; font-size: .75rem; }

.vm-edel {
  width: 36px; height: 36px; border-radius: 8px;
  border: 1px solid rgba(239,68,68,.2);
  background: rgba(239,68,68,.08);
  color: #f87171;
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; transition: all .15s;
}
.vm-edel:hover { background: rgba(239,68,68,.22); }

.vm-edit-footer {
  display: flex; gap: .75rem; align-items: center;
  padding-top: .5rem;
  border-top: 1px solid rgba(255,255,255,.07);
}

.vm-add-btn {
  display: flex; align-items: center; gap: .4rem;
  padding: .55rem 1rem;
  border: 1px dashed rgba(255,255,255,.15);
  border-radius: 10px;
  background: rgba(255,255,255,.04);
  color: var(--muted);
  font-size: .82rem; cursor: pointer; transition: all .15s;
}
.vm-add-btn:hover { color: var(--ink); border-color: rgba(255,255,255,.28); background: rgba(255,255,255,.08); }

.vm-save-btn {
  margin-left: auto;
  display: flex; align-items: center; gap: .4rem;
  font-size: .85rem; padding: .55rem 1.25rem;
}
</style>
