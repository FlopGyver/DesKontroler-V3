// ─────────────────────────────────────────────────────────────
//  TYPES CENTRAUX  — DesKontroler V4
// ─────────────────────────────────────────────────────────────

// ── Widget ──────────────────────────────────────────────────

export type WidgetType =
  | 'button-mqtt'   // bouton toggle MQTT
  | 'button-ha'     // bouton / toggle Home Assistant
  | 'weather'       // tuile météo
  | 'media'         // player YouTube Music
  | 'hydration'     // suivi hydratation journalière
  | 'news'          // flux RSS actualités
  | 'timer'         // minuteur
  | 'clock'         // horloge
  | 'ha-entity'     // état d'une entité HA (capteur, lumière…)
  | 'iframe'        // page web embarquée
  | 'label'         // texte statique
  | 'cover'         // volet roulant Home Assistant
  | 'light'         // lumière Home Assistant (on/off + luminosité)

export interface GridPosition {
  x: number   // colonne (0-based)
  y: number   // ligne  (0-based)
  w: number   // largeur en colonnes
  h: number   // hauteur en lignes
}

export type WidgetAction = 'mixer' | 'navigate' | 'ha-toggle'

export interface WidgetConfig {
  id: string
  type: WidgetType
  pos: GridPosition
  minW?: number
  minH?: number
  // Affichage commun
  label?: string
  icon?: string
  color?: string           // 'green' | 'purple' | 'red' | 'blue' | 'orange' | custom hex
  // Action spéciale (au lieu de MQTT publish)
  action?: WidgetAction
  actionPayload?: string   // ex: route pour 'navigate'
  // button-mqtt
  topic?: string
  payload_on?: string
  payload_off?: string
  stateTopic?: string      // topic pour lire l'état (feedback)
  // button-ha / ha-entity
  entity_id?: string
  service?: string
  service_data?: Record<string, unknown>
  // ha-entity display options
  displayMode?: 'state' | 'chart'   // state = valeur courante, chart = courbe 24h
  unit?: string                      // surcharge l'unité HA (ex: '°C', '%', 'lux')
  // visual
  bgColor?: string                   // couleur de fond personnalisée (classe CSS ou hex)
  // iframe
  url?: string
  // label
  text?: string
}

// ── Page ────────────────────────────────────────────────────

export type BuiltinComponent =
  | 'HomeView'
  | 'MeteoView'
  | 'MediaView'
  | 'TimerView'
  | 'PrinterView'
  | 'SettingsView'
  | 'GridView'
  | 'MaisonView'
  | 'ProxmoxView'
  | 'MonitoringView'
  | 'PhoneView'
  | 'TraktView'

export interface PageConfig {
  id: string
  title: string
  icon: string              // nom d'icône Lucide
  component: BuiltinComponent
  route: string
  enabled: boolean
  system: boolean           // true = non supprimable (Home, Settings)
  order: number             // ordre dans le menu
  widgets?: WidgetConfig[]  // pour GridView uniquement
  cols?: number             // colonnes de grille (défaut 4)
}

// ── App Settings ────────────────────────────────────────────

