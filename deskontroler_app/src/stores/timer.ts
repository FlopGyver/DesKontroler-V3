import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { notify } from '@/utils/notify'

const KEY = 'desk-timer-v2'

export interface TimerItem {
  id:           number
  secondsLeft:  number
  totalSeconds: number
  running:      boolean
  done:         boolean
  endAt:        number   // epoch ms — base du décompte
}

export interface Lap {
  n:       number
  elapsed: number   // ms total au moment du tour
  split:   number   // ms depuis le tour précédent
}

export const useTimerStore = defineStore('timer', () => {

  // ── Timers ────────────────────────────────────────────────
  const timers      = ref<TimerItem[]>([])
  const nextId      = ref(1)
  const showModal   = ref(false)
  const modalId     = ref<number | null>(null)

  // ── Chronomètre ───────────────────────────────────────────
  const sw = ref({
    running:     false,
    startedAt:   0,        // epoch ms du dernier resume
    accumulated: 0,        // ms accumulées avant ce run
    laps:        [] as Lap[],
  })
  const swElapsed = ref(0) // ms — mis à jour par le tick

  // ── Tick global (100 ms) ──────────────────────────────────
  let _iv: ReturnType<typeof setInterval> | null = null

  function _ensureTick() {
    if (_iv) return
    _iv = setInterval(() => {
      const now = Date.now()

      for (const t of timers.value) {
        if (!t.running) continue
        const left = Math.ceil((t.endAt - now) / 1000)
        t.secondsLeft = Math.max(0, left)
        if (t.secondsLeft === 0) {
          t.running   = false
          t.done      = true
          showModal.value = true
          modalId.value   = t.id
          notify('⏰ Timer terminé !', t.totalSeconds >= 60 ? `${Math.round(t.totalSeconds / 60)} min écoulées` : undefined, `timer-${t.id}`)
        }
      }

      if (sw.value.running) {
        swElapsed.value = sw.value.accumulated + (now - sw.value.startedAt)
      }
    }, 500)
  }

  // ── Timers — actions ──────────────────────────────────────
  function addTimer(minutes: number) {
    if (timers.value.length >= 4) return
    const secs = minutes * 60
    timers.value.push({
      id:           nextId.value++,
      secondsLeft:  secs,
      totalSeconds: secs,
      running:      true,
      done:         false,
      endAt:        Date.now() + secs * 1000,
    })
    _ensureTick()
    _save()
  }

  function pauseTimer(id: number) {
    const t = timers.value.find(x => x.id === id)
    if (!t || !t.running) return
    t.running = false
    _save()
  }

  function resumeTimer(id: number) {
    const t = timers.value.find(x => x.id === id)
    if (!t || t.running || t.secondsLeft <= 0) return
    t.endAt   = Date.now() + t.secondsLeft * 1000
    t.running = true
    t.done    = false
    _ensureTick()
    _save()
  }

  function removeTimer(id: number) {
    timers.value = timers.value.filter(x => x.id !== id)
    if (modalId.value === id) { showModal.value = false; modalId.value = null }
    _save()
  }

  function extendTimer(id: number, minutes: number) {
    const t = timers.value.find(x => x.id === id)
    if (!t) return
    const add      = minutes * 60
    t.secondsLeft  += add
    t.totalSeconds += add
    if (t.running) t.endAt += add * 1000
    else           t.endAt  = Date.now() + t.secondsLeft * 1000
    t.done    = false
    t.running = true
    if (modalId.value === id) { showModal.value = false; modalId.value = null }
    _ensureTick()
    _save()
  }

  function dismissModal() {
    showModal.value = false
    modalId.value   = null
  }

  // ── Chronomètre — actions ─────────────────────────────────
  function swStart() {
    if (sw.value.running) return
    sw.value.startedAt = Date.now()
    sw.value.running   = true
    _ensureTick()
  }

  function swPause() {
    if (!sw.value.running) return
    sw.value.accumulated += Date.now() - sw.value.startedAt
    sw.value.running      = false
  }

  function swLap() {
    if (!sw.value.running) return
    const elapsed = sw.value.accumulated + (Date.now() - sw.value.startedAt)
    const prev    = sw.value.laps.length > 0
      ? sw.value.laps[sw.value.laps.length - 1].elapsed
      : 0
    sw.value.laps.push({ n: sw.value.laps.length + 1, elapsed, split: elapsed - prev })
  }

  function swReset() {
    sw.value.running     = false
    sw.value.startedAt   = 0
    sw.value.accumulated = 0
    sw.value.laps        = []
    swElapsed.value      = 0
  }

  // ── Persistence ───────────────────────────────────────────
  function _save() {
    localStorage.setItem(KEY, JSON.stringify({
      timers:  timers.value,
      nextId:  nextId.value,
      savedAt: Date.now(),
    }))
  }

  function init() {
    try {
      const raw = localStorage.getItem(KEY)
      if (!raw) return
      const s   = JSON.parse(raw)
      const now = Date.now()
      if (Array.isArray(s.timers) && s.timers.length) {
        timers.value = s.timers
          .map((t: TimerItem) => {
            if (t.running && t.endAt) {
              const left = Math.ceil((t.endAt - now) / 1000)
              if (left <= 0) return { ...t, running: false, done: true, secondsLeft: 0 }
              return { ...t, secondsLeft: left }
            }
            return t
          })
          .filter((t: TimerItem) => t.secondsLeft > 0 || t.done)
        nextId.value = s.nextId ?? timers.value.length + 1
        if (timers.value.some((t: TimerItem) => t.running)) _ensureTick()
      }
    } catch { /* ignore */ }
  }

  // ── Helpers ───────────────────────────────────────────────
  function clockOf(secs: number) {
    const h   = Math.floor(secs / 3600)
    const m   = Math.floor((secs % 3600) / 60)
    const sec = secs % 60
    const pad = (n: number) => String(n).padStart(2, '0')
    return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`
  }

  return {
    timers, showModal, modalId,
    sw, swElapsed,
    init,
    addTimer, pauseTimer, resumeTimer, removeTimer, extendTimer, dismissModal,
    swStart, swPause, swLap, swReset,
    clockOf,
  }
})
