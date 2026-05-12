<template>
  <div class="page settings-page">

    <!-- ── Header ── -->
    <div class="settings-header">
      <Settings :size="20" class="settings-header-ico" />
      <span>Paramètres</span>
      <button class="btn btn-primary save-btn" :class="{ saved }" @click="save">
        <Check v-if="saved" :size="15" />
        <Save v-else :size="15" />
        {{ saved ? 'Enregistré !' : 'Enregistrer' }}
      </button>
    </div>

    <!-- ── Contenu scrollable ── -->
    <div class="settings-scroll">

      <!-- MQTT -->
      <section class="settings-section">
        <div class="section-label">
          <Wifi :size="14" />
          MQTT
          <button class="test-btn" :class="testState.mqtt" @click="testMqtt" :disabled="testState.mqtt === 'testing'">
            <Loader2 v-if="testState.mqtt === 'testing'" :size="11" class="spin" />
            <CheckCircle v-else-if="testState.mqtt === 'ok'" :size="11" />
            <XCircle v-else-if="testState.mqtt === 'fail'" :size="11" />
            <Plug v-else :size="11" />
            {{ testState.mqtt === 'testing' ? 'Test…' : testState.mqtt === 'ok' ? 'OK' : testState.mqtt === 'fail' ? 'Échec' : 'Tester' }}
          </button>
        </div>
        <div class="fields-grid">
          <div class="field" :class="{ invalid: errors.mqtt_host }">
            <label>Hôte</label>
            <input v-model="form.mqtt_host" placeholder="192.168.x.x" @input="clearError('mqtt_host')" />
          </div>
          <div class="field field-sm" :class="{ invalid: errors.mqtt_port }">
            <label>Port</label>
            <input v-model.number="form.mqtt_port" type="number" placeholder="9001" @input="clearError('mqtt_port')" />
          </div>
          <div class="field field-sm">
            <label>Protocole</label>
            <select v-model="form.mqtt_protocol">
              <option value="ws">ws</option>
              <option value="wss">wss</option>
            </select>
          </div>
          <div class="field">
            <label>Utilisateur</label>
            <input v-model="form.mqtt_username" placeholder="username" autocomplete="off" />
          </div>
          <div class="field">
            <label>Mot de passe</label>
            <input v-model="form.mqtt_password" type="password" placeholder="••••••••" autocomplete="off" />
          </div>
        </div>
      </section>

      <!-- Home Assistant -->
      <section class="settings-section">
        <div class="section-label">
          <Home :size="14" />
          Home Assistant
          <button class="test-btn" :class="testState.ha" @click="testHa" :disabled="testState.ha === 'testing'">
            <Loader2 v-if="testState.ha === 'testing'" :size="11" class="spin" />
            <CheckCircle v-else-if="testState.ha === 'ok'" :size="11" />
            <XCircle v-else-if="testState.ha === 'fail'" :size="11" />
            <Plug v-else :size="11" />
            {{ testState.ha === 'testing' ? 'Test…' : testState.ha === 'ok' ? 'OK' : testState.ha === 'fail' ? 'Échec' : 'Tester' }}
          </button>
        </div>
        <div class="fields-grid">
          <div class="field field-wide" :class="{ invalid: errors.ha_url }">
            <label>URL</label>
            <input v-model="form.ha_url" placeholder="http://192.168.x.x:8123" @input="clearError('ha_url')" />
          </div>
          <div class="field field-wide" :class="{ invalid: errors.ha_token }">
            <label>Token longue durée</label>
            <input v-model="form.ha_token" type="password" placeholder="eyJ…" autocomplete="off" class="field-mono" @input="clearError('ha_token')" />
          </div>
        </div>
      </section>

      <!-- Météo -->
      <section class="settings-section">
        <div class="section-label">
          <Cloud :size="14" />
          Météo (OpenWeatherMap)
        </div>
        <div class="fields-grid">
          <div class="field field-wide">
            <label>Clé API</label>
            <input v-model="form.weather_api_key" type="password" placeholder="6b5d00b0…" autocomplete="off" class="field-mono" />
          </div>
          <div class="field">
            <label>Ville</label>
            <input v-model="form.weather_city" placeholder="Paris" />
          </div>
          <div class="field field-sm">
            <label>Pays</label>
            <input v-model="form.weather_country" placeholder="FR" maxlength="2" />
          </div>
          <div class="field field-sm">
            <label>Unités</label>
            <select v-model="form.weather_units">
              <option value="metric">°C</option>
              <option value="imperial">°F</option>
            </select>
          </div>
        </div>
      </section>

      <!-- Média -->
      <section class="settings-section">
        <div class="section-label">
          <Music :size="14" />
          Media Bridge
        </div>
        <div class="fields-grid">
          <div class="field field-wide">
            <label>URL du bridge</label>
            <input v-model="form.media_bridge_url" placeholder="http://192.168.x.x:8080" />
          </div>
          <div class="field field-wide">
            <label>Hostname Twitch embed (parent)</label>
            <input v-model="form.twitch_parent" placeholder="deskontroler.local (vide = auto)" />
            <span class="field-hint">Twitch n'accepte pas les IPs. Ajoute <code>192.168.1.44 deskontroler.local</code> dans ton fichier hosts, accède au dashboard via ce nom, puis renseigne-le ici.</span>
          </div>
        </div>
      </section>

      <!-- Imprimante 3D -->
      <section class="settings-section">
        <div class="section-label">
          <Printer :size="14" />
          Imprimante 3D (Moonraker)
        </div>
        <div class="fields-grid">
          <div class="field field-wide">
            <label>URL Moonraker</label>
            <input v-model="form.moonraker_url" placeholder="http://192.168.x.x:7125" />
          </div>
        </div>
      </section>

      <!-- Proxmox -->
      <section class="settings-section">
        <div class="section-label">
          <Server :size="14" />
          Proxmox
        </div>
        <div class="fields-grid">
          <div class="field field-wide">
            <label>URL API</label>
            <input v-model="form.proxmox_url" placeholder="https://192.168.x.x:8006" class="field-mono" />
          </div>
          <div class="field">
            <label>Nœud</label>
            <input v-model="form.proxmox_node" placeholder="proxmox-home" class="field-mono" />
          </div>
          <div class="field field-wide">
            <label>Token ID</label>
            <input v-model="form.proxmox_token_id" placeholder="root@pam!DesKontroler" class="field-mono" />
          </div>
          <div class="field field-wide">
            <label>Token secret</label>
            <input v-model="form.proxmox_token_sec" type="password" placeholder="xxxxxxxx-xxxx-…" autocomplete="off" class="field-mono" />
          </div>
          <div class="field">
            <label>MAC Wake-on-LAN</label>
            <input v-model="form.proxmox_wol_mac" placeholder="AA:BB:CC:DD:EE:FF" class="field-mono" />
          </div>
          <div class="field">
            <label>Broadcast WoL</label>
            <input v-model="form.proxmox_broadcast" placeholder="192.168.1.255" class="field-mono" />
          </div>
        </div>
      </section>

      <!-- Docker -->
      <section class="settings-section">
        <div class="section-label">
          <Container :size="14" />
          Docker
        </div>
        <div class="fields-grid">
          <div class="field field-wide">
            <label>URL API Docker Remote</label>
            <input v-model="form.docker_url" placeholder="http://192.168.x.x:2375" class="field-mono" />
          </div>
        </div>
      </section>

      <!-- OneProvider -->
      <section class="settings-section">
        <div class="section-label">
          <Server :size="14" />
          OneProvider
        </div>
        <div class="fields-grid">
          <div class="field field-wide">
            <label>Clé API</label>
            <input v-model="form.oneprovider_api_key" placeholder="API_xxxxxxxx" class="field-mono" autocomplete="off" />
          </div>
          <div class="field field-wide">
            <label>Clé Client secrète</label>
            <input v-model="form.oneprovider_client_key" placeholder="CK_xxxxxxxx" class="field-mono" autocomplete="off" type="password" />
          </div>
        </div>
      </section>

      <!-- Trakt.tv -->
      <section class="settings-section">
        <div class="section-label">
          <Tv2 :size="14" />
          Trakt.tv
        </div>
        <div class="fields-grid">
          <div class="field field-wide">
            <label>Client ID</label>
            <input v-model="form.trakt_client_id" placeholder="35d655c2…" class="field-mono" autocomplete="off" />
          </div>
          <div class="field field-wide">
            <label>Client Secret</label>
            <input v-model="form.trakt_client_secret" type="password" placeholder="38eb4d7f…" class="field-mono" autocomplete="off" />
          </div>
          <div class="field field-wide">
            <label>Clé TMDB <em style="font-weight:400;opacity:.55">(optionnel — pour les posters)</em></label>
            <input v-model="form.tmdb_api_key" placeholder="Clé API themoviedb.org" class="field-mono" autocomplete="off" />
          </div>
        </div>
        <!-- Connexion Trakt -->
        <div class="trakt-auth-row">
          <template v-if="!traktConnected">
            <button
              v-if="!traktDeviceCode"
              class="btn btn-ghost trakt-connect-btn"
              :disabled="!form.trakt_client_id || !form.trakt_client_secret"
              @click="startTraktAuth"
            >
              <LogIn :size="13" /> Connecter Trakt
            </button>
            <div v-else class="trakt-device-box">
              <span class="trakt-device-label">Rendez-vous sur</span>
              <a class="trakt-device-url" href="https://trakt.tv/activate" target="_blank">trakt.tv/activate</a>
              <span class="trakt-device-label">et entrez le code&nbsp;:</span>
              <span class="trakt-device-code">{{ traktUserCode }}</span>
              <span class="trakt-device-hint">En attente de confirmation…</span>
            </div>
          </template>
          <template v-else>
            <span class="trakt-status-ok"><CheckCircle :size="13" /> Connecté à Trakt</span>
            <button class="btn btn-ghost trakt-disconnect-btn" @click="disconnectTrakt">
              <LogOut :size="13" /> Déconnecter
            </button>
          </template>
        </div>
      </section>

      <!-- Maison — entités HA -->
      <section class="settings-section">
        <div class="section-label">
          <House :size="14" />
          Maison — Entités HA
        </div>
        <div class="fields-grid">
          <div class="field-group-label">Bureau</div>
          <div class="field field-wide">
            <label>Capteur température bureau</label>
            <input v-model="form.maison_bureau_temp" class="field-mono" placeholder="sensor.temperature_bureau" />
          </div>
          <div class="field field-wide">
            <label>Capteur humidité bureau</label>
            <input v-model="form.maison_bureau_hum" class="field-mono" placeholder="sensor.humidite_bureau" />
          </div>
          <div class="field-group-label">Salon</div>
          <div class="field field-wide">
            <label>Capteur température salon</label>
            <input v-model="form.maison_salon_temp" class="field-mono" placeholder="sensor.temperature_salon" />
          </div>
          <div class="field field-wide">
            <label>Capteur humidité salon</label>
            <input v-model="form.maison_salon_hum" class="field-mono" placeholder="sensor.humidite_salon" />
          </div>
          <div class="field-group-label">Lumières</div>
          <div class="field field-wide">
            <label>Lampe Laura (bureau)</label>
            <input v-model="form.maison_light_laura" class="field-mono" placeholder="light.lampe_bureau_laura" />
          </div>
          <div class="field field-wide">
            <label>Lumière principale bureau</label>
            <input v-model="form.maison_light_bureau" class="field-mono" placeholder="light.lampe_principale_bureau" />
          </div>
          <div class="field field-wide">
            <label>Lampe salon</label>
            <input v-model="form.maison_light_salon" class="field-mono" placeholder="light.lampe_salon" />
          </div>
          <div class="field-group-label">Volets</div>
          <div class="field field-wide">
            <label>Volet bureau</label>
            <input v-model="form.maison_cover_bureau" class="field-mono" placeholder="cover.volet_bureau" />
          </div>
          <div class="field field-wide">
            <label>Volet salon</label>
            <input v-model="form.maison_cover_salon" class="field-mono" placeholder="cover.volet_salon" />
          </div>
          <div class="field field-wide">
            <label>Volet baie vitrée</label>
            <input v-model="form.maison_cover_baie" class="field-mono" placeholder="cover.volet_baie_vitree" />
          </div>
        </div>
      </section>

      <!-- Boutons home — Entités HA -->
      <section class="settings-section">
        <div class="section-label">
          <ToggleRight :size="14" />
          Boutons home — Entités HA
        </div>
        <div class="fields-grid">
          <div class="field field-wide">
            <label>Workshop</label>
            <input v-model="form.ha_btn_workshop" class="field-mono" placeholder="switch.workshop" />
          </div>
          <div class="field field-wide">
            <label>Flo</label>
            <input v-model="form.ha_btn_flo" class="field-mono" placeholder="light.lampe_flo" />
          </div>
          <div class="field field-wide">
            <label>Laura</label>
            <input v-model="form.ha_btn_laura" class="field-mono" placeholder="light.lampe_laura" />
          </div>
          <div class="field field-wide">
            <label>Bureau</label>
            <input v-model="form.ha_btn_bureau" class="field-mono" placeholder="light.lampe_bureau" />
          </div>
          <div class="field field-wide">
            <label>Sono</label>
            <input v-model="form.ha_btn_sono" class="field-mono" placeholder="switch.sono" />
          </div>
          <div class="field field-wide">
            <label>Imprimante</label>
            <input v-model="form.ha_btn_printer" class="field-mono" placeholder="switch.imprimante" />
          </div>
        </div>
      </section>

      <!-- UI -->
      <section class="settings-section">
        <div class="section-label">
          <LayoutGrid :size="14" />
          Interface
        </div>
        <div class="fields-grid">
          <div class="field field-sm">
            <label>Colonnes grille</label>
            <input v-model.number="form.grid_cols" type="number" min="2" max="12" />
          </div>
        </div>
      </section>

      <!-- Connexions -->
      <section class="settings-section">
        <div class="section-label">
          <Activity :size="14" />
          État des connexions
        </div>
        <div class="status-list">
          <div class="status-row">
            <span class="status-dot" :class="mqtt.connected ? 'ok' : 'off'" />
            <span class="status-name">MQTT</span>
            <span class="status-val">{{ mqtt.statusText }}</span>
            <button class="btn btn-ghost status-btn" @click="reconnectMqtt">
              <RefreshCw :size="13" /> Reconnecter
            </button>
          </div>
          <div class="status-row">
            <span class="status-dot" :class="ha.connected ? 'ok' : 'off'" />
            <span class="status-name">Home Assistant</span>
            <span class="status-val">{{ ha.connected ? 'Connecté' : 'Non connecté' }}</span>
            <button class="btn btn-ghost status-btn" @click="reconnectHa">
              <RefreshCw :size="13" /> Reconnecter
            </button>
          </div>
          <div class="status-row">
            <span class="status-dot" :class="weather.current.connected ? 'ok' : 'off'" />
            <span class="status-name">Météo</span>
            <span class="status-val">{{ weather.current.connected ? weather.current.city : 'Non connecté' }}</span>
            <button class="btn btn-ghost status-btn" @click="weather.fetch()">
              <RefreshCw :size="13" /> Rafraîchir
            </button>
          </div>
          <div class="status-row">
            <span class="status-dot" :class="printer.data.moonrakerOnline ? 'ok' : 'off'" />
            <span class="status-name">Imprimante</span>
            <span class="status-val">{{ printer.data.moonrakerOnline ? printer.data.klipperState : 'Non connecté' }}</span>
            <button class="btn btn-ghost status-btn" @click="reconnectPrinter">
              <RefreshCw :size="13" /> Reconnecter
            </button>
          </div>
        </div>
      </section>

      <!-- Notifications -->
      <section class="settings-section">
        <div class="section-label">
          <Bell :size="14" />
          Notifications
        </div>
        <div class="status-list">
          <div class="status-row">
            <span class="status-dot" :class="notifGranted ? 'ok' : 'off'" />
            <span class="status-name">Navigateur</span>
            <span class="status-val">{{ notifGranted ? 'Autorisées' : notifDenied ? 'Bloquées (voir navigateur)' : 'Non demandées' }}</span>
            <button v-if="!notifGranted && !notifDenied" class="btn btn-ghost status-btn" @click="askNotif">
              <Bell :size="13" /> Autoriser
            </button>
          </div>
        </div>
      </section>

      <!-- Version -->
      <div class="settings-footer">
        DesKontroler V3 — <span class="ver">v4.0.0</span>
      </div>

    </div>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref, computed, onMounted, onUnmounted } from 'vue'
