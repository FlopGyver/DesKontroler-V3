import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { useMqttStore }   from './mqtt'
import { useConfigStore } from './config'
import { notify } from '@/utils/notify'
import type { PrinterData } from '@/types'

export const usePrinterStore = defineStore('printer', () => {
  const mqtt   = useMqttStore()
  const config = useConfigStore()

  const data = ref<PrinterData>({
    connected:       false,
    moonrakerOnline: false,
    klipperState:    'disconnected',
    klipperMessage:  '',
    extruder:  { current: 0, target: 0, power: 0 },
    bed:       { current: 0, target: 0, power: 0 },
    position:  { x: 0, y: 0, z: 0 },
    homedAxes: '',
    filename:    '',
    printState:  'idle',
    progress:    0,
    timeElapsed: 0,
    timeRemaining: 0,
    filamentUsed:  0,
    layerCurrent:  0,
    layerTotal:    0,
    speedFactor:   1.0,
    extrudeFactor: 1.0,
    liveVelocity:  0,
    filamentDetected: true,
  })

  const thumbnailUrl  = ref<string>('')
  const notification  = ref<{ type: 'done' | 'runout'; filename?: string } | null>(null)
  function clearNotification() { notification.value = null }

  let _ws:                   WebSocket | null = null
  let _reconnect:             ReturnType<typeof setTimeout> | null = null
  let _msgId                  = 1
  let _lastPrintState         = ''
  let _lastDisplayProgress    = -1
  let _filamentSensorInit     = false

  // ── URL helpers ──────────────────────────────────────────────
  function _baseUrl(): string {
    return (config.settings.moonraker_url || 'http://192.168.1.168:7125').replace(/\/$/, '')
  }

  function _wsUrl(): string {
    const proto = window.location.protocol === 'https:' ? 'wss' : 'ws'
    return `${proto}://${window.location.host}/ws/moonraker`
  }

  // ── WebSocket ────────────────────────────────────────────────
  function connect() {
    if (_ws && _ws.readyState === WebSocket.OPEN) {
      _subscribeStatus()
      if (data.value.filename) _fetchThumbnail(data.value.filename)
      return
    }
    if (_ws) _ws = null
    _openWS(_wsUrl())
    _subscribeToMQTT()
  }

  function _openWS(url: string) {
    _ws = new WebSocket(url)
    _ws.onopen = () => {
      data.value.moonrakerOnline = true
      thumbnailUrl.value = ''
      _lastDisplayProgress = -1
      _filamentSensorInit  = false
      _sendIdentify()
      _subscribeStatus()
    }
    _ws.onclose = () => {
      data.value.moonrakerOnline = false
      data.value.connected       = false
      _ws = null
      _reconnect = setTimeout(() => connect(), 5000)
    }
    _ws.onerror = (e) => console.error('[Printer] WS erreur', e)
    _ws.onmessage = (ev) => {
      try { _handleWS(JSON.parse(ev.data as string)) } catch { /* ignore */ }
    }
  }

  function _send(method: string, params: Record<string, unknown> = {}) {
    const id = _msgId++
    _ws?.send(JSON.stringify({ jsonrpc: '2.0', id, method, params }))
    return id
  }

  function _sendIdentify() {
    _send('server.connection.identify', {
      client_name: 'DesKontroler', version: '4.0.0',
      type: 'web', url: window.location.origin,
    })
  }

  function _subscribeStatus() {
    _send('printer.objects.subscribe', {
      objects: {
        extruder:       ['temperature', 'target', 'power'],
        heater_bed:     ['temperature', 'target', 'power'],
        toolhead:       ['position', 'homed_axes'],
        print_stats:    ['filename', 'state', 'print_duration', 'filament_used', 'info'],
        virtual_sdcard: ['progress', 'is_active'],
        webhooks:       ['state', 'state_message'],
        gcode_move:     ['speed_factor', 'extrude_factor'],
        motion_report:  ['live_velocity'],
        display_status: ['progress', 'message'],
        'filament_switch_sensor filament_sensor': ['filament_detected', 'enabled'],
      }
    })
  }

  // ── Gestion messages WS ──────────────────────────────────────
  function _handleWS(msg: Record<string, unknown>) {
    const result = msg.result as { status?: Record<string, unknown> } | undefined
    const params = msg.params as unknown[] | undefined

    if (msg.method === 'notify_klippy_ready') {
      data.value.klipperState = 'ready'; data.value.connected = true; return
    }
    if (msg.method === 'notify_klippy_disconnected') {
      data.value.klipperState = 'disconnected'; data.value.connected = false; return
    }
    if (msg.method === 'notify_klippy_shutdown') {
      data.value.klipperState = 'shutdown'; data.value.connected = false; return
    }

    const status: Record<string, unknown> | null =
      result?.status ??
      (msg.method === 'notify_status_update' ? params?.[0] as Record<string, unknown> : null)

    if (!status) return
    _applyStatus(status as Record<string, Record<string, unknown>>)
    data.value.connected = true
  }

  function _applyStatus(s: Record<string, Record<string, unknown>>) {
    if (s.extruder) {
      if (s.extruder.temperature !== undefined) data.value.extruder.current = s.extruder.temperature as number
      if (s.extruder.target      !== undefined) data.value.extruder.target  = s.extruder.target      as number
      if (s.extruder.power       !== undefined) data.value.extruder.power   = s.extruder.power       as number
    }
    if (s.heater_bed) {
      if (s.heater_bed.temperature !== undefined) data.value.bed.current = s.heater_bed.temperature as number
      if (s.heater_bed.target      !== undefined) data.value.bed.target  = s.heater_bed.target      as number
      if (s.heater_bed.power       !== undefined) data.value.bed.power   = s.heater_bed.power       as number
    }
    if (s.toolhead) {
      const pos = s.toolhead.position as number[] | undefined
      if (pos && pos.length >= 3) data.value.position = { x: pos[0], y: pos[1], z: pos[2] }
      if (s.toolhead.homed_axes !== undefined) data.value.homedAxes = s.toolhead.homed_axes as string
    }
    if (s.print_stats) {
      if (s.print_stats.filename !== undefined) {
        const f = s.print_stats.filename as string
        if (f && (f !== data.value.filename || !thumbnailUrl.value)) _fetchThumbnail(f)
        data.value.filename = f
      }
      if (s.print_stats.state !== undefined) {
        const ns = s.print_stats.state as string
        if (_lastPrintState === 'printing' && ns === 'complete') {
          notification.value = { type: 'done', filename: data.value.filename || undefined }
          notify('🖨️ Impression terminée !', data.value.filename || undefined, 'printer-done')
          _reportCompletedJob()
        }
        _lastPrintState = ns
        data.value.printState = ns
      }
      if (s.print_stats.print_duration !== undefined) data.value.timeElapsed  = s.print_stats.print_duration as number
      if (s.print_stats.filament_used  !== undefined) data.value.filamentUsed = s.print_stats.filament_used  as number
      const info = s.print_stats.info as { current_layer?: number; total_layer?: number } | null | undefined
      if (info) {
        if (info.current_layer !== undefined) data.value.layerCurrent = info.current_layer
        if (info.total_layer   !== undefined) data.value.layerTotal   = info.total_layer
      }
    }
    if (s.virtual_sdcard?.progress !== undefined) {
      data.value.progress = (s.virtual_sdcard.progress as number) * 100
    }
    if (s.display_status?.progress !== undefined) {
      _lastDisplayProgress = s.display_status.progress as number
    }
    if (s.webhooks) {
      if (s.webhooks.state         !== undefined) data.value.klipperState   = s.webhooks.state         as string
      if (s.webhooks.state_message !== undefined) data.value.klipperMessage = s.webhooks.state_message as string
    }
    if (s.gcode_move) {
      if (s.gcode_move.speed_factor   !== undefined) data.value.speedFactor   = s.gcode_move.speed_factor   as number
      if (s.gcode_move.extrude_factor !== undefined) data.value.extrudeFactor = s.gcode_move.extrude_factor as number
    }
    if (s.motion_report?.live_velocity !== undefined) {
      data.value.liveVelocity = s.motion_report.live_velocity as number
    }
    const fsensor = s['filament_switch_sensor filament_sensor'] as Record<string, unknown> | undefined
    if (fsensor?.filament_detected !== undefined) {
      const detected = fsensor.filament_detected as boolean
      if (_filamentSensorInit && data.value.filamentDetected && !detected) {
        notification.value = { type: 'runout' }
      }
      data.value.filamentDetected = detected
      _filamentSensorInit = true
    }

    // Calcul timeRemaining depuis elapsed + progress
    const pct = data.value.progress / 100
    if (pct > 0.01 && data.value.timeElapsed > 0) {
      data.value.timeRemaining = Math.round(data.value.timeElapsed / pct - data.value.timeElapsed)
    }
  }

  // ── Report print completion to spool tracker ─────────────────
  async function _reportCompletedJob() {
    try {
      const base = (_baseUrl()).replace(/\/$/, '')
      const r = await fetch(`/api/printer/proxy?url=${encodeURIComponent(`${base}/server/history/list?limit=1&order=desc`)}`)
      if (!r.ok) return
      const json = await r.json() as { result?: { jobs?: Array<{ job_id: string; start_time: number; end_time: number; print_duration: number; status: string }> } }
      const job = json.result?.jobs?.[0]
      if (!job) return
      await fetch('/api/spools/on-complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          moonraker_id:      job.job_id,
          filename:          data.value.filename,
          filament_used_mm:  data.value.filamentUsed,
          start_time:        job.start_time,
          end_time:          job.end_time,
          print_duration:    job.print_duration,
          status:            job.status,
        }),
      })
    } catch { /* non-bloquant */ }
  }

  // ── Thumbnail via proxy serveur ──────────────────────────────
  async function _fetchThumbnail(filename: string) {
    try {
      const metaUrl = `${_baseUrl()}/server/files/metadata?filename=${encodeURIComponent(filename)}`
      const res  = await fetch(`/api/printer/proxy?url=${encodeURIComponent(metaUrl)}`)
      const json = await res.json() as { result?: { thumbnails?: { relative_path: string; width: number }[] } }
      const thumbs = json.result?.thumbnails ?? []
      if (!thumbs.length) { thumbnailUrl.value = ''; return }
      const best = thumbs.sort((a, b) => b.width - a.width)[0]
      const dir = filename.includes('/') ? filename.slice(0, filename.lastIndexOf('/') + 1) : ''
      const thumbUrl = `${_baseUrl()}/server/files/gcodes/${dir}${best.relative_path}`
      thumbnailUrl.value = `/api/printer/proxy?url=${encodeURIComponent(thumbUrl)}`
    } catch (e) {
      console.error('[Printer] thumbnail error', e)
      thumbnailUrl.value = ''
    }
  }

  // ── MQTT fallback ─────────────────────────────────────────────
  function _subscribeToMQTT() {
    mqtt.onTopic('Ender3V3/moonraker/status', (_, payload) => {
      try {
        const d = JSON.parse(payload) as { online?: boolean }
        data.value.moonrakerOnline = d.online ?? false
      } catch { /* ignore */ }
    })
  }

  // ── Commandes GCode ───────────────────────────────────────────
  function sendGCode(script: string) { return _send('printer.gcode.script', { script }) }

  function pause()  { sendGCode('PAUSE') }
  function resume() { sendGCode('RESUME') }
  function cancel() { sendGCode('CANCEL_PRINT') }
  function homeAll()              { sendGCode('G28') }
  function homeAxis(axis: string) { sendGCode(`G28 ${axis.toUpperCase()}`) }
  function emergencyStop()        { _send('printer.emergency_stop') }

  function moveAxis(axis: string, dist: number) {
    sendGCode(`G91\nG1 ${axis.toUpperCase()}${dist} F3000\nG90`)
  }

  function setExtruderTemp(t: number) { sendGCode(`M104 S${t}`) }
  function setBedTemp(t: number)      { sendGCode(`M140 S${t}`) }

  function setSpeedFactor(pct: number) {
    sendGCode(`M220 S${Math.round(Math.max(10, Math.min(300, pct)))}`)
  }
  function setExtrudeFactor(pct: number) {
    sendGCode(`M221 S${Math.round(Math.max(50, Math.min(200, pct)))}`)
  }

  function disconnect() {
    if (_reconnect) { clearTimeout(_reconnect); _reconnect = null }
    _ws?.close(); _ws = null
  }

  // ── Computed ──────────────────────────────────────────────────
  const isPrinting = computed(() => data.value.printState === 'printing')
  const isPaused   = computed(() => data.value.printState === 'paused')
  const timeRemFmt = computed(() => {
    const s = data.value.timeRemaining
    if (!s) return '—'
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60)
    return h > 0 ? `${h}h${String(m).padStart(2, '0')}` : `${m}min`
  })

  function _parseFilenameTime(filename: string): number | null {
    const m = filename.match(/_(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?\.gcode$/i)
    if (!m || (!m[1] && !m[2] && !m[3])) return null
    return (parseInt(m[1] || '0') * 3600) + (parseInt(m[2] || '0') * 60) + (parseInt(m[3] || '0'))
  }

  const estimatedEndHHMM = computed(() => {
    if (!isPrinting.value && !isPaused.value) return null
    const total = _parseFilenameTime(data.value.filename)
    if (!total) return null
    const remaining = Math.max(0, total - data.value.timeElapsed)
    const end = new Date(Date.now() + remaining * 1000)
    return `${String(end.getHours()).padStart(2, '0')}:${String(end.getMinutes()).padStart(2, '0')}`
  })

  return {
    data, thumbnailUrl, isPrinting, isPaused, timeRemFmt, estimatedEndHHMM,
    notification, clearNotification,
    connect, disconnect,
    pause, resume, cancel, homeAll, homeAxis, moveAxis,
    setExtruderTemp, setBedTemp, emergencyStop,
    setSpeedFactor, setExtrudeFactor,
    runGCode: sendGCode,
  }
})
