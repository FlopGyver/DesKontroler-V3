import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { AppConfig, AppSettings, PageConfig, WidgetConfig } from '@/types'

// ── Valeurs par défaut ───────────────────────────────────────

// ⚠ Ne jamais mettre de credentials réels ici.
// Les vraies valeurs sont dans config/config.json (ignoré par git).
// Copier config/config.example.json → config/config.json et remplir.
export const DEFAULT_SETTINGS: AppSettings = {
  mqtt_host:        '',
  mqtt_port:        9001,
  mqtt_protocol:    'ws',
  mqtt_username:    '',
  mqtt_password:    '',
  ha_url:           '',
  ha_token:         '',
  weather_api_key:  '',
  weather_city:     'Paris',
  weather_country:  'FR',
  weather_units:    'metric',
  media_bridge_url:  '',
  twitch_parent:     '',
  grid_cols:         4,
  proxmox_url:       '',
  proxmox_node:      '',
  proxmox_token_id:  '',
  proxmox_token_sec: '',
  proxmox_wol_mac:   '',
  proxmox_broadcast: '',
  docker_url:        '',
  oneprovider_api_key:    '',
  oneprovider_client_key: '',
  // Imprimante 3D
  moonraker_url:     '',
  // Fond d'écran
  wallpapers:        [] as string[],
  wallpaperMode:     'none' as 'none' | 'fixed' | 'random',
  wallpaperFixed:    '',
  wallpaperInterval: 60,
  // Maison — entités HA
  maison_bureau_temp:   '',
  maison_bureau_hum:    '',
  maison_salon_temp:    '',
  maison_salon_hum:     '',
  maison_cover_bureau:  '',
  maison_cover_salon:   '',
  maison_cover_baie:    '',
  maison_light_laura:   '',
  maison_light_bureau:  '',
  maison_light_salon:   '',
  // Volets — planning
  covers_schedule_enabled: false,
  covers_open_weekday:     '07:00',
  covers_open_weekend:     '08:30',
  covers_close_time:       '21:30',
  // Trakt.tv
  trakt_client_id:     '',
  trakt_client_secret: '',
  trakt_access_token:  '',
  trakt_refresh_token: '',
  trakt_token_expires: 0,
  // TMDB
  tmdb_api_key: '',
  // Entités HA — boutons home
  ha_btn_workshop: '',
  ha_btn_flo:      '',
  ha_btn_laura:    '',
  ha_btn_bureau:   '',
  ha_btn_sono:     '',
  ha_btn_printer:  '',
}

const HOME_WIDGETS: WidgetConfig[] = [
  // ── Tuiles grille (top) ──
  {
    id: 'w-weather', type: 'weather', label: 'Météo',
    pos: { x:0, y:0, w:2, h:4 }, minW:2, minH:3,
  },
  {
    id: 'w-hydra', type: 'hydration', label: 'Hydratation',
    pos: { x:0, y:4, w:1, h:2 }, minW:1, minH:2,
  },
  {
    id: 'w-news', type: 'news', label: 'Actualités',
    pos: { x:1, y:4, w:1, h:2 }, minW:1, minH:2,
  },
  {
    id: 'w-media', type: 'media', label: 'Média',
    pos: { x:2, y:0, w:6, h:6 }, minW:3, minH:3,
  },
  // ── Boutons MQTT (barre inférieure) ──
  { id:'w-btn-workshop', type:'button-mqtt', label:'Workshop', icon:'Wrench',
    pos:{x:0,y:0,w:1,h:1},
    topic:'homeassistant/deskontroler/control/workshop',
    payload_on:'on', payload_off:'off', color:'purple' },
  { id:'w-btn-flo', type:'button-mqtt', label:'Flo', icon:'LampDesk',
    pos:{x:1,y:0,w:1,h:1},
    topic:'homeassistant/deskontroler/control/flolight',
    payload_on:'on', payload_off:'off', color:'green' },
  { id:'w-btn-laura', type:'button-mqtt', label:'Laura', icon:'LampDesk',
    pos:{x:2,y:0,w:1,h:1},
    topic:'homeassistant/deskontroler/control/lauralight',
    payload_on:'on', payload_off:'off', color:'green' },
  { id:'w-btn-bureau', type:'button-mqtt', label:'Bureau', icon:'LampCeiling',
    pos:{x:3,y:0,w:1,h:1},
    topic:'homeassistant/deskontroler/control/mainlight',
    payload_on:'on', payload_off:'off', color:'green' },
  { id:'w-btn-printer', type:'button-mqtt', label:'Imprimante', icon:'Layers',
    pos:{x:4,y:0,w:1,h:1},
    topic:'homeassistant/deskontroler/control/ender',
    payload_on:'on', payload_off:'off', color:'purple' },
  { id:'w-btn-sono', type:'button-mqtt', label:'Sono', icon:'Volume2',
    pos:{x:5,y:0,w:1,h:1},
    topic:'homeassistant/deskontroler/control/sono',
    payload_on:'on', payload_off:'off', color:'green' },
  { id:'w-btn-mixeur', type:'button-mqtt', label:'Mixeur', icon:'BarChart2',
    pos:{x:6,y:0,w:1,h:1},
    topic:'', payload_on:'', payload_off:'', color:'purple',
    action:'mixer' },
]