import {
  Settings, Save, Check, Wifi, Home, House, Cloud, Music,
  LayoutGrid, Activity, RefreshCw, Bell, Printer, Server, Container,
  Plug, CheckCircle, XCircle, Loader2, Tv2, LogIn, LogOut, ToggleRight,
} from 'lucide-vue-next'
import { useConfigStore }   from '@/stores/config'
import { useMqttStore }     from '@/stores/mqtt'
import { useWeatherStore }  from '@/stores/weather'
import { useHaStore }       from '@/stores/ha'
import { usePrinterStore }  from '@/stores/printer'
import { requestPermission, granted } from '@/utils/notify'
import type { AppSettings } from '@/types'

const config   = useConfigStore()
const mqtt     = useMqttStore()
const weather  = useWeatherStore()
const ha       = useHaStore()
const printer  = usePrinterStore()

// Notifications
const notifGranted = ref(granted())
const notifDenied  = computed(() => 'Notification' in window && Notification.permission === 'denied')
async function askNotif() {
  const ok = await requestPermission()
  notifGranted.value = ok
}

// Formulaire
const form = reactive<AppSettings>({ ...config.settings })
onMounted(() => Object.assign(form, config.settings))

// Validation
const errors = reactive<Partial<Record<keyof AppSettings, boolean>>>({})
function clearError(field: keyof AppSettings) { errors[field] = false }

