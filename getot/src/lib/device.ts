// Getar, bunyi bip, wake lock, notifikasi lokal

export function vibrate(pattern: number | number[] = [200, 100, 200]) {
  try { navigator.vibrate?.(pattern) } catch { /* iOS Safari tidak mendukung vibrate */ }
}

let ctx: AudioContext | null = null
/** Panggil di dalam handler sentuhan supaya iOS mengizinkan audio. */
export function unlockAudio() {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!ctx) ctx = new AC()
    if (ctx.state === 'suspended') void ctx.resume()
  } catch { /* abaikan */ }
}
export function beep(times = 3, freq = 880) {
  try {
    unlockAudio(); if (!ctx) return
    for (let i = 0; i < times; i++) {
      const o = ctx.createOscillator(), g = ctx.createGain()
      const t = ctx.currentTime + i * 0.28
      o.frequency.value = freq; o.type = 'square'
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2)
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.22)
    }
  } catch { /* abaikan */ }
}

let lock: WakeLockSentinel | null = null
export async function keepAwake(on: boolean) {
  try {
    if (on && 'wakeLock' in navigator) { lock = await navigator.wakeLock.request('screen') }
    else if (!on && lock) { await lock.release(); lock = null }
  } catch { /* tidak didukung / ditolak */ }
}
export const wakeLockSupported = () => typeof navigator !== 'undefined' && 'wakeLock' in navigator

export const notifSupported = () => typeof window !== 'undefined' && 'Notification' in window
export const notifPermission = () => (notifSupported() ? Notification.permission : 'unsupported')
export async function askNotif(): Promise<NotificationPermission | 'unsupported'> {
  if (!notifSupported()) return 'unsupported'
  try { return await Notification.requestPermission() } catch { return 'denied' }
}
export async function notify(title: string, body: string, tag?: string) {
  if (!notifSupported() || Notification.permission !== 'granted') return
  try {
    const reg = await navigator.serviceWorker?.getRegistration()
    if (reg) await reg.showNotification(title, { body, tag, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png' })
    else new Notification(title, { body, tag })
  } catch { /* abaikan */ }
}
export const isStandalone = () =>
  typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true)
