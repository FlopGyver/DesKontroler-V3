// DesKontroler — YouTube Music content script
// Polls Express every 800ms: reports status + receives commands

const SERVER   = 'http://192.168.1.44:8080'
const PLATFORM = 'ytm'

console.log('[DK-YTM] content script loaded')

// ═══════════════════════════════════════════════════════════════
// DOM NAVIGATION HELPERS
// YTM utilise ShadyDOM (polyfill Polymer) — shadowRoot est null.
// Les contenus sont dans le light DOM avec des hrefs relatifs.
// La sidebar utilise tp-yt-paper-item (pas des <a>).
// ═══════════════════════════════════════════════════════════════

// Cherche un <a> dans le light DOM (hrefs relatifs ou absolus)
function findLink(href) {
  const rel = href.startsWith('/') ? href.slice(1) : href

  let el = document.querySelector(`a[href="${href}"]`)
          || document.querySelector(`a[href="${rel}"]`)
  if (el) return el

  const browseId  = href.match(/browse\/([^?#\/]+)/)?.[1]
  const channelId = href.match(/channel\/([^?#\/]+)/)?.[1]
  const listId    = href.match(/[?&]list=([^&#]+)/)?.[1]
  const videoId   = href.match(/[?&]v=([^&#]+)/)?.[1]

  if (browseId) {
    el = document.querySelector(`a[href*="browse/${browseId}"]`)
    if (el) return el
    el = document.querySelector(`a[href*="channel/${browseId}"]`)
    if (el) return el
  }
  if (channelId) {
    el = document.querySelector(`a[href*="channel/${channelId}"]`)
    if (el) return el
    el = document.querySelector(`a[href*="browse/${channelId}"]`)
    if (el) return el
  }
  if (listId)  { el = document.querySelector(`a[href*="list=${listId}"]`);  if (el) return el }
  if (videoId) { el = document.querySelector(`a[href*="v=${videoId}"]`);    if (el) return el }

  return null
}

// Cherche un guide-entry (sidebar) par son texte visible
function findGuideByText(text) {
  for (const el of document.querySelectorAll(
    'ytmusic-guide-entry-renderer, ytmusic-mini-guide-entry-renderer'
  )) {
    if ((el.textContent || '').trim().toLowerCase().includes(text.toLowerCase())) return el
  }
  return null
}

// Clique un guide-entry via son tp-yt-paper-item interne
function clickGuide(el) {
  const btn = el.querySelector('tp-yt-paper-item') || el
  btn.click()
}

// Cherche un chip par son texte visible
function findChipByText(text) {
  for (const el of document.querySelectorAll('ytmusic-chip-cloud-chip-renderer')) {
    if ((el.textContent || '').trim().toLowerCase().includes(text.toLowerCase())) return el
  }
  return null
}

// Clique le bouton "Tout afficher" / "See all" sur la page courante
function clickSeeAll() {
  const candidates = document.querySelectorAll(
    'a, button, tp-yt-paper-button, yt-button-renderer, ytmusic-button-renderer'
  )
  for (const el of candidates) {
    const t = (el.textContent || '').trim().toLowerCase()
    if (t === 'tout afficher' || t === 'see all' || t === 'afficher tout') {
      console.log('[DK] clicking See All:', el.tagName)
      el.click()
      return true
    }
  }
  console.log('[DK] See All button not found')
  return false
}

// Clique le bouton Play principal dans l'en-tête de page (album, playlist, artiste)
function clickMainPlayButton() {
  // Priorité : bouton dans le header de la page (évite de cliquer un bouton de piste)
  const headerBtn = document.querySelector(
    'ytmusic-responsive-header-renderer ytmusic-play-button-renderer, ' +
    'ytmusic-detail-header-renderer ytmusic-play-button-renderer, ' +
    'ytmusic-immersive-header-renderer ytmusic-play-button-renderer'
  )
  if (headerBtn) { headerBtn.click(); return true }
  // Fallback : premier ytmusic-play-button-renderer avec role="button"
  const btn = document.querySelector('ytmusic-play-button-renderer[role="button"]')
           || document.querySelector('ytmusic-play-button-renderer')
  if (btn) { btn.click(); return true }
  return false
}

// Navigation multi-étapes pour les sections sans lien direct
function multiStepNav(path) {
  if (path === '/' || path === '/index.html') {
    const el = findGuideByText('Accueil') || findGuideByText('Home')
    if (el) clickGuide(el)
    return
  }

  if (path.startsWith('/library')) {
    const el = findGuideByText('Bibliothèque') || findGuideByText('Library')
    if (!el) { console.log('[DK] guide Library not found'); return }
    console.log('[DK] clicking Library guide')
    clickGuide(el)
    const chipName = path.includes('playlists') ? 'Playlists'
                   : path.includes('podcasts')  ? 'Podcasts'
                   : path.includes('albums')    ? 'Albums'
                   : null
    if (!chipName) return
    function tryClickChip(attempt) {
      const chip = findChipByText(chipName)
      if (chip) { console.log('[DK] clicking chip:', chipName, 'attempt', attempt); chip.click(); return }
      console.log('[DK] chip not found:', chipName, 'attempt', attempt)
      if (attempt < 5) setTimeout(() => tryClickChip(attempt + 1), 600)
    }
    setTimeout(() => tryClickChip(1), 1200)
    return
  }

  if (path.startsWith('/explore') || path.startsWith('/new_releases')) {
    const el = findGuideByText('Explorer') || findGuideByText('Explore')
    if (!el) { console.log('[DK] guide Explore not found'); return }
    console.log('[DK] clicking Explore guide')
    clickGuide(el)
    if (path.startsWith('/new_releases')) {
      setTimeout(() => {
        const l = findLink(path) || findLink('new_releases/albums')
        if (l) l.click()
        else console.log('[DK] new_releases link not found')
      }, 900)
    }
  }
}

// Détecte si le chemin pointe vers une page artiste
function isArtistPath(path) {
  return path.includes('channel/') || /browse\/UC/.test(path)
}

// ═══════════════════════════════════════════════════════════════
// STATUS SCRAPING
// ═══════════════════════════════════════════════════════════════

function getStatus() {
  const video = document.querySelector('video')

  const titleEl  = document.querySelector('yt-formatted-string.title.ytmusic-player-bar')
  const artistEl = document.querySelector('yt-formatted-string.byline.ytmusic-player-bar')
                || document.querySelector('.byline.ytmusic-player-bar yt-formatted-string')

  let artwork = ''
  const artImgs = document.querySelectorAll('ytmusic-player-bar img, #song-image img')
  for (const img of artImgs) {
    if (img.src && img.naturalWidth > 0) {
      artwork = img.src.includes('lh3.googleusercontent')
        ? img.src.replace(/=w\d+-h\d+[^"]*$/, '=w500-h500-l90-rj')
        : img.src
      break
    }
  }

  const likeBtn = document.querySelector('ytmusic-like-button-renderer #button-shape-like button')
               || document.querySelector('ytmusic-like-button-renderer tp-yt-paper-icon-button[aria-label="Like"]')

  return {
    isPlaying:   video ? !video.paused : false,
    title:       titleEl?.textContent?.trim()  ?? '',
    artist:      artistEl?.textContent?.trim() ?? '',
    currentTime: video?.currentTime ?? 0,
    duration:    video?.duration    ?? 0,
    volume:      video ? Math.round(video.volume * 100) : 50,
    muted:       video?.muted ?? false,
    liked:       likeBtn?.getAttribute('aria-pressed') === 'true',
    artwork,
    url:         window.location.href,
    pageType:    getPageType(),
    pageItems:   getPageItems(),
  }
}

function getPageType() {
  const p = window.location.pathname
  if (p === '/' || p === '/index.html') return 'home'
  if (p.startsWith('/library/playlists')) return 'playlists'
  if (p.startsWith('/library/podcasts'))  return 'podcasts'
  if (p.startsWith('/library/albums'))    return 'albums'
  if (p.startsWith('/library'))           return 'library'
  if (p.startsWith('/new_releases'))      return 'new_releases'
  if (p.startsWith('/explore'))           return 'explore'
  return 'other'
}

// Cache des thumbnails pour éviter le flickering entre polls
const _thumbCache = new Map()

function getPageItems() {
  let cards

  if (getPageType() === 'home') {
    // Accueil : seulement le premier carousel ("Réécouter") pour éviter le bruit des autres sections
    const firstCarousel = document.querySelector('ytmusic-carousel')
    cards = firstCarousel
      ? Array.from(firstCarousel.querySelectorAll('ytmusic-two-row-item-renderer')).slice(0, 20)
      : []
  } else {
    // Autres pages : préférer les items en liste (pistes) quand ils existent
    const listCards = Array.from(document.querySelectorAll('ytmusic-responsive-list-item-renderer'))
    const gridCards = Array.from(document.querySelectorAll('ytmusic-two-row-item-renderer'))
    cards = listCards.length > 0 ? listCards.slice(0, 30) : gridCards.slice(0, 30)
  }

  const items = []
  const seenIds = new Set()

  for (const card of cards) {
    const isListItem = card.tagName === 'YTMUSIC-RESPONSIVE-LIST-ITEM-RENDERER'
    const titleEl = card.querySelector('.title, yt-formatted-string.title')
    const subEl   = card.querySelector(
      '.subtitle, yt-formatted-string.subtitle, .secondary-flex-columns yt-formatted-string'
    )
    const imgEl   = card.querySelector('img')
    const linkEl  = card.querySelector('a[href]')
    const href    = linkEl?.getAttribute('href') ?? card.getAttribute('href') ?? ''

    let id = '', type = 'item'

    if (href.includes('playlist?list=')) {
      id = href.match(/list=([^&]+)/)?.[1] ?? ''; type = 'playlist'
    } else if (href.includes('watch?v=')) {
      const vid = href.match(/[?&]v=([^&]+)/)?.[1] ?? ''
      const lid = href.match(/[?&]list=([^&]+)/)?.[1] ?? ''
      if (isListItem && vid) {
        // Un item en liste avec watch?v= est toujours une piste, jamais une playlist
        id = vid; type = 'track'
      } else if (lid) {
        id = lid; type = 'playlist'
      } else {
        id = vid; type = 'track'
      }
    } else if (href.includes('browse/')) {
      id = href.match(/browse\/([^?#]+)/)?.[1] ?? ''
      type = id.startsWith('UC') ? 'artist' : 'album'
    } else if (href.includes('channel/')) {
      id = href.match(/channel\/([^?#]+)/)?.[1] ?? ''
      type = 'artist'
    } else if (href.includes('podcast')) {
      id = href; type = 'podcast'
    }

    const title = titleEl?.textContent?.trim() ?? ''
    if (!title) continue

    // Exclure les entrées système de la bibliothèque YTM
    const titleLow = title.toLowerCase()
    if (titleLow.includes('nouvelle playlist') ||
        titleLow.includes('new playlist') ||
        titleLow.includes('musique j\'aime') ||
        titleLow.includes('liked music') ||
        titleLow.includes('your likes')) continue

    // Déduplication par id (les sections multiples peuvent dupliquer les mêmes items)
    if (id && seenIds.has(id)) continue
    if (id) seenIds.add(id)

    // Cache thumbnail : si le nouvel item n'a pas d'image, utilise le cache
    let thumbnail = imgEl?.src ?? ''
    if (thumbnail.includes('lh3.googleusercontent'))
      thumbnail = thumbnail.replace(/=w\d+-h\d+[^"]*$/, '=w200-h200-l90-rj')
    if (id) {
      if (thumbnail) _thumbCache.set(id, thumbnail)
      else if (_thumbCache.has(id)) thumbnail = _thumbCache.get(id)
    }

    items.push({ id, type, title, subtitle: subEl?.textContent?.trim() ?? '', thumbnail })
  }
  return items
}

// ═══════════════════════════════════════════════════════════════
// COMMANDES
// ═══════════════════════════════════════════════════════════════

function execCommand(action, payload) {
  const video = document.querySelector('video')

  switch (action) {

    // ── Contrôles lecture ───────────────────────────────────────
    case 'togglePlay': {
      const btn = document.querySelector('#play-pause-button.ytmusic-player-bar')
               || document.querySelector('tp-yt-paper-icon-button.play-pause-button')
      if (btn) btn.click()
      else if (video) video.paused ? video.play() : video.pause()
      break
    }
    case 'nextTrack': {
      const btn = document.querySelector('.next-button.ytmusic-player-bar')
               || document.querySelector('tp-yt-paper-icon-button[aria-label="Next"]')
      if (btn) btn.click()
      break
    }
    case 'previousTrack': {
      const btn = document.querySelector('.previous-button.ytmusic-player-bar')
               || document.querySelector('tp-yt-paper-icon-button[aria-label="Previous"]')
      if (btn) btn.click()
      break
    }
    case 'toggleMute':
      if (video) video.muted = !video.muted
      break
    case 'seek':
      if (video && payload != null) video.currentTime = Number(payload)
      break
    case 'setVolume':
      if (video && payload != null) video.volume = Math.max(0, Math.min(1, Number(payload) / 100))
      break
    case 'volumeUp':
      if (video) video.volume = Math.min(1, video.volume + 0.1)
      break
    case 'volumeDown':
      if (video) video.volume = Math.max(0, video.volume - 0.1)
      break
    case 'toggleLike': {
      const btn = document.querySelector('ytmusic-like-button-renderer #button-shape-like button')
               || document.querySelector('ytmusic-like-button-renderer tp-yt-paper-icon-button[aria-label="Like"]')
      if (btn) btn.click()
      break
    }

    // ── Navigation SPA ──────────────────────────────────────────
    case 'navigateTo': {
      if (!payload) break
      const link = findLink(payload)
      if (link) {
        link.click()
        // Pour les pages artiste, clic automatique sur "Tout afficher" après la nav
        if (isArtistPath(payload)) {
          setTimeout(clickSeeAll, 2000)
        }
        break
      }
      multiStepNav(payload)
      break
    }

    // ── Lecture directe (appui long) ────────────────────────────
    case 'playPlaylist': {
      if (!payload?.id) break
      const plId = payload.id
      // Cherche en priorité le lien vers la PAGE playlist (pas un lien watch?v=&list=)
      const plLink = document.querySelector(`a[href="playlist?list=${plId}"]`)
                  || document.querySelector(`a[href="/playlist?list=${plId}"]`)
                  || Array.from(document.querySelectorAll(`a[href*="list=${plId}"]`))
                     .find(a => { const h = a.getAttribute('href') || ''; return h.startsWith('playlist?') || h.startsWith('/playlist?') })
                  || document.querySelector(`a[href*="list=${plId}"]`)
      if (!plLink) { console.log('[DK] playPlaylist: not found', plId); break }
      plLink.click()
      function tryPlayPlaylist(attempt) {
        if (clickMainPlayButton()) { console.log('[DK] playPlaylist: play clicked attempt', attempt); return }
        if (attempt < 4) setTimeout(() => tryPlayPlaylist(attempt + 1), 1200)
        else console.log('[DK] playPlaylist: play button not found after retries')
      }
      setTimeout(() => tryPlayPlaylist(1), 2000)
      break
    }
    case 'playAlbum': {
      if (!payload) break
      const alLink = document.querySelector(`a[href="browse/${payload}"]`)
                  || document.querySelector(`a[href="/browse/${payload}"]`)
                  || document.querySelector(`a[href*="browse/${payload}"]`)
      if (!alLink) { console.log('[DK] playAlbum: not found', payload); break }
      alLink.click()
      function tryPlayAlbum(attempt) {
        if (clickMainPlayButton()) { console.log('[DK] playAlbum: play clicked attempt', attempt); return }
        if (attempt < 4) setTimeout(() => tryPlayAlbum(attempt + 1), 1200)
        else console.log('[DK] playAlbum: play button not found after retries')
      }
      setTimeout(() => tryPlayAlbum(1), 2000)
      break
    }
    case 'playArtist': {
      // payload = UCxxx — navigue vers page artiste, lance lecture aléatoire
      if (!payload) break
      const arLink = findLink('channel/' + payload) || findLink('browse/' + payload)
      if (!arLink) { console.log('[DK] playArtist: link not found', payload); break }
      arLink.click()
      function findShuffleBtn() {
        // Méthode 1 : aria-label contenant shuffle/aléatoire (sur n'importe quel élément)
        let btn = document.querySelector(
          '[aria-label*="aléatoire"], [aria-label*="Shuffle"], [aria-label*="shuffle"], ' +
          '[aria-label*="Lecture aléatoire"], [aria-label*="Random"]'
        )
        if (btn) return btn
        // Méthode 2 : 2ème bouton dans le header artiste (Play = 1er, Shuffle = 2ème)
        const headerBtns = document.querySelectorAll(
          'ytmusic-immersive-header-renderer ytmusic-play-button-renderer, ' +
          'ytmusic-responsive-header-renderer ytmusic-play-button-renderer, ' +
          'ytmusic-detail-header-renderer ytmusic-play-button-renderer'
        )
        if (headerBtns.length >= 2) return headerBtns[1]
        // Méthode 3 : texte visible ou attribut
        for (const el of document.querySelectorAll(
          'tp-yt-paper-button, button, ytmusic-button-renderer, yt-button-renderer, ytmusic-play-button-renderer'
        )) {
          const t = ((el.textContent || '') + (el.getAttribute('aria-label') || '')).toLowerCase()
          if (t.includes('aléatoire') || t.includes('shuffle') || t.includes('random')) return el
        }
        return null
      }
      function tryShuffleArtist(attempt) {
        const shuffleBtn = findShuffleBtn()
        if (shuffleBtn) {
          console.log('[DK] shuffle found attempt', attempt, ':', shuffleBtn.tagName, shuffleBtn.getAttribute('aria-label'))
          shuffleBtn.click(); return
        }
        if (attempt < 4) {
          console.log('[DK] playArtist: shuffle not found, retry', attempt)
          setTimeout(() => tryShuffleArtist(attempt + 1), 1200)
          return
        }
        console.log('[DK] playArtist: shuffle not found after retries, using main play button')
        clickMainPlayButton()
      }
      setTimeout(() => tryShuffleArtist(1), 2000)
      break
    }
    case 'playTrack': {
      if (!payload?.id) break
      const link = findLink('watch?v=' + payload.id)
      if (link) { link.click(); break }
      window.location.href = 'https://music.youtube.com/watch?v=' + payload.id
      break
    }
  }
}

// ═══════════════════════════════════════════════════════════════
// POLLING LOOP
// ═══════════════════════════════════════════════════════════════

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
    if (command) {
      console.log('[DK-YTM] command:', command, payload)
      execCommand(command, payload)
    }
  } catch (e) {
    console.warn('[DK-YTM] server unreachable:', e.message)
  }
  setTimeout(tick, 800)
}

tick()

window.addEventListener('beforeunload', () => { running = false })
