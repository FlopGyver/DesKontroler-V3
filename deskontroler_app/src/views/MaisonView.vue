<template>
  <div class="maison-page">

    <div class="main-2col">

      <!-- ── Volets — colonne gauche, hauteur complète ── -->
      <div class="side-panel">
        <div class="panel-head">
          <PanelTop :size="12" />
          <span>Volets</span>
          <div class="cvg-btns">
            <button class="cvg-btn cvg-open"  @click="coversAll('open')"  title="Tout ouvrir"><ChevronUp  :size="12" /></button>
            <button class="cvg-btn cvg-close" @click="coversAll('close')" title="Tout fermer"><ChevronDown :size="12" /></button>
          </div>
        </div>
        <div class="panel-body">
          <div
            v-for="c in COVERS"
            :key="c.entityId ?? c.label"
            class="cv-card"
            :class="coverStateClass(c.entityId)"
            :style="{ '--room-rgb': c.roomRgb }"
          >
            <div class="cv-aurora" />

            <!-- Header -->
            <div class="cv-head">
              <div class="cv-head-icon">
                <component :is="coverIcon(c.entityId)" :size="13" />
              </div>
              <span class="cv-name">{{ c.label }}</span>
              <div class="cv-state-chip">
                <span class="cv-state-dot" />
                <span class="cv-state-lbl">{{ coverStateLabel(c.entityId) }}</span>
              </div>
              <span class="cv-pct">{{ coverPos(c.entityId) }}<em>%</em></span>
            </div>

            <!-- Corps : slider 3/5 gauche + boutons 2/5 droite -->
            <div class="cv-body">
              <div class="cv-posbar-wrap">
                <div class="cv-posbar">
                  <div class="cv-closed-zone" :style="{ height: (100 - coverPos(c.entityId)) + '%' }" />
                  <div class="cv-open-zone"   :style="{ height: coverPos(c.entityId) + '%' }" />
                  <div class="cv-pos-marker"  :style="{ top: (100 - coverPos(c.entityId)) + '%' }" />
                </div>
              </div>

              <div class="cv-btns">
                <button class="cv-btn cv-up"   @click.stop="openCover(c.entityId)">
                  <ChevronUp :size="14" /><span>Ouvrir</span>
                </button>
                <button class="cv-btn cv-stop" @click.stop="stopCover(c.entityId)">
                  <Square :size="7" /><span>Stop</span>
                </button>
                <button class="cv-btn cv-dn"   @click.stop="closeCover(c.entityId)">
                  <ChevronDown :size="14" /><span>Fermer</span>
                </button>
              </div>
            </div>

          </div>
        </div>

        <!-- ── Bouton programmation ── -->
        <button class="sched-bar-btn" @click="openScheduleModal">
          <AlarmClock :size="13" />
          <span>Programmation volets</span>
          <span v-if="scheduleEnabled" class="sched-bar-badge">ACTIF</span>
        </button>

      </div>

      <!-- ── Colonne droite ── -->
      <div class="right-col">

        <!-- Capteurs 2/3 de la hauteur — métriques empilées verticalement -->
        <div class="sensors-section">

          <div class="room-card rc-bureau">
            <div class="rc-head">
              <div class="rc-room-dot" />
              <span class="rc-room-name">Bureau</span>
            </div>
            <div class="rc-metrics">
              <div class="rc-metric rc-mt">
                <div class="rc-m-icon"><Thermometer :size="17" /></div>
                <div class="rc-m-data">
                  <span class="rc-m-val">{{ bureauTemp }}<em>°C</em></span>
                  <span class="rc-m-lbl">Température</span>
                </div>
              </div>
              <div class="rc-sep" />
              <div class="rc-metric rc-mh">
                <div class="rc-m-icon"><Droplets :size="17" /></div>
                <div class="rc-m-data">
                  <span class="rc-m-val">{{ bureauHum }}<em>%</em></span>
                  <span class="rc-m-lbl">Humidité</span>
                </div>
              </div>
            </div>
          </div>

          <div class="room-card rc-salon">
            <div class="rc-head">
              <div class="rc-room-dot" />
              <span class="rc-room-name">Salon</span>
            </div>
            <div class="rc-metrics">
              <div class="rc-metric rc-mt">
                <div class="rc-m-icon"><Thermometer :size="17" /></div>
                <div class="rc-m-data">
                  <span class="rc-m-val">{{ salonTemp }}<em>°C</em></span>
                  <span class="rc-m-lbl">Température</span>
                </div>
              </div>
              <div class="rc-sep" />
              <div class="rc-metric rc-mh">
                <div class="rc-m-icon"><Droplets :size="17" /></div>
                <div class="rc-m-data">
                  <span class="rc-m-val">{{ salonHum }}<em>%</em></span>
                  <span class="rc-m-lbl">Humidité</span>
                </div>
              </div>
            </div>
          </div>

        </div>

        <!-- Lumières 1/3 de la hauteur -->
        <div class="lights-panel">
          <div class="lp-head">
            <Lightbulb :size="11" />
            <span>Lumières</span>
          </div>
          <div class="lp-body">
            <div
              v-for="l in LIGHTS"
              :key="l.entityId"
              class="lc"
              :class="lightIsOn(l.entityId) ? 'lc-on' : 'lc-off'"
              @click="selectedLight = l"
              :style="{ '--room-rgb': l.roomRgb }"
            >
              <div class="lc-glow" />
              <div class="lc-row">
                <div class="lc-chip"><Lightbulb :size="11" /></div>
                <span class="lc-name">{{ l.label }}</span>
                <div class="lc-status">
                  <span class="lc-dot" />
                  <span class="lc-state-txt">{{ lightIsOn(l.entityId) ? 'Allumée' : 'Éteinte' }}</span>
                </div>
                <div v-if="lightIsOn(l.entityId)" class="lc-bpct">
                  {{ lightBrightness(l.entityId) }}<em>%</em>
                </div>
              </div>
              <div v-if="lightIsOn(l.entityId)" class="lc-bright-bar">
                <div class="lc-bright-fill" :style="{ width: lightBrightness(l.entityId) + '%' }" />
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>

    <!-- ══════════════════════════════════════
         MODAL LUMIÈRE
    ══════════════════════════════════════ -->
    <Teleport to="body">
      <div v-if="selectedLight" class="lm-overlay" @click.self="selectedLight = null">
        <div class="lm-box" :class="lightIsOn(selectedLight.entityId) ? 'lm-on' : 'lm-off'">

          <div class="lm-head">
            <div class="lm-head-icon"><Lightbulb :size="18" /></div>
            <div class="lm-head-title">{{ selectedLight.label }}</div>
            <button class="lm-close" @click="selectedLight = null"><X :size="15" /></button>
          </div>

          <button
            class="lm-toggle"
            :class="lightIsOn(selectedLight.entityId) ? 'lmt-on' : 'lmt-off'"
            @click="toggleLight(selectedLight.entityId)"
          >
            <Power :size="18" />
            <span>{{ lightIsOn(selectedLight.entityId) ? 'Allumée' : 'Éteinte' }}</span>
          </button>

          <div class="lm-section">
            <div class="lm-label">
              <Sun :size="12" />Luminosité
              <span class="lm-val">{{ lightBrightness(selectedLight.entityId) }}%</span>
            </div>
            <input
              type="range" class="lm-slider lm-slider-bright"
              min="1" max="100" step="1"
              :value="lightBrightness(selectedLight.entityId)"
              :disabled="!lightIsOn(selectedLight.entityId)"
              @change="setBrightness(selectedLight.entityId, $event)"
            />
          </div>

          <div class="lm-section">
            <div class="lm-label"><Flame :size="12" />Température</div>
            <input
              type="range" class="lm-slider lm-slider-temp"
              min="0" max="100" step="1"
              :value="lightColorTempPct(selectedLight.entityId)"
              :disabled="!lightIsOn(selectedLight.entityId)"
              @change="setColorTemp(selectedLight.entityId, $event)"
            />
            <div class="lm-temp-labels"><span>Chaud</span><span>Froid</span></div>
          </div>

          <div class="lm-section">
            <div class="lm-label"><Palette :size="12" />Couleur</div>
            <div class="lm-colors">
              <button
                v-for="col in LIGHT_COLORS" :key="col.hex"
                class="lm-swatch"
                :style="{ background: col.hex }"
                :title="col.label"
                :disabled="!lightIsOn(selectedLight.entityId)"
                @click="setColor(selectedLight.entityId, col.rgb)"
              />
            </div>
          </div>

        </div>
      </div>
    </Teleport>

    <!-- ══════════════════════════════════════
         MODAL PROGRAMMATION VOLETS
    ══════════════════════════════════════ -->
    <Teleport to="body">
      <div v-if="schedModalOpen" class="sched-overlay" @click.self="schedModalOpen = false">
        <div class="sched-box">

          <!-- Header -->
          <div class="sched-head">
            <div class="sched-head-icon"><AlarmClock :size="17" /></div>
            <span class="sched-head-title">Programmation volets</span>
            <button class="sched-close" @click="schedModalOpen = false"><X :size="14" /></button>
          </div>

          <!-- Toggle enable -->
          <div class="sched-enable-row">
            <span class="sched-enable-lbl">Activer le planning</span>
            <button
              class="sched-tog-btn"
              :class="{ 'sched-tog-on': schedTime.enabled }"
              @click="schedTime.enabled = !schedTime.enabled"
            >{{ schedTime.enabled ? 'ON' : 'OFF' }}</button>
          </div>

          <!-- 3 colonnes : semaine / week-end / fermeture -->
          <div class="sched-grid">

            <div class="sched-section">
              <div class="sched-sec-head">
                <ChevronUp :size="10" class="sched-sec-ico sched-ico-open" />
                <span class="sched-sec-lbl">Semaine</span>
              </div>
              <div class="sched-chips">
                <span class="sched-chip sched-chip-wd">L</span>
                <span class="sched-chip sched-chip-wd">M</span>
                <span class="sched-chip sched-chip-wd">Me</span>
                <span class="sched-chip sched-chip-wd">J</span>
                <span class="sched-chip sched-chip-wd">V</span>
              </div>
              <div class="sched-tp">
                <div class="sched-tp-col">
                  <button class="sched-tp-btn" @click="adjH('openWdH', 1)"><ChevronUp :size="15" /></button>
                  <span class="sched-tp-val">{{ pad(schedTime.openWdH) }}</span>
                  <button class="sched-tp-btn" @click="adjH('openWdH', -1)"><ChevronDown :size="15" /></button>
                </div>
                <span class="sched-tp-sep">:</span>
                <div class="sched-tp-col">
                  <button class="sched-tp-btn" @click="adjM('openWdM', 1)"><ChevronUp :size="15" /></button>
                  <span class="sched-tp-val">{{ pad(schedTime.openWdM) }}</span>
                  <button class="sched-tp-btn" @click="adjM('openWdM', -1)"><ChevronDown :size="15" /></button>
                </div>
              </div>
            </div>

            <div class="sched-section sched-section-mid">
              <div class="sched-sec-head">
                <ChevronUp :size="10" class="sched-sec-ico sched-ico-open" />
                <span class="sched-sec-lbl">Week-end</span>
              </div>
              <div class="sched-chips">
                <span class="sched-chip sched-chip-we">S</span>
                <span class="sched-chip sched-chip-we">D</span>
              </div>
              <div class="sched-tp">
                <div class="sched-tp-col">
                  <button class="sched-tp-btn" @click="adjH('openWeH', 1)"><ChevronUp :size="15" /></button>
                  <span class="sched-tp-val">{{ pad(schedTime.openWeH) }}</span>
                  <button class="sched-tp-btn" @click="adjH('openWeH', -1)"><ChevronDown :size="15" /></button>
                </div>
                <span class="sched-tp-sep">:</span>
                <div class="sched-tp-col">
                  <button class="sched-tp-btn" @click="adjM('openWeM', 1)"><ChevronUp :size="15" /></button>
                  <span class="sched-tp-val">{{ pad(schedTime.openWeM) }}</span>
                  <button class="sched-tp-btn" @click="adjM('openWeM', -1)"><ChevronDown :size="15" /></button>
                </div>
              </div>
            </div>

            <div class="sched-section">
              <div class="sched-sec-head">
                <ChevronDown :size="10" class="sched-sec-ico sched-ico-close" />
                <span class="sched-sec-lbl">Fermeture</span>
              </div>
              <div class="sched-chips">
                <span class="sched-chip sched-chip-wd">L-V</span>
                <span class="sched-chip sched-chip-we">S-D</span>
              </div>
              <div class="sched-tp">
                <div class="sched-tp-col">
                  <button class="sched-tp-btn" @click="adjH('closeH', 1)"><ChevronUp :size="15" /></button>
                  <span class="sched-tp-val">{{ pad(schedTime.closeH) }}</span>
                  <button class="sched-tp-btn" @click="adjH('closeH', -1)"><ChevronDown :size="15" /></button>
                </div>
                <span class="sched-tp-sep">:</span>
                <div class="sched-tp-col">
                  <button class="sched-tp-btn" @click="adjM('closeM', 1)"><ChevronUp :size="15" /></button>
                  <span class="sched-tp-val">{{ pad(schedTime.closeM) }}</span>
                  <button class="sched-tp-btn" @click="adjM('closeM', -1)"><ChevronDown :size="15" /></button>
                </div>
              </div>
            </div>

          </div>

          <!-- Enregistrer -->
          <div class="sched-footer">
            <button class="sched-save" @click="saveScheduleAndClose">Enregistrer</button>
          </div>

        </div>
      </div>
    </Teleport>

  </div>
