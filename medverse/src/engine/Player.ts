import * as THREE from 'three'
import { Avatar, damp } from './avatar'
import type { Input } from './Input'
import type { Physics } from './world/kit'

const v = new THREE.Vector3(), d = new THREE.Vector3(), w = new THREE.Vector3()
export class Player {
  pos = new THREE.Vector3(0, 0.06, 62); vel = new THREE.Vector3(); yaw = Math.PI; vy = 0; grounded = true; speed = 0; private accel = 0; private turn = 0; frozen = false; dist = 0; private smoothY = 0
  /** Scripted walk target, used by cut-scenes and by sitting or standing at a station. */
  auto: { to: THREE.Vector3; yaw?: number; done?: () => void; t: number } | null = null
  constructor(public av: Avatar, private ph: Physics) { av.setGround((x, z, y) => ph.ground(x, z, y)); this.sync() }
  teleport(x: number, y: number, z: number, yaw: number) { this.pos.set(x, y, z); this.yaw = yaw; this.vel.set(0, 0, 0); this.vy = 0; this.auto = null; this.smoothY = y; this.av.sit = 0; this.sync(); this.av.resetSprings() }
  /** Stick to a moving platform. */
  ride(y: number) { if (!this.grounded) return; this.pos.y = this.smoothY = y; this.sync() }
  private sync() { this.av.root.position.set(this.pos.x, this.smoothY || this.pos.y, this.pos.z); this.av.root.rotation.y = this.yaw }
  walkTo(x: number, z: number, yaw?: number) { return new Promise<void>((res) => { this.auto = { to: new THREE.Vector3(x, this.pos.y, z), yaw, done: res, t: 0 } }) }
  update(dt: number, input: Input, camYaw: number) {
    let [ix, iy, mag] = input.axis(); if (this.frozen) ix = iy = mag = 0; const sprint = input.keys.has('ShiftLeft') || input.keys.has('ShiftRight') || input.touchSprint, stroll = input.keys.has('KeyC') || input.keys.has('ControlLeft')
    let target = 0; d.set(0, 0, 0)
    if (this.auto) { const a = this.auto; a.t += dt; d.copy(a.to).sub(this.pos).setY(0); const l = d.length(); if (l > 0.08 && a.t < 6) { d.divideScalar(l); target = Math.min(1.7, 0.45 + l * 2.2) } else { d.set(0, 0, 0); const yw = a.yaw ?? this.yaw, e = Math.atan2(Math.sin(yw - this.yaw), Math.cos(yw - this.yaw)); this.yaw += e * (1 - Math.exp(-7 * dt)); if (Math.abs(e) < 0.04 || a.t > 8) { this.auto = null; a.done?.() } } }
    else if (mag > 0.04) { const s = Math.sin(camYaw), c = Math.cos(camYaw); d.set(-s * iy + c * ix, 0, -c * iy - s * ix).normalize(); target = (sprint ? 4.9 : stroll ? 1.35 : 2.05) * (sprint ? 1 : 0.35 + 0.65 * mag) }
    // heading follows the stick at a finite rate, speed has separate acceleration and braking
    const v0 = this.speed; if (target > 0) { const yw = Math.atan2(d.x, d.z), e = Math.atan2(Math.sin(yw - this.yaw), Math.cos(yw - this.yaw)), rate = 10.5 - Math.min(4.5, this.speed); const st = e * (1 - Math.exp(-rate * dt)); this.yaw += st; this.turn = damp(this.turn, st / Math.max(dt, 1e-3), 10, dt); target *= THREE.MathUtils.clamp(1.25 - Math.abs(e) * 0.42, 0.3, 1) } else this.turn = damp(this.turn, 0, 10, dt)
    this.speed = damp(this.speed, target, target > this.speed ? (this.grounded ? 5.2 : 1.5) : this.grounded ? 8.5 : 0.8, dt); if (this.speed < 0.02 && !target) this.speed = 0; this.accel = damp(this.accel, (this.speed - v0) / Math.max(dt, 1e-3), 12, dt)
    v.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); const px = this.pos.x, pz = this.pos.z; const n = Math.max(1, Math.ceil((this.speed * dt) / 0.12)); for (let i = 0; i < n; i++) { this.pos.addScaledVector(v, (this.speed * dt) / n); this.ph.resolve(this.pos, 0.27, 1.7) }
    const mv = Math.hypot(this.pos.x - px, this.pos.z - pz), want = this.speed * dt; if (want > 1e-4 && mv < want * 0.55) this.speed = damp(this.speed, Math.max(0.0, mv / Math.max(dt, 1e-3)), 9, dt); this.dist += mv
    if (input.jump && this.grounded && !this.frozen && !this.auto) { this.vy = 3.9; this.grounded = false } input.jump = false
    const g = this.ph.ground(this.pos.x, this.pos.z, this.pos.y); if (this.grounded) { if (g < this.pos.y - 0.45) { this.grounded = false } else this.pos.y = g } if (!this.grounded) { this.vy -= 11.5 * dt; this.pos.y += this.vy * dt; if (this.pos.y <= g && this.vy <= 0) { this.pos.y = g; this.vy = 0; this.grounded = true } }
    this.smoothY = this.grounded ? damp(this.smoothY, this.pos.y, 16, dt) : this.pos.y; if (Math.abs(this.smoothY - this.pos.y) > 0.6) this.smoothY = this.pos.y
    this.sync(); this.av.update(dt, { speed: this.speed, accel: this.accel, turn: this.turn, grounded: this.grounded, vy: this.vy }); void w
  }
}
/** Third-person rig: shoulder offset, critically damped follow, analytic collision against the level. */
export class CameraRig {
  yaw = 0; pitch = 0.10; private ty = 0; private tp = 0.10; dist = 3.2; private want = 3.2; private cur = 3.2; private pivot = new THREE.Vector3(); private fov = 50; private side = 0.42; idle = 0; baseFov = 50; shake = 0; private t = 0
  mode: 'play' | 'orbit' | 'fixed' = 'play'; orbit = { c: new THREE.Vector3(), r: 2, min: 0.5, max: 5 }
  private blend = 1; private fp = new THREE.Vector3(); private fq = new THREE.Quaternion(); private ff = 50; private bd = 1
  fixed = { p: new THREE.Vector3(), a: new THREE.Vector3(), fov: 40 }
  constructor(public cam: THREE.PerspectiveCamera, private ph: Physics) {}
  /** Remember the present view and ease from it into whatever mode comes next. */
  ease(d = 1.1) { this.fp.copy(this.cam.position); this.fq.copy(this.cam.quaternion); this.ff = this.cam.fov; this.blend = 0; this.bd = d }
  snap(p: THREE.Vector3, yaw: number) { this.yaw = this.ty = yaw; this.pitch = this.tp = 0.10; this.pivot.copy(p).y += 1.5; this.cur = 1.5; this.blend = 1 }
  setOrbit(c: THREE.Vector3, r: number, min: number, max: number, yaw: number, pitch: number) { this.ease(1.25); this.mode = 'orbit'; this.orbit.c.copy(c); this.orbit.r = this.want = r; this.orbit.min = min; this.orbit.max = max; this.yaw = this.ty = yaw; this.pitch = this.tp = pitch }
  setFixed(p: THREE.Vector3, a: THREE.Vector3, fov = 40, d = 1.1) { this.ease(this.cam.position.distanceTo(p) > 12 ? 0.01 : d); this.mode = 'fixed'; this.fixed.p.copy(p); this.fixed.a.copy(a); this.fixed.fov = fov }
  play(yaw?: number, d = 0.9) { if (this.mode === 'play') return; this.ease(d); this.mode = 'play'; if (yaw !== undefined) { this.yaw = this.ty = yaw; this.pitch = this.tp = 0.1 } }
  update(dt: number, inp: Input, target: THREE.Vector3, speed: number, moveYaw: number, indoor: number) {
    this.t += dt; const [dx, dy, wh] = inp.take(), c = this.cam, k = 0.0023 * inp.sens
    if (this.mode === 'orbit') {
      const o = this.orbit; this.ty -= dx * 0.0052; this.tp = THREE.MathUtils.clamp(this.tp + dy * 0.0045, -1.1, 1.3); o.r = THREE.MathUtils.clamp(o.r * (1 + wh * 0.10), o.min, o.max); this.want = damp(this.want, o.r, 9, dt); this.yaw = damp(this.yaw, this.ty, 12, dt); this.pitch = damp(this.pitch, this.tp, 12, dt)
      const cp = Math.cos(this.pitch); c.position.set(o.c.x + Math.sin(this.yaw) * cp * this.want, o.c.y + Math.sin(this.pitch) * this.want, o.c.z + Math.cos(this.yaw) * cp * this.want); c.lookAt(o.c); this.fov = damp(this.fov, 38, 6, dt)
    } else if (this.mode === 'fixed') { c.position.copy(this.fixed.p); c.position.x += Math.sin(this.t * 0.37) * 0.012; c.position.y += Math.sin(this.t * 0.53) * 0.010; c.lookAt(this.fixed.a); this.fov = damp(this.fov, this.fixed.fov, 5, dt) }
    else {
      this.ty -= dx * k; this.tp = THREE.MathUtils.clamp(this.tp + dy * k * (inp.invert ? -0.8 : 0.8), -0.75, 1.15); this.dist = THREE.MathUtils.clamp(this.dist * (1 + wh * 0.09), 1.5, 5.5); this.idle = Math.abs(dx) + Math.abs(dy) > 0.5 ? 0 : this.idle + dt
      if (this.idle > 1.4 && speed > 0.6 && inp.touch) { const back = moveYaw + Math.PI, e = Math.atan2(Math.sin(back - this.ty), Math.cos(back - this.ty)); if (Math.abs(e) < 2.4) this.ty += e * (1 - Math.exp(-0.9 * dt)) }
      this.yaw = damp(this.yaw, this.ty, 24, dt); this.pitch = damp(this.pitch, this.tp, 24, dt)
      const tgt = _a.copy(target); tgt.y += 1.48; this.pivot.x = damp(this.pivot.x, tgt.x, 16, dt); this.pivot.z = damp(this.pivot.z, tgt.z, 16, dt); this.pivot.y = damp(this.pivot.y, tgt.y, 9, dt); if (this.pivot.distanceToSquared(tgt) > 9) this.pivot.copy(tgt)
      const D = THREE.MathUtils.lerp(this.dist, Math.min(this.dist, 2.5), indoor), s = Math.sin(this.yaw), co = Math.cos(this.yaw), cp = Math.cos(this.pitch), sd = this.side; const pv = _b.copy(this.pivot); const right = _c.set(co, 0, -s); const sl = this.ph.sweep(pv, right, sd, 0.16); pv.addScaledVector(right, Math.max(0, Math.min(sd, sl) - 0.02))
      const dir = _d.set(s * cp, Math.sin(this.pitch), co * cp).normalize(), hit = Math.max(0.45, this.ph.sweep(pv, dir, D, 0.2)); this.cur = hit < this.cur ? damp(this.cur, hit, 28, dt) : damp(this.cur, hit, 4.5, dt); if (this.cur > hit) this.cur = Math.max(hit, this.cur * 0.8)
      c.position.copy(pv).addScaledVector(dir, this.cur); c.position.y = Math.max(target.y - 1.2, 0.16, c.position.y); const b = Math.min(1, speed / 5) * 0.012; c.position.y += Math.sin(this.t * 9.4) * b; c.lookAt(_a.copy(pv).addScaledVector(dir, -4)); this.fov = damp(this.fov, this.baseFov + THREE.MathUtils.smoothstep(speed, 2.6, 5) * 7, 4, dt)
    }
    if (this.blend < 1) { this.blend = Math.min(1, this.blend + dt / this.bd); const e = this.blend < 0.5 ? 4 * this.blend ** 3 : 1 - (-2 * this.blend + 2) ** 3 / 2; c.position.lerpVectors(this.fp, _a.copy(c.position), e); c.quaternion.slerpQuaternions(this.fq, _q.copy(c.quaternion), e); c.fov = THREE.MathUtils.lerp(this.ff, this.fov, e) } else c.fov = this.fov
    c.updateProjectionMatrix()
  }
  near() { return this.cur }
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion()