export const DEFAULT_PAGES: PageConfig[] = [
  { id:'home',     title:'Accueil',    icon:'Home',       component:'HomeView',     route:'/',         enabled:true,  system:true,  order:0,  widgets: HOME_WIDGETS },
  { id:'meteo',    title:'Météo',      icon:'Cloud',      component:'MeteoView',    route:'/meteo',    enabled:true,  system:false, order:1  },
  { id:'media',    title:'Média',      icon:'Music',      component:'MediaView',    route:'/media',    enabled:true,  system:false, order:2  },
  { id:'phone',    title:'Téléphone',  icon:'Smartphone', component:'PhoneView',    route:'/phone',    enabled:false, system:false, order:3  },
  { id:'timer',    title:'Timer',      icon:'Timer',      component:'TimerView',    route:'/timer',    enabled:true,  system:false, order:4  },
  { id:'printer',  title:'Imprimante', icon:'Printer',    component:'PrinterView',  route:'/printer',  enabled:true,  system:false, order:5  },
  { id:'monitoring', title:'Monitoring', icon:'Activity',   component:'MonitoringView', route:'/monitoring', enabled:true, system:false, order:6 },
  { id:'trakt',     title:'Trakt',      icon:'Tv2',        component:'TraktView',    route:'/trakt',    enabled:true,  system:false, order:8  },
  { id:'settings', title:'Paramètres', icon:'Settings',   component:'SettingsView', route:'/settings', enabled:true,  system:true,  order:99 },
]

// ── Store ────────────────────────────────────────────────────

export const useConfigStore = defineStore('config', () => {
  const settings = ref<AppSettings>({ ...DEFAULT_SETTINGS })
  const pages    = ref<PageConfig[]>(structuredClone(DEFAULT_PAGES))
  const loaded   = ref(false)

  // ── Chargement depuis le backend ──
  async function loadConfig() {
    try {
      const res = await fetch('/api/config')
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data: AppConfig = await res.json()
      settings.value = { ...DEFAULT_SETTINGS, ...data.settings }
      if (data.pages?.length) {
        // Fusionner les pages built-in manquantes (nouvelles features)
        const stored = data.pages
        const storedIds = new Set(stored.map(p => p.id))
        const missing = DEFAULT_PAGES.filter(p => !storedIds.has(p.id))
        pages.value = missing.length ? [...stored, ...missing] : stored
        // Migration: page Téléphone supprimée
        const phoneIdx = pages.value.findIndex(p => p.id === 'phone')
        if (phoneIdx >= 0 && pages.value[phoneIdx].enabled) {
          pages.value[phoneIdx] = { ...pages.value[phoneIdx], enabled: false }
          saveConfig()
        }
      }
      loaded.value = true
    } catch {
      console.warn('[Config] Backend indisponible — valeurs par défaut')
      loaded.value = true
    }
  }

  // ── Sauvegarde vers le backend ──
  async function saveConfig() {
    try {
      await fetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ version: 1, settings: settings.value, pages: pages.value } satisfies AppConfig),
      })
    } catch {
      console.error('[Config] Sauvegarde échouée')
    }
  }

  // ── Paramètres ──
  function updateSettings(patch: Partial<AppSettings>) {
    settings.value = { ...settings.value, ...patch }
    saveConfig()
  }

  // ── Gestion des pages ──
  function addPage(page: Omit<PageConfig, 'order'>) {
    const maxOrder = Math.max(...pages.value.filter(p => !p.system).map(p => p.order), 0)
    pages.value.push({ ...page, order: maxOrder + 1 })
    saveConfig()
  }

  function removePage(id: string) {
    const page = pages.value.find(p => p.id === id)
    if (page?.system) return
    pages.value = pages.value.filter(p => p.id !== id)
    saveConfig()
  }

  function updatePage(id: string, patch: Partial<PageConfig>) {
    const idx = pages.value.findIndex(p => p.id === id)
    if (idx >= 0) {
      pages.value[idx] = { ...pages.value[idx], ...patch }
      saveConfig()
    }
  }

  function reorderPages(orderedIds: string[]) {
    orderedIds.forEach((id, i) => {
      const p = pages.value.find(p => p.id === id)
      if (p && !p.system) p.order = i
    })
    saveConfig()
  }

  function movePage(id: string, dir: -1 | 1) {
    const sorted = [...pages.value].filter(p => !p.system).sort((a, b) => a.order - b.order)
    const idx = sorted.findIndex(p => p.id === id)
    if (idx < 0) return
    const swap = sorted[idx + dir]
    if (!swap) return
    const tmp = sorted[idx].order
    sorted[idx].order = swap.order
    swap.order = tmp
    saveConfig()
  }

  // ── Gestion des widgets (pages GridView) ──
  function upsertWidget(pageId: string, widget: WidgetConfig) {
    const page = pages.value.find(p => p.id === pageId)
    if (!page) return
    page.widgets ??= []
    const idx = page.widgets.findIndex(w => w.id === widget.id)
    if (idx >= 0) page.widgets[idx] = widget
    else page.widgets.push(widget)
    saveConfig()
  }

  function removeWidget(pageId: string, widgetId: string) {
    const page = pages.value.find(p => p.id === pageId)
    if (!page?.widgets) return
    page.widgets = page.widgets.filter(w => w.id !== widgetId)
    saveConfig()
  }

  // ── Computed ──
  const enabledPages  = computed(() =>
    [...pages.value].filter(p => p.enabled).sort((a, b) => a.order - b.order)
  )
  const menuPages = computed(() => enabledPages.value)
  const pageByRoute   = computed(() =>
    Object.fromEntries(pages.value.map(p => [p.route, p]))
  )

  return {
    settings, pages, loaded,
    loadConfig, saveConfig, updateSettings,
    addPage, removePage, updatePage, reorderPages, movePage,
    upsertWidget, removeWidget,
    enabledPages, menuPages, pageByRoute,
  }
})