function validate(): boolean {
  let ok = true
  if (!form.mqtt_host.trim())   { errors.mqtt_host = true; ok = false }
  if (!form.mqtt_port)          { errors.mqtt_port = true; ok = false }
  if (!form.ha_url.trim())      { errors.ha_url = true;    ok = false }
  if (!form.ha_token.trim())    { errors.ha_token = true;  ok = false }
  return ok
}

// Feedback enregistrement
const saved = ref(false)
function save() {
  if (!validate()) return
  config.updateSettings({ ...form })
  saved.value = true
  setTimeout(() => { saved.value = false }, 2000)
}

// Test de connexion MQTT
type TestState = 'idle' | 'testing' | 'ok' | 'fail'
const testState = reactive<{ mqtt: TestState; ha: TestState }>({ mqtt: 'idle', ha: 'idle' })

async function testMqtt() {
  testState.mqtt = 'testing'
  config.updateSettings({ ...form })
  mqtt.disconnect()
  await new Promise(r => setTimeout(r, 400))
  mqtt.connect()
  await new Promise(r => setTimeout(r, 2500))
  testState.mqtt = mqtt.connected ? 'ok' : 'fail'
  setTimeout(() => { testState.mqtt = 'idle' }, 3500)
}

async function testHa() {
  testState.ha = 'testing'
  try {
    const ctrl = new AbortController()
    const tid  = setTimeout(() => ctrl.abort(), 5000)
    const res  = await fetch(`${form.ha_url.replace(/\/$/, '')}/api/`, {
      headers: { Authorization: `Bearer ${form.ha_token}` },
      signal: ctrl.signal,
    })
    clearTimeout(tid)
    testState.ha = res.ok ? 'ok' : 'fail'
  } catch {
    testState.ha = 'fail'
  }
  setTimeout(() => { testState.ha = 'idle' }, 3500)
}

