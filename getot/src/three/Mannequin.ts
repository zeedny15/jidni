import * as THREE from 'three'
import type { MuscleId } from '../data/program'
import type { MoveAnim, Pose, V3 } from './poses'

// Manekin anatomi prosedural: kerangka sendi hierarkis + otot berbentuk elipsoid
// yang bisa dinyalakan merah satu per satu. Semua geometri/material dibuang di dispose().

const LT = 0.44, LS = 0.43, LU = 0.29, LF = 0.26
const DOWN = new THREE.Vector3(0, -1, 0)
const FWD = new THREE.Vector3(0, 0, 1)
const v3 = (a: V3) => new THREE.Vector3(...a).normalize()
const qFrom = (rest: THREE.Vector3, dir: V3) => new THREE.Quaternion().setFromUnitVectors(rest, v3(dir))

const SLIM: Partial<Record<MuscleId, V3>> = {
  chest: [0.9, 0.85, 0.55], abs: [0.85, 0.95, 0.55], obliques: [0.6, 0.9, 0.7],
  frontDelt: [0.8, 0.9, 0.7], sideDelt: [0.7, 0.9, 0.8], rearDelt: [0.8, 0.9, 0.7],
  biceps: [0.82, 0.92, 0.75], triceps: [0.82, 0.92, 0.75], forearm: [0.85, 0.95, 0.85],
  traps: [0.8, 0.7, 0.7], lats: [0.6, 0.9, 0.7], upperBack: [0.85, 0.85, 0.6], lowerBack: [0.8, 0.9, 0.6]
}

interface Side { shoulder: THREE.Group; upper: THREE.Group; fore: THREE.Group; hand: THREE.Group; hip: THREE.Group; thigh: THREE.Group; shin: THREE.Group; foot: THREE.Group }

export class Mannequin {
  readonly root = new THREE.Group()
  readonly spine = new THREE.Group()
  readonly chest = new THREE.Group()
  private L: Side
  private R: Side
  private geos: THREE.BufferGeometry[] = []
  private mats: THREE.Material[] = []
  private muscles: THREE.Mesh[] = []
  private bodyMeshes: THREE.Mesh[] = []
  readonly matBase: THREE.MeshStandardMaterial
  readonly matMuscle: THREE.MeshStandardMaterial
  readonly matHot: THREE.MeshStandardMaterial
  readonly matMetal: THREE.MeshStandardMaterial
  readonly matProp: THREE.MeshStandardMaterial
  private sphere: THREE.SphereGeometry
  private box = new THREE.Box3()
  extras = new THREE.Group()

  readonly avatar: boolean
  private matPants: THREE.MeshStandardMaterial | null = null
  private head!: THREE.Mesh

