/** Keyboard, mouse, pointer lock and touch, reduced to a few analogue values. */
export class Input {
  keys = new Set<string>(); dx = 0; dy = 0; wheel = 0; stick = { x: 0, y: 0 }; touchSprint = false; jump = false; locked = false; dragging = false; enabled = true; sens = 1; invert = false; touch = matchMedia('(pointer: coarse)').matches
  onKey: (code: string) => void = () => {}; onLock: (l: boolean) => void = () => {}
  private pid = new Map<number, [number, number]>()
  constructor(private el: HTMLElement) {
    addEventListener('keydown', (e) => { const t = e.target as HTMLElement; if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA') return; if (['Tab', 'Space', 'ArrowUp', 'ArrowDown'].includes(e.code) && this.enabled) e.preventDefault(); if (!e.repeat) { this.keys.add(e.code); this.onKey(e.code); if (e.code === 'Space') this.jump = true } })
    addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => this.clear())
    el.addEventListener('pointerdown', (e) => { el.setPointerCapture?.(e.pointerId); this.pid.set(e.pointerId, [e.clientX, e.clientY]); this.dragging = true; if (e.pointerType === 'mouse' && this.enabled && !this.locked) this.lock() })
    el.addEventListener('pointermove', (e) => { if (this.locked) return; const p = this.pid.get(e.pointerId); if (!p) return; if (this.pid.size === 2) { const o = [...this.pid.entries()].find(([i]) => i !== e.pointerId)![1], d0 = Math.hypot(p[0] - o[0], p[1] - o[1]), d1 = Math.hypot(e.clientX - o[0], e.clientY - o[1]); this.wheel += (d0 - d1) / 34; p[0] = e.clientX; p[1] = e.clientY; return } const k = e.pointerType === 'mouse' ? 1 : 1.9; this.dx += (e.clientX - p[0]) * k; this.dy += (e.clientY - p[1]) * k; p[0] = e.clientX; p[1] = e.clientY })
    const up = (e: PointerEvent) => { this.pid.delete(e.pointerId); this.dragging = this.pid.size > 0 }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up)
    document.addEventListener('mousemove', (e) => { if (!this.locked) return; this.dx += THREEclamp(e.movementX, 160); this.dy += THREEclamp(e.movementY, 160) })
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === el; this.onLock(this.locked) }); el.addEventListener('wheel', (e) => { this.wheel += Math.sign(e.deltaY); e.preventDefault() }, { passive: false }); el.addEventListener('contextmenu', (e) => e.preventDefault())
  }
  lock() { if (this.touch) return; try { const p = (this.el as any).requestPointerLock?.(); p?.catch?.(() => {}) } catch { /* unsupported */ } }
  unlock() { if (document.pointerLockElement) document.exitPointerLock() }
  clear() { this.keys.clear(); this.stick.x = this.stick.y = 0; this.touchSprint = false }
  axis() { const k = this.keys, a = (p: string, q: string) => (k.has(p) || k.has(q) ? 1 : 0); let x = a('KeyD', 'ArrowRight') - a('KeyA', 'ArrowLeft') + this.stick.x, y = a('KeyW', 'ArrowUp') - a('KeyS', 'ArrowDown') + this.stick.y; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l } return [x, y, Math.min(1, l)] as const }
  take() { const r = [this.dx, this.dy, this.wheel] as const; this.dx = this.dy = this.wheel = 0; return r }
}
const THREEclamp = (v: number, m: number) => Math.max(-m, Math.min(m, v))
