<template>
  <div class="grid-page">

    <!-- ── GridStack container ── -->
    <div class="gv-body">
      <div ref="gridEl" class="grid-stack">
        <div
          v-for="w in widgets"
          :key="w.id"
          class="grid-stack-item"
          :gs-x="w.pos.x"   :gs-y="w.pos.y"
          :gs-w="w.pos.w"   :gs-h="w.pos.h"
          :gs-min-w="w.minW ?? 1" :gs-min-h="w.minH ?? 1"
          :data-gv-id="w.id"
        >
          <div class="grid-stack-item-content gv-cell">
            <GridWidgetRenderer
              :widget="w"
              :edit-mode="ui.gridEditMode"
              @delete="removeWidget(w.id)"
              @edit="openWidgetEditor(w)"
            />
          </div>
        </div>
      </div>

      <!-- Vide -->
      <div v-if="widgets.length === 0" class="gv-empty">
        <LayoutGrid :size="40" class="gv-empty-ico" />
        <p>Page vide — active le mode édition pour ajouter des widgets</p>
      </div>
    </div>

    <!-- FAB ajouter -->
    <button v-if="ui.gridEditMode" class="gv-fab" @click="showPicker = true">
      <Plus :size="20" />
    </button>

    <!-- Widget picker -->
    <WidgetPicker
      v-if="showPicker"
      @close="showPicker = false"
      @pick="onPickWidget"
    />

    <!-- Widget editor -->
    <WidgetEditor
      v-if="editingWidget"
      :widget="editingWidget"
      @save="onWidgetSave"
      @cancel="editingWidget = null"
    />

  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { useRoute } from 'vue-router'
import { GridStack } from 'gridstack'
import 'gridstack/dist/gridstack.min.css'
import { Plus, LayoutGrid } from 'lucide-vue-next'
import { useConfigStore } from '@/stores/config'
import { useUiStore }     from '@/stores/ui'
import type { WidgetConfig, WidgetType } from '@/types'
import GridWidgetRenderer from '@/components/grid/GridWidgetRenderer.vue'
import WidgetPicker       from '@/components/grid/WidgetPicker.vue'
import WidgetEditor       from '@/components/grid/WidgetEditor.vue'

const route  = useRoute()
const config = useConfigStore()
const ui     = useUiStore()

const pageId  = computed(() => route.params.id as string)
const page    = computed(() => config.pages.find(p => p.id === pageId.value))
const widgets = computed(() => page.value?.widgets ?? [])
const cols    = computed(() => page.value?.cols ?? 4)

const showPicker    = ref(false)
const editingWidget = ref<WidgetConfig | null>(null)

function openWidgetEditor(w: WidgetConfig) { editingWidget.value = w }
function onWidgetSave(updated: WidgetConfig) {
  config.upsertWidget(pageId.value, updated)
  editingWidget.value = null
}

// ── GridStack ──────────────────────────────────────────────
const gridEl = ref<HTMLElement | null>(null)
let   grid:   ReturnType<typeof GridStack.init> | null = null

function _initGrid() {
  if (!gridEl.value || grid) return
  grid = GridStack.init(
    {
      column:        cols.value,
      cellHeight:    120,
      margin:        8,
      disableDrag:   !ui.gridEditMode,
      disableResize: !ui.gridEditMode,
      animate:       false,
    },
    gridEl.value,
  )
  grid.on('change', (_ev: Event, items: unknown) => {
    if (!Array.isArray(items)) return
    for (const item of items as { el?: HTMLElement; x: number; y: number; w: number; h: number }[]) {
      const wid = item.el?.dataset?.gvId
      if (!wid) continue
      const existing = widgets.value.find(w => w.id === wid)
      if (!existing) continue
      config.upsertWidget(pageId.value, { ...existing, pos: { x: item.x, y: item.y, w: item.w, h: item.h } })
    }
  })
}

function _destroyGrid() {
  if (!grid) return
  try { grid.destroy(false) } catch { /* ignore */ }
  grid = null
}

