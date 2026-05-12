<template>
  <div class="printer-page">

    <!-- ═══════════════ HEADER ═══════════════ -->
    <div class="ph">
      <button class="estop-btn" @click="confirmEstop = true">
        <Zap :size="14" /><span>Stop</span>
      </button>

      <div class="ph-divider" />

      <div class="ph-status">
        <span class="ph-dot" :class="statusClass" />
        <div class="ph-info">
          <span class="ph-label">{{ statusLabel }}</span>
          <span v-if="p.data.klipperMessage" class="ph-msg">{{ p.data.klipperMessage }}</span>
        </div>
      </div>

      <div class="ph-spacer" />

      <div v-if="printerPowerWidget" class="ph-power-wrap">
        <MqttButtonWidget :widget="printerPowerWidget" :edit-mode="false" />
      </div>

      <button class="fluidd-btn" @click="openFluidd">
        <ExternalLink :size="13" /><span>Fluidd</span>
      </button>

      <button class="costs-btn" @click="costsModal = true">
        <Package :size="13" /><span>Bobines</span>
      </button>
    </div>

    <!-- ═══════════════ BODY ═══════════════ -->
    <div class="pb">

      <!-- ── Gauche : carte principale full-height ── -->
      <div class="card card-main">

        <!-- Profils (gros boutons) -->
        <div class="prof-row">
          <button
            v-for="pr in PROFILES" :key="pr.id"
            class="prof-card-btn" :class="[`pc-${pr.id}`, { 'pc-active': activeProfile === pr.id }]"
            @click="applyProfile(pr.id, pr.gcode)"
          >
            <component :is="pr.icon" :size="20" />
            <span class="pcb-label">{{ pr.label }}</span>
          </button>
        </div>

        <!-- ── PRINTING ── -->
        <template v-if="p.isPrinting || p.isPaused">
          <div class="main-area">

            <!-- Ring -->
            <div class="ring-section">
              <div class="ring-wrap">
                <svg class="ring-svg" viewBox="0 0 140 140">
                  <defs>
                    <linearGradient id="ring-aurora" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%"   stop-color="#00ffc3" />
                      <stop offset="40%"  stop-color="#0099ff" />
                      <stop offset="100%" stop-color="#cc44ff" />
                    </linearGradient>
                  </defs>
                  <circle class="ring-bg"    cx="70" cy="70" r="58" />
                  <circle class="ring-track" cx="70" cy="70" r="58"
                    stroke="url(#ring-aurora)"
                    :stroke-dasharray="CIRC" :stroke-dashoffset="ringOffset" />
                </svg>
                <div class="ring-center">
                  <span class="ring-pct">{{ Math.floor(p.data.progress) }}%</span>
                  <span class="ring-state">{{ p.isPaused ? 'Pausé' : 'En cours' }}</span>
                </div>
              </div>
            </div>

            <!-- Stats -->
            <div class="info-section">
              <div class="filename-row">
                <span class="filename-text">{{ p.data.filename || '—' }}</span>
                <span v-if="filamentType" class="mat-pill" :style="filamentStyle">{{ filamentType }}</span>
              </div>
              <button v-if="activeSpool" class="spool-chip spool-chip-sm" @click="costsModal = true">
                <span class="spool-dot" :style="{ background: activeSpool.color }" />
                <span class="spool-chip-txt">{{ activeSpool.brand }} {{ activeSpool.material.toUpperCase() }}</span>
              </button>

              <div class="stats-grid">
                <div class="stat-item">
                  <Clock :size="12" class="st-ico" />
                  <span class="st-lbl">Écoulé</span>
                  <span class="st-val">{{ fmtTimeSec(p.data.timeElapsed) }}</span>
                </div>
                <div class="stat-item">
                  <Timer :size="12" class="st-ico" />
                  <span class="st-lbl">Restant</span>
                  <span class="st-val">{{ timeRemainingFmt }}</span>
                </div>
                <div class="stat-item">
                  <Clock :size="12" class="st-ico" />
                  <span class="st-lbl">Fin est.</span>
                  <span class="st-val">{{ estimatedEndTime ?? '—' }}</span>
                </div>
                <div class="stat-item">
                  <BarChart2 :size="12" class="st-ico" />
                  <span class="st-lbl">Filament</span>
                  <span class="st-val">{{ (p.data.filamentUsed / 1000).toFixed(2) }}m</span>
                </div>
                <div class="stat-item">
                  <Gauge :size="12" class="st-ico" />
                  <span class="st-lbl">Vitesse</span>
                  <span class="st-val">{{ Math.round(p.data.speedFactor * 100) }}%</span>
                </div>
                <div class="stat-item">
                  <Droplets :size="12" class="st-ico" />
                  <span class="st-lbl">Flux</span>
                  <span class="st-val">{{ Math.round(p.data.extrudeFactor * 100) }}%</span>
                </div>
                <div v-if="p.data.layerTotal > 0" class="stat-item">
                  <Layers :size="12" class="st-ico" />
                  <span class="st-lbl">Couche</span>
                  <span class="st-val">{{ p.data.layerCurrent }} / {{ p.data.layerTotal }}</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Contrôles impression -->
          <div class="print-ctrls">
            <button v-if="p.isPrinting" class="btn btn-ghost pctrl pctrl-pause" @click="p.pause()">
              <Pause :size="18" /> Pause
            </button>
            <button v-if="p.isPaused" class="btn btn-ghost pctrl pctrl-pause" @click="p.resume()">
              <Play :size="18" /> Reprendre
            </button>
            <button class="btn btn-danger pctrl pctrl-cancel" @click="confirmCancel = true">
              <X :size="18" /> Annuler
            </button>
          </div>
        </template>

        <!-- ── IDLE ── -->
        <div v-else class="idle-area">
          <div class="idle-icon"><Printer :size="56" /></div>
          <span class="idle-label">{{ statusLabel }}</span>
          <span class="idle-sub">{{ p.data.klipperMessage || 'Aucune impression en cours' }}</span>
          <div v-if="p.data.klipperState === 'ready'" class="idle-temps">
            <div class="idle-temp-pill">
              <Flame :size="12" style="color:rgb(var(--rose-rgb))" />
              <span>{{ p.data.extruder.current.toFixed(0) }}°C</span>
            </div>
            <div class="idle-temp-pill">
              <Layers :size="12" style="color:rgb(var(--amber-rgb))" />
              <span>{{ p.data.bed.current.toFixed(0) }}°C</span>
            </div>
            <div class="idle-temp-pill" v-if="!p.data.filamentDetected">
              <AlertTriangle :size="12" style="color:rgb(var(--amber-rgb))" />
              <span>Pas de filament</span>
            </div>
          </div>
          <!-- Bobine chargée -->
          <button class="spool-chip" @click="costsModal = true">
            <span class="spool-dot" :style="activeSpool ? { background: activeSpool.color } : {}" />
            <span v-if="activeSpool" class="spool-chip-txt">
              {{ activeSpool.brand }} {{ activeSpool.material.toUpperCase() }} — {{ activeSpool.colorName }}
              <span class="spool-rem">({{ activeSpool.remaining_g }}g)</span>
            </span>
            <span v-else class="spool-chip-txt spool-none">Aucune bobine chargée</span>
            <ChevronDown :size="11" class="spool-chip-arrow" />
          </button>
        </div>

      </div>

      <!-- ── Droite : Températures + Déplacement ── -->
      <div class="pb-right">

        <!-- Températures -->
        <div class="card card-temps">
          <div class="card-header"><Flame :size="13" /> Températures</div>
          <div class="temp-gauges">

            <!-- Extrudeur -->
            <button class="tg-block tg-ext" @click="openNumpad('extruder')">
              <div class="tg-top">
                <div class="tg-label-row">
                  <Flame :size="11" class="tg-ico-e" />
                  <span class="tg-name">Extrudeur</span>
                  <span class="tg-target" :class="{ 'tg-target-hot': p.data.extruder.target > 0 }">
                    → {{ p.data.extruder.target.toFixed(0) }}°
                  </span>
                </div>
                <span class="tg-val tg-val-e">{{ p.data.extruder.current.toFixed(0) }}<span class="tg-unit">°C</span></span>
              </div>
              <div class="tg-bar-track">
                <div class="tg-bar tg-bar-e" :style="{ width: `${Math.min(100, p.data.extruder.power * 100)}%` }" />
              </div>
            </button>

            <!-- Plateau -->
            <button class="tg-block tg-bed" @click="openNumpad('bed')">
              <div class="tg-top">
                <div class="tg-label-row">
                  <Layers :size="11" class="tg-ico-b" />
                  <span class="tg-name">Plateau</span>
                  <span class="tg-target" :class="{ 'tg-target-hot': p.data.bed.target > 0 }">
                    → {{ p.data.bed.target.toFixed(0) }}°
                  </span>
                </div>
                <span class="tg-val tg-val-b">{{ p.data.bed.current.toFixed(0) }}<span class="tg-unit">°C</span></span>
              </div>
              <div class="tg-bar-track">
                <div class="tg-bar tg-bar-b" :style="{ width: `${Math.min(100, p.data.bed.power * 100)}%` }" />
              </div>
            </button>

          </div>
          <div class="temp-actions">
            <button class="btn btn-ghost temp-act-btn" @click="p.setExtruderTemp(0); p.setBedTemp(0)">
              <Power :size="11" /> Refroidir
            </button>
            <button class="btn btn-ghost temp-act-btn" @click="filamentModal = 'unload'">
              <ArrowUp :size="11" /> Décharger
            </button>
          </div>
        </div>

        <!-- Déplacement -->
        <div class="card card-move card-move-styled">
          <div class="card-header"><Move :size="13" /> Déplacement</div>

          <Transition name="warn-fade">
            <div v-if="safetyMsg" class="safety-warn" @click="safetyMsg = null">
              <AlertTriangle :size="13" /><span>{{ safetyMsg }}</span>
            </div>
          </Transition>

          <div class="step-selector">
            <button v-for="s in STEPS" :key="s" class="step-btn" :class="{ 'step-active': jogStep === s }" @click="jogStep = s">
              {{ s }}mm
            </button>
          </div>

          <div class="jog-layout">
            <div class="jog-positions">
              <div class="jog-pos-row" :class="{ 'axis-homed': isAxisHomed('x') }">
                <span class="axis-lbl axis-x">X</span><span class="axis-val">{{ p.data.position.x.toFixed(2) }}</span>
              </div>
              <div class="jog-pos-row" :class="{ 'axis-homed': isAxisHomed('y') }">
                <span class="axis-lbl axis-y">Y</span><span class="axis-val">{{ p.data.position.y.toFixed(2) }}</span>
              </div>
              <div class="jog-pos-row" :class="{ 'axis-homed': isAxisHomed('z') }">
                <span class="axis-lbl axis-z">Z</span><span class="axis-val">{{ p.data.position.z.toFixed(2) }}</span>
              </div>
            </div>

            <div class="dpad">
              <div class="dpad-cross-h" /><div class="dpad-cross-v" />
              <button class="dpad-btn dpad-up"    @click="safeMove('Y', jogStep)"><ArrowUp :size="17" /></button>
              <button class="dpad-btn dpad-down"  @click="safeMove('Y', -jogStep)"><ArrowDown :size="17" /></button>
              <button class="dpad-btn dpad-left"  @click="safeMove('X', -jogStep)"><ArrowLeft :size="17" /></button>
              <button class="dpad-btn dpad-right" @click="safeMove('X', jogStep)"><ArrowRight :size="17" /></button>
              <button class="dpad-center"         @click="p.homeAll()"><Home :size="15" /></button>
              <span class="dpad-axis-lbl dpad-lbl-t">Y+</span>
              <span class="dpad-axis-lbl dpad-lbl-b">Y−</span>
              <span class="dpad-axis-lbl dpad-lbl-l">X−</span>
              <span class="dpad-axis-lbl dpad-lbl-r">X+</span>
            </div>

            <div class="z-control">
              <button class="z-btn" @click="safeMove('Z', jogStep)"><ArrowUp :size="17" /></button>
              <span class="z-label">Z</span>
              <button class="z-btn" :disabled="isMoveLocked('Z', -jogStep)" :class="{ 'z-danger': isDanger('Z', -jogStep) }" @click="safeMove('Z', -jogStep)"><ArrowDown :size="17" /></button>
            </div>
          </div>

          <div class="homing-state">
            <span class="homed-tag" :class="{ 'ht-ok': isAxisHomed('x') }">X</span>
            <span class="homed-tag" :class="{ 'ht-ok': isAxisHomed('y') }">Y</span>
            <span class="homed-tag" :class="{ 'ht-ok': isAxisHomed('z') }">Z</span>
            <span class="homed-label">{{ p.data.homedAxes ? p.data.homedAxes.toUpperCase() : 'Non homé' }}</span>
            <button class="btn btn-ghost home-all-btn" @click="p.homeAll()"><Home :size="10" /> Home All</button>
          </div>
        </div>

      </div>
    </div>

    <!-- ═══════════════ NOTIFICATION ═══════════════ -->
    <Teleport to="body">
      <Transition name="notif-fade">
        <div v-if="p.notification" class="notif-overlay">
          <div class="notif-box" :class="notifClass">
            <div class="notif-icon-wrap">
              <component :is="notifIcon" :size="52" class="notif-ico" />
            </div>
            <div class="notif-title">{{ notifTitle }}</div>
            <div v-if="p.notification.type === 'done' && p.notification.filename" class="notif-filename">
              {{ p.notification.filename }}
            </div>
            <div v-if="p.notification.type === 'runout'" class="notif-sub">
              L'impression est en pause. Rechargez le filament puis reprenez.
            </div>
            <div class="notif-btns">
              <button v-if="p.notification.type === 'runout'" class="btn btn-ghost notif-btn" @click="p.resume(); p.clearNotification()">
                <Play :size="14" /> Reprendre
              </button>
              <button class="btn btn-primary notif-btn-ok" @click="p.clearNotification()">
                <Check :size="14" /> {{ p.notification.type === 'done' ? 'Super !' : 'Compris' }}
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- ═══════════════ NUMPAD ═══════════════ -->
    <Teleport to="body">
      <div v-if="numpadOpen" class="np-overlay" @click.self="numpadOpen = false">
        <div class="np-box">
          <div class="np-head">
            <span class="np-title">{{ numpadTarget === 'extruder' ? '🔥 Extrudeur' : '⬛ Plateau' }}</span>
            <button class="np-close" @click="numpadOpen = false"><X :size="14" /></button>
          </div>
          <div class="np-display"><span class="np-val">{{ numpadInput || '0' }}</span><span class="np-unit">°C</span></div>
          <div class="np-presets">
            <template v-if="numpadTarget === 'extruder'">
              <button class="np-preset" @click="numpadInput = '200'">PLA<br/>200°</button>
              <button class="np-preset" @click="numpadInput = '235'">PETG<br/>235°</button>
              <button class="np-preset" @click="numpadInput = '250'">ABS<br/>250°</button>
              <button class="np-preset" @click="numpadInput = '170'">TPU<br/>170°</button>
            </template>
            <template v-else>
              <button class="np-preset" @click="numpadInput = '60'">PLA<br/>60°</button>
              <button class="np-preset" @click="numpadInput = '80'">PETG<br/>80°</button>
              <button class="np-preset" @click="numpadInput = '100'">ABS<br/>100°</button>
              <button class="np-preset" @click="numpadInput = '35'">TPU<br/>35°</button>
            </template>
          </div>
          <div class="np-grid">
            <button v-for="d in [7,8,9,4,5,6,1,2,3]" :key="d" class="np-key" @click="numpadPress(String(d))">{{ d }}</button>
            <button class="np-key np-zero" @click="numpadPress('0')">0</button>
            <button class="np-key np-del" @click="numpadBackspace()"><ChevronLeft :size="18" /></button>
          </div>
          <div class="np-actions">
            <button class="btn btn-ghost np-cool" @click="numpadConfirm(0)"><Power :size="12" /> Refroidir</button>
            <button class="btn btn-primary np-ok"  @click="numpadConfirm()"><Check :size="12" /> Appliquer</button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- ═══════════════ FILAMENT UNLOAD ═══════════════ -->
    <Teleport to="body">
      <div v-if="filamentModal === 'unload'" class="np-overlay" @click.self="filamentModal = null">
        <div class="np-box fil-box">
          <div class="np-head">
            <span class="np-title">Décharger filament</span>
            <button class="np-close" @click="filamentModal = null"><X :size="14" /></button>
          </div>
          <p class="fil-hint">Sélectionner le matériau — la buse sera préchauffée puis remise à 0 après la macro.</p>
          <div class="fil-mat-grid">
            <button v-for="mat in MATERIALS" :key="mat.id" class="fil-mat-btn" :class="{ 'fil-mat-active': filamentChoice === mat.id }" @click="filamentChoice = mat.id">
              <span class="fil-mat-name">{{ mat.id }}</span>
              <span class="fil-mat-temp">{{ mat.temp }}°C</span>
            </button>
          </div>
          <div class="np-actions">
            <button class="btn btn-ghost" @click="filamentModal = null"><X :size="12" /> Annuler</button>
            <button class="btn btn-primary np-ok" @click="doUnload()">
              <ArrowUp :size="12" /> Décharger
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- ═══════════════ CONFIRMATIONS ═══════════════ -->
    <Transition name="modal-fade">
      <div v-if="confirmCancel" class="modal-overlay" @click.self="confirmCancel = false">
        <div class="modal-box confirm-box">
          <p class="confirm-title">Annuler l'impression ?</p>
          <p class="confirm-sub">Cette action est irréversible.</p>
          <div class="confirm-btns">
            <button class="btn btn-ghost" @click="confirmCancel = false">Retour</button>
            <button class="btn btn-danger" @click="doCancel">Confirmer</button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- ═══════════════ PRINT COST MODAL ═══════════════ -->
    <Teleport to="body">
      <PrintCostModal v-if="costsModal" @close="costsModal = false; loadSpools()" />
    </Teleport>

    <Transition name="modal-fade">
      <div v-if="confirmEstop" class="modal-overlay" @click.self="confirmEstop = false">
        <div class="modal-box confirm-box">
          <p class="confirm-title">Arrêt d'urgence ?</p>
          <p class="confirm-sub">Klipper sera coupé immédiatement.</p>
          <div class="confirm-btns">
            <button class="btn btn-ghost" @click="confirmEstop = false">Retour</button>
            <button class="btn btn-danger" @click="doEstop">Confirmer</button>
          </div>
        </div>
      </div>
    </Transition>

  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, markRaw } from 'vue'
