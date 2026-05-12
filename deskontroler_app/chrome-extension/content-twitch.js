// DesKontroler — Twitch content script
// Polls l'Express server pour rapporter le statut et exécuter les commandes.
// La vidéo est jouée via un iframe Twitch natif côté dashboard (Twitch CDN).

const SERVER   = 'http://192.168.1.44:8080'
const PLATFORM = 'twitch'

// ── Status ────────────────────────────────────────────────
function getStatus() {
  const video    = document.querySelector('video')
  const channel  = window.location.pathname.replace('/', '').split('/')[0]
  const titleEl  = document.querySelector('[data-a-target="stream-title"]')
                || document.querySelector('.tw-title')
  const gameEl   = document.querySelector('[data-a-target="stream-game-link"]')
                || document.querySelector('a[data-test-selector="stream-game-link"]')
  const viewerEl = document.querySelector('[data-a-target="animated-channel-viewers-count"]')
                || document.querySelector('.tw-animated-number')
  return {
    isPlaying: video ? !video.paused : false,
    channel:   channel ?? '',
    title:     titleEl?.textContent?.trim()  ?? '',
    game:      gameEl?.textContent?.trim()   ?? '',
    viewers:   viewerEl?.textContent?.trim() ?? '',
    volume:    video ? Math.round(video.volume * 100) : 100,
    muted:     video?.muted ?? false,
    isLive:    !!document.querySelector('[data-a-target="live-badge"]'),
    pageItems: getTwitchPageItems(),
  }
}

function getTwitchPageItems() {
  const items = []
  // Sidebar : chaînes en live
  const sideCards = document.querySelectorAll('[data-a-target="side-nav-card"]')
  for (const card of Array.from(sideCards).slice(0, 20)) {
    const nameEl  = card.querySelector('p.CoreText, .tw-title')
    const gameEl  = card.querySelector('.side-nav-card__metadata p')
    const imgEl   = card.querySelector('img')
    const isLive  = !!card.querySelector('[data-a-target="side-nav-live-status"]')
    const href    = card.querySelector('a[href]')?.getAttribute('href') ?? ''
    const channel = href.replace('/', '')
    if (!channel) continue
    items.push({
      id: channel, type: 'channel',
      title: nameEl?.textContent?.trim() ?? channel,
      subtitle: (isLive ? '🔴 ' : '') + (gameEl?.textContent?.trim() ?? ''),
      thumbnail: imgEl?.src ?? '',
      isLive,
    })
  }
  return items
}

// ── Commands ──────────────────────────────────────────────
function execCommand(action, payload) {
  const video = document.querySelector('video')
  switch (action) {
    case 'togglePlay':
      if (video) video.paused ? video.play() : video.pause()
      break
    case 'toggleMute':
      if (video) video.muted = !video.muted
      break
    case 'volumeUp':
      if (video) video.volume = Math.min(1, video.volume + 0.1)
      break
    case 'volumeDown':
      if (video) video.volume = Math.max(0, video.volume - 0.1)
      break
    case 'setVolume':
      if (video && payload != null) video.volume = Math.max(0, Math.min(1, Number(payload) / 100))
      break
    case 'navigateTo':
      if (payload) window.location.href = 'https://www.twitch.tv' + payload
      break
    case 'openChannel':
      if (payload) window.location.href = `https://www.twitch.tv/${payload}`
      break
  }
}

// ── Relay HTTP fetch via background SW (Mixed Content fix) ───
function serverFetch(url, options = {}) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(
      { type: 'FETCH', url, method: options.method, headers: options.headers, body: options.body },
      (resp) => {
        if (chrome.runtime.lastError) { reject(new Error(chrome.runtime.lastError.message)); return }
        if (resp?.ok) resolve(resp.data)
        else reject(new Error(resp?.error ?? 'serverFetch failed'))
      }
    )
  })
}

// ── Tick polling ──────────────────────────────────────────
let running = true

async function tick() {
  if (!running) return
  try {
    const { command, payload } = await serverFetch(`${SERVER}/api/media/chrome/tick`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ platform: PLATFORM, status: getStatus() }),
    })
    if (command) execCommand(command, payload)
  } catch { /* server not running */ }
  setTimeout(tick, 800)
}

tick()

window.addEventListener('beforeunload', () => { running = false })
