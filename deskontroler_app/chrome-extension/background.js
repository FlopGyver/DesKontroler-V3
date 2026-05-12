// DesKontroler — Background Service Worker (MV3)
// Gère la capture d'onglet YouTube via chrome.tabCapture.getMediaStreamId

let dashboardTabId = null

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {

  // ── Relay HTTP fetch (contourne le Mixed Content des pages HTTPS) ──
  if (msg.type === 'FETCH') {
    fetch(msg.url, {
      method:  msg.method  ?? 'GET',
      headers: msg.headers ?? { 'Content-Type': 'application/json' },
      body:    msg.body,
    })
      .then(r => r.json())
      .then(data => sendResponse({ ok: true, data }))
      .catch(e  => sendResponse({ ok: false, error: e.message }))
    return true // réponse asynchrone
  }

  // ── Ouvrir une URL dans un nouvel onglet ────────────────
  if (msg.type === 'OPEN_URL') {
    if (msg.url) chrome.tabs.create({ url: msg.url })
    sendResponse({ ok: true })
    return false
  }

  // ── Navigation SPA dans le monde JS principal (contourne le CSP) ──
  // Le content script l'utilise pour appeler Polymer navigate_() ou yt-navigate event
  if (msg.type === 'NAVIGATE_SPA') {
    const tabId = sender.tab?.id
    if (!tabId) { sendResponse({ ok: false }); return false }
    chrome.scripting.executeScript({
      target: { tabId },
      world: 'MAIN',
      func: (url) => {
        const app = document.querySelector('ytmusic-app')

        // Méthode 1 : navigate_() Polymer (accès direct au routeur interne)
        const fn = app?.navigate_ ?? app?.navigateTo_ ?? app?.router_?.navigate_
        if (typeof fn === 'function') {
          console.log('[DK] nav: polymer', url)
          fn.call(app, { url }); return
        }

        // Méthode 2 : yt-navigate event avec endpoint complet (bubbles + composed)
        const browseId = url.match(/\/browse\/([^?#]+)/)?.[1] ?? null
        const endpoint = {
          commandMetadata: { webCommandMetadata: { url, webPageType: 'WEB_PAGE_TYPE_BROWSE' } },
          ...(browseId ? { browseEndpoint: { browseId } } : {}),
        }
        const evt = new CustomEvent('yt-navigate', {
          bubbles: true, composed: true,
          detail: { endpoint },
        })
        console.log('[DK] nav: yt-navigate event', url)
        ;(app ?? document).dispatchEvent(evt)
      },
      args: [msg.url],
    }).catch(err => console.error('[DK BG] NAVIGATE_SPA:', err))
    sendResponse({ ok: true })
    return false
  }

  // ── Le dashboard enregistre son tab ID ──────────────────
  if (msg.type === 'REGISTER_DASHBOARD') {
    dashboardTabId = sender.tab?.id ?? null
    console.log('[DK BG] Dashboard tab registered:', dashboardTabId)
    sendResponse({ ok: true, tabId: dashboardTabId })
    return false
  }

  // ── Le content script YouTube demande la capture ────────
  if (msg.type === 'START_YT_CAPTURE') {
    const youtubeTabId = sender.tab?.id ?? null

    if (!youtubeTabId) {
      sendResponse({ error: 'No YouTube tab ID' })
      return false
    }
    if (!dashboardTabId) {
      sendResponse({ error: 'Dashboard non enregistré — recharge le dashboard' })
      return false
    }

    chrome.tabCapture.getMediaStreamId(
      { targetTabId: youtubeTabId, consumerTabId: dashboardTabId },
      (streamId) => {
        if (chrome.runtime.lastError) {
          console.error('[DK BG] tabCapture error:', chrome.runtime.lastError.message)
          sendResponse({ error: chrome.runtime.lastError.message })
        } else {
          console.log('[DK BG] Stream ID obtenu:', streamId?.slice(0, 20) + '…')
          sendResponse({ streamId })
        }
      }
    )
    return true // réponse asynchrone
  }
})

// Nettoyage si l'onglet dashboard est fermé
chrome.tabs.onRemoved.addListener((tabId) => {
  if (tabId === dashboardTabId) {
    dashboardTabId = null
    console.log('[DK BG] Dashboard tab fermé, reset')
  }
})