import {
  Printer, Flame, Layers, Clock, Timer, Move,
  Home, Pause, Play, X, Power, Zap, Gauge, VolumeX, Shield,
  Check, ChevronLeft, Tag, Droplets, BarChart2, Thermometer,
  AlertTriangle, ArrowUp, ArrowDown, ArrowLeft, ArrowRight,
  ExternalLink, CheckCircle2, Package, ChevronDown,
} from 'lucide-vue-next'
import { usePrinterStore } from '@/stores/printer'
import { useConfigStore }  from '@/stores/config'
import MqttButtonWidget    from '@/components/widgets/MqttButtonWidget.vue'
import PrintCostModal      from '@/components/modals/PrintCostModal.vue'

const p      = usePrinterStore()
const config = useConfigStore()
onUnmounted(() => p.disconnect())

// ── Bouton alimentation : widget MQTT "Printer" de la HomeView ──
const printerPowerWidget = computed(() => {
  const home = config.pages.find(pg => pg.id === 'home')
  return home?.widgets?.find(w => w.id === 'w-btn-printer') ?? null
})

const CIRC = 2 * Math.PI * 58
const ringOffset = computed(() => CIRC * (1 - p.data.progress / 100))

const statusClass = computed(() => {
  if (!p.data.moonrakerOnline) return 'dot-off'
  if (p.isPrinting) return 'dot-print'
  if (p.isPaused)   return 'dot-warn'
  if (p.data.klipperState === 'ready') return 'dot-ok'
  return 'dot-warn'
})

