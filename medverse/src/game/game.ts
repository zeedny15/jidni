import * as THREE from 'three'
import { Engine, type Interactable } from '../engine/Engine'
import { Birds, Life, Traffic, type Npc } from '../engine/Life'
import { Sound } from '../engine/Sound'
import { QUALITY, specOf, type Quality } from '../engine/Post'
import { Avatar, OUTFITS, type Outfit } from '../engine/avatar'
import { buildScreens, tickScreens } from '../engine/world/screens'
import { buildInteriors, type InteriorOut } from '../engine/world/Interiors'
import { FAC, HOS } from '../engine/world/Campus'
import { mat, imat } from '../engine/world/mats'
import { Geo } from '../engine/world/kit'
import { castRoles } from '../data/cast'
import { block, type BlockId } from '../data/blocks'
import { CARDS } from '../data/missions'
import type { Lab, Part } from '../lab/core'
import { makeLab } from '../lab'
import { persist, useGame, type PageId, type Panel } from './store'
import { camSide } from '../ui/screen'
import { check, current, flag, setProgressSound, takeCard, tick, seePart } from './progress'
const st = () => useGame.getState(), v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
export const ITEMS: Record<string, { p: [number, number, number]; name: string; note: string }> = { book: { p: [-81.6, 1.22, 4.6], name: 'Buku fisiologi milik Sinta', note: 'Ada catatan pinggir di hampir setiap halaman.' }, coffee: { p: [-37.5, 1.2, 50.5], name: 'Kopi panas untuk Ners Fajar', note: 'Kopi susu, tanpa gula.' }, steth: { p: [6.7, 0.62, 17.6], name: 'Stetoskop dr. Yudha', note: 'Ada inisial YM di tangkainya.' } }
const FLOOR = [HOS.y, HOS.y + HOS.h, HOS.y + HOS.h * 2]
export type Mark = { x: number; y: number; on: boolean; edge: boolean; ang: number; d: number; note: string }
class Game {
  E!: Engine; I!: InteriorOut; L!: Life; S = new Sound(); lab: Lab | null = null; labId: BlockId | null = null; private want: BlockId | null = null; private items = new Map<string, THREE.Object3D>(); private cards = new Map<string, THREE.Object3D>(); private booted = false
  mark: Mark = { x: 0, y: 0, on: false, edge: false, ang: 0, d: 0, note: '' }; pin: string | null = null; talk: Npc | null = null; seat: { x: number; z: number; yaw: number; bx: number; bz: number } | null = null; onLabels: (() => void) | null = null; onHud: (() => void) | null = null; private distT = 0; private posT = 0; private lastDist = 0; private shift = [0, 0]; private shiftNow = [0, 0]; dev = false
  async boot(canvas: HTMLCanvasElement) {
    if (this.booted) return; this.booted = true; const up = st().up, prog = (f: number, t: string) => up({ load: { f, t } })
    try {
      const q: Quality = this.pickQ(); const E = (this.E = new Engine(canvas)); E.renderer.localClippingEnabled = true; const wait = () => new Promise<void>((r) => setTimeout(r, 0)); await E.load(q, (f, t) => prog(f * 1.05, t)); prog(0.64, 'Menyalakan monitor rumah sakit'); await wait(); buildScreens(); prog(0.70, 'Membuka fakultas dan rumah sakit'); await wait(); this.I = buildInteriors(E); E.updaters.push({ update: tickScreens })
      const L = (this.L = new Life(E, this.I.doors)); for (const r of castRoles(E, this.I)) L.add(r); L.init(); const T = new Traffic(E, E.spec.cars); E.updaters.push(L, T, new Birds(E)); E.finish(q); L.max = E.spec.npc; E.res = st().set.res; E.onSize = () => this.margins(); this.margins(); addEventListener('orientationchange', () => setTimeout(() => this.margins(), 80)); T.honk = (p) => this.S.honk(p, E.cam)
      this.I.doors.onMove = (p, o) => this.S.door(p, E.cam, o); this.I.lift.onChime = (k) => { const d = E.player.pos.distanceTo(v3(this.I.lift.x, this.I.lift.y, this.I.lift.z)); if (d < 9) this.S.lift(k) }; setProgressSound((k) => this.S.ui(k))
      this.wire(); const s = st().save; this.outfit(s.outfit, true); this.acc(); E.player.teleport(...s.pos); prog(0.80, 'Memanggil warga kampus'); this.titleCam(); E.step(1 / 30); await L.warm(7); prog(0.86, 'Menyiapkan semua ruangan'); await wait(); if (!location.search.includes('lite')) await E.prime((f) => prog(0.86 + f * 0.11, 'Menyiapkan semua ruangan')); prog(0.97, 'Hampir siap'); E.setTod(st().set.tod, true); E.todAuto = false; await wait(); E.step(1 / 60); E.draw(1 / 60); await wait()
      let qn: Quality = q; if (!location.search.includes('test')) for (const next of ['medium', 'low'] as Quality[]) { if (await E.calibrate()) break; if (st().set.quality !== 'auto' || qn === 'low' || (next === 'medium' && qn === 'medium')) continue; qn = next; E.setQuality(qn); L.max = E.spec.npc; await wait() }
      this.autoQ = st().set.quality === 'auto' ? qn : null; E.onFrame = (dt) => this.frame(dt); this.applySet(); E.start(); up({ load: { f: 1, t: 'Siap' }, screen: 'title', quality: qn }); setTimeout(() => void Avatar.preload((t) => E.renderer.initTexture(t)), 1200)
    } catch (e) { console.error(e); up({ load: { f: 0, t: '', err: /webgl/i.test(String(e)) ? 'Browser ini tidak bisa membuka WebGL 2. Aktifkan akselerasi perangkat keras, atau coba Chrome, Edge, atau Safari terbaru.' : 'Aset game gagal dimuat. Periksa koneksi, lalu muat ulang halaman.' } }) }
  }
  private autoQ: Quality | null = null
  private pickQ(): Quality { const u = new URLSearchParams(location.search).get('q') as Quality | null; if (u && u in QUALITY) return u; const q = st().set.quality; return q === 'auto' ? this.autoQ ?? Engine.recommend() : q }
  applySet() {
    const s = st().set, E = this.E; Object.assign(this.S.vol, { master: s.master, music: s.music, sfx: s.sfx, amb: s.amb }); this.S.speech = s.voices; this.S.apply(); E.input.sens = s.sens; E.input.invert = s.invert; if (E.res !== s.res) { E.res = s.res; E.resize(); void E.calibrate() } this.margins(); E.todAuto = s.todAuto; if (!s.todAuto) E.setTod(s.tod); const q = this.pickQ(); if (q !== E.quality) { E.setQuality(q); this.L.max = specOf(q, E.input.touch).npc; void E.calibrate() } st().up({ quality: q })
  }
  outfit(o: Outfit, quiet = false) { this.E.player.av.setOutfit(o); if (!quiet) { st().mut((s) => { s.outfit = o }); this.acc() } }
  acc() { this.E.player.av.accessories = { ...st().save.acc }; this.E.player.av.setOutfit(st().save.outfit) }
  // ---- wiring the world
  private wire() {
    const E = this.E, add = (i: Interactable) => E.interact.push(i), I = this.I; E.on('prompt', (p) => st().up({ prompt: p })); E.on('lock', (l) => { st().up({ locked: l }); if (!l && st().screen === 'play' && !E.busy && !E.input.touch && !this.dev) this.open('settings') }); E.on('fps', (f) => st().up({ fps: f.fps, rw: f.w, rh: f.h })); E.on('tod', (t) => { if (Math.abs(st().tod - t) > 0.02) st().up({ tod: t }) }); E.on('step', (s) => this.S.foot(s.indoor, s.run)); E.on('key', (c) => this.key(c))
    E.on('zone', (z) => { st().up({ zone: z, banner: performance.now() }); if (z && st().screen === 'play' && !st().save.visited.includes(z.id)) { st().mut((s) => { s.visited.push(z.id); s.xp += 5 }); check() } })
    for (const n of this.L.all) { const r = n.r; if (r.talk) add({ id: 'npc:' + r.id, pos: n.pos, r: r.lie ? 2.3 : r.path ? 1.7 : 1.9, pri: r.pri ?? 0, label: r.talk.startsWith('case:') ? `Periksa ${r.name}` : `Bicara dengan ${r.name ?? 'mahasiswa'}`, on: () => n.active && !!n.av, run: () => this.talkTo(n) }) }
    for (const s of I.sims) add({ id: 'sim:' + s.id, pos: v3(...s.pos), r: 1.75, pri: 0.35, label: 'Buka ' + s.name, run: () => { E.player.av.gesture = 'examine'; this.panel({ k: 'sim', id: s.id }) } })
    for (const k in I.stages) { const g = I.stages[k as BlockId]; add({ id: 'lab:' + k, pos: g.stand, r: 2.4, pri: 0.1, label: 'Periksa model 3D ' + block(k as BlockId).name, on: () => this.labId === k && !!this.lab, run: () => this.panel({ k: 'lab', id: k as BlockId }) }) }
    const lf = I.lift; FLOOR.forEach((y, i) => add({ id: 'lift' + i, pos: v3(lf.x - 1.9, y, lf.z), r: 1.6, label: () => lf.busy ? 'Lift sedang bergerak' : 'Panggil lift', on: () => !lf.inside && lf.floor !== i && Math.abs(E.player.pos.y - y) < 1, run: () => { if (lf.call(i)) this.S.ui('tap') } })); const lp = v3(lf.x, 0, lf.z); add({ id: 'liftin', pos: lp, r: 2, pri: 2, label: 'Pilih lantai', on: () => { lp.y = lf.y; return lf.inside && !lf.busy }, run: () => this.panel({ k: 'lift' }) })
    // benches and cafe chairs
    const taken = new Set(this.L.all.filter((n) => n.r.sit).map((n) => `${n.r.pos[0].toFixed(1)},${n.r.pos[2].toFixed(1)}`)); const seat = (x: number, z: number, yaw: number, i: string) => { if (taken.has(`${x.toFixed(1)},${z.toFixed(1)}`)) return; add({ id: 'seat' + i, pos: v3(x + Math.sin(yaw) * 0.3, 0.06, z + Math.cos(yaw) * 0.3), r: 1.15, pri: -0.7, label: 'Duduk', on: () => !this.seat, run: () => this.sit(x, z, yaw) }) }; E.campus.spots.bench.forEach(([x, z, y], i) => { for (const s of [-0.42, 0.42]) seat(x + Math.cos(y) * s, z - Math.sin(y) * s, y, `b${i}${s}`) }); E.campus.spots.cafe.forEach(([x, z, y], i) => seat(x, z, y, 'c' + i))
    // errands and hidden cards
    const S = st().save; for (const k in ITEMS) { const o = this.prop(k), p = ITEMS[k].p; o.position.set(...p); E.scene.add(o); this.items.set(k, o); o.visible = !S.flags[k]; add({ id: 'item:' + k, pos: v3(p[0], p[1] - 0.8, p[2]), r: 1.8, pri: 0.5, label: 'Ambil ' + ITEMS[k].name.toLowerCase(), on: () => !st().save.flags[k], run: () => { flag(k); o.visible = false; st().toast('info', ITEMS[k].name, 'Tersimpan di tas (Tab)'); this.S.ui('ok') } }) }
    for (const c of CARDS) { const o = this.card(block(c.b).color); o.position.set(...c.p); E.scene.add(o); this.cards.set(c.id, o); add({ id: 'card:' + c.id, pos: v3(c.p[0], c.p[1] - 0.9, c.p[2]), r: 1.7, pri: 0.6, label: 'Ambil kartu pengetahuan', on: () => !st().save.cards.includes(c.id), run: () => { takeCard(c.id); o.visible = false; this.panel({ k: 'card', id: c.id }) } }) }
  }
  private prop(k: string) { const g = new Geo(); if (k === 'book') { g.rbox('gloss', 0, 0, 0, 0.19, 0.035, 0.26, 0.006, '#8f3b2e'); g.box('paint', 0.004, 0.006, 0, 0.184, 0.024, 0.25, '#f3ead8') } else if (k === 'coffee') { g.cyl('paint', 0, 0, 0, 0.04, 0.03, 0.12, '#f4ead9', 24); g.cyl('paint', 0, 0.035, 0, 0.0395, 0.035, 0.05, '#7a4a2a', 24); g.cyl('gloss', 0, 0.12, 0, 0.043, 0.043, 0.012, '#2b211a', 24) } else { g.tube('rubber', [[-0.09, 0.02, -0.12], [-0.05, 0.02, 0.0], [0, 0.02, 0.03], [0.05, 0.02, 0.0], [0.09, 0.02, -0.12]], 0.007, '#20242a'); g.tube('rubber', [[0, 0.02, 0.03], [0.03, 0.02, 0.13], [-0.05, 0.02, 0.2]], 0.007, '#20242a'); g.cyl('metal', -0.05, 0.005, 0.21, 0.03, 0.03, 0.02, '#fff', 24) } return g.build(mat, 'item', true) }
  private card(c: string) { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: '#fff4dc', emissive: c, emissiveIntensity: 1.1, roughness: 0.4 }), b = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.21, 0.006), m), e = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.225, 0.004), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc36b').multiplyScalar(2.2) })); g.add(b, e); void imat; return g }
  // ---- screens
  titleCam() { const E = this.E; this.view(this.side ? -0.09 : 0, 0); E.mode = 'menu'; E.player.teleport(-2, 0.06, 28, -0.75); if (this.E.W < this.E.H) E.rig.setFixed(v3(-4.45, 1.45, 30.8), v3(-1.95, 0.34, 28), 50, 0.01); else E.rig.setFixed(v3(-4.15, 1.5, 30.85), v3(-2.95, 1.28, 28), 34, 0.01); E.player.av.look = v3(-4.15, 1.55, 30.85) }
  title() { const E = this.E; if (st().screen === 'play') this.keep(); this.stand(true); st().up({ screen: 'title', page: null, panel: null }); E.busy = false; E.paused = false; this.titleCam(); E.input.unlock(); this.S.musicOn = 'menu' }
  async play(fresh: boolean) {
    const E = this.E; this.S.start(); this.S.ui('open'); st().up({ fade: true }); await new Promise((r) => setTimeout(r, 420)); if (fresh) { st().reset(); this.outfit('coat', true); this.acc(); for (const o of [...this.items.values(), ...this.cards.values()]) o.visible = true } const p = st().save.pos; E.player.av.look = null; E.player.teleport(...p); E.mode = 'play'; E.busy = false; E.rig.mode = 'play'; this.view(0, 0); E.rig.snap(E.player.pos, p[3] + Math.PI); st().up({ screen: 'play', page: null, panel: null }); st().mut((s) => { s.started = true }); this.S.musicOn = 'world'; this.lastDist = E.player.dist; await this.L.warm(6); setTimeout(() => st().up({ fade: false, banner: performance.now(), zone: E.zone }), 120); E.input.lock(); if (fresh) setTimeout(() => st().toast('quest', 'Chapter 1. First Day', 'Raka menunggu di jalan utama. Ikuti penanda emas.'), 1600)
  }
  private keep() { const P = this.E.player; if (this.E.mode !== 'play') return; const s = this.seat; st().mut((q) => { q.pos = s ? [s.bx, P.pos.y, s.bz, s.yaw] : [P.pos.x, P.pos.y, P.pos.z, P.yaw] }); persist() }
  open(p: PageId | null) { const E = this.E; if (p) { this.S.ui('open'); this.keep(); E.input.unlock(); E.input.clear(); if (st().screen === 'play') E.busy = true; st().up({ page: p }); if (p === 'character') this.wardrobe(true); else if (st().screen === 'play') setTimeout(() => { if (st().page && st().page !== 'character') E.paused = true }, 350) } else { E.paused = false; const was = st().page; st().up({ page: null }); if (was === 'character') this.wardrobe(false); if (st().screen === 'play' && !st().panel) { E.busy = false; E.input.lock() } } }
  private wardrobe(on: boolean) { const E = this.E; E.paused = false; if (on) { const P = E.player, c = v3(P.pos.x, P.pos.y + 0.98, P.pos.z); E.busy = st().screen === 'play'; E.rig.setOrbit(c, 3.0, 0.9, 4.2, P.yaw + 0.25, 0.05); this.view(this.beside(0.16), 0.22) } else { this.view(0, 0); if (st().screen === 'play') E.rig.play(E.player.yaw + Math.PI); else this.titleCam() } }
  /** Phone held sideways: panels sit beside the subject and nothing is drawn near the camera cut-out. */
  get side() { return this.E.W > this.E.H && this.E.H <= 520 }
  /** How far to slide the picture so the subject stands in the middle of the free space left of a side panel (same width as in ui/Full). */
  private beside(k: number, pw = 368) { if (!this.side) return k; const c = getComputedStyle(document.documentElement), W = this.E.W, px = Math.min(st().set.edge * 61, W * 0.215), right = this.E.input.touch ? px : 20, left = W - right - Math.min(pw, W * 0.44), cam = this.E.input.touch && c.getPropertyValue('--cl') !== '14px' ? 58 : 0; return 0.5 - (cam + left) / 2 / W }
  /** Handhelds report about 61 CSS pixels per physical centimetre; the player's margin is given in centimetres. */
  margins() {
    const E = this.E, on = this.side && E.input.touch, px = on ? Math.min(st().set.edge * 61, E.W * 0.215) : 0, R = document.documentElement.style, c = on ? camSide() : null; R.setProperty('--edge', px.toFixed(0) + 'px')
    // iOS reports the same inset on both sides; only the side with the camera has to stay empty
    for (const [k, free] of [['--cl', c === 'r'], ['--cr', c === 'l']] as const) if (free) R.setProperty(k, '14px'); else R.removeProperty(k)
  }
  /** Slide the picture so a side or bottom sheet does not cover the subject. Fractions of the viewport. */
  view(x: number, y: number) { this.shift = this.E.W < 640 ? [0, y || (x ? 0.2 : 0)] : [x, 0] }
  panel(p: Panel) {
    const E = this.E, was = st().panel; E.input.unlock(); E.input.clear(); E.busy = true; st().up({ panel: p, prompt: null }); E.paused = false; if (!was) this.S.ui('open')
    if (p.k === 'lab') this.enterLab(p.id); else if (p.k === 'case') { const n = this.L.by.get('pt-' + p.id); if (n) this.frameNpc(n, true) } else if (['sim', 'quiz', 'osce', 'soca'].includes(p.k)) setTimeout(() => { const k = st().panel?.k; if (k && k === p.k) E.paused = true }, 450)
  }
  close() {
    const E = this.E, p = st().panel; if (!p) return; this.S.hush(); this.S.ui('close'); E.paused = false; if (p.k === 'quiz' && p.back) { this.panel(p.back); return } if (this.talk) { this.talk.talkTo = this.talk.talking = false; this.talk.react = null; this.talk.mood = null; this.L.pin = null; this.talk = null } if (this.lab) { this.lab.sound = null; this.lab.setFocus(null); this.lab.iso = false; this.lab.ex = 0; this.lab.refresh() } E.player.av.gesture = 'none'; E.hero = true; E.player.av.look = null; E.player.av.talking = false
    st().up({ panel: null }); this.view(0, 0); E.busy = false; if (st().screen !== 'play') { this.titleCam(); return } E.rig.play(E.player.yaw + Math.PI); E.input.lock(); this.keep()
  }
  // ---- people
  talkTo(n: Npc) {
    const E = this.E, r = n.r; if (r.talk?.startsWith('case:')) { this.talk = n; n.talkTo = true; this.L.pin = n; this.met(n); this.panel({ k: 'case', id: r.talk.slice(5) }); return } this.talk = n; n.talkTo = true; this.L.pin = n; n.react = 'wave'; setTimeout(() => { if (n.react === 'wave') n.react = null }, 1100); this.met(n); this.panel({ k: 'dialog', npc: r.id }); this.frameNpc(n, false)
    const P = E.player; if (!this.seat) { const dx = n.pos.x - P.pos.x, dz = n.pos.z - P.pos.z; P.auto = { to: P.pos.clone(), yaw: Math.atan2(dx, dz), t: 0 } } P.av.look = n.av?.headPos(v3()) ?? null
  }
  private met(n: Npc) { if (!st().save.talked.includes(n.r.id)) st().mut((s) => { s.talked.push(n.r.id) }); tick('talk'); check() }
  private frameNpc(n: Npc, bed: boolean) {
    const E = this.E; if (n.av) { n.update(0.016, 2, E, 1); n.av.root.updateMatrixWorld(true) } else void n.load().then(() => { if (this.talk === n && st().panel) this.frameNpc(n, bed) }); const h = n.av ? n.av.headPos(v3()) : n.pos.clone().setY(n.pos.y + 1.6), P = E.player.pos, a0 = Math.atan2(P.x - h.x, P.z - h.z); let best = { d: 0, a: a0 }; const len = bed ? 1.75 : 1.5; for (const o of (bed ? [0.42, -0.42, 0.75, -0.75, 0.1, 1.2, -1.2, 1.9, -1.9] : [0.62, -0.62, 0.9, -0.9, 0.35, 1.2, -1.2, 1.9, -1.9])) { const a = a0 + o, dir = v3(Math.sin(a), bed ? 0.36 : 0.02, Math.cos(a)).normalize(), d = E.ph.sweep(h.clone().addScaledVector(dir, 0.3), dir, len, 0.15); if (d > best.d + 0.12) best = { d, a }; if (d > len - 0.05) break }
    const d = Math.max(0.75, best.d + 0.2), y = bed ? 0.36 : 0.02, c = h.clone().add(v3(Math.sin(best.a) * d, y * d, Math.cos(best.a) * d)); E.rig.setFixed(c, h.clone().add(v3(0, bed ? -0.12 : -0.13, 0)), bed ? 40 : 34, 0.9); this.view(this.side ? (bed ? this.beside(0) : 0.3) : bed ? 0.23 : 0, bed ? 0.24 : 0.12)
    // over-the-shoulder only when the shoulder stays clear of the face
    const u = h.clone().sub(c).normalize(), w = v3(P.x - c.x, 0, P.z - c.z), m = w.length(); E.hero = !bed && m > 0.7 && w.normalize().dot(v3(u.x, 0, u.z).normalize()) < 0.8
  }
  // ---- sitting
  sit(x: number, z: number, yaw: number) { const P = this.E.player; this.seat = { x, z, yaw, bx: P.pos.x, bz: P.pos.z }; P.pos.set(x, 0.06, z); P.yaw = yaw; P.speed = 0; P.av.sit = 1; st().up({ sitting: true }); this.S.ui('tap') }
  stand(quiet = false) { if (!this.seat) return; const P = this.E.player, s = this.seat; P.av.sit = 0; P.pos.set(s.bx, P.pos.y, s.bz); this.seat = null; st().up({ sitting: false }); if (!quiet) this.S.ui('tap') }
  // ---- laboratories: the nearest model is streamed in as the visitor walks up
  private stream() {
    const p = this.E.player.pos; let k: BlockId | null = null, bd = 17; if (Math.abs(p.y - FAC.y) < 2 && this.E.mode === 'play') for (const id in this.I.stages) { const c = this.I.stages[id as BlockId].c, d = Math.hypot(c.x - p.x, c.z - p.z); if (d < bd) { bd = d; k = id as BlockId } } if (k === this.want || st().panel?.k === 'lab') return; this.want = k; if (!k) { this.drop(); return }
    const id = k; makeLab(id).then((l) => { if (this.want !== id) { l.dispose(); return } this.drop(); this.lab = l; this.labId = id; l.g.position.copy(this.I.stages[id].c); l.refresh(); this.E.scene.add(l.g); l.tick(0.01); const q = st().panel; if (q?.k === 'lab' && q.id === id) this.enterLab(id) }).catch((e) => { console.error('lab', id, e); if (this.want === id) this.want = null })
  }
  private drop() { this.lab?.dispose(); this.lab = null; this.labId = null }
  private enterLab(id: BlockId) { const E = this.E, L = this.lab; if (!L || this.labId !== id) return; this.labView(); this.view(this.beside(0.15, 264), 0.2); L.sound = this.S; E.hero = false; if (!st().save.parts[id]) check() }
  labView() { const L = this.lab; if (!L || !this.labId) return; const k = Math.max(1, Math.min(1.75, 1.15 / Math.max(0.3, this.E.W / this.E.H))); this.E.rig.setOrbit(this.I.stages[this.labId].c, L.r * k, L.rMin, L.rMax * k, L.yaw, L.pitch) }
  focus(id: string | null) { const L = this.lab; if (!L) return; L.setFocus(id); if (id && this.labId) { seePart(this.labId, id); const p = L.parts.find((x) => x.id === id); if (p) { const a = L.anchor(p, v3()); this.E.rig.orbit.c.lerp(a, 0.65) } } else if (this.labId) this.E.rig.orbit.c.copy(this.I.stages[this.labId].c) }
  private ray = new THREE.Raycaster()
  pick(x: number, y: number): string | null { const L = this.lab; if (!L) return null; const n = new THREE.Vector2((x / this.E.W) * 2 - 1, -(y / this.E.H) * 2 + 1); this.E.cam.updateMatrixWorld(); this.ray.setFromCamera(n, this.E.cam); const h = this.ray.intersectObjects(L.parts.flatMap((p) => p.objs).filter((o) => o.visible), true); const s = h.find((q) => { const m = (q.object as THREE.Mesh).material as THREE.Material; return !(m.transparent && m.opacity < 0.35) }) ?? h[0]; return (s?.object.userData.part as string) ?? null }
  /** Screen positions for the labels of the open model. */
  spots(ps: Part[]) { const c = this.E.cam, v = v3(), W = this.E.W, H = this.E.H; return ps.map((p) => { this.lab!.anchor(p, v).project(c); return [(v.x + 1) * 0.5 * W, (1 - v.y) * 0.5 * H, v.z] as const }) }
  // ---- keys
  private key(c: string) {
    const s = st(), E = this.E; if (s.screen !== 'play') return; const pg: Record<string, PageId> = { Tab: 'inventory', KeyI: 'inventory', KeyM: 'map', KeyJ: 'missions', Escape: 'settings' }
    if (s.panel) { if (c === 'Escape' && s.panel.k !== 'case' && s.panel.k !== 'osce' && s.panel.k !== 'soca') this.close(); return } if (s.page) { if (c === 'Escape' || pg[c] === s.page) this.open(null); return }
    if (this.seat && ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'Space', 'KeyE'].includes(c)) { if (c !== 'KeyE' || !E.near) { this.stand(); return } } if (pg[c]) { this.open(pg[c]); return } if (c === 'KeyP') this.photo(); if (c === 'KeyT') this.phone(); if (c === 'KeyG') { E.player.av.gesture = 'wave'; setTimeout(() => { if (E.player.av.gesture === 'wave') E.player.av.gesture = 'none' }, 1700); for (const n of this.L.near()) if (!n.r.lie && n.pos.distanceTo(E.player.pos) < 6) { n.react = 'wave'; setTimeout(() => { if (n.react === 'wave') n.react = null }, 1500 + Math.random() * 500) } }
  }
  act() { if (this.E.canAct()) this.E.act(); else if (this.seat) this.stand() }
  phone() { const a = this.E.player.av; a.gesture = a.gesture === 'phone' ? 'none' : 'phone' }
  photo() { const E = this.E; this.panel({ k: 'photo' }); const c = E.player.pos.clone(); c.y += 1.35; E.rig.setOrbit(c, 2.6, 0.7, 7, E.rig.yaw, E.rig.pitch) }
  shoot() { const E = this.E; E.draw(1 / 60); return new Promise<Blob | null>((r) => E.canvas.toBlob((b) => { flag('photo'); r(b) }, 'image/jpeg', 0.94)) }
  // ---- compass
  where(to: string | undefined): { p: THREE.Vector3; name: string } | null {
    if (!to) return null; const [k, id] = to.split(':'); if (k === 'npc') { const n = this.L.by.get(id); return n ? { p: n.pos.clone().setY(n.pos.y + 1.95), name: n.r.name ?? '' } : null } if (k === 'sim') { const s = this.I.sims.find((x) => x.id === id); return s ? { p: v3(s.pos[0], s.pos[1] + 1.7, s.pos[2]), name: s.name } : null } if (k === 'lab') { const s = this.I.stages[id as BlockId]; return s ? { p: s.c.clone().setY(s.c.y + 1.2), name: block(id as BlockId).name + ' Lab' } : null } if (k === 'zone') { const z = this.E.zones.find((q) => q.id === id); return z ? { p: v3((z.x0 + z.x1) / 2, z.y0 + 1.8, (z.z0 + z.z1) / 2), name: z.name } : null }
    if (k === 'item') { const s = st().save; if (!s.flags[id]) return { p: v3(...ITEMS[id].p).add(v3(0, 0.4, 0)), name: ITEMS[id].name }; const to2 = { book: 'sinta', coffee: 'edN', steth: 'edDoc' }[id]; return to2 ? this.where('npc:' + to2) : null } return null
  }
  private aim(dt: number) {
    const m = this.mark, E = this.E, s = st(); m.on = false; if (s.screen !== 'play' || s.panel || s.page) return; const c = current(s.save, this.pin), w = c && this.where(c.o.to); if (!w) return; const P = E.player.pos; let t = w.p; m.note = ''; const inH = (q: THREE.Vector3) => q.x > HOS.x0 && q.x < HOS.x1 && q.z > HOS.z0 && q.z < HOS.z1, fl = (y: number) => Math.max(0, Math.min(2, Math.round((y - HOS.y - 0.4) / HOS.h)))
    if (inH(t)) { const f = fl(t.y - 1.4), g = inH(P) ? fl(P.y) : 0; if (f !== g || !inH(P)) { if (inH(P)) { t = v3(this.I.lift.x - 1, FLOOR[g] + 1.9, this.I.lift.z); m.note = `Lantai ${f + 1}` } else if (f > 0) m.note = `Lantai ${f + 1}` } }
    m.d = Math.hypot(t.x - P.x, t.z - P.z); if (m.d < 2.2 && !m.note) return; const v = t.clone().project(E.cam), W = this.E.W, H = this.E.H, back = v.z > 1; let x = (v.x + 1) * 0.5, y = (1 - v.y) * 0.5; if (back) { x = 1 - x; y = 1.2 } const side = this.side && E.input.touch, mx = side ? Math.max(0.235, (st().set.edge * 61 + 20) / W) : 46 / W, my = side ? 0.34 : 0.14, By = side ? 0.7 : 0.8; m.edge = back || x < mx || x > 1 - mx || y < my || y > By; m.ang = Math.atan2(y - 0.5, x - 0.5); m.x = Math.min(1 - mx, Math.max(mx, x)) * W; m.y = Math.min(By, Math.max(my, y)) * H; m.on = true; void dt
  }
  private frame(dt: number) {
    const E = this.E, s = st(), P = E.player, W = this.E.W, H = this.E.H; const k = 1 - Math.exp(-5 * dt); this.shiftNow[0] += (this.shift[0] - this.shiftNow[0]) * k; this.shiftNow[1] += (this.shift[1] - this.shiftNow[1]) * k; if (Math.abs(this.shiftNow[0]) + Math.abs(this.shiftNow[1]) > 0.002) E.cam.setViewOffset(W, H, this.shiftNow[0] * W, this.shiftNow[1] * H, W, H); else if (E.cam.view?.enabled) E.cam.clearViewOffset()
    if ((this.distT -= dt) < 0) { this.distT = 0.4; this.stream() } if (this.lab && (this.labId && E.zone?.id === 'lab-' + this.labId || s.panel?.k === 'lab')) this.lab.tick(dt)
    if (this.seat) { P.pos.set(this.seat.x, 0.06, this.seat.z); P.yaw = this.seat.yaw; P.speed = 0; if (Math.hypot(...E.input.axis().slice(0, 2) as [number, number]) > 0.4) this.stand() }
    const t = E.time; for (const [id, o] of this.items) if (o.visible) { o.rotation.y = t * 0.8; o.position.y = ITEMS[id].p[1] + Math.sin(t * 2) * 0.02 } for (const [id, o] of this.cards) { if (s.save.cards.includes(id)) { o.visible = false; continue } o.visible = o.position.distanceToSquared(P.pos) < 900; o.rotation.y = t * 1.1 + o.position.x }
    if (this.talk) { P.av.look = this.talk.av?.headPos(_h) ?? null } if (E.mode === 'play' && (this.posT += dt) > 6) { this.posT = 0; const d = P.dist - this.lastDist; this.lastDist = P.dist; if (d > 1) { st().mut((q) => { q.dist += d; q.time += 6 }); tick('walk', Math.round(d)) } if (!E.busy) this.keep(); check() }
    const z = E.zone?.id ?? '', beat = ['icu', 'ed', 'cardiology'].includes(z) && !s.panel; this.S.update(dt, { indoor: E.indoor, night: E.atm.night, beat });
    this.aim(dt); this.onHud?.(); this.onLabels?.()
  }
  /** Closest clear standing place around a point. */
  private spot(p: THREE.Vector3, r0 = 1.25): [number, number, number, number] { const E = this.E; for (const r of [r0, r0 + 0.35, r0 + 0.7, r0 + 1.1]) for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r, t = v3(x, this.floorAt(p.y), z), q = t.clone(); E.ph.resolve(q, 0.3, 1.7); if (Math.hypot(q.x - t.x, q.z - t.z) > 0.01) continue; const h = v3(x, t.y + 1.45, z), d = p.clone().setY(t.y + 1.45).sub(h), l = d.length(); if (E.ph.sweep(h, d.normalize(), l * 0.8, 0.05) < l * 0.78) continue; return [x, t.y, z, Math.atan2(p.x - x, p.z - z)] } return [p.x, this.floorAt(p.y), p.z + r0, Math.PI] }
  private floorAt(y: number) { return y > HOS.y + HOS.h * 2 - 0.5 ? FLOOR[2] : y > HOS.y + HOS.h - 0.5 ? FLOOR[1] : y }
  /** Leave whatever is open and put the player somewhere else, with a short fade. */
  async travel(to: [number, number, number, number], then?: () => void) {
    const E = this.E, title = st().screen === 'title'; this.stand(true); E.paused = false; if (title) { st().up({ page: null, panel: null }); st().mut((s) => { s.pos = to; s.started = true }); await this.play(false) } else { st().up({ fade: true, page: null }); if (st().panel) this.close(); await new Promise((r) => setTimeout(r, 380)); this.view(0, 0); E.player.teleport(...to); E.rig.mode = 'play'; E.rig.snap(E.player.pos, to[3] + Math.PI); E.busy = false; this.lastDist = E.player.dist; await this.L.warm(6); this.keep(); st().up({ fade: false }); E.input.lock() }
    if (then) setTimeout(then, 700)
  }
  visitLab(b: BlockId) { const g = this.I.stages[b]; return this.travel([g.stand.x, FAC.y, g.stand.z, Math.atan2(g.c.x - g.stand.x, g.c.z - g.stand.z)]) }
  goCase(id: string) { const n = this.L.by.get('pt-' + id); if (!n) return; return this.travel(this.spot(n.pos.clone().setY(this.floorAt(n.pos.y)), 1.45), () => this.talkTo(n)) }
  goNpc(id: string) { const n = this.L.by.get(id); if (n) return this.travel(this.spot(n.pos)) }
  lift(f: number) { this.close(); setTimeout(() => this.I.lift.call(f), 250) }
}
const _h = new THREE.Vector3()
export const OUTFIT_LIST = Object.entries(OUTFITS) as [Outfit, (typeof OUTFITS)[Outfit]][]
export const G = new Game()