function reconnectMqtt() { mqtt.disconnect(); setTimeout(() => mqtt.connect(), 300) }
function reconnectHa()   { ha.disconnect();   setTimeout(() => ha.connect(), 300) }
function reconnectPrinter() { printer.disconnect(); setTimeout(() => printer.connect(), 300) }

// ── Trakt device flow ─────────────────────────────────────────
const traktConnected  = ref(false)
const traktDeviceCode = ref('')
const traktUserCode   = ref('')
let   traktPollTimer: ReturnType<typeof setInterval> | null = null

onMounted(async () => {
  // Recharger config pour avoir les tokens Trakt écrits par le backend
  await config.loadConfig()
  Object.assign(form, config.settings)
  const r = await fetch('/api/trakt/status').catch(() => null)
  if (r?.ok) {
    const d = await r.json() as { connected: boolean }
    traktConnected.value = d.connected
  }
})

async function startTraktAuth() {
  const cid  = form.trakt_client_id.trim()
  const csec = form.trakt_client_secret.trim()
  if (!cid || !csec) return

  // Sauvegarder les credentials immédiatement
  config.updateSettings({ trakt_client_id: cid, trakt_client_secret: csec })

  const r = await fetch('/api/trakt/device/start', {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify({ client_id: cid }),
  })
  if (!r.ok) {
    const err = await r.json().catch(() => ({})) as { error?: string }
    console.error('[Trakt] device/start failed:', r.status, err)
    return
  }
  const d = await r.json() as { device_code: string; user_code: string; interval: number }
  traktDeviceCode.value = d.device_code
  traktUserCode.value   = d.user_code
  const interval = (d.interval ?? 5) * 1000

  traktPollTimer = setInterval(async () => {
    const pr = await fetch('/api/trakt/device/poll', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ device_code: traktDeviceCode.value, client_id: cid, client_secret: csec }),
    })
    const pd = await pr.json() as { ok?: boolean; pending?: boolean; expired?: boolean }
    if (pd.ok) {
      traktConnected.value  = true
      traktDeviceCode.value = ''
      traktUserCode.value   = ''
      if (traktPollTimer) { clearInterval(traktPollTimer); traktPollTimer = null }
      // Recharger config pour que form.trakt_* ait les vrais tokens
      await config.loadConfig()
      Object.assign(form, config.settings)
    } else if (pd.expired) {
      traktDeviceCode.value = ''
      traktUserCode.value   = ''
      if (traktPollTimer) { clearInterval(traktPollTimer); traktPollTimer = null }
    }
  }, interval)
}