const statusLabel = computed(() => {
  if (!p.data.moonrakerOnline) return 'Hors ligne'
  const map: Record<string, string> = {
    ready: 'Prêt', printing: 'Impression', paused: 'Pausé',
    complete: 'Terminé', error: 'Erreur', cancelled: 'Annulé',
    standby: 'Veille', disconnected: 'Déconnecté', shutdown: 'Arrêté',
  }
  return map[p.data.klipperState] ?? p.data.klipperState
})

// ── Profils ──────────────────────────────────────────────────
const PROFILES = [
  { id: 'silent', label: 'Silencieux', icon: markRaw(VolumeX), gcode: 'M220 S25\nM221 S100' },
  { id: 'stable', label: 'Stable',     icon: markRaw(Shield),  gcode: 'M220 S50\nM221 S100' },
  { id: 'normal', label: 'Normal',     icon: markRaw(Gauge),   gcode: 'M220 S100\nM221 S100' },
  { id: 'speed',  label: 'Speed',      icon: markRaw(Zap),     gcode: 'M220 S125\nM221 S110' },
]
const activeProfile = ref<string | null>('normal')
function applyProfile(id: string, gcode: string) { activeProfile.value = id; p.runGCode(gcode) }

// ── Parsers filename ─────────────────────────────────────────
function parseFilenameTime(filename: string): number | null {
  const m = filename.match(/_(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?\.gcode$/i)
  if (!m || (!m[1] && !m[2] && !m[3])) return null
  return (parseInt(m[1] || '0') * 3600) + (parseInt(m[2] || '0') * 60) + (parseInt(m[3] || '0'))
}

function parseFilenameFilament(filename: string): string | null {
  const m = filename.match(/_(PLA\+?|PETG|ABS|ASA|TPU|NYLON|PA|PC|CF|HIPS|PVA)_/i)
  return m ? m[1].toUpperCase() : null
}

const filamentType = computed(() => parseFilenameFilament(p.data.filename))

const FILAMENT_COLORS: Record<string, { color: string; bg: string; border: string }> = {
  PLA:    { color: '#0fd46b', bg: '#0fd46b22', border: '#0fd46b55' },
  'PLA+': { color: '#0fd46b', bg: '#0fd46b22', border: '#0fd46b55' },
  PETG:   { color: '#38bdf8', bg: '#38bdf822', border: '#38bdf855' },
  ABS:    { color: '#fbbf24', bg: '#fbbf2422', border: '#fbbf2455' },
  ASA:    { color: '#fbbf24', bg: '#fbbf2422', border: '#fbbf2455' },
  TPU:    { color: '#f43f5e', bg: '#f43f5e22', border: '#f43f5e55' },
  NYLON:  { color: '#a78bfa', bg: '#a78bfa22', border: '#a78bfa55' },
  PA:     { color: '#a78bfa', bg: '#a78bfa22', border: '#a78bfa55' },
  CF:     { color: '#94a3b8', bg: '#94a3b822', border: '#94a3b855' },
}

const filamentStyle = computed(() => {
  const c = filamentType.value ? FILAMENT_COLORS[filamentType.value] : null
  return c ? { background: c.bg, color: c.color, borderColor: c.border } : {}
})

function fmtTimeSec(s: number): string {
  if (!s || s <= 0) return '0s'
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = Math.floor(s % 60)
  if (h > 0) return `${h}h${String(m).padStart(2,'0')}m${String(sec).padStart(2,'0')}s`
  if (m > 0) return `${m}m${String(sec).padStart(2,'0')}s`
  return `${sec}s`
}

const timeRemainingFmt = computed(() => {
  const total = parseFilenameTime(p.data.filename)
  const remaining = total !== null ? Math.max(0, total - p.data.timeElapsed) : p.data.timeRemaining
  return remaining > 0 ? fmtTimeSec(remaining) : '—'
})

const estimatedEndTime = computed(() => {
  if (!p.isPrinting && !p.isPaused) return null
  const total = parseFilenameTime(p.data.filename)
  if (!total || total <= 0) return null
  const remaining = Math.max(0, total - p.data.timeElapsed)
  const end = new Date(Date.now() + remaining * 1000)
  return `${String(end.getHours()).padStart(2,'0')}:${String(end.getMinutes()).padStart(2,'0')}`
})

// ── Notification ─────────────────────────────────────────────
const notifTitle = computed(() =>
  p.notification?.type === 'done' ? '🎉 Impression terminée !' : '⚠️ Fin de filament !'
)
const notifClass = computed(() =>
  p.notification?.type === 'done' ? 'notif-done' : 'notif-runout'
)
const notifIcon = computed(() =>
  p.notification?.type === 'done' ? markRaw(CheckCircle2) : markRaw(AlertTriangle)
)

// ── Jog ──────────────────────────────────────────────────────
const STEPS = [0.1, 1, 10, 100]
const jogStep = ref(1)
const safetyMsg = ref<string | null>(null)
let _safetyTimer: ReturnType<typeof setTimeout> | null = null

function showSafety(msg: string) {
  safetyMsg.value = msg
  if (_safetyTimer) clearTimeout(_safetyTimer)
  _safetyTimer = setTimeout(() => { safetyMsg.value = null }, 5000)
}
function isAxisHomed(axis: string)  { return p.data.homedAxes.toLowerCase().includes(axis.toLowerCase()) }
function isMoveLocked(axis: string, dist: number) {
  if (!isAxisHomed(axis)) return true
  if (axis === 'Z' && dist < 0 && p.data.position.z + dist < 0.5) return true
  return false
}
function isDanger(axis: string, dist: number) {
  if (axis !== 'Z' || dist >= 0) return false
  const z = p.data.position.z + dist
  return z >= 0.5 && z < 3
}
function safeMove(axis: string, dist: number) {
  if (!isAxisHomed(axis)) { showSafety(`Axe ${axis} non homé`); return }
  if (axis === 'Z' && dist < 0 && p.data.position.z + dist < 0.5) {
    showSafety('Mouvement Z bloqué — trop proche du plateau'); return
  }
  p.moveAxis(axis, dist)
}

// ── Filament unload ──────────────────────────────────────────
const filamentModal = ref<'unload' | null>(null)
const filamentChoice = ref('PLA')
const MATERIALS = [
  { id: 'PLA', temp: 220 }, { id: 'PETG', temp: 230 },
  { id: 'ABS', temp: 240 }, { id: 'TPU',  temp: 210 },
]
function doUnload() {
  const mat = MATERIALS.find(m => m.id === filamentChoice.value)
  p.runGCode(`M104 S${mat?.temp ?? 220}\nQUIT_MATERIAL\nM104 S0`)
  filamentModal.value = null
}

// ── Numpad ───────────────────────────────────────────────────
const numpadOpen   = ref(false)
const numpadTarget = ref<'extruder' | 'bed'>('extruder')
const numpadInput  = ref('')
function openNumpad(t: 'extruder' | 'bed') { numpadTarget.value = t; numpadInput.value = ''; numpadOpen.value = true }
function numpadPress(d: string) {
  if (numpadInput.value.length >= 3) return
  if (!numpadInput.value && d === '0') return
  numpadInput.value += d
}
function numpadBackspace() { numpadInput.value = numpadInput.value.slice(0, -1) }
function numpadConfirm(override?: number) {
  const val = override ?? (parseInt(numpadInput.value) || 0)
  const max = numpadTarget.value === 'extruder' ? 300 : 120
  if (numpadTarget.value === 'extruder') p.setExtruderTemp(Math.min(val, max))
  else                                   p.setBedTemp(Math.min(val, max))
  numpadOpen.value = false; numpadInput.value = ''
}

// ── Coûts / Bobines ──────────────────────────────────────────
const costsModal = ref(false)

interface SpoolInfo { id: string; brand: string; material: string; colorName: string; color: string; remaining_g: number }
const spoolsData = ref<{ spools: SpoolInfo[]; active_spool_id: string | null }>({ spools: [], active_spool_id: null })

async function loadSpools() {
  try {
    const r = await fetch('/api/spools')
    if (r.ok) spoolsData.value = await r.json()
  } catch { /* ignore */ }
}

const activeSpool = computed(() =>
  spoolsData.value.active_spool_id
    ? spoolsData.value.spools.find(s => s.id === spoolsData.value.active_spool_id) ?? null
    : null
)

onMounted(() => { p.connect(); loadSpools() })

const confirmCancel = ref(false)
const confirmEstop  = ref(false)
function doCancel() { p.cancel(); confirmCancel.value = false }
function doEstop()  { p.emergencyStop(); confirmEstop.value = false }

function openFluidd() {
  fetch('/api/open-url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url: 'http://192.168.1.168:4408/' }),
  }).catch(() => {})
}
</script>