export interface AppSettings {
  // MQTT
  mqtt_host: string
  mqtt_port: number
  mqtt_protocol: 'ws' | 'wss'
  mqtt_username: string
  mqtt_password: string
  // Home Assistant
  ha_url: string
  ha_token: string
  // Météo
  weather_api_key: string
  weather_city: string
  weather_country: string
  weather_units: 'metric' | 'imperial'
  // Média
  media_bridge_url: string
  twitch_parent: string       // hostname pour le player Twitch embed (laissez vide = auto)
  // Imprimante 3D
  moonraker_url: string
  // UI
  grid_cols: number
  // Fond d'écran
  wallpapers: string[]
  wallpaperMode: 'none' | 'fixed' | 'random'
  wallpaperFixed: string
  wallpaperInterval: number  // minutes
  // Proxmox
  proxmox_url:       string
  proxmox_node:      string
  proxmox_token_id:  string
  proxmox_token_sec: string
  proxmox_wol_mac:   string
  proxmox_broadcast: string
  // Docker
  docker_url: string
  // OneProvider
  oneprovider_api_key:    string
  oneprovider_client_key: string
  // Maison — entités HA configurables
  maison_bureau_temp: string
  maison_bureau_hum: string
  maison_salon_temp: string
  maison_salon_hum: string
  maison_cover_bureau: string
  maison_cover_salon: string
  maison_cover_baie: string
  maison_light_laura: string
  maison_light_bureau: string
  maison_light_salon: string
  // Volets — planning
  covers_schedule_enabled: boolean
  covers_open_weekday:     string
  covers_open_weekend:     string
  covers_close_time:       string
  // Trakt.tv
  trakt_client_id:     string
  trakt_client_secret: string
  trakt_access_token:  string
  trakt_refresh_token: string
  trakt_token_expires: number
  // TMDB (images pour Trakt)
  tmdb_api_key: string
  // Entités HA — boutons home (entity_id pour feedback d'état)
  ha_btn_workshop: string
  ha_btn_flo:      string
  ha_btn_laura:    string
  ha_btn_bureau:   string
  ha_btn_sono:     string
  ha_btn_printer:  string
}

export interface AppConfig {
  version: number
  settings: AppSettings
  pages: PageConfig[]
}

// ── MQTT ────────────────────────────────────────────────────

export interface PhoneNotification {
  id: string
  app: string
  title: string
  text: string
  timestamp: number
}

export interface PhoneState {
  battery: number | null
  notifications: PhoneNotification[]
  lastUpdate: Date | null
}

export interface PCPeripherals {
  headsetBattery: number | null
  mouseBattery: number | null
  lastUpdate: Date | null
}

// ── Météo ────────────────────────────────────────────────────

export interface WeatherCurrent {
  city: string
  description: string
  temperature: number
  tempMin: number
  tempMax: number
  feelsLike: number
  humidity: number
  windSpeed: number
  windDegrees: number
  windGust: number
  pressure: number
  visibility: number
  cloudiness: number
  uvIndex: number
  dewPoint: number
  sunrise: number
  sunset: number
  iconCode: string
  connected: boolean
  lastUpdate: Date
}

export interface WeatherHourly {
  time: string
  iconCode: string
  temp: number
  rain: number
  humidity: number
  windSpeed: number
}

export interface WeatherDaily {
  date: string
  iconCode: string
  min: number
  max: number
  rain: number
  description: string
}

// ── Imprimante 3D ────────────────────────────────────────────

export interface PrinterTemperature {
  current: number
  target: number
  power: number
}

export interface PrinterPosition {
  x: number
  y: number
  z: number
}

export interface PrinterData {
  connected: boolean
  moonrakerOnline: boolean
  klipperState: string
  klipperMessage: string
  extruder: PrinterTemperature
  bed: PrinterTemperature
  position: PrinterPosition
  homedAxes: string
  filename: string
  printState: string
  progress: number
  timeElapsed: number
  timeRemaining: number
  filamentUsed: number
  layerCurrent: number
  layerTotal: number
  speedFactor: number      // 1.0 = 100%
  extrudeFactor: number    // 1.0 = 100%
  liveVelocity: number     // mm/s
  filamentDetected: boolean
}

// ── Média ────────────────────────────────────────────────────

export interface MediaState {
  connected: boolean
  isPlaying: boolean
  title: string
  artist: string
  album: string
  artwork: string
  progress: number    // secondes écoulées
  duration: number    // durée totale en secondes
  volume: number      // 0–100
  liked: boolean
  lastUpdate: Date | null
}

export interface YouTubeStatus {
  connected: boolean
  isPlaying: boolean
  title: string
  channel: string
  currentTime: number
  duration: number
  volume: number
  muted: boolean
  liked: boolean
  url: string
  lastUpdate: number | null
}

export interface TwitchStatus {
  connected: boolean
  isPlaying: boolean
  isLive: boolean
  channel: string
  title: string
  game: string
  viewers: string
  volume: number
  muted: boolean
  lastUpdate: number | null
}

// ── Timer ────────────────────────────────────────────────────

export interface TimerPersistedState {
  label: string
  endAt: number | null
  running: boolean
  remainingStatic: number
}
