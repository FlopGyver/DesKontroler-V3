<template>
  <div class="home-page">

    <!-- ══════════════════════════════════════
         MAIN GRID
         ══════════════════════════════════════ -->
    <div class="main-grid">

      <!-- ── Colonne gauche ── -->
      <div class="left-col">

        <!-- ── CAROUSEL Météo / Hydratation ── -->
        <div
          class="carousel-wrap"
          @touchstart.passive="carouselTouchStart"
          @touchmove.passive="carouselTouchMove"
          @touchend="carouselTouchEnd"
          @mousedown="carouselMouseDown"
          @mousemove="carouselMouseMove"
          @mouseup="carouselMouseUp"
          @mouseleave="carouselMouseUp"
        >
          <!-- Zone de clip (overflow:hidden pour le sliding) -->
          <div class="carousel-clip">
            <div
              class="carousel-track"
              :style="{
                transform: `translateX(calc(${-carouselSlide * 100}% + ${carouselDrag}px))`,
                transition: isDragging ? 'none' : 'transform .38s cubic-bezier(.4,0,.2,1)'
              }"
            >
              <!-- Slide 0 : Météo -->
              <div class="carousel-slide">
                <WeatherInfoWidget />
              </div>
              <!-- Slide 1 : Hydratation -->
              <div class="carousel-slide">
                <HydratationWidget @reminder="onHydraReminder" @drank="onDrank" />
              </div>
            </div>
          </div>

          <!-- Dots navigation -->
          <div class="carousel-dots">
            <span
              class="cdot"
              :class="{ active: carouselSlide === 0 }"
              @click.stop="carouselSlide = 0"
            />
            <span
              class="cdot reminder-dot"
              :class="{ active: carouselSlide === 1, pulse: hydraReminder }"
              @click.stop="carouselSlide = 1"
            />
          </div>

          <!-- Edit overlay -->
          <div v-if="ui.homeEditMode" class="cell-overlay">
            <span class="cell-badge">Météo / Hydratation</span>
          </div>
        </div>

        <!-- ── News (prend tout le bas gauche) ── -->
        <div class="news-wrap">
          <NewsWidget />
          <div v-if="ui.homeEditMode" class="cell-overlay">
            <span class="cell-badge">Actualités</span>
          </div>
        </div>

      </div>

      <!-- ── Média — colonne droite ── -->
      <div class="media-wrap">
        <MediaWidget />
        <div v-if="ui.homeEditMode" class="cell-overlay">
          <span class="cell-badge">Média</span>
        </div>
      </div>

    </div>

    <!-- ══════════════════════════════════════
         BARRE BOUTONS MQTT
         ══════════════════════════════════════ -->
    <div class="btn-bar" :class="{ editing: ui.homeEditMode }">

      <MqttButtonWidget
        v-for="w in mqttButtons"
        :key="w.id"
        :widget="w"
        :edit-mode="ui.homeEditMode"
        @edit="openEditor(w)"
        @delete="removeWidget(w.id)"
      />

      <transition name="fab-in">
        <button v-if="ui.homeEditMode" class="btn-bar-add" @click="openEditor(null)">
          <Plus :size="20" />
        </button>
      </transition>

    </div>

    <!-- ── Modals ── -->
    <MqttButtonEditor
      v-if="editorOpen"
      :widget="editingWidget"
      @save="onEditorSave"
      @cancel="editorOpen = false"
    />
    <VolumeMixerModal v-if="showMixer" @close="showMixer = false" />

  </div>
</template>

<script setup lang="ts">
import { ref, computed, provide } from 'vue'
import { Plus } from 'lucide-vue-next'
import { useConfigStore } from '@/stores/config'
import { useUiStore }     from '@/stores/ui'
import type { WidgetConfig } from '@/types'

import WeatherInfoWidget from '@/components/widgets/WeatherInfoWidget.vue'
import HydratationWidget from '@/components/widgets/HydratationWidget.vue'
import NewsWidget        from '@/components/widgets/NewsWidget.vue'
import MediaWidget       from '@/components/widgets/MediaWidget.vue'
import MqttButtonWidget  from '@/components/widgets/MqttButtonWidget.vue'
import MqttButtonEditor  from '@/components/modals/MqttButtonEditor.vue'
import VolumeMixerModal  from '@/components/modals/VolumeMixerModal.vue'

const configStore = useConfigStore()
const ui          = useUiStore()

// ── Widgets MQTT ─────────────────────────────────────────
const homePage    = computed(() => configStore.pages.find(p => p.id === 'home'))
const homeWidgets = computed(() => homePage.value?.widgets ?? [])
const mqttButtons = computed(() => homeWidgets.value.filter(w => w.type === 'button-mqtt'))

// ── CRUD boutons ─────────────────────────────────────────
const editorOpen    = ref(false)
const editingWidget = ref<WidgetConfig | null>(null)
function openEditor(widget: WidgetConfig | null) { editingWidget.value = widget; editorOpen.value = true }
function onEditorSave(widget: WidgetConfig) { editorOpen.value = false; configStore.upsertWidget('home', widget) }
function removeWidget(id: string) { configStore.removeWidget('home', id) }

// ── Mixeur ───────────────────────────────────────────────
const showMixer = ref(false)
provide('openMixer', () => { showMixer.value = true })