</template>

<script setup lang="ts">
import { computed, ref, reactive } from 'vue'
import {
  Thermometer, Droplets,
  PanelTop, PanelBottom, ChevronUp, ChevronDown, Square,
  Lightbulb, Power, Sun, Flame, Palette, X, AlarmClock,
} from 'lucide-vue-next'
import { useHaStore }     from '@/stores/ha'
import { useConfigStore } from '@/stores/config'

const ha     = useHaStore()
const config = useConfigStore()

const COVERS = computed(() => [
  { entityId: config.settings.maison_cover_bureau, label: 'Bureau',      roomRgb: '251,191,36'  },
  { entityId: config.settings.maison_cover_salon,  label: 'Salon',       roomRgb: '34,211,238'  },
  { entityId: config.settings.maison_cover_baie,   label: 'Baie Vitrée', roomRgb: '167,139,250' },
])

// ── Capteurs ──────────────────────────────────────────────────

function formatSensor(entityId: string) {
  const raw = ha.entities[entityId]?.state
  if (!raw || raw === 'unavailable' || raw === 'unknown') return '—'
  const n = parseFloat(raw)
  return isNaN(n) ? raw : (Number.isInteger(n) ? String(n) : n.toFixed(1))
}

const bureauTemp = computed(() => formatSensor(config.settings.maison_bureau_temp))
const bureauHum  = computed(() => formatSensor(config.settings.maison_bureau_hum))
const salonTemp  = computed(() => formatSensor(config.settings.maison_salon_temp))
const salonHum   = computed(() => formatSensor(config.settings.maison_salon_hum))

