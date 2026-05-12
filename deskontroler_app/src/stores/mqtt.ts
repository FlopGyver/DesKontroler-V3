import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import mqtt, { type MqttClient, type IClientOptions } from 'mqtt'
import { useConfigStore } from './config'
import type { PhoneNotification, PhoneState, PCPeripherals } from '@/types'

export const useMqttStore = defineStore('mqtt', () => {
  const config = useConfigStore()

  // ── État connexion ──
  const connected  = ref(false)
  const client     = ref<MqttClient | null>(null)
  const lastError  = ref<string | null>(null)

  // ── Périphériques PC ──
  const peripherals = ref<PCPeripherals>({
    headsetBattery: null,
    mouseBattery:   null,
    lastUpdate:     null,
  })

  // ── Téléphone ──
  const phone = ref<PhoneState>({
    battery:       null,
    notifications: [],
    lastUpdate:    null,
  })

  // ── Handlers enregistrés par d'autres stores ──
  type TopicHandler = (topic: string, payload: string) => void
  const _handlers = new Map<string, TopicHandler[]>()

  function onTopic(topicPattern: string, handler: TopicHandler) {
    if (!_handlers.has(topicPattern)) _handlers.set(topicPattern, [])
    _handlers.get(topicPattern)!.push(handler)
  }

  // ── Connexion ──
  function connect() {
    if (client.value) return

    const s = config.settings
    const opts: IClientOptions = {
      host:     s.mqtt_host,
      port:     s.mqtt_port,
      protocol: s.mqtt_protocol,
      username: s.mqtt_username || undefined,
      password: s.mqtt_password || undefined,
      reconnectPeriod: 3000,
      keepalive: 30,
    }

    const url = `${s.mqtt_protocol}://${s.mqtt_host}:${s.mqtt_port}`
    const c = mqtt.connect(url, opts)
    client.value = c

    c.on('connect', () => {
      connected.value = true
      lastError.value = null
      console.log('[MQTT] Connecté')
      _subscribeAll(c)
    })

    c.on('error', (err) => {
      lastError.value = err.message
      console.error('[MQTT] Erreur:', err.message)
    })

    c.on('close', () => {
      connected.value = false
    })

    c.on('message', (topic, payload) => {
      _dispatch(topic, payload.toString())
    })
  }

  function disconnect() {
    client.value?.end(true)
    client.value   = null
    connected.value = false
  }

  function publish(topic: string, message: string, retain = false) {
    if (!client.value || !connected.value) return
    client.value.publish(topic, message, { retain })
  }

  function subscribe(topic: string) {
    client.value?.subscribe(topic)
  }

  function unsubscribe(topic: string) {
    client.value?.unsubscribe(topic)
  }

  function offTopic(topicPattern: string, handler: TopicHandler) {
    const list = _handlers.get(topicPattern)
    if (!list) return
    const idx = list.indexOf(handler)
    if (idx >= 0) list.splice(idx, 1)
    if (list.length === 0) _handlers.delete(topicPattern)
  }

  // ── Souscriptions de base ──
  const BASE_TOPICS = [
    'homeassistant/deskontroler/pc/battery/headset',
    'homeassistant/deskontroler/pc/battery/corsair_mouse',
    'homeassistant/deskontroler/phone/battery',
    'homeassistant/deskontroler/phone/notifications/summary',
    'homeassistant/deskontroler/phone/notifications/details',
  ]

  function _subscribeAll(c: MqttClient) {
    BASE_TOPICS.forEach(t => c.subscribe(t))
    // Souscrire aux patterns enregistrés
    _handlers.forEach((_, pattern) => c.subscribe(pattern))
  }

  function _dispatch(topic: string, payload: string) {
    // Handlers de base (batteries, phone)
    _handleBase(topic, payload)
    // Handlers enregistrés par d'autres stores
    _handlers.forEach((handlers, pattern) => {
      if (_topicMatches(pattern, topic)) {
        handlers.forEach(h => h(topic, payload))
      }
    })
  }

  function _handleBase(topic: string, payload: string) {
    const now = new Date()
    switch (topic) {
      case 'homeassistant/deskontroler/pc/battery/headset': {
        const v = parseInt(payload)
        peripherals.value.headsetBattery = isNaN(v) ? null : v
        peripherals.value.lastUpdate = now
        break
      }
      case 'homeassistant/deskontroler/pc/battery/corsair_mouse': {
        const v = parseInt(payload)
        peripherals.value.mouseBattery = isNaN(v) ? null : v
        peripherals.value.lastUpdate = now
        break
      }
      case 'homeassistant/deskontroler/phone/battery': {
        const v = parseInt(payload)
        phone.value.battery = isNaN(v) ? null : v
        phone.value.lastUpdate = now
        break
      }
      case 'homeassistant/deskontroler/phone/notifications/summary':
        // payload: JSON { total, apps: { app: count } }
        break
      case 'homeassistant/deskontroler/phone/notifications/details': {
        try {
          const notifs: PhoneNotification[] = JSON.parse(payload)
          phone.value.notifications = notifs.sort((a, b) => b.timestamp - a.timestamp)
          phone.value.lastUpdate = now
        } catch { /* ignore */ }
        break
      }
    }
  }

  // ── MQTT topic wildcard matching ──
  function _topicMatches(pattern: string, topic: string): boolean {
    if (pattern === topic) return true
    const re = pattern
      .replace(/\+/g, '[^/]+')
      .replace(/#$/, '.+')
    return new RegExp(`^${re}$`).test(topic)
  }

  // ── Computed ──
  const statusText = computed(() => {
    if (connected.value) return 'Connecté'
    if (lastError.value) return `Erreur: ${lastError.value}`
    return 'Déconnecté'
  })

  function clearNotifications() {
    phone.value.notifications = []
  }

  function removeNotification(id: string) {
    phone.value.notifications = phone.value.notifications.filter(n => n.id !== id)
  }

  return {
    connected, lastError, peripherals, phone,
    connect, disconnect, publish, subscribe, unsubscribe, onTopic, offTopic,
    statusText, clearNotifications, removeNotification,
  }
})