async function disconnectTrakt() {
  await fetch('/api/trakt/disconnect', { method: 'POST' })
  traktConnected.value = false
}

onUnmounted(() => { if (traktPollTimer) clearInterval(traktPollTimer) })
</script>

<style scoped>
.settings-page { overflow: hidden; }

.settings-header {
  display: flex; align-items: center; gap: .55rem;
  padding: .55rem .85rem;
  background: rgba(10, 13, 22, 0.72);
  border: 1px solid rgba(255,255,255,.11);
  border-radius: var(--radius);
  flex-shrink: 0;
  color: var(--ink); font-size: .95rem; font-weight: 600;
}
.settings-header-ico { color: var(--muted); }
.save-btn { margin-left: auto; font-size: .82rem; padding: .38rem .85rem; gap: .35rem; transition: all .18s; }
.save-btn.saved { background: rgba(15,212,107,.18); color: var(--emerald); }

.settings-scroll {
  flex: 1; overflow-y: auto;
  display: flex; flex-direction: column; gap: var(--gap);
  padding-bottom: .5rem;
}

.settings-section {
  background: rgba(10, 13, 22, 0.70); border: 1px solid rgba(255,255,255,.11);
  border-radius: var(--radius); padding: .85rem 1rem;
  display: flex; flex-direction: column; gap: .75rem;
}

