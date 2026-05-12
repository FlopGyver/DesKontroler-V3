// DesKontroler — YouTube content script
// Polls Express every 800ms: reports status + receives commands

const SERVER = 'http://192.168.1.44:8080'
const PLATFORM = 'youtube'

function getStatus() {
  const video = document.querySelector('video')
  const titleEl = document.querySelector('h1.ytd-watch-metadata yt-formatted-string')
                || document.querySelector('#title h1 yt-formatted-string')
  const channelEl = document.querySelector('ytd-channel-name a.yt-simple-endpoint')
                 || document.querySelector('#channel-name a')
  const likeBtn = document.querySelector('like-button-view-model button, #segmented-like-button button')
  return {
    isPlaying:   video ? !video.paused : false,
    title:       titleEl?.textContent?.trim() ?? document.title,
    channel:     channelEl?.textContent?.trim() ?? '',
    currentTime: video?.currentTime ?? 0,
    duration:    video?.duration ?? 0,
    volume:      video ? Math.round(video.volume * 100) : 100,
    muted:       video?.muted ?? false,
    liked:       likeBtn?.getAttribute('aria-pressed') === 'true',
    url:         window.location.href,
    pageType:    getYtPageType(),
    pageItems:   getYtPageItems(),
  }
}

function getYtPageType() {
  const p = window.location.pathname
  if (p === '/' || p === '/feed/trending') return 'home'
  if (p.startsWith('/watch'))   return 'watch'
  if (p.startsWith('/results')) return 'search'
  if (p.startsWith('/feed/subscriptions')) return 'subscriptions'
  return 'other'
}

function getYtPageItems() {
  const items = []
  const cards = document.querySelectorAll('ytd-rich-item-renderer, ytd-video-renderer, ytd-compact-video-renderer')
  for (const card of Array.from(cards).slice(0, 36)) {
    // Video ID — cherche tout lien watch?v= dans la card
    let videoId = ''
    for (const a of card.querySelectorAll('a[href]')) {
      const id = (a.getAttribute('href') ?? '').match(/[?&]v=([^&]+)/)?.[1]
      if (id) { videoId = id; break }
    }
    if (!videoId) continue

    const titleEl = card.querySelector('#video-title, yt-formatted-string#video-title, a#video-title, h3 a')
    const title = titleEl?.textContent?.trim() ?? ''
    if (!title) continue

    // Channel name — URL /@nom ou /channel/ est le signal le plus fiable
    let channel = ''
    const channelLink = card.querySelector('a[href^="/@"], a[href^="/channel/"], a[href^="/c/"]')
    if (channelLink) {
      channel = channelLink.textContent?.trim() ?? ''
    }
    if (!channel) {
      // Fallback : composant ytd-channel-name
      const el = card.querySelector('ytd-channel-name a, ytd-channel-name yt-formatted-string')
      channel = el?.textContent?.trim() ?? ''
    }

    const thumbEl = card.querySelector('ytd-thumbnail img, yt-img-shadow img, img#img')
    let thumbnail = thumbEl?.src || thumbEl?.getAttribute('data-src') || ''
    if (!thumbnail || thumbnail.startsWith('data:')) {
      thumbnail = `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`
    }

    items.push({ id: videoId, type: 'video', title, subtitle: channel, thumbnail })
  }
  return items
}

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
    case 'seekForward':
      if (video) video.currentTime = Math.min(video.duration, video.currentTime + 10)
      break
    case 'seekBack':
      if (video) video.currentTime = Math.max(0, video.currentTime - 10)
      break
    case 'nextVideo': {
      const nextBtn = document.querySelector('.ytp-next-button')
      if (nextBtn) nextBtn.click()
      break
    }
    case 'toggleLike': {
      const btn = document.querySelector('like-button-view-model button, #segmented-like-button button')
      if (btn) btn.click()
      break
    }
    case 'toggleFullscreen': {
      const fsBtn = document.querySelector('.ytp-fullscreen-button')
      if (fsBtn) fsBtn.click()
      break
    }
    case 'seek':
      if (video && payload != null) video.currentTime = Number(payload)
      break
    case 'setVolume':
      if (video && payload != null) video.volume = Math.max(0, Math.min(1, Number(payload) / 100))
      break
    case 'navigateTo':
      if (payload) window.location.href = payload
      break
    case 'openVideo':
      if (payload) window.location.href = `https://www.youtube.com/watch?v=${payload}`
      break
    case 'startCapture':
      chrome.runtime.sendMessage({ type: 'START_YT_CAPTURE' }, (resp) => {
        if (chrome.runtime.lastError || !resp) {
          console.error('[DK YT] Capture échouée:', chrome.runtime.lastError?.message)
          return
        }
        if (resp.error) { console.error('[DK YT] Capture erreur:', resp.error); return }
        // Relay via background pour éviter mixed content
        chrome.runtime.sendMessage({
          type: 'FETCH',
          url: `${SERVER}/api/media/capture/stream`,
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ streamId: resp.streamId }),
        })
      })
      break
  }
}

// Relay les fetch via le background SW pour éviter le Mixed Content (HTTPS → HTTP)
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

// Cleanup on navigation
window.addEventListener('beforeunload', () => { running = false })