  constructor(opts: { avatar?: boolean } = {}) {
    this.avatar = opts.avatar ?? true
    // mode avatar: kulit sawo matang + celana panjang hitam (dari video pengguna)
    this.matBase = this.mat(this.avatar
      ? new THREE.MeshStandardMaterial({ color: 0xa66e52, roughness: 0.6, metalness: 0 })
      : new THREE.MeshStandardMaterial({ color: 0x2b2b2b, roughness: 0.5, metalness: 0.1 }))
    this.matMuscle = this.avatar ? this.matBase : this.mat(new THREE.MeshStandardMaterial({ color: 0x4a4a4a, roughness: 0.42, metalness: 0.08 }))
    if (this.avatar) this.matPants = this.mat(new THREE.MeshStandardMaterial({ color: 0x121212, roughness: 0.88 }))
    this.matHot = this.mat(new THREE.MeshStandardMaterial({ color: 0xe10600, emissive: 0xe10600, emissiveIntensity: 0.55, roughness: 0.35 }))
    this.matMetal = this.mat(new THREE.MeshStandardMaterial({ color: 0x8a8a8a, roughness: 0.3, metalness: 0.85 }))
    this.matProp = this.mat(new THREE.MeshStandardMaterial({ color: 0x161616, roughness: 0.8 }))
    this.sphere = this.geo(new THREE.SphereGeometry(1, 20, 14))

    const r = this.root
    // panggul
    this.pants(this.ell(r, [0, -0.02, 0], [0.16, 0.11, 0.11]))
    this.pants(this.muscle(r, 'glutes', [0.07, -0.07, -0.08], [0.075, 0.08, 0.055]))
    this.pants(this.muscle(r, 'glutes', [-0.07, -0.07, -0.08], [0.075, 0.08, 0.055]))
    // perut
    this.spine.position.set(0, 0.06, 0); r.add(this.spine)
    this.cap(this.spine, 0.12, 0.12, [0, 0.1, 0], this.avatar ? [0.98, 1, 0.68] : [1.05, 1, 0.75])
    this.muscle(this.spine, 'abs', [0, 0.1, 0.075], [0.06, 0.11, 0.03])
    this.muscle(this.spine, 'obliques', [0.095, 0.08, 0.03], [0.03, 0.09, 0.05])
    this.muscle(this.spine, 'obliques', [-0.095, 0.08, 0.03], [0.03, 0.09, 0.05])
    this.muscle(this.spine, 'lowerBack', [0.04, 0.09, -0.075], [0.035, 0.1, 0.03])
    this.muscle(this.spine, 'lowerBack', [-0.04, 0.09, -0.075], [0.035, 0.1, 0.03])
    // dada
    this.chest.position.set(0, 0.22, 0); this.spine.add(this.chest)
    this.cap(this.chest, 0.14, 0.16, [0, 0.12, 0], this.avatar ? [1.2, 1, 0.68] : [1.3, 1, 0.78])
    for (const sx of [1, -1]) {
      this.muscle(this.chest, 'chest', [0.075 * sx, 0.17, 0.095], [0.085, 0.06, 0.04])
      this.muscle(this.chest, 'traps', [0.08 * sx, 0.27, -0.03], [0.08, 0.04, 0.05])
      this.muscle(this.chest, 'lats', [0.13 * sx, 0.07, -0.06], [0.05, 0.13, 0.05])
    }
    this.muscle(this.chest, 'upperBack', [0, 0.17, -0.1], [0.1, 0.08, 0.03])
    // leher & kepala
    this.cap(this.chest, 0.045, 0.06, [0, 0.31, 0])
    this.head = this.ell(this.chest, [0, 0.44, 0.01], [0.095, 0.115, 0.105])
    if (this.avatar) this.buildHead()

    this.L = this.side(1)
    this.R = this.side(-1)
    r.add(this.extras)
  }

  private mat<T extends THREE.Material>(m: T) { this.mats.push(m); return m }
  private geo<T extends THREE.BufferGeometry>(g: T) { this.geos.push(g); return g }
  private mesh(parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, pos: V3, scale: V3 = [1, 1, 1]) {
    const x = new THREE.Mesh(g, m); x.position.set(...pos); x.scale.set(...scale); parent.add(x); this.bodyMeshes.push(x); return x
  }
  private ell(p: THREE.Object3D, pos: V3, scale: V3) { return this.mesh(p, this.sphere, this.matBase, pos, scale) }
  private cap(p: THREE.Object3D, radius: number, len: number, pos: V3, scale: V3 = [1, 1, 1]) {
    return this.mesh(p, this.geo(new THREE.CapsuleGeometry(radius, len, 6, 14)), this.matBase, pos, scale)
  }
  private muscle(p: THREE.Object3D, id: MuscleId, pos: V3, scale: V3) {
    if (this.avatar) {
      // badan ramping: otot lebih pipih & menyatu dengan kulit, tetap terlihat saat disorot
      const k = SLIM[id] ?? [0.85, 0.92, 0.7]
      scale = [scale[0] * k[0], scale[1] * k[1], scale[2] * k[2]]
      pos = [pos[0] * 0.97, pos[1], pos[2] * 0.9]
    }
    const m = this.mesh(p, this.sphere, this.matMuscle, pos, scale); m.userData.muscle = id; m.userData.rest = this.matMuscle; this.muscles.push(m); return m
  }
  /** Bagian yang tertutup celana (mode avatar). */
  private pants(m: THREE.Mesh) {
    if (this.matPants) { m.material = this.matPants; if (m.userData.muscle) m.userData.rest = this.matPants }
    return m
  }

