// DesKontroler — Dashboard content script
// S'injecte dans le dashboard pour :
// 1. Enregistrer ce tab comme "dashboard consommateur" (tabCapture)
// 2. Poller les URLs à ouvrir et les relayer au background via chrome.tabs

const SERVER = 'http://192.168.1.44:8080'

chrome.runtime.sendMessage({ type: 'REGISTER_DASHBOARD' }, (resp) => {
  if (chrome.runtime.lastError) return
  console.log('[DK] Dashboard tab enregistré, tabId:', resp?.tabId)
})

async function pollOpenUrl() {
  try {
    // Relay via background SW pour éviter le Mixed Content (dashboard servi en HTTP)
    chrome.runtime.sendMessage(
      { type: 'FETCH', url: `${SERVER}/api/open-url/pending` },
      (resp) => {
        if (chrome.runtime.lastError || !resp?.ok) return
        for (const url of (resp.data?.urls ?? [])) {
          chrome.runtime.sendMessage({ type: 'OPEN_URL', url })
        }
      }
    )
  } catch { /* contexte invalide */ }
  setTimeout(pollOpenUrl, 1000)
}

pollOpenUrl()