.section-label {
  display: flex; align-items: center; gap: .4rem;
  font-size: .78rem; font-weight: 700;
  text-transform: uppercase; letter-spacing: .08em; color: var(--muted);
}

/* Bouton test connexion */
.test-btn {
  margin-left: auto;
  display: flex; align-items: center; gap: .3rem;
  padding: .22rem .6rem; border-radius: 20px;
  border: 1px solid rgba(255,255,255,.12);
  background: rgba(255,255,255,.06);
  color: var(--muted); font-size: .7rem; font-weight: 600;
  cursor: pointer; transition: all .2s;
}
.test-btn:hover:not(:disabled) { background: rgba(255,255,255,.12); color: var(--ink); }
.test-btn:disabled { cursor: not-allowed; opacity: .7; }
.test-btn.ok   { border-color: rgba(15,212,107,.35); background: rgba(15,212,107,.12); color: var(--emerald); }
.test-btn.fail { border-color: rgba(239,68,68,.35);  background: rgba(239,68,68,.1);  color: #f87171; }
.test-btn.testing { opacity: .8; }

@keyframes spin { to { transform: rotate(360deg); } }
.spin { animation: spin .8s linear infinite; }

.fields-grid { display: flex; flex-wrap: wrap; gap: .55rem; }

.field { display: flex; flex-direction: column; gap: .3rem; flex: 1 1 160px; }
.field-sm   { flex: 0 1 100px; }
.field-wide { flex: 1 1 100%; }

.field.invalid input, .field.invalid select { border-color: rgba(239,68,68,.55); }

/* Séparateur de groupe (ex : Bureau / Salon) */
.field-group-label {
  width: 100%;
  font-size: .68rem; font-weight: 700; text-transform: uppercase;
  letter-spacing: .08em; color: var(--emerald);
  padding-top: .2rem;
  border-top: 1px solid rgba(15,212,107,.15);
  margin-top: .1rem;
}

label {
  font-size: .73rem; font-weight: 600; color: var(--muted); letter-spacing: .02em;
}

input, select {
  background: rgba(0,0,0,.35); border: 1px solid var(--border);
  border-radius: var(--radius-sm); color: var(--ink);
  padding: .45rem .65rem; font-size: .85rem;
  transition: border-color .15s; width: 100%; box-sizing: border-box;
}
input:focus, select:focus { border-color: rgba(255,255,255,.28); outline: none; }
input::placeholder { color: var(--faint); }
.field-mono { font-family: ui-monospace, Consolas, monospace; font-size: .78rem; }
.field-hint { font-size: .68rem; color: var(--faint); line-height: 1.4; }
.field-hint code { font-family: ui-monospace, Consolas, monospace; background: rgba(255,255,255,.07); padding: .1em .3em; border-radius: 4px; }
select option { background: #1c1e24; }

.status-list { display: flex; flex-direction: column; gap: .45rem; }
.status-row { display: flex; align-items: center; gap: .6rem; font-size: .83rem; }
.status-dot { width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; }
.status-dot.ok  { background: var(--emerald); box-shadow: 0 0 6px var(--emerald-glow); }
.status-dot.off { background: var(--faint); }
.status-name { font-weight: 600; color: var(--ink); width: 55px; flex-shrink: 0; }
.status-val  { color: var(--muted); flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.status-btn  { font-size: .75rem; padding: .25rem .6rem; gap: .3rem; flex-shrink: 0; }

.settings-footer { text-align: center; font-size: .75rem; color: var(--faint); padding: .3rem 0; }

/* ── Trakt auth ── */
.trakt-auth-row {
  display: flex; align-items: center; gap: .7rem; flex-wrap: wrap;
  padding: .6rem .85rem .75rem;
  border-top: 1px solid rgba(255,255,255,.05);
}
.trakt-connect-btn, .trakt-disconnect-btn {
  display: flex; align-items: center; gap: .35rem;
  font-size: .74rem;
}
.trakt-connect-btn:disabled { opacity: .4; cursor: not-allowed; }
.trakt-status-ok {
  display: flex; align-items: center; gap: .35rem;
  font-size: .76rem; font-weight: 700; color: var(--emerald);
}
.trakt-device-box {
  display: flex; align-items: center; gap: .55rem; flex-wrap: wrap;
  font-size: .74rem; color: var(--muted);
}
.trakt-device-url {
  color: rgb(139,92,246); font-weight: 700; text-decoration: underline;
}
.trakt-device-code {
  font-family: monospace; font-size: .9rem; font-weight: 800;
  color: var(--ink); letter-spacing: .12em;
  background: rgba(139,92,246,.1); border: 1px solid rgba(139,92,246,.25);
  border-radius: 6px; padding: .18rem .6rem;
}
.trakt-device-hint {
  font-size: .66rem; color: var(--faint); width: 100%;
}
.ver { color: var(--muted); font-weight: 600; }
</style>
