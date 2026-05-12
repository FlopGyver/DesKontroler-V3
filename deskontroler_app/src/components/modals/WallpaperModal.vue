<template>
  <Teleport to="body">
    <div class="wp-overlay" @click.self="$emit('close')">
      <div class="wp-box">

        <!-- Header -->
        <div class="wp-head">
          <div class="wp-head-left">
            <Image :size="16" />
            <span class="wp-title">Fond d'écran</span>
          </div>
          <button class="wp-close" @click="$emit('close')"><X :size="15" /></button>
        </div>

        <!-- Mode selector -->
        <div class="wp-modes">
          <button
            v-for="m in MODES" :key="m.id"
            class="mode-btn" :class="{ active: wallpaperMode === m.id }"
            @click="setMode(m.id)"
          >
            <component :is="m.icon" :size="14" />
            {{ m.label }}
          </button>
        </div>

        <!-- Interval (random mode) -->
        <div v-if="wallpaperMode === 'random'" class="wp-interval">
          <span class="wp-interval-lbl">Changer toutes les</span>
          <div class="interval-btns">
            <button v-for="opt in INTERVALS" :key="opt.value"
              class="int-btn" :class="{ active: wallpaperInterval === opt.value }"
              @click="setWallpaperInterval(opt.value)"
            >{{ opt.label }}</button>
          </div>
        </div>

        <!-- Grille de fonds -->
        <div class="wp-grid-wrap">
          <div v-if="!wallpapers.length" class="wp-empty">
            <ImageOff :size="32" />
            <span>Aucun fond d'écran ajouté</span>
          </div>
          <div v-else class="wp-grid">
            <div
              v-for="url in wallpapers" :key="url"
              class="wp-thumb"
              :class="{
                'wp-selected': wallpaperMode === 'fixed' && wallpaperFixed === url,
                'wp-active-random': wallpaperMode === 'random'
              }"
              @click="selectFixed(url)"
            >
              <img :src="url" alt="" loading="lazy" @error="onImgError($event)" />
              <div class="wp-thumb-overlay">
                <Check v-if="wallpaperMode === 'fixed' && wallpaperFixed === url" :size="22" class="wp-check" />
              </div>
              <button class="wp-del" @click.stop="removeWallpaper(url)" title="Supprimer">
                <X :size="11" />
              </button>
            </div>
          </div>
        </div>

        <!-- Ajouter URL -->
        <div class="wp-add">
          <input
            v-model="newUrl"
            class="wp-input"
            placeholder="https://... (URL d'une image)"
            @keydown.enter="addWallpaper"
          />
          <button class="wp-add-btn" @click="addWallpaper" :disabled="!newUrl.trim()">
            <Plus :size="15" /> Ajouter
          </button>
        </div>

      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { X, Check, Plus, Image, ImageOff, Shuffle, Pin, EyeOff } from 'lucide-vue-next'
import { useConfigStore } from '@/stores/config'

defineEmits(['close'])

const config = useConfigStore()
const newUrl = ref('')

// Computed toujours à jour même après updateSettings (qui remplace l'objet entier)
const wallpapers       = computed(() => config.settings.wallpapers)
const wallpaperMode    = computed(() => config.settings.wallpaperMode)
const wallpaperFixed   = computed(() => config.settings.wallpaperFixed)
const wallpaperInterval = computed(() => config.settings.wallpaperInterval)

const MODES = [
  { id: 'none'   as const, label: 'Aucun',     icon: EyeOff  },
  { id: 'fixed'  as const, label: 'Fixe',      icon: Pin     },
  { id: 'random' as const, label: 'Aléatoire', icon: Shuffle },
]

const INTERVALS = [
  { label: '5 min',  value: 5   },
  { label: '15 min', value: 15  },
  { label: '30 min', value: 30  },
  { label: '1 h',    value: 60  },
  { label: '2 h',    value: 120 },
]

function setMode(mode: 'none' | 'fixed' | 'random') {
  config.updateSettings({ wallpaperMode: mode })
}

function setWallpaperInterval(mins: number) {
  config.updateSettings({ wallpaperInterval: mins })
}

function selectFixed(url: string) {
  config.updateSettings({ wallpaperMode: 'fixed', wallpaperFixed: url })
}

function addWallpaper() {
  const url = newUrl.value.trim()
  if (!url || !url.startsWith('http')) return
  if (wallpapers.value.includes(url)) return
  config.updateSettings({ wallpapers: [...wallpapers.value, url] })
  newUrl.value = ''
}

function removeWallpaper(url: string) {
  const updated = wallpapers.value.filter(u => u !== url)
  const patch: Partial<typeof config.settings> = { wallpapers: updated }
  if (wallpaperFixed.value === url) patch.wallpaperFixed = updated[0] ?? ''
  config.updateSettings(patch)
}

function onImgError(e: Event) {
  const el = e.target as HTMLImageElement
  el.style.opacity = '.2'
}
</script>

<style scoped>
.wp-overlay {
  position: fixed; inset: 0; z-index: 9999;
  background: rgba(0,0,0,.80);
  display: flex; align-items: center; justify-content: center;
}
.wp-box {
  width: min(560px, 96vw); max-height: 88vh;
  border-radius: 22px;
  background: rgba(8, 10, 18, 0.97);
  border: 1px solid rgba(255,255,255,.12);
  box-shadow: 0 32px 80px rgba(0,0,0,.85), inset 0 1px 0 rgba(255,255,255,.07);
  display: flex; flex-direction: column; overflow: hidden;
}