// ══════════════════════════════════════════════════════════
// CAROUSEL Météo / Hydratation
// ══════════════════════════════════════════════════════════
const carouselSlide = ref(0)
const carouselDrag  = ref(0)
const isDragging    = ref(false)
const hydraReminder = ref(false)

let _touchStartX = 0
let _mouseStartX = 0

// Touch
function carouselTouchStart(e: TouchEvent) {
  _touchStartX = e.touches[0].clientX
  isDragging.value = true
}
function carouselTouchMove(e: TouchEvent) {
  if (!isDragging.value) return
  carouselDrag.value = e.touches[0].clientX - _touchStartX
}
function carouselTouchEnd() {
  _snapCarousel()
}

// Mouse (desktop)
function carouselMouseDown(e: MouseEvent) {
  _mouseStartX = e.clientX
  isDragging.value = true
}
function carouselMouseMove(e: MouseEvent) {
  if (!isDragging.value) return
  carouselDrag.value = e.clientX - _mouseStartX
}
function carouselMouseUp() {
  if (!isDragging.value) return
  _snapCarousel()
}

function _snapCarousel() {
  const dx = carouselDrag.value
  if (Math.abs(dx) > 45) {
    if (dx < 0 && carouselSlide.value < 1) carouselSlide.value = 1
    else if (dx > 0 && carouselSlide.value > 0) carouselSlide.value = 0
  }
  carouselDrag.value = 0
  isDragging.value = false
}

// Reminder hydratation → auto-switch sur slide 1
function onHydraReminder() {
  hydraReminder.value = true
  carouselSlide.value = 1
}
function onDrank() {
  hydraReminder.value = false
}
</script>

<style scoped>
.home-page {
  height: 100%;
  display: flex;
  flex-direction: column;
  padding: 15px;
  gap: 15px;
  overflow: hidden;
  box-sizing: border-box;
}

/* ── Grid principal ── */
.main-grid {
  flex: 1; min-height: 0;
  display: grid;
  grid-template-columns: 2fr 6fr;
  gap: 8px;
}

/* ── Colonne gauche ── */
.left-col {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
}

/* ── Carousel (55% du left-col) ── */
.carousel-wrap {
  flex: 55;
  min-height: 0;
  overflow: visible;      /* permet aux shadows de saigner à l'extérieur */
  cursor: grab;
  position: relative;
  border-radius: var(--radius);
}
.carousel-wrap:active { cursor: grabbing; }

/* Clip interne : c'est lui qui masque les slides hors-champ */
.carousel-clip {
  width: 100%; height: 100%;
  overflow: hidden;
  border-radius: var(--radius);
}

.carousel-track {
  display: flex;
  width: 100%; height: 100%;
  will-change: transform;
}
.carousel-slide {
  flex: 0 0 100%;
  width: 100%; height: 100%;
  overflow: hidden;
}

/* Dots du carousel */
.carousel-dots {
  position: absolute;
  bottom: 8px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  gap: 5px;
  z-index: 5;
}
.cdot {
  width: 6px; height: 6px;
  border-radius: 50%;
  background: rgba(255,255,255,.2);
  cursor: pointer;
  transition: all .2s;
}
.cdot.active {
  width: 18px;
  border-radius: 3px;
  background: rgb(var(--tile-rgb, 255,255,255));
}
.cdot.pulse:not(.active) {
  background: rgba(34, 211, 238, .8);
  animation: dot-pulse 1.5s ease-in-out infinite;
}
@keyframes dot-pulse {
  0%, 100% { transform: scale(1); opacity: .7; }
  50%       { transform: scale(1.5); opacity: 1; }
}

/* ── News (45% du left-col) ── */
.news-wrap {
  flex: 45;
  min-height: 0;
  overflow: visible;      /* shadow non croppée — le widget gère son overflow */
  position: relative;
}

/* ── Média ── */
.media-wrap {
  min-height: 0;
  overflow: visible;      /* idem */
  position: relative;
}

/* ── Overlay edit ── */
.cell-overlay {
  position: absolute; inset: 0;
  background: rgba(0,0,0,.38);
  border: 2px dashed var(--emerald);
  border-radius: var(--radius);
  display: flex; align-items: flex-start;
  padding: .4rem;
  pointer-events: none; z-index: 10;
}
.cell-badge {
  background: var(--emerald); color: #031a0e;
  font-size: .68rem; font-weight: 700;
  padding: 2px 8px; border-radius: 5px;
  text-transform: uppercase; letter-spacing: .05em;
}

/* ── Barre boutons ── */
.btn-bar {
  display: flex;
  gap: 8px;
  height: 88px;
  flex-shrink: 0;
}
.btn-bar.editing {
  outline: 2px dashed var(--emerald-dim);
  outline-offset: 3px;
  border-radius: var(--radius);
}
.btn-bar-add {
  flex-shrink: 0; width: 64px; height: 100%;
  border-radius: var(--radius);
  border: 1.5px dashed var(--emerald-dim);
  background: rgba(15,212,107,.06);
  color: var(--emerald);
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; transition: all .18s;
}
.btn-bar-add:hover { background: rgba(15,212,107,.14); border-color: var(--emerald); }

.fab-in-enter-active, .fab-in-leave-active { transition: opacity .15s, transform .15s; }
.fab-in-enter-from, .fab-in-leave-to { opacity: 0; transform: scale(.7); }
</style>