watch(() => ui.gridEditMode, (val) => {
  if (!grid) return
  if (val) { grid.enableMove(true); grid.enableResize(true) }
  else     { grid.enableMove(false); grid.enableResize(false); showPicker.value = false }
})

onMounted(async () => { await nextTick(); _initGrid() })
onUnmounted(() => { _destroyGrid(); ui.resetGridEdit() })
watch(pageId, async () => { _destroyGrid(); await nextTick(); _initGrid() })

// ── Widgets ───────────────────────────────────────────────
function removeWidget(id: string) {
  const itemEl = gridEl.value?.querySelector(`[data-gv-id="${id}"]`)?.closest('.grid-stack-item') as HTMLElement | null
  if (itemEl && grid) grid.removeWidget(itemEl, false)
  config.removeWidget(pageId.value, id)
}

const WIDGET_DEFAULTS: Partial<Record<WidgetType, Partial<WidgetConfig>>> = {
  'button-mqtt': { label: 'Bouton',   icon: 'Power',       color: 'green', topic: '', payload_on: 'on', payload_off: 'off', pos: { x:0, y:0, w:1, h:1 } },
  'button-ha':   { label: 'Lumière',  icon: 'Lightbulb',   entity_id: '', pos: { x:0, y:0, w:1, h:1 } },
  'ha-entity':   { label: 'Capteur',  icon: 'Thermometer', entity_id: '', pos: { x:0, y:0, w:2, h:1 } },
  'clock':       { pos: { x:0, y:0, w:2, h:2 } },
  'label':       { text: 'Texte',     pos: { x:0, y:0, w:2, h:1 } },
  'weather':     { pos: { x:0, y:0, w:3, h:2 } },
  'media':       { pos: { x:0, y:0, w:3, h:3 } },
  'timer':       { pos: { x:0, y:0, w:2, h:2 } },
  'iframe':      { url: '', pos: { x:0, y:0, w:3, h:3 } },
}

function onPickWidget(type: WidgetType) {
  showPicker.value = false
  const defaults  = WIDGET_DEFAULTS[type] ?? {}
  const newWidget: WidgetConfig = { id: `w-${Date.now()}`, type, pos: defaults.pos ?? { x:0, y:0, w:2, h:2 }, ...defaults }
  config.upsertWidget(pageId.value, newWidget)
  nextTick(() => {
    const el = gridEl.value?.querySelector(`[data-gv-id="${newWidget.id}"]`)?.closest('.grid-stack-item') as HTMLElement | null
    if (el && grid) grid.makeWidget(el)
  })
}
</script>

<style>
.grid-stack { min-height: 60px; }
.grid-stack-item-content { border-radius: var(--radius) !important; overflow: hidden; }
.ui-resizable-handle { opacity: 0; transition: opacity .15s; }
.grid-stack-item:hover .ui-resizable-handle { opacity: .55; }
</style>

<style scoped>
.grid-page {
  height: 100%;
  display: flex; flex-direction: column;
  padding: 0;
  overflow: hidden;
  box-sizing: border-box;
  position: relative;
}

.gv-body {
  flex: 1; overflow-y: auto;
}

.gv-cell {
  height: 100%;
  background: transparent;
}

.gv-empty {
  display: flex; flex-direction: column; align-items: center;
  justify-content: center; gap: .75rem;
  height: 100%; color: var(--muted);
  font-size: .85rem; text-align: center;
}
.gv-empty-ico { color: var(--faint); }
.gv-empty p   { margin: 0; max-width: 220px; line-height: 1.5; }

.gv-fab {
  position: absolute; bottom: 1rem; right: 1rem;
  width: 50px; height: 50px;
  background: var(--emerald); color: #031a0e;
  border: none; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; z-index: 10;
  box-shadow: 0 4px 20px rgba(15,212,107,.35);
}
.gv-fab:hover  { background: #14f07a; }
.gv-fab:active { transform: scale(.95); }
</style>
