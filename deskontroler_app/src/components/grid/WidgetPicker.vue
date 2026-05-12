<template>
  <div class="wp-overlay" @click.self="$emit('close')">
    <div class="wp-box">
      <div class="wp-header">
        <span>Ajouter un widget</span>
        <button class="wp-close" @click="$emit('close')"><X :size="16" /></button>
      </div>
      <div class="wp-grid">
        <button v-for="t in TYPES" :key="t.type" class="wp-tile glass" @click="$emit('pick', t.type)">
          <component :is="t.icon" :size="24" />
          <span>{{ t.label }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  X, StickyNote, Clock, Wifi, Home, Thermometer,
  CloudSun, Music, Timer, Globe, PanelTop, Lightbulb,
} from 'lucide-vue-next'
import type { WidgetType } from '@/types'

defineEmits<{ (e: 'close'): void; (e: 'pick', type: WidgetType): void }>()

const TYPES: { type: WidgetType; label: string; icon: unknown }[] = [
  { type: 'button-mqtt', label: 'Bouton MQTT',  icon: Wifi },
  { type: 'button-ha',   label: 'Bouton HA',    icon: Home },
  { type: 'ha-entity',   label: 'Entité HA',    icon: Thermometer },
  { type: 'clock',       label: 'Horloge',      icon: Clock },
  { type: 'label',       label: 'Texte',        icon: StickyNote },
  { type: 'weather',     label: 'Météo',        icon: CloudSun },
  { type: 'media',       label: 'Média',        icon: Music },
  { type: 'timer',       label: 'Timer',        icon: Timer },
  { type: 'iframe',      label: 'Page web',     icon: Globe },
  { type: 'cover',       label: 'Volet',        icon: PanelTop },
  { type: 'light',       label: 'Lumière',      icon: Lightbulb },
]
</script>

<style scoped>
.wp-overlay {
  position: fixed; inset: 0; z-index: 500;
  background: rgba(0,0,0,.75);
  display: flex; align-items: center; justify-content: center;
}
.wp-box {
  background: rgba(12,16,14,.96);
  border: 1px solid rgba(255,255,255,.1);
  border-radius: 20px; padding: 1.4rem;
  width: min(460px, 90vw);
  box-shadow: 0 24px 60px rgba(0,0,0,.5);
  animation: wp-in .22s cubic-bezier(.22,1,.36,1);
}
@keyframes wp-in {
  from { transform: scale(.94); opacity: 0 }
  to   { transform: scale(1);   opacity: 1 }
}
.wp-header {
  display: flex; align-items: center; justify-content: space-between;
  margin-bottom: 1rem;
  font-size: .92rem; font-weight: 700; color: var(--ink);
}
.wp-close {
  background: none; border: none; color: var(--muted); cursor: pointer;
  width: 28px; height: 28px; display: flex; align-items: center; justify-content: center;
  border-radius: 50%; transition: background .15s;
}
.wp-close:hover { background: rgba(255,255,255,.1); color: var(--ink); }
.wp-grid {
  display: grid; grid-template-columns: repeat(3, 1fr); gap: .6rem;
}
.wp-tile {
  display: flex; flex-direction: column; align-items: center;
  gap: .5rem; padding: 1rem .5rem;
  border: none; border-radius: var(--radius);
  cursor: pointer; transition: all .18s;
  color: var(--muted); font-size: .78rem; font-weight: 600;
}
.wp-tile:hover { color: var(--emerald); filter: brightness(1.2); transform: translateY(-2px); }
.wp-tile:active { transform: scale(.96); }
</style>
