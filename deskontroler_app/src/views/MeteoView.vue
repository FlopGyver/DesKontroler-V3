<template>
  <div class="meteo-page">

    <!-- ══════════════════════════════════
         HERO — pleine largeur
    ══════════════════════════════════ -->
    <div class="mw-hero">
      <component :is="bgIcon" class="mw-bg-icon" aria-hidden="true" />

      <!-- Aura/glow derrière la temp -->
      <div class="mw-hero-glow" />

      <!-- Ligne aurora au top -->
      <div class="mw-top-line" />

      <!-- Contenu hero -->
      <div class="mw-hero-inner">

        <!-- Gauche : température principale -->
        <div class="mw-hero-left">
          <div class="mw-city-row">
            <span class="mw-city">{{ weather.current.city }}</span>
            <span class="mw-dot" :class="{ on: weather.current.connected }" />
          </div>
          <div class="mw-temp-block">
            <span class="mw-temp">{{ Math.round(weather.current.temperature) }}</span>
            <div class="mw-temp-right">
              <span class="mw-deg">°C</span>
              <span class="mw-range">{{ Math.round(weather.current.tempMin) }}° / {{ Math.round(weather.current.tempMax) }}°</span>
            </div>
          </div>
          <span class="mw-desc">{{ weather.current.description }}</span>

          <!-- Barre solaire -->
          <div class="mw-sun">
            <span class="mw-sun-t">🌅 {{ formatUnix(weather.current.sunrise) }}</span>
            <div class="mw-sun-track">
              <div class="mw-sun-fill" :style="{ width: sunPct + '%' }" />
              <div class="mw-sun-dot"  :style="{ left:  sunPct + '%' }" />
            </div>
            <span class="mw-sun-t">🌇 {{ formatUnix(weather.current.sunset) }}</span>
          </div>
        </div>

        <!-- Droite : stats 3 × 2 -->
        <div class="mw-hero-right">
          <div class="mw-stat">
            <span class="mw-stat-i">💧</span>
            <span class="mw-stat-v">{{ weather.current.humidity }}<em>%</em></span>
            <span class="mw-stat-l">Humidité</span>
          </div>
          <div class="mw-stat">
            <span class="mw-stat-i">💨</span>
            <span class="mw-stat-v">{{ weather.current.windSpeed }}<em>km/h</em></span>
            <span class="mw-stat-l">{{ weather.getWindDirection(weather.current.windDegrees) }}{{ weather.current.windGust ? ` ↑${weather.current.windGust}` : '' }}</span>
          </div>
          <div class="mw-stat">
            <span class="mw-stat-i">🌡️</span>
            <span class="mw-stat-v">{{ Math.round(weather.current.feelsLike) }}<em>°</em></span>
            <span class="mw-stat-l">Ressenti</span>
          </div>
          <div class="mw-stat">
            <span class="mw-stat-i">👁️</span>
            <span class="mw-stat-v">{{ weather.current.visibility }}<em>km</em></span>
            <span class="mw-stat-l">Visibilité</span>
          </div>
          <div class="mw-stat">
            <span class="mw-stat-i">📊</span>
            <span class="mw-stat-v">{{ weather.current.pressure }}<em>hPa</em></span>
            <span class="mw-stat-l">Pression</span>
          </div>
          <div class="mw-stat">
            <span class="mw-stat-i">☁️</span>
            <span class="mw-stat-v">{{ weather.current.cloudiness }}<em>%</em></span>
            <span class="mw-stat-l">Nuages</span>
          </div>
        </div>

      </div>
    </div>

    <!-- ══════════════════════════════════
         BAS — Horaire | 7 jours
    ══════════════════════════════════ -->
    <div class="mw-bottom">

      <!-- ── Colonne horaire ── -->
      <div class="mw-panel">
        <div class="mw-panel-head">
          <span class="mw-panel-title">Prochaines heures</span>
        </div>
        <div class="mw-hourly">
          <div
            v-for="h in weather.hourly"
            :key="h.time"
            class="mw-hrow"
            :class="{ rainy: h.rain > 0 }"
          >
            <span class="mw-ht">{{ h.time }}</span>
            <span class="mw-hi">{{ weather.getEmoji(h.iconCode) }}</span>
            <span class="mw-htemp">{{ h.temp }}°</span>
            <div class="mw-hright">
              <span class="mw-hprimary" :class="{ blue: h.rain > 0 }">
                {{ h.rain > 0 ? `💧 ${h.rain}mm` : `${h.windSpeed} km/h` }}
              </span>
              <span class="mw-hsecond">{{ h.humidity }}% hum.</span>
            </div>
          </div>
        </div>
      </div>

      <!-- ── Colonne 7 jours ── -->
      <div class="mw-panel">
        <div class="mw-panel-head">
          <span class="mw-panel-title">7 jours</span>
        </div>
        <div class="mw-daily">
          <div
            v-for="(d, i) in weather.daily"
            :key="d.date"
            class="mw-drow"
            :class="{ today: i === 0 }"
          >
            <span class="mw-dname">{{ i === 0 ? 'Aujourd\'hui' : d.date }}</span>
            <span class="mw-dico">{{ weather.getEmoji(d.iconCode) }}</span>
            <span class="mw-ddesc">{{ d.description }}</span>
            <div class="mw-dbar-wrap">
              <span class="mw-dmin">{{ d.min }}°</span>
              <div class="mw-dbar">
                <div class="mw-dfill" :style="barStyle(d.min, d.max)" />
              </div>
              <span class="mw-dmax">{{ d.max }}°</span>
            </div>
            <span class="mw-drain">{{ d.rain > 0 ? `💧${d.rain}` : '' }}</span>
          </div>
        </div>
      </div>

    </div>

    <div v-if="weather.loading && !weather.current.connected" class="mw-loader">
      <Loader2 :size="22" class="spin" />
    </div>

  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted } from 'vue'