// ── Volets ────────────────────────────────────────────────────

function coverPos(entityId: string) {
  const e = ha.entities[entityId]
  const p = (e?.attributes as Record<string, unknown>)?.current_position
  return typeof p === 'number' ? Math.round(p) : (e?.state === 'open' ? 100 : 0)
}

function coverStateClass(entityId: string) {
  const s = ha.entities[entityId]?.state
  if (s === 'open')                        return 'cs-open'
  if (s === 'closed')                      return 'cs-closed'
  if (s === 'opening' || s === 'closing')  return 'cs-moving'
  return ''
}

function coverStateLabel(entityId: string) {
  switch (ha.entities[entityId]?.state) {
    case 'open':    return 'Ouvert'
    case 'closed':  return 'Fermé'
    case 'opening': return 'Ouverture…'
    case 'closing': return 'Fermeture…'
    default:        return 'Inconnu'
  }
}

function coverIcon(entityId: string) {
  return coverPos(entityId) > 50 ? PanelTop : PanelBottom
}

function openCover(entityId: string)  { ha.callService('cover', 'open_cover',  { entity_id: entityId }) }
function closeCover(entityId: string) { ha.callService('cover', 'close_cover', { entity_id: entityId }) }
function stopCover(entityId: string)  { ha.callService('cover', 'stop_cover',  { entity_id: entityId }) }

async function coversAll(action: 'open' | 'close') {
  const covers = COVERS.value.map(c => c.entityId).filter(Boolean)
  const fn = action === 'open' ? openCover : closeCover
  for (let i = 0; i < covers.length; i++) {
    if (i > 0) await new Promise<void>(r => setTimeout(r, 2_000))
    fn(covers[i])
  }
}

// ── Planning ──────────────────────────────────────────────────

const schedModalOpen = ref(false)

const schedTime = reactive({
  enabled:  false,
  openWdH:  7,  openWdM:  0,
  openWeH:  8,  openWeM:  30,
  closeH:   21, closeM:   30,
})

const scheduleEnabled = computed(() => config.settings.covers_schedule_enabled)

function pad(n: number) { return String(n).padStart(2, '0') }

function parseHM(t: string, fallH: number, fallM: number) {
  const parts = (t ?? '').split(':')
  const h = parseInt(parts[0])
  const m = parseInt(parts[1])
  return { h: isNaN(h) ? fallH : h, m: isNaN(m) ? fallM : m }
}

function openScheduleModal() {
  const s = config.settings
  schedTime.enabled  = s.covers_schedule_enabled ?? false
  const wd = parseHM(s.covers_open_weekday, 7, 0)
  const we = parseHM(s.covers_open_weekend, 8, 30)
  const cl = parseHM(s.covers_close_time,  21, 30)
  schedTime.openWdH = wd.h; schedTime.openWdM = wd.m
  schedTime.openWeH = we.h; schedTime.openWeM = we.m
  schedTime.closeH  = cl.h; schedTime.closeM  = cl.m
  schedModalOpen.value = true
}

function adjH(field: 'openWdH' | 'openWeH' | 'closeH', d: number) {
  schedTime[field] = (schedTime[field] + d + 24) % 24
}
function adjM(field: 'openWdM' | 'openWeM' | 'closeM', d: number) {
  schedTime[field] = ((schedTime[field] + d) % 60 + 60) % 60
}

function saveScheduleAndClose() {
  config.updateSettings({
    covers_schedule_enabled: schedTime.enabled,
    covers_open_weekday:     `${pad(schedTime.openWdH)}:${pad(schedTime.openWdM)}`,
    covers_open_weekend:     `${pad(schedTime.openWeH)}:${pad(schedTime.openWeM)}`,
    covers_close_time:       `${pad(schedTime.closeH)}:${pad(schedTime.closeM)}`,
  })
  schedModalOpen.value = false
}

// ── Lumières ──────────────────────────────────────────────────

const selectedLight = ref<{ entityId: string; label: string } | null>(null)

