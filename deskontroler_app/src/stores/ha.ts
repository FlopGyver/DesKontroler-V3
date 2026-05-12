import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'
import { useConfigStore } from './config'

// ── Types ────────────────────────────────────────────────────

export interface HAEntity {
  entity_id: string
  state: string
  attributes: Record<string, unknown>
  last_changed: string
  last_updated: string
}

type MessageHandler = (msg: HAMessage) => void
interface HAMessage { type: string; [key: string]: unknown }

// ── Store ─────────────────────────────────────────────────────

export const useHaStore = defineStore('ha', () => {
  const config     = useConfigStore()
  const connected  = ref(false)
  const entities   = ref<Record<string, HAEntity>>({})
  const lastError  = ref<string | null>(null)

  let   _ws:      WebSocket | null = null
  let   _msgId  = 1
  let   _authOk = false
  const _pending  = new Map<number, (result: unknown) => void>()
  const _handlers = new Map<string, MessageHandler[]>()
  let   _reconnectTimer: ReturnType<typeof setTimeout> | null = null

  // ── Connexion WebSocket ──
  function connect() {
    if (_ws) return
    const { ha_url, ha_token } = config.settings
    if (!ha_url || !ha_token) {
      console.warn('[HA] URL ou token manquant')
      return
    }
    const wsUrl = ha_url.replace(/^http/, 'ws') + '/api/websocket'
    _openWS(wsUrl, ha_token)
  }

  function _openWS(url: string, token: string) {
    _ws = new WebSocket(url)

    _ws.onopen = () => {
      console.log('[HA] WebSocket ouvert')
    }

    _ws.onclose = () => {
      connected.value = false
      _authOk = false
      _ws = null
      console.log('[HA] Déconnecté — reconnexion dans 5s')
      _reconnectTimer = setTimeout(() => connect(), 5000)
    }

    _ws.onerror = (e) => {
      lastError.value = 'WebSocket error'
      console.error('[HA] WS error', e)
    }

    _ws.onmessage = (ev) => {
      try {
        const msg: HAMessage = JSON.parse(ev.data)
        _handleMessage(msg, token)
      } catch { /* ignore */ }
    }
  }

  function _handleMessage(msg: HAMessage, token: string) {
    switch (msg.type) {
      case 'auth_required':
        _ws?.send(JSON.stringify({ type: 'auth', access_token: token }))
        break

      case 'auth_ok':
        _authOk    = true
        connected.value = true
        lastError.value = null
        console.log('[HA] Authentifié')
        _subscribeAll()
        break

      case 'auth_invalid':
        lastError.value = 'Token HA invalide'
        console.error('[HA] Auth invalide')
        break

      case 'result': {
        const id = msg.id as number
        const cb = _pending.get(id)
        if (cb) { cb(msg.result); _pending.delete(id) }
        break
      }

      case 'event': {
        const event = msg.event as { event_type: string; data: { entity_id?: string; new_state?: HAEntity } }
        if (event?.event_type === 'state_changed' && event.data?.new_state) {
          const entity = event.data.new_state
          entities.value[entity.entity_id] = entity
        }
        // Dispatch aux handlers enregistrés
        _handlers.get(msg.type)?.forEach(h => h(msg))
        break
      }
    }
  }

  function _send(msg: Record<string, unknown>): number {
    const id = _msgId++
    _ws?.send(JSON.stringify({ ...msg, id }))
    return id
  }

  function _subscribeAll() {
    // S'abonner aux changements d'état
    const id = _send({ type: 'subscribe_events', event_type: 'state_changed' })
    // Récupérer l'état initial de toutes les entités
    const listId = _send({ type: 'get_states' })
    _pending.set(listId, (result) => {
      const states = result as HAEntity[]
      states?.forEach(e => { entities.value[e.entity_id] = e })
    })
    void id
  }

  // ── API publique ──
  async function callService(
    domain: string,
    service: string,
    serviceData: Record<string, unknown> = {}
  ): Promise<unknown> {
    if (!_authOk) return
    return new Promise(resolve => {
      const id = _send({ type: 'call_service', domain, service, service_data: serviceData })
      _pending.set(id, resolve)
    })
  }

  async function getStates(): Promise<HAEntity[]> {
    return new Promise(resolve => {
      const id = _send({ type: 'get_states' })
      _pending.set(id, (result) => resolve(result as HAEntity[]))
    })
  }

  function disconnect() {
    if (_reconnectTimer) clearTimeout(_reconnectTimer)
    _ws?.close()
    _ws = null
    connected.value = false
  }

  // ── Toggle lumière/switch ──
  function toggle(entityId: string) {
    const domain = entityId.split('.')[0]
    const isOn   = entities.value[entityId]?.state === 'on'
    return callService(domain, isOn ? 'turn_off' : 'turn_on', { entity_id: entityId })
  }

  function turnOn(entityId: string, data: Record<string, unknown> = {}) {
    const domain = entityId.split('.')[0]
    return callService(domain, 'turn_on', { entity_id: entityId, ...data })
  }

  function turnOff(entityId: string) {
    const domain = entityId.split('.')[0]
    return callService(domain, 'turn_off', { entity_id: entityId })
  }

  // ── Computed ──
  const statusText = computed(() => {
    if (connected.value) return 'Connecté'
    if (lastError.value) return lastError.value
    return 'Déconnecté'
  })

  function getEntity(id: string) {
    return computed(() => entities.value[id] ?? null)
  }

  function isOn(entityId: string) {
    return computed(() => entities.value[entityId]?.state === 'on')
  }

  // ── Historique 24h pour sparkline ─────────────────────────
  async function fetchHistory(entityId: string, hours = 24): Promise<{ t: number; v: number }[]> {
    const { ha_url, ha_token } = config.settings
    if (!ha_url || !ha_token) return []
    const start = new Date(Date.now() - hours * 3_600_000).toISOString()
    try {
      const res = await fetch(
        `${ha_url}/api/history/period/${start}?filter_entity_id=${entityId}&minimal_response=true&no_attributes=true`,
        { headers: { Authorization: `Bearer ${ha_token}` } }
      )
      if (!res.ok) return []
      const data = (await res.json()) as Array<Array<{ state: string; last_changed: string }>>
      return (data[0] ?? [])
        .filter(s => !isNaN(parseFloat(s.state)))
        .map(s => ({ t: new Date(s.last_changed).getTime(), v: parseFloat(s.state) }))
    } catch { return [] }
  }

  // Reconnexion automatique si les credentials changent après le chargement initial
  watch(
    [() => config.settings.ha_url, () => config.settings.ha_token],
    ([url, token], [oldUrl, oldToken]) => {
      if (!url || !token) return
      if (!oldUrl && !oldToken) return  // premier chargement : App.vue appelle connect() directement
      disconnect()
      setTimeout(() => connect(), 200)
    }
  )

  return {
    connected, entities, lastError, statusText,
    connect, disconnect,
    callService, getStates, toggle, turnOn, turnOff,
    getEntity, isOn, fetchHistory,
  }
})