import { Loader2, Sun, Moon, Cloud, CloudRain, CloudLightning, CloudSnow, CloudFog } from 'lucide-vue-next'
import type { Component } from 'vue'
import { useWeatherStore } from '@/stores/weather'

const weather = useWeatherStore()

onMounted(() => weather.startPolling(10))
onUnmounted(() => weather.stopPolling())

const ICON_MAP: Record<string, Component> = {
  '01d': Sun,   '01n': Moon,
  '02d': Cloud, '02n': Cloud,
  '03d': Cloud, '03n': Cloud,
  '04d': Cloud, '04n': Cloud,
  '09d': CloudRain,      '09n': CloudRain,
  '10d': CloudRain,      '10n': CloudRain,
  '11d': CloudLightning, '11n': CloudLightning,
  '13d': CloudSnow,      '13n': CloudSnow,
  '50d': CloudFog,       '50n': CloudFog,
}
const bgIcon = computed<Component>(() => {
  const code = weather.current.iconCode || '01d'
  return ICON_MAP[code] ?? (code.endsWith('n') ? Moon : Sun)
})

function formatUnix(unix: number): string {
  if (!unix) return '—'
  return new Date(unix * 1000).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
}

const sunPct = computed(() => {
  const now = Date.now() / 1000
  const { sunrise, sunset } = weather.current
  if (!sunrise || !sunset || now <= sunrise) return 0
  if (now >= sunset) return 100
  return Math.round(((now - sunrise) / (sunset - sunrise)) * 100)
})

const globalMin = computed(() => Math.min(...weather.daily.map(d => d.min), weather.current.tempMin))
const globalMax = computed(() => Math.max(...weather.daily.map(d => d.max), weather.current.tempMax))

function barStyle(min: number, max: number) {
  const range = globalMax.value - globalMin.value || 1
  return {
    left:  ((min - globalMin.value) / range * 100) + '%',
    width: (Math.max(6, (max - min) / range * 100)) + '%',
  }
}
</script>

<style scoped>
/* ══════════════════════════════════════════════
   PAGE
   ══════════════════════════════════════════════ */
.meteo-page {
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 8px;
  overflow: hidden;
  box-sizing: border-box;
  position: relative;
}

/* ══════════════════════════════════════════════
   HERO
   ══════════════════════════════════════════════ */
.mw-hero {
  flex-shrink: 0;
  position: relative;
  overflow: hidden;
  border-radius: 16px;
  border: 1px solid rgba(56,189,248,.22);
  background:
    linear-gradient(135deg, rgba(56,189,248,.16) 0%, rgba(99,102,241,.08) 50%, transparent 100%),
    rgba(5, 7, 14, 0.50);
  box-shadow: 0 8px 40px rgba(0,0,0,.65), inset 0 1px 0 rgba(255,255,255,.08);
}

/* Icône météo en fond */
.mw-bg-icon {
  position: absolute;
  bottom: -12px; right: -18px;
  width: 210px !important; height: 210px !important;
  opacity: .055; color: rgb(56,189,248);
  pointer-events: none; stroke-width: .85;
}

/* Glow chaud derrière la temp */
.mw-hero-glow {
  position: absolute;
  top: -30%; left: -5%;
  width: 55%; height: 180%;
  background: radial-gradient(ellipse, rgba(56,189,248,.10) 0%, transparent 65%);
  pointer-events: none;
}