const LIGHTS = computed(() => [
  { entityId: config.settings.maison_light_laura,  label: 'Laura',  roomRgb: '251,191,36'  },
  { entityId: config.settings.maison_light_bureau, label: 'Bureau', roomRgb: '34,211,238'  },
  { entityId: config.settings.maison_light_salon,  label: 'Salon',  roomRgb: '167,139,250' },
])

const LIGHT_COLORS: { label: string; hex: string; rgb: [number, number, number] }[] = [
  { label: 'Blanc froid',  hex: '#f0f8ff', rgb: [240, 248, 255] },
  { label: 'Blanc chaud',  hex: '#fff5e0', rgb: [255, 245, 224] },
  { label: 'Ambre',        hex: '#ffcc80', rgb: [255, 204, 128] },
  { label: 'Coucher',      hex: '#ff8c42', rgb: [255, 140, 66]  },
  { label: 'Rouge',        hex: '#ff5252', rgb: [255, 82, 82]   },
  { label: 'Rose',         hex: '#ff80ab', rgb: [255, 128, 171] },
  { label: 'Violet',       hex: '#ce93d8', rgb: [206, 147, 216] },
  { label: 'Bleu',         hex: '#82b1ff', rgb: [130, 177, 255] },
  { label: 'Cyan',         hex: '#80deea', rgb: [128, 222, 234] },
  { label: 'Vert',         hex: '#a5d6a7', rgb: [165, 214, 167] },
]

function lightAttrs(entityId: string) {
  return (ha.entities[entityId]?.attributes ?? {}) as Record<string, unknown>
}
function lightIsOn(entityId: string) {
  return ha.entities[entityId]?.state === 'on'
}
function lightBrightness(entityId: string) {
  const b = lightAttrs(entityId).brightness
  return typeof b === 'number' ? Math.round((b / 255) * 100) : 0
}
function lightColorTempPct(entityId: string) {
  const mired = lightAttrs(entityId).color_temp as number | undefined
  if (!mired) return 50
  return Math.round((1 - (mired - 154) / (500 - 154)) * 100)
}
function toggleLight(entityId: string) { ha.toggle(entityId) }
function setBrightness(entityId: string, e: Event) {
  const pct = parseInt((e.target as HTMLInputElement).value)
  ha.callService('light', 'turn_on', { entity_id: entityId, brightness_pct: pct })
}
function setColorTemp(entityId: string, e: Event) {
  const pct = parseInt((e.target as HTMLInputElement).value)
  const kelvin = Math.round(2000 + (pct / 100) * (6500 - 2000))
  ha.callService('light', 'turn_on', { entity_id: entityId, kelvin })
}
function setColor(entityId: string, rgb: [number, number, number]) {
  ha.callService('light', 'turn_on', { entity_id: entityId, rgb_color: rgb })
}
</script>

<style scoped>
/* ══════════════════════════════════════════════
   PAGE
   ══════════════════════════════════════════════ */
.maison-page {
  height: 100%;
  display: flex;
  flex-direction: column;
  padding: 8px;
  overflow: hidden;
  box-sizing: border-box;
}

/* ══════════════════════════════════════════════
   LAYOUT — 2 colonnes
   ══════════════════════════════════════════════ */
.main-2col {
  flex: 1;
  min-height: 0;
  display: flex;
  gap: 7px;
}

