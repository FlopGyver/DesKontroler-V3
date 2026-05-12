import { Router } from 'express'
import fs   from 'node:fs'
import path from 'node:path'

export const weatherRouter = Router()

const CONFIG_PATH = path.join(process.cwd(), 'config', 'config.json')

function getConfig() {
  try { return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8')) } catch { return {} }
}

// GET /api/weather — proxy OpenWeatherMap (clé côté serveur uniquement)
weatherRouter.get('/', async (_req, res) => {
  try {
    const cfg     = getConfig()
    const apiKey  = cfg.settings?.weather_api_key  ?? process.env.VITE_WEATHER_API_KEY
    const city    = cfg.settings?.weather_city     ?? process.env.VITE_WEATHER_CITY    ?? 'Paris'
    const country = cfg.settings?.weather_country  ?? process.env.VITE_WEATHER_COUNTRY ?? 'FR'
    const units   = cfg.settings?.weather_units    ?? 'metric'

    if (!apiKey) {
      res.status(503).json({ error: 'Clé API météo non configurée' })
      return
    }

    const base = 'https://api.openweathermap.org/data/2.5'
    const q    = encodeURIComponent(`${city},${country}`)
    const lang = 'fr'

    const [currentRes, forecastRes] = await Promise.all([
      fetch(`${base}/weather?q=${q}&appid=${apiKey}&units=${units}&lang=${lang}`),
      fetch(`${base}/forecast?q=${q}&appid=${apiKey}&units=${units}&lang=${lang}&cnt=40`),
    ])

    if (!currentRes.ok || !forecastRes.ok) throw new Error('OpenWeatherMap error')

    const raw      = await currentRes.json()
    const forecast = await forecastRes.json()

    // Transformer en format frontend
    const current = {
      city:        raw.name,
      description: raw.weather[0]?.description ?? '',
      temperature: Math.round(raw.main.temp),
      tempMin:     Math.round(raw.main.temp_min),
      tempMax:     Math.round(raw.main.temp_max),
      feelsLike:   Math.round(raw.main.feels_like),
      humidity:    raw.main.humidity,
      windSpeed:   Math.round(raw.wind?.speed  * 3.6), // m/s → km/h
      windDegrees: raw.wind?.deg    ?? 0,
      windGust:    Math.round((raw.wind?.gust ?? 0) * 3.6),
      pressure:    raw.main.pressure,
      visibility:  Math.round((raw.visibility ?? 0) / 1000), // m → km
      cloudiness:  raw.clouds?.all  ?? 0,
      uvIndex:     0,
      dewPoint:    0,
      sunrise:     raw.sys?.sunrise ?? 0,
      sunset:      raw.sys?.sunset  ?? 0,
      iconCode:    raw.weather[0]?.icon ?? '01d',
    }

    // Prévisions horaires (prochaines 24h)
    const hourly = forecast.list.slice(0, 8).map((item: any) => ({
      time:      new Date(item.dt * 1000).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
      iconCode:  item.weather[0]?.icon ?? '01d',
      temp:      Math.round(item.main.temp),
      rain:      Math.round((item.rain?.['3h'] ?? 0) * 10) / 10,
      humidity:  item.main.humidity,
      windSpeed: Math.round(item.wind?.speed * 3.6),
    }))

    // Prévisions journalières (7 jours)
    const dayMap = new Map<string, any>()
    forecast.list.forEach((item: any) => {
      const date = new Date(item.dt * 1000).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' })
      if (!dayMap.has(date)) {
        dayMap.set(date, { date, iconCode: item.weather[0]?.icon ?? '01d', temps: [], rain: 0, description: item.weather[0]?.description ?? '' })
      }
      const d = dayMap.get(date)!
      d.temps.push(item.main.temp)
      d.rain += item.rain?.['3h'] ?? 0
    })

    const daily = Array.from(dayMap.values()).slice(0, 7).map(d => ({
      date:        d.date,
      iconCode:    d.iconCode,
      min:         Math.round(Math.min(...d.temps)),
      max:         Math.round(Math.max(...d.temps)),
      rain:        Math.round(d.rain * 10) / 10,
      description: d.description,
    }))

    res.json({ current, hourly, daily })

  } catch (e) {
    console.error('[Weather]', e)
    res.status(500).json({ error: String(e) })
  }
})
