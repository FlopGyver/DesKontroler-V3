<template>
  <div
    class="weather-card"
    data-no-page-swipe
    :style="{ background: bgGradient }"
    @mousedown="pressStart"
    @mouseup="pressEnd"
    @mouseleave="pressEnd"
    @touchstart.passive="pressStart"
    @touchend="pressEnd"
    @touchcancel="pressEnd"
  >

    <!-- Icône fond décorative -->
    <component :is="bgIcon" class="bg-icon" aria-hidden="true" :size="180" />

    <!-- ── Offline ── -->
    <template v-if="!weather.current.connected && !weather.loading">
      <div class="wc-state">
        <WifiOff :size="20" />
        <span>Indisponible</span>
        <button class="wc-retry" @click.stop="weather.fetch()">Réessayer</button>
      </div>
    </template>

    <!-- ── Loading ── -->
    <template v-else-if="weather.loading && !weather.current.connected">
      <div class="wc-state">
        <Loader2 :size="26" class="spin" />
      </div>
    </template>

    <!-- ── Données ── -->
    <template v-else>

      <!-- Ville + dot -->
      <div class="wc-top">
        <span class="wc-city">{{ weather.current.city }}</span>
        <span class="wc-dot" :class="{ live: weather.current.connected }" />
      </div>

      <!-- Température (hero) -->
      <div class="wc-hero">
        <span class="wc-temp">{{ Math.round(weather.current.temperature) }}°</span>
        <span class="wc-desc">{{ weather.current.description }}</span>
      </div>


      <!-- Footer compact : range + lever/coucher -->
      <div class="wc-footer">
        <span class="wc-range">{{ Math.round(weather.current.tempMin) }}° / {{ Math.round(weather.current.tempMax) }}°</span>
        <div class="wc-suns" v-if="weather.current.sunrise">
          <span>🌅 {{ formatTime(weather.current.sunrise) }}</span>
          <span>🌇 {{ formatTime(weather.current.sunset) }}</span>
        </div>
      </div>

    </template>

    <!-- Barre de progression long-press -->
    <div class="wc-press-bar" :class="{ active: pressing }" />

  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { WifiOff, Loader2, Sun, Moon, Cloud, CloudRain, CloudLightning, CloudSnow, CloudFog } from 'lucide-vue-next'
import type { Component } from 'vue'
import { useWeatherStore } from '@/stores/weather'

const weather = useWeatherStore()
const router  = useRouter()

onMounted(() => weather.startPolling(10))
onUnmounted(() => weather.stopPolling())

// ── Long press → page météo ───────────────────────────────
const pressing = ref(false)
let _pressTimer: ReturnType<typeof setTimeout> | null = null

function pressStart() {
  pressing.value = true
  _pressTimer = setTimeout(() => {
    pressing.value = false
    router.push('/meteo')
  }, 2000)
}
function pressEnd() {
  pressing.value = false
  if (_pressTimer) { clearTimeout(_pressTimer); _pressTimer = null }
}

// ── Gradient fond ─────────────────────────────────────────
const GRADIENTS: Record<string, string> = {
  '01d': 'linear-gradient(165deg, #1e6fd9 0%, #1a5cbf 55%, #1046a0 100%)',
  '01n': 'linear-gradient(165deg, #0d1b3e 0%, #0f2044 55%, #0b1830 100%)',
  '02d': 'linear-gradient(165deg, #2a7bc4 0%, #2165a8 55%, #1a5494 100%)',
  '02n': 'linear-gradient(165deg, #0f1e3a 0%, #152440 55%, #0b1830 100%)',
  '03d': 'linear-gradient(165deg, #4a6070 0%, #3d5362 55%, #2f4454 100%)',
  '03n': 'linear-gradient(165deg, #1a2535 0%, #202d3f 55%, #141e2e 100%)',
  '04d': 'linear-gradient(165deg, #555f68 0%, #464f58 55%, #373e46 100%)',
  '04n': 'linear-gradient(165deg, #1a2030 0%, #202838 55%, #141820 100%)',
  '09d': 'linear-gradient(165deg, #2a4a6a 0%, #1e3a56 55%, #162c42 100%)',
  '09n': 'linear-gradient(165deg, #0e1e30 0%, #131e2e 55%, #0b151f 100%)',
  '10d': 'linear-gradient(165deg, #1e3d5c 0%, #162e46 55%, #0e2030 100%)',
  '10n': 'linear-gradient(165deg, #0b1828 0%, #101820 55%, #08101a 100%)',
  '11d': 'linear-gradient(165deg, #1a1a2e 0%, #16213e 55%, #0f1626 100%)',
  '11n': 'linear-gradient(165deg, #0d0e1a 0%, #121420 55%, #0a0b14 100%)',
  '13d': 'linear-gradient(165deg, #b8cfe0 0%, #a0bcd4 55%, #8aaec8 100%)',
  '13n': 'linear-gradient(165deg, #6a7e96 0%, #5a6e84 55%, #4a5e74 100%)',
  '50d': 'linear-gradient(165deg, #7a8898 0%, #6a7888 55%, #5a6878 100%)',
  '50n': 'linear-gradient(165deg, #3a4450 0%, #2e3840 55%, #222c34 100%)',
}
const bgGradient = computed(() => {
  const code = weather.current.iconCode || '01d'
  return GRADIENTS[code] ?? (code.endsWith('n') ? GRADIENTS['01n'] : GRADIENTS['01d'])
})