.right-col {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

/* ══════════════════════════════════════════════
   PANNEAU VOLETS
   ══════════════════════════════════════════════ */
.side-panel {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  border-radius: 16px;
  overflow: hidden;
  background:
    linear-gradient(145deg, rgba(255,255,255,.04) 0%, transparent 60%),
    rgba(6, 8, 17, 0.60);
  border: 1px solid rgba(255,255,255,.09);
  box-shadow: 0 8px 36px rgba(0,0,0,.55), inset 0 1px 0 rgba(255,255,255,.06);
}

.panel-head {
  flex-shrink: 0;
  display: flex; align-items: center; gap: .45rem;
  padding: .5rem .85rem;
  background: rgba(255,255,255,.03);
  border-bottom: 1px solid rgba(255,255,255,.07);
  font-size: .65rem; font-weight: 800;
  color: rgba(255,255,255,.65);
  text-transform: uppercase; letter-spacing: .1em;
  position: relative;
}
.panel-head::before {
  content: '';
  position: absolute;
  left: 0; top: 20%; bottom: 20%; width: 2.5px;
  background: linear-gradient(to bottom, transparent, var(--emerald), transparent);
  border-radius: 0 2px 2px 0;
  box-shadow: 0 0 8px rgba(15,212,107,.6);
}

.panel-body {
  flex: 1; min-height: 0;
  display: flex; flex-direction: column;
  gap: 5px;
  padding: 6px;
  overflow: hidden;
}

/* ══════════════════════════════════════════════
   CAPTEURS — 2/3 de la hauteur droite
   Cartes côte à côte, métriques en colonne
   ══════════════════════════════════════════════ */
.sensors-section {
  flex: 2;
  min-height: 0;
  display: flex;
  gap: 7px;
}

.room-card {
  flex: 1;
  position: relative;
  border-radius: 16px;
  padding: 1rem 1rem .9rem;
  box-sizing: border-box;
  overflow: hidden;
  display: flex; flex-direction: column;
  gap: .7rem;
  border: 1px solid rgba(255,255,255,.09);
  box-shadow: 0 4px 22px rgba(0,0,0,.52), inset 0 1px 0 rgba(255,255,255,.06);
}

.rc-bureau {
  --rc-main: var(--amber-rgb);
  background: linear-gradient(145deg, rgba(var(--amber-rgb),.14) 0%, rgba(4,6,14,.72) 100%);
  border-color: rgba(var(--amber-rgb),.22);
}
.rc-salon {
  --rc-main: var(--cyan-rgb);
  background: linear-gradient(145deg, rgba(var(--cyan-rgb),.10) 0%, rgba(4,6,14,.72) 100%);
  border-color: rgba(var(--cyan-rgb),.18);
}

.room-card::before {
  content: '';
  position: absolute;
  top: 0; left: 8%; right: 8%; height: 1px;
  background: linear-gradient(90deg, transparent, rgba(var(--rc-main),.8), transparent);
  pointer-events: none;
}

.rc-head {
  display: flex; align-items: center; gap: .38rem;
  flex-shrink: 0;
}

.rc-room-dot {
  width: 8px; height: 8px; border-radius: 50%;
  background: rgb(var(--rc-main));
  box-shadow: 0 0 10px rgba(var(--rc-main),.7);
  flex-shrink: 0;
}

.rc-room-name {
  font-size: .68rem; font-weight: 800;
  color: rgb(var(--rc-main));
  text-transform: uppercase; letter-spacing: .1em;
}

/* Métriques empilées verticalement */
.rc-metrics {
  flex: 1;
  display: flex; flex-direction: column;
  justify-content: center;
  gap: 0;
}

.rc-metric {
  flex: 1;
  display: flex; align-items: center; gap: .6rem;
}

/* Séparateur horizontal entre les deux métriques */
.rc-sep {
  height: 1px; flex-shrink: 0;
  background: rgba(255,255,255,.08);
  margin: .2rem 0;
}

.rc-m-icon {
  width: 36px; height: 36px; border-radius: 10px; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
}
.rc-mt { --rc-metric: var(--amber-rgb); }
.rc-mh { --rc-metric: var(--cyan-rgb); }
.rc-mt .rc-m-icon {
  background: rgba(var(--amber-rgb),.16); border: 1px solid rgba(var(--amber-rgb),.28);
  color: rgb(var(--amber-rgb));
}
.rc-mh .rc-m-icon {
  background: rgba(var(--cyan-rgb),.12); border: 1px solid rgba(var(--cyan-rgb),.22);
  color: rgb(var(--cyan-rgb));
}

.rc-m-data {
  display: flex; flex-direction: column; gap: .1rem;
}

.rc-m-val {
  font-size: clamp(1.8rem, 3vw, 2.6rem);
  font-weight: 800; line-height: 1;
  font-variant-numeric: tabular-nums; letter-spacing: -.02em;
}
.rc-mt .rc-m-val { color: rgb(var(--amber-rgb)); text-shadow: 0 0 28px rgba(var(--amber-rgb),.5); }
.rc-mh .rc-m-val { color: rgb(var(--cyan-rgb));  text-shadow: 0 0 28px rgba(var(--cyan-rgb),.5); }

.rc-m-val em {
  font-size: .5em; font-weight: 600; opacity: .65; font-style: normal; margin-left: .05rem;
}

.rc-m-lbl {
  font-size: .58rem; font-weight: 600; color: var(--muted);
}

/* ══════════════════════════════════════════════
   LUMIÈRES — 1/3 de la hauteur droite
   ══════════════════════════════════════════════ */
.lights-panel {
  flex: 1;
  min-height: 0;
  display: flex; flex-direction: column;
  border-radius: 14px;
  overflow: hidden;
  background:
    linear-gradient(145deg, rgba(255,255,255,.03) 0%, transparent 60%),
    rgba(6, 8, 17, 0.60);
  border: 1px solid rgba(255,255,255,.08);
  box-shadow: 0 4px 20px rgba(0,0,0,.45);
}

.lp-head {
  flex-shrink: 0;
  display: flex; align-items: center; gap: .4rem;
  padding: .32rem .75rem;
  background: rgba(255,255,255,.03);
  border-bottom: 1px solid rgba(255,255,255,.07);
  font-size: .6rem; font-weight: 800;
  color: rgba(255,255,255,.55);
  text-transform: uppercase; letter-spacing: .1em;
  position: relative;
}
.lp-head::before {
  content: '';
  position: absolute;
  left: 0; top: 20%; bottom: 20%; width: 2px;
  background: linear-gradient(to bottom, transparent, rgba(251,191,36,.8), transparent);
  border-radius: 0 2px 2px 0;
}

.lp-body {
  flex: 1; min-height: 0;
  display: flex; flex-direction: column;
  gap: 4px;
  padding: 5px;
  overflow: hidden;
}

/* Carte lumière — ultra compacte, flex pour remplir 1/3 */
.lc {
  flex: 1; min-height: 0;
  display: flex; flex-direction: column;
  justify-content: center;
  gap: .2rem;
  border-radius: 9px;
  padding: .3rem .6rem;
  border: 1px solid rgba(255,255,255,.07);
  background: rgba(5,8,15,.45);
  cursor: pointer; position: relative; overflow: hidden;
  transition: border-color .25s, background .25s, box-shadow .25s;
  --lc-rgb: 120, 130, 150;
}

.lc-on {
  --lc-rgb: var(--room-rgb);
  border-color: rgba(var(--room-rgb),.25);
  background: rgba(var(--room-rgb),.06);
  box-shadow: 0 0 14px rgba(var(--room-rgb),.08);
}

.lc:hover { background: rgba(255,255,255,.05); }
.lc-on:hover { background: rgba(var(--room-rgb),.10); }

.lc-glow {
  position: absolute; inset: 0;
  background: radial-gradient(ellipse at 30% 50%, rgba(var(--lc-rgb),.10) 0%, transparent 65%);
  pointer-events: none;
}

.lc::before {
  content: '';
  position: absolute;
  top: 0; left: 10%; right: 10%; height: 1px;
  background: linear-gradient(90deg, transparent, rgba(var(--room-rgb),.7), transparent);
  pointer-events: none;
}

.lc-row {
  display: flex; align-items: center; gap: .42rem;
  position: relative; z-index: 1;
}

.lc-chip {
  width: 20px; height: 20px; border-radius: 5px; flex-shrink: 0;
  background: rgba(var(--lc-rgb),.14); border: 1px solid rgba(var(--lc-rgb),.25);
  display: flex; align-items: center; justify-content: center;
  color: rgb(var(--lc-rgb)); transition: all .25s;
}
.lc-on .lc-chip { box-shadow: 0 0 8px rgba(var(--lc-rgb),.38); }

.lc-name {
  font-size: .78rem; font-weight: 800;
  color: rgb(var(--room-rgb));
  text-shadow: 0 0 8px rgba(var(--room-rgb),.28);
  flex: 1;
}

.lc-status {
  display: flex; align-items: center; gap: .26rem; flex-shrink: 0;
}

.lc-dot {
  width: 5px; height: 5px; border-radius: 50%;
  background: rgba(var(--lc-rgb),.3); flex-shrink: 0;
  transition: all .25s;
}
.lc-on .lc-dot {
  background: rgb(var(--lc-rgb));
  box-shadow: 0 0 5px rgba(var(--lc-rgb),.8);
}

.lc-state-txt { font-size: .58rem; color: var(--muted); }

.lc-bpct {
  font-size: .74rem; font-weight: 800;
  color: rgb(var(--lc-rgb));
  font-variant-numeric: tabular-nums; flex-shrink: 0;
  text-shadow: 0 0 8px rgba(var(--lc-rgb),.4);
}
.lc-bpct em { font-size: .6em; font-weight: 600; opacity: .7; font-style: normal; }

.lc-bright-bar {
  height: 2px; border-radius: 2px;
  background: rgba(255,255,255,.06);
  position: relative; overflow: hidden; z-index: 1;
}
.lc-bright-fill {
  position: absolute; left: 0; top: 0; bottom: 0;
  background: linear-gradient(90deg, rgba(var(--lc-rgb),.35), rgb(var(--lc-rgb)));
  border-radius: 2px;
  box-shadow: 0 0 4px rgba(var(--lc-rgb),.4);
  transition: width .35s ease;
}

/* ══════════════════════════════════════════════
   VOLETS — cards
   ══════════════════════════════════════════════ */
.cv-card {
  flex: 1; min-height: 0;
  display: flex; flex-direction: column;
  gap: .4rem;
  border-radius: 12px;
  padding: .55rem .7rem .5rem;
  border: 1px solid rgba(255,255,255,.08);
  background: rgba(5,8,15,.48);
  position: relative; overflow: hidden;
  transition: border-color .3s;

  --cs:       rgba(255,255,255,.45);
  --cs-bg:    rgba(255,255,255,.06);
  --cs-glow:  rgba(255,255,255,.0);
}

.cv-card.cs-open   { --cs: rgba(15,212,107,.95);  --cs-bg: rgba(15,212,107,.14);  --cs-glow: rgba(15,212,107,.1);  border-color: rgba(15,212,107,.20);  }
.cv-card.cs-closed { --cs: rgba(167,139,250,.9);  --cs-bg: rgba(167,139,250,.11); --cs-glow: rgba(167,139,250,.08); border-color: rgba(167,139,250,.18); }
.cv-card.cs-moving { --cs: rgba(251,191,36,.9);   --cs-bg: rgba(251,191,36,.11);  --cs-glow: rgba(251,191,36,.08);  border-color: rgba(251,191,36,.18); }

.cv-aurora {
  position: absolute;
  top: 0; left: 12%; right: 12%; height: 1px;
  background: linear-gradient(90deg, transparent, var(--cs), transparent);
  opacity: .6; pointer-events: none;
}

.cv-head {
  display: flex; align-items: center; gap: .4rem; flex-shrink: 0;
}

.cv-head-icon {
  width: 24px; height: 24px; border-radius: 7px; flex-shrink: 0;
  background: var(--cs-bg); border: 1px solid rgba(255,255,255,.12);
  display: flex; align-items: center; justify-content: center;
  color: var(--cs);
  box-shadow: 0 0 10px var(--cs-glow);
}

.cv-name {
  font-size: .95rem; font-weight: 800; color: rgb(var(--room-rgb));
  flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  text-shadow: 0 0 10px rgba(var(--room-rgb),.35);
}

.cv-state-chip {
  display: flex; align-items: center; gap: .28rem;
  padding: .14rem .45rem;
  background: var(--cs-bg); border: 1px solid rgba(255,255,255,.09);
  border-radius: 20px;
}
.cv-state-dot {
  width: 5px; height: 5px; border-radius: 50%;
  background: var(--cs); flex-shrink: 0;
  box-shadow: 0 0 5px var(--cs);
}
.cv-state-lbl {
  font-size: .58rem; font-weight: 600; color: rgba(255,255,255,.65);
}

.cv-pct {
  font-size: .78rem; font-weight: 800;
  color: var(--ink); font-variant-numeric: tabular-nums;
  flex-shrink: 0;
}
.cv-pct em { font-size: .72em; font-weight: 600; opacity: .65; font-style: normal; }

/* Corps du volet : barre 3/5 + boutons 2/5 */
.cv-body {
  flex: 1; min-height: 0;
  display: flex;
  gap: 6px;
}

.cv-posbar-wrap {
  flex: 3;
  min-width: 0;
  display: flex;
}

.cv-posbar {
  flex: 1;
  border-radius: 8px;
  background: rgba(0,0,0,.4);
  position: relative; overflow: hidden;
  border: 1px solid rgba(255,255,255,.07);
}

/* Zone ouverte — part du haut */
.cv-open-zone {
  position: absolute; top: 0; left: 0; right: 0;
  background: var(--cs-bg);
  transition: height .5s cubic-bezier(.4,0,.2,1);
}

/* Zone fermée — remonte depuis le bas, lamelles */
.cv-closed-zone {
  position: absolute; bottom: 0; left: 0; right: 0;
  background: repeating-linear-gradient(
    180deg,
    rgba(255,255,255,.10) 0px,
    rgba(255,255,255,.10) 2px,
    rgba(255,255,255,.03) 2px,
    rgba(255,255,255,.03) 7px
  );
  transition: height .5s cubic-bezier(.4,0,.2,1);
}

/* Marqueur de position */
.cv-pos-marker {
  position: absolute; left: 0; right: 0;
  height: 2px; transform: translateY(-50%);
  background: var(--cs);
  box-shadow: 0 0 8px var(--cs), 0 0 3px rgba(255,255,255,.3);
  transition: top .5s cubic-bezier(.4,0,.2,1);
  z-index: 2;
}

/* Boutons en colonne 2/5 */
.cv-btns {
  flex: 2;
  display: flex; flex-direction: column;
  gap: 5px;
}

.cv-btn {
  flex: 1;
  border-radius: 8px;
  border: 1px solid rgba(255,255,255,.09);
  background: rgba(255,255,255,.05);
  color: var(--muted);
  display: flex; align-items: center; justify-content: center;
  flex-direction: column; gap: .18rem;
  font-size: .6rem; font-weight: 700;
  cursor: pointer; transition: all .15s;
}

.cv-btn:active { transform: scale(.97); }
.cv-up:hover   { background: rgba(15,212,107,.18); border-color: rgba(15,212,107,.35); color: var(--emerald); }
.cv-dn:hover   { background: rgba(56,189,248,.18); border-color: rgba(56,189,248,.35); color: rgb(56,189,248); }
.cv-stop       { background: rgba(239,68,68,.07);  border-color: rgba(239,68,68,.18);  color: #f87171; }
.cv-stop:hover { background: rgba(239,68,68,.2);   border-color: rgba(239,68,68,.38);  color: #fca5a5; }

/* ══════════════════════════════════════════════
   MODAL LUMIÈRE
   ══════════════════════════════════════════════ */
.lm-overlay {
  position: fixed; inset: 0; z-index: 9999;
  background: rgba(0,0,0,.82);
  display: flex; align-items: center; justify-content: center;
}

.lm-box {
  width: min(340px, 92vw);
  border-radius: 20px;
  background: rgba(10,12,20,.97);
  border: 1px solid rgba(255,255,255,.10);
  box-shadow: 0 24px 80px rgba(0,0,0,.8), inset 0 1px 0 rgba(255,255,255,.06);
  overflow: hidden;
  --lm-rgb: 120, 130, 150;
}
.lm-on { --lm-rgb: 251, 191, 36; }
.lm-off { --lm-rgb: 120, 130, 150; }

.lm-head {
  display: flex; align-items: center; gap: .6rem;
  padding: .85rem 1rem .8rem;
  border-bottom: 1px solid rgba(255,255,255,.07);
  background: rgba(var(--lm-rgb),.04);
}
.lm-head-icon {
  width: 34px; height: 34px; border-radius: 10px;
  background: rgba(var(--lm-rgb),.16); border: 1px solid rgba(var(--lm-rgb),.3);
  display: flex; align-items: center; justify-content: center;
  color: rgb(var(--lm-rgb)); box-shadow: 0 0 14px rgba(var(--lm-rgb),.28);
  flex-shrink: 0;
}
.lm-head-title { flex: 1; font-size: .88rem; font-weight: 700; color: var(--ink); }
.lm-close {
  width: 28px; height: 28px; border-radius: 8px;
  border: 1px solid rgba(255,255,255,.1); background: rgba(255,255,255,.07);
  display: flex; align-items: center; justify-content: center;
  color: var(--muted); cursor: pointer; transition: all .15s;
}
.lm-close:hover { background: rgba(255,255,255,.14); color: var(--ink); }

.lm-toggle {
  width: calc(100% - 2rem); margin: .9rem 1rem .4rem;
  height: 46px; border-radius: 12px;
  display: flex; align-items: center; justify-content: center; gap: .5rem;
  font-size: .82rem; font-weight: 700; cursor: pointer; transition: all .2s;
  border: 1px solid transparent;
}
.lmt-on {
  background: rgba(var(--lm-rgb),.18); border-color: rgba(var(--lm-rgb),.4);
  color: rgb(var(--lm-rgb)); box-shadow: 0 0 22px rgba(var(--lm-rgb),.22);
}
.lmt-off {
  background: rgba(255,255,255,.05); border-color: rgba(255,255,255,.1);
  color: var(--muted);
}
.lm-toggle:hover { opacity: .82; }

.lm-section {
  padding: .5rem 1rem .55rem;
  border-top: 1px solid rgba(255,255,255,.05);
  display: flex; flex-direction: column; gap: .42rem;
}
.lm-label {
  display: flex; align-items: center; gap: .38rem;
  font-size: .66rem; font-weight: 600; color: var(--muted);
  text-transform: uppercase; letter-spacing: .07em;
}
.lm-val { margin-left: auto; font-size: .68rem; font-weight: 700; color: rgb(var(--lm-rgb)); font-variant-numeric: tabular-nums; }

.lm-temp-labels {
  display: flex; justify-content: space-between;
  font-size: .58rem; color: var(--faint); padding: 0 2px;
}

.lm-slider {
  width: 100%; height: 6px; border-radius: 3px;
  appearance: none; cursor: pointer; border: none; outline: none;
}
.lm-slider:disabled { opacity: .35; cursor: not-allowed; }
.lm-slider-bright {
  background: linear-gradient(to right, rgba(var(--lm-rgb),.12) 0%, rgba(var(--lm-rgb),.9) 100%);
}
.lm-slider-temp {
  background: linear-gradient(to right, #ff9a3c 0%, #ffcc80 25%, #fff5e0 50%, #e0f4ff 75%, #b0d4ff 100%);
}
.lm-slider::-webkit-slider-thumb {
  appearance: none; width: 18px; height: 18px; border-radius: 50%;
  background: rgb(var(--lm-rgb)); border: 2px solid rgba(255,255,255,.4);
  box-shadow: 0 0 8px rgba(var(--lm-rgb),.6); cursor: pointer;
}
.lm-slider-temp::-webkit-slider-thumb {
  background: #fff; box-shadow: 0 0 8px rgba(200,215,255,.7);
}

.lm-colors { display: flex; gap: .45rem; flex-wrap: wrap; padding: .1rem 0; }
.lm-swatch {
  width: 26px; height: 26px; border-radius: 50%;
  border: 2px solid rgba(255,255,255,.15);
  cursor: pointer; flex-shrink: 0;
  transition: transform .15s, border-color .15s, box-shadow .15s;
}
.lm-swatch:not(:disabled):hover {
  transform: scale(1.28); border-color: rgba(255,255,255,.6);
  box-shadow: 0 0 10px rgba(255,255,255,.3);
}
.lm-swatch:disabled { opacity: .35; cursor: not-allowed; }

/* ══════════════════════════════════════════════
   BOUTONS GLOBAUX VOLETS
   ══════════════════════════════════════════════ */
.cvg-btns {
  margin-left: auto;
  display: flex; gap: 4px;
}
.cvg-btn {
  width: 26px; height: 26px; border-radius: 7px; flex-shrink: 0;
  border: 1px solid rgba(255,255,255,.1); background: rgba(255,255,255,.06);
  color: var(--muted); cursor: pointer;
  display: flex; align-items: center; justify-content: center;
  transition: all .15s;
  position: relative;
}
.cvg-open:hover  { background: rgba(15,212,107,.2);  border-color: rgba(15,212,107,.4);  color: var(--emerald); }
.cvg-close:hover { background: rgba(56,189,248,.2);  border-color: rgba(56,189,248,.4);  color: rgb(56,189,248); }
.cvg-btn:active  { transform: scale(.92); }

/* Bouton programmation — barre en bas du panneau volets */
.sched-bar-btn {
  flex-shrink: 0;
  width: 100%;
  height: 40px;
  display: flex; align-items: center; justify-content: center; gap: .48rem;
  border: none; border-top: 1px solid rgba(255,255,255,.07);
  background: rgba(251,191,36,.05);
  color: rgba(255,255,255,.5);
  font-size: .68rem; font-weight: 700;
  text-transform: uppercase; letter-spacing: .07em;
  cursor: pointer; transition: all .18s;
}
.sched-bar-btn:hover {
  background: rgba(251,191,36,.12);
  color: rgb(251,191,36);
}
.sched-bar-btn:active { background: rgba(251,191,36,.2); }

.sched-bar-badge {
  font-size: .55rem; font-weight: 800; letter-spacing: .06em;
  background: rgba(15,212,107,.15); color: var(--emerald);
  border: 1px solid rgba(15,212,107,.3); border-radius: 4px;
  padding: .07rem .32rem;
}

/* ══════════════════════════════════════════════
   MODAL PROGRAMMATION VOLETS
   ══════════════════════════════════════════════ */
.sched-overlay {
  position: fixed; inset: 0; z-index: 9999;
  background: rgba(0,0,0,.82);
  display: flex; align-items: center; justify-content: center;
}

.sched-box {
  width: min(520px, 96vw);
  border-radius: 20px;
  background: rgba(10,12,20,.97);
  border: 1px solid rgba(255,255,255,.10);
  box-shadow: 0 24px 80px rgba(0,0,0,.8), inset 0 1px 0 rgba(255,255,255,.06);
  overflow: hidden;
}

.sched-head {
  display: flex; align-items: center; gap: .55rem;
  padding: .82rem 1rem;
  border-bottom: 1px solid rgba(255,255,255,.07);
  background: rgba(255,255,255,.02);
}
.sched-head-icon {
  width: 32px; height: 32px; border-radius: 10px; flex-shrink: 0;
  background: rgba(251,191,36,.14); border: 1px solid rgba(251,191,36,.28);
  display: flex; align-items: center; justify-content: center;
  color: rgb(251,191,36); box-shadow: 0 0 12px rgba(251,191,36,.22);
}
.sched-head-title {
  flex: 1; font-size: .82rem; font-weight: 700; color: var(--ink);
}
.sched-close {
  width: 28px; height: 28px; border-radius: 8px; flex-shrink: 0;
  border: 1px solid rgba(255,255,255,.1); background: rgba(255,255,255,.07);
  display: flex; align-items: center; justify-content: center;
  color: var(--muted); cursor: pointer; transition: all .15s;
}
.sched-close:hover { background: rgba(255,255,255,.14); color: var(--ink); }

/* Toggle enable */
.sched-enable-row {
  display: flex; align-items: center;
  padding: .72rem 1rem;
  border-bottom: 1px solid rgba(255,255,255,.06);
}
.sched-enable-lbl {
  flex: 1; font-size: .78rem; font-weight: 600; color: var(--ink);
}
.sched-tog-btn {
  padding: .26rem .7rem; border-radius: 7px;
  font-size: .7rem; font-weight: 800; letter-spacing: .04em;
  border: 1px solid rgba(255,255,255,.12); background: rgba(255,255,255,.07);
  color: var(--faint); cursor: pointer; transition: all .18s;
  min-width: 52px; text-align: center;
}
.sched-tog-on {
  background: rgba(15,212,107,.15); border-color: rgba(15,212,107,.35);
  color: var(--emerald);
}

/* Grille 3 colonnes */
.sched-grid {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  border-bottom: 1px solid rgba(255,255,255,.05);
}

/* Section (une colonne) */
.sched-section {
  padding: .75rem .6rem .7rem;
  display: flex; flex-direction: column; align-items: center; gap: .45rem;
}
.sched-section-mid {
  border-left:  1px solid rgba(255,255,255,.06);
  border-right: 1px solid rgba(255,255,255,.06);
}

.sched-sec-head {
  display: flex; align-items: center; gap: .32rem;
  width: 100%; justify-content: center;
}
.sched-sec-ico { flex-shrink: 0; }
.sched-ico-open  { color: var(--emerald); }
.sched-ico-close { color: rgb(56,189,248); }
.sched-sec-lbl {
  font-size: .65rem; font-weight: 700;
  color: rgba(255,255,255,.55);
  text-transform: uppercase; letter-spacing: .07em;
}

.sched-chips {
  display: flex; gap: 3px; flex-wrap: wrap; justify-content: center;
}
.sched-chip {
  font-size: .54rem; font-weight: 800; letter-spacing: .04em;
  padding: .1rem .28rem; border-radius: 4px;
}
.sched-chip-wd {
  background: rgba(15,212,107,.12); border: 1px solid rgba(15,212,107,.25);
  color: rgba(15,212,107,.8);
}
.sched-chip-we {
  background: rgba(167,139,250,.12); border: 1px solid rgba(167,139,250,.25);
  color: rgba(167,139,250,.8);
}

/* Sélecteur d'heure tactile */
.sched-tp {
  display: flex; align-items: center; justify-content: center;
  gap: .2rem;
}

.sched-tp-col {
  display: flex; flex-direction: column; align-items: center; gap: 2px;
}

.sched-tp-btn {
  width: 50px; height: 42px;
  border-radius: 10px;
  border: 1px solid rgba(255,255,255,.09);
  background: rgba(255,255,255,.05);
  color: var(--muted);
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; transition: all .15s;
  -webkit-tap-highlight-color: transparent;
}
.sched-tp-btn:hover  { background: rgba(255,255,255,.12); color: var(--ink); }
.sched-tp-btn:active { transform: scale(.92); background: rgba(255,255,255,.18); }

.sched-tp-val {
  font-size: 2rem; font-weight: 800;
  font-variant-numeric: tabular-nums;
  color: var(--ink); line-height: 1.15;
  min-width: 50px; text-align: center;
  letter-spacing: -.02em;
}

.sched-tp-sep {
  font-size: 2rem; font-weight: 800;
  color: rgba(255,255,255,.2);
  line-height: 1;
  margin-top: 2px;
  align-self: center;
}

/* Pied de modal */
.sched-footer {
  padding: .75rem 1rem;
}
.sched-save {
  width: 100%; height: 46px;
  border-radius: 12px;
  background: rgba(15,212,107,.15); border: 1px solid rgba(15,212,107,.35);
  color: var(--emerald);
  font-size: .84rem; font-weight: 700;
  cursor: pointer; transition: all .18s;
  letter-spacing: .02em;
}
.sched-save:hover  { background: rgba(15,212,107,.25); box-shadow: 0 0 20px rgba(15,212,107,.2); }
.sched-save:active { transform: scale(.97); }
</style>