<style scoped>
.printer-page { height: 100%; display: flex; flex-direction: column; overflow: hidden; }

/* ── Header ── */
.ph {
  display: flex; align-items: center; gap: .5rem;
  padding: .4rem .8rem; flex-shrink: 0;
  border-bottom: 1px solid rgba(255,255,255,.08);
  background: rgba(255,255,255,.04);
}
.ph-divider { width: 1px; height: 20px; flex-shrink: 0; background: rgba(255,255,255,.1); }
.ph-spacer  { flex: 1; }
.ph-status  { display: flex; align-items: center; gap: .45rem; flex-shrink: 0; }
.ph-dot     { width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; }
.dot-ok    { background: var(--emerald); box-shadow: 0 0 7px var(--emerald-glow); }
.dot-print { background: rgb(var(--violet-rgb)); animation: blink 1.2s ease-in-out infinite; }
.dot-warn  { background: rgb(var(--amber-rgb)); }
.dot-off   { background: var(--faint); }
@keyframes blink { 0%,100%{opacity:1} 50%{opacity:.3} }
.ph-info  { display: flex; flex-direction: column; }
.ph-label { font-size: .8rem; font-weight: 700; color: var(--ink); line-height: 1.2; }
.ph-msg   { font-size: .6rem; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 160px; }
.fluidd-btn {
  display: flex; align-items: center; gap: .28rem;
  padding: .28rem .65rem; border-radius: 8px;
  background: rgba(56,189,248,.1); border: 1px solid rgba(56,189,248,.25);
  color: rgb(56,189,248); font-size: .72rem; font-weight: 600;
  cursor: pointer; flex-shrink: 0; transition: all .15s;
}
.fluidd-btn:hover { background: rgba(56,189,248,.2); }
.ph-power-wrap {
  width: 38px; height: 34px; flex-shrink: 0;
}

