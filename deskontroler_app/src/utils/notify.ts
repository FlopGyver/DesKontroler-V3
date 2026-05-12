const ICON = '/favicon.ico'

export async function requestPermission(): Promise<boolean> {
  if (!('Notification' in window)) return false
  if (Notification.permission === 'granted') return true
  if (Notification.permission === 'denied') return false
  const result = await Notification.requestPermission()
  return result === 'granted'
}

export function granted() {
  return 'Notification' in window && Notification.permission === 'granted'
}

export function notify(title: string, body?: string, tag?: string) {
  if (!granted()) return
  new Notification(title, { body, icon: ICON, tag, silent: false })
}