/* Ligne aurora top */
.mw-top-line {
  position: absolute;
  top: 0; left: 6%; right: 6%; height: 1.5px;
  background: linear-gradient(90deg, transparent, rgba(56,189,248,.65), rgba(99,102,241,.42), transparent);
  pointer-events: none;
}

/* Inner layout */
.mw-hero-inner {
  position: relative; z-index: 1;
  display: flex;
  gap: .8rem;
  padding: .85rem 1rem .8rem;
  align-items: stretch;
}

/* ── LEFT ── */
.mw-hero-left {
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  gap: .22rem;
  justify-content: space-between;
  min-width: 0;
}

.mw-city-row {
  display: flex; align-items: center; gap: .38rem;
}
.mw-city {
  font-size: .63rem; font-weight: 800;
  color: rgba(56,189,248,.72);
  text-transform: uppercase; letter-spacing: .1em;
}
.mw-dot {
  width: 6px; height: 6px; border-radius: 50%;
  background: var(--faint); flex-shrink: 0;
}
.mw-dot.on { background: var(--emerald); box-shadow: 0 0 6px rgba(15,212,107,.7); }

.mw-temp-block {
  display: flex; align-items: flex-end; gap: .25rem; line-height: 1;
}
.mw-temp {
  font-size: 3.8rem; font-weight: 800; letter-spacing: -.06em;
  background: linear-gradient(140deg, #e0f2fe 0%, rgb(56,189,248) 55%, rgba(99,102,241,.9) 100%);
  -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text;
}
.mw-temp-right {
  display: flex; flex-direction: column; gap: 2px;
  padding-bottom: .48rem;
}
.mw-deg {
  font-size: .82rem; font-weight: 700; color: rgba(56,189,248,.75);
}
.mw-range {
  font-size: .64rem; color: rgba(255,255,255,.32);
  font-variant-numeric: tabular-nums; white-space: nowrap;
}
.mw-desc {
  font-size: .76rem; font-weight: 500;
  color: rgba(255,255,255,.65); text-transform: capitalize;
}

/* Barre solaire */
.mw-sun {
  display: flex; align-items: center; gap: .42rem;
  margin-top: .25rem;
}
.mw-sun-t {
  font-size: .58rem; color: rgba(255,255,255,.4);
  font-variant-numeric: tabular-nums; white-space: nowrap; flex-shrink: 0;
}
.mw-sun-track {
  flex: 1; height: 4px; border-radius: 4px;
  background: rgba(255,255,255,.08); position: relative;
  min-width: 80px;
}
.mw-sun-fill {
  position: absolute; top: 0; left: 0; bottom: 0;
  background: linear-gradient(90deg, rgba(251,191,36,.65), rgba(253,224,71,.88));
  border-radius: 4px;
  box-shadow: 0 0 8px rgba(251,191,36,.45);
}
.mw-sun-dot {
  position: absolute; top: 50%; transform: translate(-50%, -50%);
  width: 10px; height: 10px; border-radius: 50%;
  background: #fde68a;
  box-shadow: 0 0 10px rgba(253,224,71,.85), 0 0 4px rgba(255,255,255,.55);
}

/* ── RIGHT: stats grid ── */
.mw-hero-right {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 4px;
  align-content: stretch;
}

.mw-stat {
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 1px;
  padding: .38rem .12rem;
  background: rgba(56,189,248,.055);
  border: 1px solid rgba(56,189,248,.12);
  border-radius: 9px;
}
.mw-stat-i { font-size: .82rem; line-height: 1.2; }
.mw-stat-v {
  font-size: .78rem; font-weight: 700; color: var(--ink);
  font-variant-numeric: tabular-nums; line-height: 1.15;
}
.mw-stat-v em { font-size: .76em; font-style: normal; color: var(--muted); font-weight: 500; }
.mw-stat-l {
  font-size: .5rem; color: var(--faint);
  text-transform: uppercase; letter-spacing: .04em;
  text-align: center; line-height: 1.2;
}

/* ══════════════════════════════════════════════
   BAS 2 COLONNES — occupe tout le reste
   ══════════════════════════════════════════════ */
.mw-bottom {
  flex: 1; min-height: 0;
  display: flex; gap: 7px;
}

.mw-panel {
  flex: 1; min-width: 0;
  display: flex; flex-direction: column;
  border-radius: 14px;
  overflow: hidden;
  background: rgba(6, 8, 17, 0.55);
  border: 1px solid rgba(255,255,255,.09);
  box-shadow: 0 4px 20px rgba(0,0,0,.5), inset 0 1px 0 rgba(255,255,255,.05);
}

/* Header panel */
.mw-panel-head {
  flex-shrink: 0;
  display: flex; align-items: center;
  padding: .45rem .75rem .4rem;
  background: rgba(255,255,255,.032);
  border-bottom: 1px solid rgba(255,255,255,.07);
}
.mw-panel-title {
  font-size: .6rem; font-weight: 700;
  color: var(--muted);
  text-transform: uppercase; letter-spacing: .09em;
}

/* ══════════════════════════════════════════════
   HORAIRE — rows qui remplissent le panel
   ══════════════════════════════════════════════ */
.mw-hourly {
  flex: 1; min-height: 0;
  display: flex; flex-direction: column;
  padding: 5px;
  gap: 3px;
}

.mw-hrow {
  flex: 1; min-height: 0;
  display: grid;
  grid-template-columns: 34px 20px 1fr auto;
  align-items: center;
  gap: .38rem;
  padding: .1rem .55rem;
  border-radius: 8px;
  background: rgba(255,255,255,.028);
  border: 1px solid rgba(255,255,255,.055);
  transition: background .18s, border-color .18s;
}
.mw-hrow.rainy {
  background: rgba(56,189,248,.055);
  border-color: rgba(56,189,248,.18);
}

.mw-ht {
  font-size: .6rem; color: var(--muted);
  font-variant-numeric: tabular-nums;
}
.mw-hi { font-size: .9rem; text-align: center; }
.mw-htemp {
  font-size: .82rem; font-weight: 700;
  color: var(--ink); font-variant-numeric: tabular-nums;
}
.mw-hright {
  display: flex; flex-direction: column; align-items: flex-end; gap: 1px;
}
.mw-hprimary {
  font-size: .62rem; font-weight: 600; color: rgba(255,255,255,.55);
  white-space: nowrap;
}
.mw-hprimary.blue { color: rgb(56,189,248); }
.mw-hsecond { font-size: .52rem; color: var(--faint); }

/* ══════════════════════════════════════════════
   7 JOURS — rows qui remplissent le panel
   ══════════════════════════════════════════════ */
.mw-daily {
  flex: 1; min-height: 0;
  display: flex; flex-direction: column;
  padding: 5px;
  gap: 3px;
}

.mw-drow {
  flex: 1; min-height: 0;
  display: grid;
  grid-template-columns: 68px 22px 1fr 100px 30px;
  align-items: center;
  gap: .3rem;
  padding: .1rem .55rem;
  border-radius: 8px;
  background: rgba(255,255,255,.028);
  border: 1px solid rgba(255,255,255,.055);
  transition: background .18s, border-color .18s;
}
.mw-drow.today {
  background: rgba(56,189,248,.08);
  border-color: rgba(56,189,248,.22);
}

/* Jour */
.mw-dname {
  font-size: .67rem; font-weight: 600; color: var(--ink);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.mw-drow.today .mw-dname { color: rgb(56,189,248); font-weight: 800; }

/* Emoji */
.mw-dico { font-size: .88rem; text-align: center; }

/* Description */
.mw-ddesc {
  font-size: .6rem; color: var(--muted);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  text-transform: capitalize;
}

/* Range min→bar→max */
.mw-dbar-wrap {
  display: flex; align-items: center; gap: .22rem;
}
.mw-dmin {
  font-size: .62rem; color: var(--muted);
  font-variant-numeric: tabular-nums;
  min-width: 18px; text-align: right; flex-shrink: 0;
}
.mw-dmax {
  font-size: .65rem; font-weight: 700; color: var(--ink);
  font-variant-numeric: tabular-nums;
  min-width: 18px; flex-shrink: 0;
}
.mw-dbar {
  flex: 1; height: 4px; border-radius: 4px;
  background: rgba(255,255,255,.08); position: relative;
}
.mw-dfill {
  position: absolute; top: 0; bottom: 0;
  background: linear-gradient(90deg, rgba(56,189,248,.55), rgba(99,102,241,.5));
  border-radius: 4px;
}
.mw-drow.today .mw-dfill {
  background: linear-gradient(90deg, rgb(56,189,248), rgb(99,102,241));
  box-shadow: 0 0 6px rgba(56,189,248,.45);
}

/* Pluie */
.mw-drain {
  font-size: .6rem; color: rgb(56,189,248);
  text-align: right; white-space: nowrap;
}

/* ══════════════════════════════════════════════
   LOADER
   ══════════════════════════════════════════════ */
.mw-loader {
  position: absolute; inset: 0;
  display: flex; align-items: center; justify-content: center;
  color: var(--muted); pointer-events: none;
}
@keyframes spin { to { transform: rotate(360deg); } }
.spin { animation: spin 1.5s linear infinite; }
</style>