.estop-btn {
  display: flex; align-items: center; gap: .3rem;
  padding: .3rem .7rem; border-radius: 8px;
  background: rgba(239,68,68,.15); border: 1px solid rgba(239,68,68,.35);
  color: #f87171; font-size: .74rem; font-weight: 700;
  cursor: pointer; flex-shrink: 0; transition: all .15s;
}
.estop-btn:hover { background: rgba(239,68,68,.28); }

/* ── Body ── */
.pb {
  flex: 1; min-height: 0;
  display: grid;
  grid-template-columns: 3fr 2fr;
  gap: 8px; padding: 8px;
  overflow: hidden;
}
.pb-right {
  min-height: 0;
  display: grid;
  grid-template-rows: 1fr 2fr;
  gap: 8px;
  overflow: hidden;
}

/* ── Carte principale ── */
.card-main {
  display: flex; flex-direction: column; gap: 0;
  border-radius: 16px;
  background: linear-gradient(145deg, rgba(20,24,38,.85) 0%, rgba(8,11,20,.78) 100%);
  border: 1px solid rgba(255,255,255,.12);
  box-shadow: 0 8px 32px rgba(0,0,0,.5), inset 0 1px 0 rgba(255,255,255,.08);
  overflow: hidden;
}

/* ── Profils ── */
.prof-row {
  display: flex; gap: 0;
  border-bottom: 1px solid rgba(255,255,255,.08);
  flex-shrink: 0;
}
.prof-card-btn {
  flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: .22rem; padding: .75rem .5rem;
  border: none; border-right: 1px solid rgba(255,255,255,.06);
  background: transparent; cursor: pointer; transition: all .2s; color: var(--muted);
}
.prof-card-btn:last-child { border-right: none; }
.prof-card-btn:hover { background: rgba(255,255,255,.06); color: var(--ink); }
.pcb-label { font-size: .78rem; font-weight: 700; }