// ── Icône Lucide ──────────────────────────────────────────
const ICON_MAP: Record<string, Component> = {
  '01d': Sun, '01n': Moon,
  '02d': Cloud, '02n': Cloud,
  '03d': Cloud, '03n': Cloud,
  '04d': Cloud, '04n': Cloud,
  '09d': CloudRain, '09n': CloudRain,
  '10d': CloudRain, '10n': CloudRain,
  '11d': CloudLightning, '11n': CloudLightning,
  '13d': CloudSnow, '13n': CloudSnow,
  '50d': CloudFog, '50n': CloudFog,
}
const bgIcon = computed<Component>(() => {
  const code = weather.current.iconCode || '01d'
  return ICON_MAP[code] ?? (code.endsWith('n') ? Moon : Sun)
})

function formatTime(unix: number): string {
  return new Date(unix * 1000).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
}
</script>

<style scoped>
.weather-card {
  width: 100%; height: 100%;
  position: relative;
  display: flex; flex-direction: column;
  padding: .8rem .85rem .75rem;
  overflow: hidden;
  box-sizing: border-box;
  border-radius: var(--radius);
  color: rgba(255,255,255,.95);
  box-shadow: 0 4px 20px rgba(0,0,0,.55), inset 0 1px 0 rgba(255,255,255,.08);
  user-select: none;
  cursor: pointer;
}

/* Icône fond */
.bg-icon {
  position: absolute;
  bottom: -10px; left: -16px;
  width: 180px !important; height: 180px !important;
  opacity: .1; color: #fff;
  pointer-events: none; z-index: 0; stroke-width: 1;
}

/* ── States (offline / loading) ── */
.wc-state {
  flex: 1; display: flex; flex-direction: column;
  align-items: center; justify-content: center;
  gap: .4rem; z-index: 1;
  color: rgba(255,255,255,.6); font-size: .8rem;
}
.wc-retry {
  background: rgba(255,255,255,.15); border: 1px solid rgba(255,255,255,.25);
  color: #fff; padding: .25rem .7rem;
  border-radius: 8px; font-size: .75rem; font-weight: 600; cursor: pointer;
}

/* ── Ville ── */
.wc-top {
  display: flex; align-items: center; justify-content: space-between;
  flex-shrink: 0; position: relative; z-index: 1;
}
.wc-city {
  font-size: .72rem; font-weight: 800;
  color: rgba(255,255,255,.65);
  text-transform: uppercase; letter-spacing: .08em;
}
.wc-dot {
  width: 6px; height: 6px; border-radius: 50%;
  background: rgba(255,255,255,.25);
}
.wc-dot.live {
  background: #0fd46b;
  box-shadow: 0 0 6px rgba(15,212,107,.8);
}

/* ── Température hero ── */
.wc-hero {
  flex: 1;
  display: flex; flex-direction: column;
  align-items: center; justify-content: center;
  position: relative; z-index: 1;
  gap: .15rem;
}
.wc-temp {
  font-size: 4.2rem; font-weight: 800;
  color: #fff; letter-spacing: -.05em; line-height: 1;
  text-shadow: 0 2px 20px rgba(0,0,0,.2);
}
.wc-desc {
  font-size: .82rem; color: rgba(255,255,255,.65);
  font-weight: 500; text-transform: capitalize;
  text-align: center;
}

/* ── Footer compact ── */
.wc-footer {
  flex-shrink: 0;
  display: flex; align-items: center; justify-content: space-between;
  position: relative; z-index: 1;
}
.wc-range {
  font-size: .78rem; font-weight: 600;
  color: rgba(255,255,255,.55);
  font-variant-numeric: tabular-nums;
}
.wc-suns {
  display: flex; gap: .55rem;
  font-size: .72rem; color: rgba(255,255,255,.45);
}

/* ── Long-press progress bar ── */
.wc-press-bar {
  position: absolute; bottom: 0; left: 0;
  height: 2px; width: 0%;
  background: rgba(255,255,255,.7);
  border-radius: 0 2px 2px 0;
  transition: none;
  pointer-events: none; z-index: 10;
}
.wc-press-bar.active {
  width: 100%;
  transition: width 2s linear;
}

/* Spin */
@keyframes spin { to { transform: rotate(360deg); } }
.spin { animation: spin 1.5s linear infinite; }
</style>
