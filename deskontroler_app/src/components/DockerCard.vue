<template>
  <div class="dc-card" :class="container.state === 'running' ? 'dc-running' : 'dc-stopped'">
    <div class="dc-head">
      <span class="dc-dot" :class="container.state === 'running' ? 'dd-running' : container.state === 'paused' ? 'dd-paused' : 'dd-stopped'" />
      <div class="dc-title">
        <span class="dc-name">{{ container.name }}</span>
        <span class="dc-image">{{ shortImage(container.image) }}</span>
      </div>
      <div class="dc-actions">
        <button v-if="container.state !== 'running'" class="da-btn da-start" @click="emit('action', 'start')" title="Démarrer">
          <Play :size="13" />
        </button>
        <template v-else>
          <button class="da-btn da-restart" @click="emit('action', 'restart')" title="Redémarrer"><RotateCcw :size="13" /></button>
          <button class="da-btn da-stop"    @click="emit('action', 'stop')"    title="Arrêter"><Square :size="13" /></button>
        </template>
      </div>
    </div>

    <div v-if="container.ports" class="dc-ports">
      <Share2 :size="9" class="dc-ports-ico" />{{ container.ports }}
    </div>
    <div v-else-if="container.state !== 'running'" class="dc-status-lbl">{{ container.status }}</div>

    <div v-if="container.state === 'running'" class="dc-uptime">
      <Clock :size="9" />{{ container.status }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { Play, Square, RotateCcw, Clock, Share2 } from 'lucide-vue-next'
import type { DockerContainer } from '@/stores/docker'

defineProps<{ container: DockerContainer }>()
const emit = defineEmits<{ action: [act: string] }>()

function shortImage(img: string): string {
  const tag = img.includes(':') ? img : img + ':latest'
  const parts = tag.split('/')
  return parts[parts.length - 1]
}
</script>

<style scoped>
.dc-card {
  border-radius: 12px; padding: .65rem .85rem;
  background: rgba(255,255,255,.04); border: 1px solid rgba(255,255,255,.07);
  display: flex; flex-direction: column; gap: .32rem;
  transition: border-color .2s;
}
.dc-running { border-color: rgba(56,189,248,.2); background: rgba(56,189,248,.03); }

.dc-head { display: flex; align-items: center; gap: .38rem; }
.dc-dot  { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
.dd-running { background: rgb(56,189,248); box-shadow: 0 0 6px rgba(56,189,248,.6); }
.dd-stopped { background: rgba(255,255,255,.18); }
.dd-paused  { background: rgb(var(--amber-rgb)); }

.dc-title { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: .04rem; }
.dc-name  { font-size: .84rem; font-weight: 700; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dc-image { font-size: .6rem; color: var(--faint); font-family: ui-monospace, Consolas, monospace; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

.dc-actions { display: flex; gap: .25rem; flex-shrink: 0; }
.da-btn {
  width: 30px; height: 30px; border-radius: 8px;
  border: 1px solid rgba(255,255,255,.1); background: rgba(255,255,255,.06);
  display: flex; align-items: center; justify-content: center;
  color: var(--muted); cursor: pointer; transition: all .12s;
}
.da-btn:hover { background: rgba(255,255,255,.14); color: var(--ink); }
.da-start:hover   { background: rgba(56,189,248,.18); border-color: rgba(56,189,248,.35); color: rgb(56,189,248); }
.da-restart:hover { background: rgba(var(--amber-rgb),.15); border-color: rgba(var(--amber-rgb),.3); color: rgb(var(--amber-rgb)); }
.da-stop:hover    { background: rgba(239,68,68,.15); border-color: rgba(239,68,68,.3); color: #f87171; }

.dc-ports {
  display: flex; align-items: center; gap: .28rem;
  font-size: .65rem; color: var(--muted);
  font-family: ui-monospace, Consolas, monospace;
}
.dc-ports-ico { color: var(--faint); flex-shrink: 0; }
.dc-status-lbl { font-size: .65rem; color: var(--faint); }
.dc-uptime { display: flex; align-items: center; gap: .2rem; font-size: .62rem; color: var(--faint); }
</style>