.pc-silent.pc-active { background: rgba(130,177,255,.12); color: #82b1ff; border-bottom: 2px solid #82b1ff; }
.pc-stable.pc-active { background: rgba(15,212,107,.1);   color: var(--emerald); border-bottom: 2px solid var(--emerald); }
.pc-normal.pc-active { background: rgba(56,189,248,.1);   color: rgb(56,189,248); border-bottom: 2px solid rgb(56,189,248); }
.pc-speed.pc-active  { background: rgba(251,191,36,.1);   color: #fbbf24; border-bottom: 2px solid #fbbf24; }

/* ── Main area (ring + stats) ── */
.main-area {
  flex: 1; min-height: 0;
  display: flex; align-items: center;
  gap: 1.5rem; padding: 1.2rem 1.4rem;
}

/* Ring */
.ring-section { flex-shrink: 0; display: flex; align-items: center; justify-content: center; }
.ring-wrap { position: relative; width: 175px; height: 175px; }
.ring-svg  { width: 100%; height: 100%; transform: rotate(-90deg); }
.ring-bg    { fill: none; stroke: rgba(255,255,255,.06); stroke-width: 7; }
.ring-track { fill: none; stroke-width: 7; stroke-linecap: round; filter: drop-shadow(0 0 4px rgba(0,255,195,.55)) drop-shadow(0 0 8px rgba(0,153,255,.35)); transition: stroke-dashoffset 1s ease; }
.ring-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: .15rem; }
.ring-pct   { font-size: 2.4rem; font-weight: 900; color: var(--ink); line-height: 1; font-variant-numeric: tabular-nums; }
.ring-state { font-size: .7rem; font-weight: 600; color: var(--muted); }
.ring-vel   { font-size: .62rem; color: var(--faint); font-variant-numeric: tabular-nums; margin-top: .1rem; }

/* Info section */
.info-section { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1rem; }
.filename-row { display: flex; align-items: center; gap: .55rem; flex-wrap: wrap; }
.filename-text { font-size: .95rem; font-weight: 700; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
.mat-pill {
  display: inline-flex; align-items: center;
  padding: .1rem .55rem; border-radius: 20px;
  border: 1px solid; font-size: .65rem; font-weight: 700; letter-spacing: .05em;
  flex-shrink: 0;
}

.stats-grid { display: grid; grid-template-columns: 1fr 1fr; gap: .55rem .8rem; }
.stat-item { display: flex; align-items: center; gap: .38rem; }
.st-ico { color: var(--muted); flex-shrink: 0; }
.st-lbl { font-size: .72rem; color: var(--muted); flex: 1; }
.st-val { font-size: .8rem; font-weight: 700; color: var(--ink); font-variant-numeric: tabular-nums; white-space: nowrap; }

/* Print controls */
.print-ctrls {
  display: flex; gap: .6rem;
  padding: .85rem 1.4rem;
  border-top: 1px solid rgba(255,255,255,.07);
  flex-shrink: 0;
}
.pctrl { gap: .45rem; }
.pctrl-pause  { flex: 1; padding: .65rem 1.2rem; font-size: .95rem; font-weight: 700; }
.pctrl-cancel { flex: 1; padding: .65rem 1.2rem; font-size: .95rem; font-weight: 700; }

/* Idle */
.idle-area {
  flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: .7rem; padding: 2rem;
}
.idle-icon {
  width: 96px; height: 96px; border-radius: 50%;
  background: rgba(var(--violet-rgb),.08); border: 2px solid rgba(var(--violet-rgb),.18);
  display: flex; align-items: center; justify-content: center;
  color: rgba(var(--violet-rgb),.45);
}
.idle-label { font-size: 1.15rem; font-weight: 800; color: var(--muted); }
.idle-sub   { font-size: .82rem; color: var(--faint); text-align: center; max-width: 300px; }
.idle-temps { display: flex; gap: .5rem; margin-top: .4rem; flex-wrap: wrap; justify-content: center; }
.idle-temp-pill {
  display: flex; align-items: center; gap: .3rem;
  padding: .28rem .65rem; border-radius: 20px;
  background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.1);
  font-size: .78rem; font-weight: 600; color: var(--ink);
}

/* ── Cards droite ── */
.card {
  border-radius: 14px;
  background: rgba(10, 13, 22, 0.70);
  border: 1px solid rgba(255,255,255,.11);
  box-shadow: 0 4px 20px rgba(0,0,0,.4), inset 0 1px 0 rgba(255,255,255,.06);
  padding: .65rem .8rem;
  display: flex; flex-direction: column; gap: .5rem;
}
.card-header {
  display: flex; align-items: center; gap: .38rem;
  font-size: .68rem; font-weight: 700; text-transform: uppercase;
  letter-spacing: .08em; color: var(--muted); flex-shrink: 0;
}
.card-temps { flex-shrink: 0; display: flex; flex-direction: column; gap: .4rem; }
.card-move  { min-height: 0; overflow: hidden; display: flex; flex-direction: column; justify-content: space-between; gap: 0; }
.card-move-styled {
  background:
    repeating-linear-gradient(0deg, rgba(255,255,255,.012) 0px, rgba(255,255,255,.012) 1px, transparent 1px, transparent 28px),
    repeating-linear-gradient(90deg, rgba(255,255,255,.012) 0px, rgba(255,255,255,.012) 1px, transparent 1px, transparent 28px),
    rgba(255,255,255,.025);
  border-color: rgba(255,255,255,.12);
}

/* Températures redesign */
.temp-gauges { display: flex; flex-direction: column; gap: .4rem; flex: 1; min-height: 0; }
.tg-block {
  flex: 1; display: flex; flex-direction: column; gap: .4rem;
  border-radius: 12px; padding: .6rem .75rem;
  cursor: pointer; transition: all .18s; border: 1px solid; text-align: left;
}
.tg-ext { background: rgba(var(--rose-rgb),.06); border-color: rgba(var(--rose-rgb),.2); }
.tg-ext:hover { background: rgba(var(--rose-rgb),.11); border-color: rgba(var(--rose-rgb),.35); }
.tg-bed { background: rgba(var(--amber-rgb),.06); border-color: rgba(var(--amber-rgb),.2); }
.tg-bed:hover { background: rgba(var(--amber-rgb),.11); border-color: rgba(var(--amber-rgb),.35); }

.tg-top { display: flex; flex-direction: column; gap: .2rem; }
.tg-label-row { display: flex; align-items: center; gap: .3rem; }
.tg-ico-e { color: rgb(var(--rose-rgb)); flex-shrink: 0; }
.tg-ico-b { color: rgb(var(--amber-rgb)); flex-shrink: 0; }
.tg-name  { font-size: .65rem; font-weight: 600; color: var(--muted); flex: 1; }
.tg-target { font-size: .63rem; color: var(--faint); font-variant-numeric: tabular-nums; }
.tg-target-hot { color: rgb(var(--rose-rgb)); font-weight: 700; }

.tg-val { font-size: 1.65rem; font-weight: 800; line-height: 1; font-variant-numeric: tabular-nums; }
.tg-val-e { color: rgb(var(--rose-rgb)); text-shadow: 0 0 20px rgba(var(--rose-rgb),.4); }
.tg-val-b { color: rgb(var(--amber-rgb)); text-shadow: 0 0 20px rgba(var(--amber-rgb),.35); }
.tg-unit { font-size: .9rem; font-weight: 600; margin-left: .08rem; }

.tg-bar-track { height: 3px; border-radius: 2px; background: rgba(255,255,255,.07); overflow: hidden; }
.tg-bar { height: 100%; border-radius: 2px; transition: width .6s ease; }
.tg-bar-e { background: linear-gradient(to right, rgba(var(--rose-rgb),.5), rgb(var(--rose-rgb))); box-shadow: 0 0 6px rgba(var(--rose-rgb),.6); }
.tg-bar-b { background: linear-gradient(to right, rgba(var(--amber-rgb),.5), rgb(var(--amber-rgb))); box-shadow: 0 0 6px rgba(var(--amber-rgb),.6); }

.temp-actions { display: flex; gap: .3rem; flex-shrink: 0; }
.temp-act-btn { flex: 1; font-size: .68rem; padding: .28rem .3rem; gap: .22rem; justify-content: center; }

/* Déplacement */
.step-selector { display: flex; gap: .28rem; justify-content: center; flex-shrink: 0; padding: .25rem 0; }
.step-btn {
  padding: .28rem .6rem; border-radius: 6px; font-size: .72rem; font-weight: 600;
  border: 1px solid rgba(255,255,255,.1); background: rgba(255,255,255,.06);
  color: var(--muted); cursor: pointer; transition: all .15s;
}
.step-btn:hover  { background: rgba(255,255,255,.12); color: var(--ink); }
.step-active { background: rgba(var(--violet-rgb),.2); border-color: rgba(var(--violet-rgb),.5); color: rgb(var(--violet-rgb)); }
.jog-layout { display: flex; align-items: center; justify-content: center; gap: .65rem; flex: 1; }
.jog-positions { display: flex; flex-direction: column; gap: .3rem; min-width: 68px; }
.jog-pos-row {
  display: flex; align-items: center; gap: .3rem;
  padding: .22rem .38rem; border-radius: 6px;
  background: rgba(255,255,255,.04); border: 1px solid rgba(255,255,255,.07);
  opacity: .45; transition: opacity .2s;
}
.jog-pos-row.axis-homed { opacity: 1; border-color: rgba(255,255,255,.12); }
.axis-lbl { font-size: .65rem; font-weight: 800; width: 10px; }
.axis-x { color: rgb(var(--rose-rgb)); }
.axis-y { color: var(--emerald); }
.axis-z { color: rgb(56,189,248); }
.axis-val { font-size: .68rem; font-variant-numeric: tabular-nums; color: var(--ink); font-weight: 600; }
.dpad {
  position: relative; width: 180px; height: 180px; border-radius: 50%;
  background: rgba(255,255,255,.04); border: 1px solid rgba(255,255,255,.1);
  box-shadow: 0 0 0 6px rgba(255,255,255,.02), inset 0 1px 0 rgba(255,255,255,.06); flex-shrink: 0;
}
.dpad-cross-h { position: absolute; top: 50%; left: 10%; width: 80%; height: 1px; transform: translateY(-50%); background: rgba(255,255,255,.06); pointer-events: none; }
.dpad-cross-v { position: absolute; left: 50%; top: 10%; height: 80%; width: 1px; transform: translateX(-50%); background: rgba(255,255,255,.06); pointer-events: none; }
.dpad-btn {
  position: absolute; width: 52px; height: 52px; border-radius: 50%;
  border: 1px solid rgba(255,255,255,.16); background: rgba(255,255,255,.1);
  color: var(--ink); display: flex; align-items: center; justify-content: center;
  cursor: pointer; transition: all .12s;
}
.dpad-btn:hover  { background: rgba(255,255,255,.22); transform: scale(1.08); box-shadow: 0 0 14px rgba(var(--violet-rgb),.35); border-color: rgba(var(--violet-rgb),.4); }
.dpad-btn:active { transform: scale(.93); }
.dpad-up    { top: 5px;    left: 50%; transform: translateX(-50%); }
.dpad-up:hover    { transform: translateX(-50%) scale(1.08); }
.dpad-down  { bottom: 5px; left: 50%; transform: translateX(-50%); }
.dpad-down:hover  { transform: translateX(-50%) scale(1.08); }
.dpad-left  { left: 5px;   top: 50%;  transform: translateY(-50%); }
.dpad-left:hover  { transform: translateY(-50%) scale(1.08); }
.dpad-right { right: 5px;  top: 50%;  transform: translateY(-50%); }
.dpad-right:hover { transform: translateY(-50%) scale(1.08); }
.dpad-center {
  position: absolute; width: 52px; height: 52px; border-radius: 50%;
  top: 50%; left: 50%; transform: translate(-50%, -50%);
  border: 1px solid rgba(var(--violet-rgb),.4); background: rgba(var(--violet-rgb),.18);
  color: rgb(var(--violet-rgb)); display: flex; align-items: center; justify-content: center;
  cursor: pointer; transition: all .12s;
}
.dpad-center:hover  { background: rgba(var(--violet-rgb),.32); }
.dpad-center:active { transform: translate(-50%, -50%) scale(.93); }
.dpad-axis-lbl { position: absolute; font-size: .5rem; font-weight: 700; color: var(--faint); pointer-events: none; }
.dpad-lbl-t { top: 2px;    left: 50%; transform: translateX(-50%); }
.dpad-lbl-b { bottom: 2px; left: 50%; transform: translateX(-50%); }
.dpad-lbl-l { left: 2px;   top: 50%;  transform: translateY(-50%); }
.dpad-lbl-r { right: 2px;  top: 50%;  transform: translateY(-50%); }
.z-control { display: flex; flex-direction: column; align-items: center; gap: .45rem; }
.z-btn {
  width: 52px; height: 52px; border-radius: 14px;
  border: 1px solid rgba(56,189,248,.28); background: rgba(56,189,248,.08);
  color: rgb(56,189,248); display: flex; align-items: center; justify-content: center;
  cursor: pointer; transition: all .12s;
}
.z-btn:hover:not(:disabled)  { background: rgba(56,189,248,.2); }
.z-btn:active:not(:disabled) { transform: scale(.93); }
.z-btn:disabled { opacity: .25; cursor: not-allowed; }
.z-btn.z-danger { border-color: rgba(var(--amber-rgb),.4); color: rgb(var(--amber-rgb)); background: rgba(var(--amber-rgb),.08); }
.z-label { font-size: .72rem; font-weight: 800; color: rgb(56,189,248); }
.safety-warn { display: flex; align-items: center; gap: .45rem; padding: .35rem .6rem; border-radius: 8px; background: rgba(239,68,68,.12); border: 1px solid rgba(239,68,68,.3); color: #fca5a5; font-size: .7rem; cursor: pointer; flex-shrink: 0; }
.warn-fade-enter-active, .warn-fade-leave-active { transition: all .2s; }
.warn-fade-enter-from, .warn-fade-leave-to       { opacity: 0; transform: translateY(-4px); }
.homing-state { display: flex; align-items: center; gap: .35rem; padding-top: .25rem; border-top: 1px solid rgba(255,255,255,.06); flex-shrink: 0; }
.homed-tag { width: 20px; height: 20px; border-radius: 5px; border: 1px solid rgba(255,255,255,.12); background: rgba(255,255,255,.05); display: flex; align-items: center; justify-content: center; font-size: .64rem; font-weight: 800; color: var(--faint); transition: all .2s; }
.homed-tag.ht-ok { background: rgba(15,212,107,.18); border-color: rgba(15,212,107,.4); color: var(--emerald); box-shadow: 0 0 5px rgba(15,212,107,.25); }
.homed-label { font-size: .65rem; color: var(--muted); flex: 1; }
.home-all-btn { font-size: .65rem; padding: .22rem .5rem; gap: .22rem; }

/* ── Notification ── */
.notif-overlay {
  position: fixed; inset: 0; z-index: 9999;
  background: rgba(0,0,0,.85);
  display: flex; align-items: center; justify-content: center;
}
.notif-box {
  width: 360px; border-radius: 24px;
  background: rgba(14,16,26,.97);
  border: 1px solid rgba(255,255,255,.12);
  box-shadow: 0 32px 100px rgba(0,0,0,.9), inset 0 1px 0 rgba(255,255,255,.08);
  display: flex; flex-direction: column; align-items: center;
  padding: 2.2rem 1.8rem 1.6rem; gap: .7rem; text-align: center;
}
.notif-icon-wrap {
  width: 80px; height: 80px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  margin-bottom: .4rem; animation: notif-pop .5s cubic-bezier(.34,1.56,.64,1) both;
}
.notif-done  .notif-icon-wrap { background: rgba(15,212,107,.15); border: 2px solid rgba(15,212,107,.35); }
.notif-runout .notif-icon-wrap { background: rgba(251,191,36,.15); border: 2px solid rgba(251,191,36,.35); }
.notif-done  .notif-ico { color: var(--emerald); }
.notif-runout .notif-ico { color: rgb(251,191,36); }
@keyframes notif-pop {
  from { opacity: 0; transform: scale(.5); }
  to   { opacity: 1; transform: scale(1); }
}
.notif-title    { font-size: 1.3rem; font-weight: 800; color: var(--ink); }
.notif-filename { font-size: .78rem; color: var(--muted); word-break: break-all; max-width: 300px; }
.notif-sub      { font-size: .82rem; color: var(--muted); line-height: 1.5; max-width: 280px; }
.notif-btns { display: flex; gap: .5rem; width: 100%; margin-top: .5rem; }
.notif-btn    { flex: 1; gap: .35rem; }
.notif-btn-ok { flex: 1; gap: .35rem; padding: .65rem 1rem; font-size: .9rem; font-weight: 700; border-radius: 12px; border: none; background: linear-gradient(135deg, rgb(var(--violet-rgb)), rgba(var(--violet-rgb),.7)); color: white; cursor: pointer; transition: all .15s; display: flex; align-items: center; justify-content: center; }
.notif-btn-ok:hover { opacity: .9; transform: translateY(-1px); }

.notif-fade-enter-active { transition: all .35s cubic-bezier(.34,1.56,.64,1); }
.notif-fade-leave-active { transition: all .25s ease; }
.notif-fade-enter-from { opacity: 0; transform: scale(.9); }
.notif-fade-leave-to   { opacity: 0; transform: scale(.95); }

/* ── Numpad ── */
.np-overlay { position: fixed; inset: 0; z-index: 9999; background: rgba(0,0,0,.85); display: flex; align-items: center; justify-content: center; }
.np-box { width: 300px; border-radius: 20px; background: rgba(14,16,26,.97); border: 1px solid rgba(255,255,255,.1); box-shadow: 0 24px 80px rgba(0,0,0,.85), inset 0 1px 0 rgba(255,255,255,.06); }
.np-head { display: flex; align-items: center; justify-content: space-between; padding: .85rem 1rem .7rem; border-bottom: 1px solid rgba(255,255,255,.07); }
.np-title { font-size: .88rem; font-weight: 700; color: var(--ink); }
.np-close { width: 28px; height: 28px; border-radius: 8px; border: 1px solid rgba(255,255,255,.1); background: rgba(255,255,255,.07); display: flex; align-items: center; justify-content: center; color: var(--muted); cursor: pointer; }
.np-close:hover { background: rgba(255,255,255,.14); }
.np-display { display: flex; align-items: baseline; justify-content: center; gap: .3rem; padding: .9rem 1rem .7rem; background: rgba(0,0,0,.25); }
.np-val { font-size: 2.6rem; font-weight: 800; color: var(--ink); font-variant-numeric: tabular-nums; line-height: 1; }
.np-unit { font-size: 1.1rem; font-weight: 600; color: var(--muted); }
.np-presets { display: flex; gap: .4rem; padding: .55rem .8rem .4rem; }
.np-preset { flex: 1; border-radius: 8px; padding: .35rem .2rem; border: 1px solid rgba(255,255,255,.1); background: rgba(255,255,255,.05); color: var(--muted); font-size: .65rem; font-weight: 600; text-align: center; cursor: pointer; transition: all .15s; line-height: 1.4; }
.np-preset:hover { background: rgba(255,255,255,.1); color: var(--ink); }
.np-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: .4rem; padding: .5rem .8rem; }
.np-key { height: 56px; border-radius: 10px; border: 1px solid rgba(255,255,255,.1); background: rgba(255,255,255,.07); color: var(--ink); font-size: 1.25rem; font-weight: 600; display: flex; align-items: center; justify-content: center; cursor: pointer; transition: all .12s; }
.np-key:hover  { background: rgba(255,255,255,.14); }
.np-key:active { background: rgba(255,255,255,.05); transform: scale(.96); }
.np-zero { grid-column: span 2; }
.np-del  { background: rgba(var(--rose-rgb),.08); border-color: rgba(var(--rose-rgb),.2); color: rgb(var(--rose-rgb)); }
.np-del:hover { background: rgba(var(--rose-rgb),.18); }
.np-actions { display: flex; gap: .5rem; padding: .5rem .8rem .85rem; border-top: 1px solid rgba(255,255,255,.06); }
.np-cool, .np-ok { flex: 1; gap: .35rem; }
.fil-box { width: 280px; }
.fil-hint { font-size: .72rem; color: var(--muted); padding: .5rem .9rem .2rem; line-height: 1.5; }
.fil-mat-grid { display: grid; grid-template-columns: 1fr 1fr; gap: .4rem; padding: .4rem .8rem .6rem; }
.fil-mat-btn { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: .18rem; padding: .65rem .4rem; border-radius: 10px; border: 1px solid rgba(255,255,255,.1); background: rgba(255,255,255,.05); cursor: pointer; transition: all .15s; }
.fil-mat-btn:hover { background: rgba(255,255,255,.1); }
.fil-mat-active { border-color: rgba(var(--violet-rgb),.5); background: rgba(var(--violet-rgb),.15); }
.fil-mat-name { font-size: .88rem; font-weight: 700; color: var(--ink); }
.fil-mat-temp { font-size: .65rem; color: var(--muted); }

/* ── Costs button ── */
.costs-btn {
  display: flex; align-items: center; gap: .28rem;
  padding: .28rem .65rem; border-radius: 8px;
  background: rgba(var(--violet-rgb),.1); border: 1px solid rgba(var(--violet-rgb),.25);
  color: rgb(var(--violet-rgb)); font-size: .72rem; font-weight: 600;
  cursor: pointer; flex-shrink: 0; transition: all .15s;
}
.costs-btn:hover { background: rgba(var(--violet-rgb),.2); }

/* ── Spool chip ── */
.spool-chip {
  display: inline-flex; align-items: center; gap: .4rem;
  padding: .32rem .75rem; border-radius: 20px;
  background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.12);
  color: var(--ink); font-size: .75rem; cursor: pointer; transition: all .15s;
}
.spool-chip:hover { background: rgba(255,255,255,.11); border-color: rgba(255,255,255,.2); }
.spool-chip-sm { font-size: .68rem; padding: .22rem .55rem; }
.spool-dot { width: 10px; height: 10px; border-radius: 50%; background: rgba(255,255,255,.3); flex-shrink: 0; border: 1px solid rgba(255,255,255,.2); }
.spool-chip-txt { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 220px; }
.spool-none { color: var(--muted); }
.spool-rem { color: var(--muted); font-size: .68rem; margin-left: .18rem; }
.spool-chip-arrow { color: var(--faint); flex-shrink: 0; }

/* ── Confirmations ── */
.confirm-box   { text-align: center; }
.confirm-title { font-size: 1.05rem; font-weight: 700; color: var(--ink); margin-bottom: .4rem; }
.confirm-sub   { font-size: .85rem; color: var(--muted); margin-bottom: 1.1rem; }
.confirm-btns  { display: flex; gap: .5rem; justify-content: center; }
.modal-fade-enter-active, .modal-fade-leave-active { transition: opacity .18s; }
.modal-fade-enter-from, .modal-fade-leave-to       { opacity: 0; }
</style>
