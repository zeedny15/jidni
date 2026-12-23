import { useEffect, useState } from 'react'
/** Facts about the physical screen that the layout depends on. */
export const installed = () => (navigator as any).standalone === true || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches
/** Which side of a phone held sideways carries the camera cut-out. 90 means the top of the phone points left. */
export function camSide(): 'l' | 'r' | null { const o = (window as any).orientation ?? screen.orientation?.angle; return o === 90 ? 'l' : o === -90 || o === 270 ? 'r' : null }
/** Height the system keeps for itself above the page. Icons saved from the first release leave a black strip there. */
export const strip = () => (innerWidth > innerHeight ? Math.max(0, Math.round(Math.min(screen.width, screen.height) - innerHeight)) : 0)
export const freshIcon = () => new URLSearchParams(location.search).has('app')
export const staleIcon = () => installed() && !freshIcon() && innerHeight <= 520 && strip() >= 36
export function useShort() { const q = '(max-height: 520px)', [s, set] = useState(() => matchMedia(q).matches); useEffect(() => { const m = matchMedia(q), f = () => set(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, []); return s }