/* Header */
.wp-head {
  display: flex; align-items: center; justify-content: space-between;
  padding: 1rem 1.1rem .8rem;
  border-bottom: 1px solid rgba(255,255,255,.07);
  flex-shrink: 0;
}
.wp-head-left { display: flex; align-items: center; gap: .45rem; color: var(--muted); }
.wp-title { font-size: .95rem; font-weight: 700; color: var(--ink); }
.wp-close {
  width: 30px; height: 30px; border-radius: 9px;
  border: 1px solid rgba(255,255,255,.1); background: rgba(255,255,255,.06);
  color: var(--muted); display: flex; align-items: center; justify-content: center;
  cursor: pointer; transition: all .15s;
}
.wp-close:hover { background: rgba(255,255,255,.13); color: var(--ink); }

/* Modes */
.wp-modes {
  display: flex; gap: .4rem;
  padding: .7rem 1.1rem .5rem; flex-shrink: 0;
}
.mode-btn {
  display: flex; align-items: center; gap: .38rem;
  padding: .42rem .9rem; border-radius: 20px;
  background: rgba(255,255,255,.05); border: 1px solid rgba(255,255,255,.1);
  color: var(--muted); font-size: .78rem; font-weight: 600;
  cursor: pointer; transition: all .15s;
}
.mode-btn:hover { background: rgba(255,255,255,.1); color: var(--ink); }
.mode-btn.active {
  background: rgba(var(--violet-rgb),.14); border-color: rgba(var(--violet-rgb),.35);
  color: rgb(var(--violet-rgb));
}

/* Interval */
.wp-interval {
  display: flex; align-items: center; gap: .7rem;
  padding: .3rem 1.1rem .5rem; flex-shrink: 0; flex-wrap: wrap;
}
.wp-interval-lbl { font-size: .75rem; color: var(--muted); font-weight: 600; flex-shrink: 0; }
.interval-btns { display: flex; gap: .3rem; flex-wrap: wrap; }
.int-btn {
  padding: .28rem .65rem; border-radius: 20px;
  background: rgba(255,255,255,.05); border: 1px solid rgba(255,255,255,.09);
  color: var(--muted); font-size: .73rem; font-weight: 600;
  cursor: pointer; transition: all .15s;
}
.int-btn:hover { background: rgba(255,255,255,.1); color: var(--ink); }
.int-btn.active {
  background: rgba(var(--violet-rgb),.14); border-color: rgba(var(--violet-rgb),.35);
  color: rgb(var(--violet-rgb));
}

/* Grid */
.wp-grid-wrap { flex: 1; min-height: 0; overflow-y: auto; padding: .5rem 1.1rem; }
.wp-empty {
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: .65rem; color: var(--faint); font-size: .85rem; padding: 2rem;
}
.wp-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: .55rem; }

.wp-thumb {
  position: relative; aspect-ratio: 16/9; border-radius: 10px; overflow: hidden;
  border: 2px solid rgba(255,255,255,.08); cursor: pointer; transition: all .18s;
}
.wp-thumb:hover { border-color: rgba(255,255,255,.22); transform: scale(1.02); }
.wp-thumb.wp-selected { border-color: rgb(var(--violet-rgb)); box-shadow: 0 0 16px rgba(var(--violet-rgb),.4); }
.wp-thumb.wp-active-random { border-color: rgba(0,255,195,.3); }
.wp-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }

.wp-thumb-overlay {
  position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
  background: rgba(0,0,0,.35);
  opacity: 0; transition: opacity .18s;
}
.wp-thumb.wp-selected .wp-thumb-overlay { opacity: 1; }
.wp-thumb:hover .wp-thumb-overlay { opacity: 1; }
.wp-check { color: rgb(var(--violet-rgb)); filter: drop-shadow(0 0 4px rgba(var(--violet-rgb),.8)); }

.wp-del {
  position: absolute; top: 5px; right: 5px;
  width: 22px; height: 22px; border-radius: 50%;
  background: rgba(0,0,0,.7); border: 1px solid rgba(255,255,255,.2);
  color: #fff; display: flex; align-items: center; justify-content: center;
  cursor: pointer; opacity: 0; transition: opacity .15s;
}
.wp-thumb:hover .wp-del { opacity: 1; }
.wp-del:hover { background: rgba(239,68,68,.7); }

/* Add URL */
.wp-add {
  display: flex; gap: .5rem; padding: .7rem 1.1rem .9rem;
  border-top: 1px solid rgba(255,255,255,.07); flex-shrink: 0;
}
.wp-input {
  flex: 1; background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.1);
  border-radius: 10px; padding: .55rem .85rem; color: var(--ink); font-size: .84rem;
  outline: none; transition: border-color .15s;
}
.wp-input:focus { border-color: rgba(var(--violet-rgb),.5); }
.wp-input::placeholder { color: var(--faint); }
.wp-add-btn {
  display: flex; align-items: center; gap: .35rem;
  padding: .55rem 1rem; border-radius: 10px; border: none;
  background: linear-gradient(135deg, rgb(var(--violet-rgb)), #0099ff);
  color: #fff; font-size: .82rem; font-weight: 700;
  cursor: pointer; transition: all .15s; flex-shrink: 0;
}
.wp-add-btn:hover { opacity: .9; }
.wp-add-btn:disabled { opacity: .35; cursor: not-allowed; }
</style>
