import { defineStore } from 'pinia'
import { ref } from 'vue'
import { useConfigStore } from './config'
import type { WeatherCurrent, WeatherHourly, WeatherDaily } from '@/types'

export const useWeatherStore = defineStore('weather', () => {
  const config = useConfigStore()

  const current = ref<WeatherCurrent>({
    city: '—', description: '—',
    temperature: 0, tempMin: 0, tempMax: 0, feelsLike: 0,
    humidity: 0, windSpeed: 0, windDegrees: 0, windGust: 0,
    pressure: 0, visibility: 0, cloudiness: 0,
    uvIndex: 0, dewPoint: 0, sunrise: 0, sunset: 0,
    iconCode: '01d', connected: false, lastUpdate: new Date(0),
  })

  const hourly  = ref<WeatherHourly[]>([])
  const daily   = ref<WeatherDaily[]>([])
  const loading = ref(false)
  const error   = ref<string | null>(null)

  let _timer: ReturnType<typeof setInterval> | null = null

  async function fetch() {
    loading.value = true
    error.value   = null
    try {
      const res = await window.fetch('/api/weather')
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      _applyData(data)
    } catch (e: unknown) {
      error.value = (e as Error).message
      console.error('[Weather]', e)
    } finally {
      loading.value = false
    }
  }

  function _applyData(data: {
    current: WeatherCurrent
    hourly: WeatherHourly[]
    daily: WeatherDaily[]
  }) {
    current.value = { ...data.current, connected: true, lastUpdate: new Date() }
    hourly.value  = data.hourly  ?? []
    daily.value   = data.daily   ?? []
  }

  function startPolling(intervalMin = 10) {
    fetch()
    _timer = setInterval(fetch, intervalMin * 60 * 1000)
  }

  function stopPolling() {
    if (_timer) { clearInterval(_timer); _timer = null }
  }

  // Helpers UI
  function getEmoji(iconCode: string): string {
    const map: Record<string, string> = {
      '01d': '☀️', '01n': '🌙',
      '02d': '⛅', '02n': '☁️',
      '03d': '☁️', '03n': '☁️',
      '04d': '☁️', '04n': '☁️',
      '09d': '🌧️', '09n': '🌧️',
      '10d': '🌦️', '10n': '🌧️',
      '11d': '⛈️', '11n': '⛈️',
      '13d': '🌨️', '13n': '🌨️',
      '50d': '🌫️', '50n': '🌫️',
    }
    return map[iconCode] ?? '☀️'
  }

  function getWindDirection(degrees: number): string {
    const dirs = ['N','NE','E','SE','S','SO','O','NO']
    return dirs[Math.round(degrees / 45) % 8]
  }

  return {
    current, hourly, daily, loading, error,
    fetch, startPolling, stopPolling,
    getEmoji, getWindDirection,
  }
})