  /** Kepala avatar: wajah dari foto (tekstur), rambut ikal hitam, telinga. */
  private buildHead() {
    const head = this.head
    const g = head.parent!
    const hp = head.position, hs = head.scale
    // wajah: potongan bola di depan kepala, sedikit lebih besar agar menempel di permukaan
    const tex = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}assets/avatar/face.webp`)
    tex.colorSpace = THREE.SRGBColorSpace
    this.disposables.push(tex)
    const faceGeo = this.geo(new THREE.SphereGeometry(1, 48, 36, Math.PI / 2 - 1.05, 2.1, 0.5, 1.68))
    const faceMat = this.mat(new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.66, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }))
    const face = new THREE.Mesh(faceGeo, faceMat)
    face.position.copy(hp); face.scale.set(hs.x * 1.012, hs.y * 1.012, hs.z * 1.012)
    g.add(face)
    // telinga
    for (const sx of [1, -1]) this.mesh(g, this.sphere, this.matBase, [hp.x + 0.094 * sx, hp.y - 0.005, hp.z - 0.005], [0.016, 0.03, 0.022])
    // rambut ikal: lapisan dasar (tudung) + banyak ikal kecil di atas, samping, belakang + poni
    const hair = this.mat(new THREE.MeshStandardMaterial({ color: 0x120e0b, roughness: 0.92 }))
    const capTop = this.geo(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, 1.05))
    const capBack = this.geo(new THREE.SphereGeometry(1, 24, 16, Math.PI + 0.35, Math.PI - 0.7, 0.9, 0.95))
    for (const [geo, k] of [[capTop, 1.06], [capBack, 1.05]] as const) {
      const c = this.mesh(g, geo, hair, [hp.x, hp.y + 0.008, hp.z - 0.004], [hs.x * k, hs.y * k, hs.z * k])
      c.material = hair
    }
    let seed = 11
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
    const put = (th: number, ph: number, rad: number, lift: number) => {
      const x = Math.sin(th) * Math.cos(ph), y = Math.cos(th), z = Math.sin(th) * Math.sin(ph)
      this.mesh(g, this.sphere, hair, [hp.x + x * hs.x * lift, hp.y + y * hs.y * lift + 0.01, hp.z + z * hs.z * lift], [rad * 1.1, rad * 0.8, rad])
    }
    for (let i = 0; i < 150; i++) {
      const th = Math.acos(1 - rnd() * 1.3)
      const ph = rnd() * Math.PI * 2
      if (Math.sin(ph) > 0.3 && th > 0.8) continue // jangan menutup wajah
      if (th > 1.25 && Math.sin(ph) > -0.2) continue // samping bawah dibiarkan tipis
      put(th, ph, 0.016 + rnd() * 0.014, 1.07 + rnd() * 0.12)
    }
    // poni ikal jatuh di dahi
    for (let i = 0; i < 14; i++) put(0.7 + rnd() * 0.2, Math.PI / 2 + (i - 6.5) * 0.13, 0.017 + rnd() * 0.008, 1.06)
  }
  private disposables: { dispose(): void }[] = []

  private side(sx: 1 | -1): Side {
    const shoulder = new THREE.Group(); shoulder.position.set(0.2 * sx, 0.24, 0); this.chest.add(shoulder)
    const upper = new THREE.Group(); shoulder.add(upper)
    this.ell(upper, [0, -0.01, 0], [0.06, 0.06, 0.06])
    this.cap(upper, 0.042, LU - 0.08, [0, -LU / 2, 0])
    this.muscle(upper, 'frontDelt', [0, -0.04, 0.035], [0.05, 0.065, 0.035])
    this.muscle(upper, 'sideDelt', [0.045 * sx, -0.04, 0], [0.035, 0.065, 0.045])
    this.muscle(upper, 'rearDelt', [0, -0.04, -0.035], [0.05, 0.065, 0.035])
    this.muscle(upper, 'biceps', [0, -0.15, 0.033], [0.038, 0.085, 0.034])
    this.muscle(upper, 'triceps', [0, -0.14, -0.034], [0.04, 0.095, 0.034])
    const fore = new THREE.Group(); fore.position.set(0, -LU, 0); upper.add(fore)
    this.cap(fore, 0.034, LF - 0.06, [0, -LF / 2, 0])
    this.muscle(fore, 'forearm', [0, -0.08, 0.005], [0.04, 0.095, 0.038])
    const hand = new THREE.Group(); hand.position.set(0, -LF - 0.035, 0); fore.add(hand)
    this.ell(hand, [0, 0, 0], [0.035, 0.045, 0.025])

    const hip = new THREE.Group(); hip.position.set(0.095 * sx, -0.06, 0); this.root.add(hip)
    const thigh = new THREE.Group(); hip.add(thigh)
    this.pants(this.cap(thigh, 0.065, LT - 0.12, [0, -LT / 2, 0]))
    this.pants(this.muscle(thigh, 'quads', [0, -0.2, 0.045], [0.068, 0.17, 0.052]))
    this.pants(this.muscle(thigh, 'hamstrings', [0, -0.21, -0.045], [0.062, 0.16, 0.048]))
    const shin = new THREE.Group(); shin.position.set(0, -LT, 0); thigh.add(shin)
    this.pants(this.ell(shin, [0, 0, 0.01], [0.05, 0.05, 0.05]))
    this.pants(this.cap(shin, 0.052, LS - 0.1, [0, -LS / 2, 0]))
    this.pants(this.muscle(shin, 'calves', [0, -0.13, -0.035], [0.045, 0.1, 0.045]))
    const foot = new THREE.Group(); foot.position.set(0, -LS, 0); shin.add(foot)
    if (this.avatar) this.mesh(foot, this.sphere, this.matBase, [0, -0.03, 0.06], [0.045, 0.032, 0.125])
    else this.mesh(foot, this.geo(new THREE.BoxGeometry(0.085, 0.055, 0.24)), this.matBase, [0, -0.03, 0.07])
    return { shoulder, upper, fore, hand, hip, thigh, shin, foot }
  }

  setHighlight(ids: MuscleId[]) {
    for (const m of this.muscles) m.material = ids.includes(m.userData.muscle) ? this.matHot : m.userData.rest
  }

  private dumbbell(vertical = false) {
    const g = new THREE.Group()
    const handle = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.014, 0.014, 0.16, 10)), this.matMetal)
    handle.rotation.z = Math.PI / 2; g.add(handle)
    for (const s of [1, -1]) {
      const plate = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.052, 0.052, 0.045, 18)), this.matProp)
      plate.rotation.z = Math.PI / 2; plate.position.x = 0.085 * s; g.add(plate)
      const rim = new THREE.Mesh(this.geo(new THREE.TorusGeometry(0.052, 0.006, 6, 18)), this.matHot)
      rim.rotation.y = Math.PI / 2; rim.position.x = 0.108 * s; g.add(rim)
    }
    if (vertical) g.rotation.z = Math.PI / 2
    return g
  }

  /** Pasang dumbbell & bangku sesuai gerakan. */
  setProps(anim: MoveAnim) {
    for (const h of [this.L.hand, this.R.hand]) h.children.filter(c => c.userData.prop).forEach(c => h.remove(c))
    this.chest.children.filter(c => c.userData.prop).forEach(c => this.chest.remove(c))
    const add = (p: THREE.Object3D, obj: THREE.Object3D) => { obj.userData.prop = true; p.add(obj) }
    if (anim.dumbbell === 'both') { add(this.L.hand, this.dumbbell()); add(this.R.hand, this.dumbbell()) }
    if (anim.dumbbell === 'right') add(this.R.hand, this.dumbbell())
    if (anim.dumbbell === 'goblet') { const d = this.dumbbell(true); d.position.set(0, 0.1, 0.25); add(this.chest, d) }
  }

  private q = {
    spine: new THREE.Quaternion(), tmp: new THREE.Quaternion(), inv: new THREE.Quaternion(),
    a: new THREE.Quaternion(), b: new THREE.Quaternion(), c: new THREE.Quaternion()
  }

  /** Terapkan interpolasi pose A→B (k 0..1). */
  apply(A: Pose, B: Pose, k: number) {
    const lerp = (a: number, b: number) => a + (b - a) * k
    const deg = THREE.MathUtils.degToRad
    this.root.rotation.set(deg(lerp(A.rootX, B.rootX)), 0, deg(lerp(A.rootZ ?? 0, B.rootZ ?? 0)))
    this.spine.rotation.set(deg(lerp(A.spine, B.spine)), 0, 0)
    const shrug = lerp(A.shrug, B.shrug) * 0.05
    this.L.shoulder.position.y = 0.24 + shrug; this.R.shoulder.position.y = 0.24 + shrug
    this.q.spine.copy(this.spine.quaternion)
    const slerp = (rest: THREE.Vector3, a: V3, b: V3, out: THREE.Quaternion) => out.copy(qFrom(rest, a)).slerp(qFrom(rest, b), k)
    const arm = (s: Side, uA: V3, uB: V3, fA: V3, fB: V3) => {
      const qu = slerp(DOWN, uA, uB, new THREE.Quaternion())
      const qf = slerp(DOWN, fA, fB, new THREE.Quaternion())
      s.upper.quaternion.copy(this.q.inv.copy(this.q.spine).invert().multiply(qu))
      s.fore.quaternion.copy(qu.clone().invert().multiply(qf))
    }
    const leg = (s: Side, tA: V3, tB: V3, sA: V3, sB: V3, fA: V3, fB: V3) => {
      const qt = slerp(DOWN, tA, tB, new THREE.Quaternion())
      const qs = slerp(DOWN, sA, sB, new THREE.Quaternion())
      const qft = slerp(FWD, fA, fB, new THREE.Quaternion())
      s.thigh.quaternion.copy(qt)
      s.shin.quaternion.copy(qt.clone().invert().multiply(qs))
      s.foot.quaternion.copy(qs.clone().invert().multiply(qft))
    }
    arm(this.L, A.uL, B.uL, A.fL, B.fL)
    arm(this.R, A.uR, B.uR, A.fR, B.fR)
    leg(this.L, A.tL, B.tL, A.sL, B.sL, A.ftL, B.ftL)
    leg(this.R, A.tR, B.tR, A.sR, B.sR, A.ftR, B.ftR)
    this.groundSnap()
  }

  /** Geser badan supaya titik terendah tepat di lantai (y=0). */
  private groundSnap() {
    this.root.position.set(0, 0, 0)
    this.root.updateMatrixWorld(true)
    this.box.makeEmpty()
    for (const m of this.bodyMeshes) this.box.expandByObject(m)
    this.root.position.y = -this.box.min.y
    this.root.updateMatrixWorld(true)
  }

  handWorld(left: boolean) { return (left ? this.L.hand : this.R.hand).getWorldPosition(new THREE.Vector3()) }
  kneeWorld(left: boolean) { return (left ? this.L.shin : this.R.shin).getWorldPosition(new THREE.Vector3()) }
  pelvisWorld() { return this.root.getWorldPosition(new THREE.Vector3()) }

  dispose() {
    this.geos.forEach(g => g.dispose())
    this.disposables.forEach(t => t.dispose())
    this.mats.forEach(m => m.dispose())
    this.root.clear()
  }
}
