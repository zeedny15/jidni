import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js'
import { bodyMat, clothMat, eyeMat, hairMat, skinMat } from './materials'
import info from '../data/player.json'
import npcInfo from '../data/npc.json'

export const A = (p: string) => new URL(`assets/${p}`, document.baseURI).href
const gl = new GLTFLoader(); gl.setMeshoptDecoder(MeshoptDecoder)
export const loadGLB = (p: string) => gl.loadAsync(A(p))
const tl = new THREE.TextureLoader()
export async function loadTex(p: string, srgb = true, flip = false) { const t = await tl.loadAsync(A(p)); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.flipY = flip; t.anisotropy = 8; return t }

export type Outfit = 'casual' | 'coat' | 'scrubs' | 'training' | 'formal'
export const OUTFITS: Record<Outfit, { name: string; meshes: string[]; colors: Record<string, string>; unlock: number; desc: string }> = {
  casual: { name: 'Medical Student Casual', unlock: 1, desc: 'Sweater rajut zaitun dan celana gelap, siap kuliah pagi.', meshes: ['sweater', 'pants', 'skin_neck', 'watch'], colors: { sweater: '#4a4636', pants: '#23262d', shoe_upper: '#d9d5cc', shoe_sole: '#efece4' } },
  coat: { name: 'White Medical Coat', unlock: 1, desc: 'Jas putih dokter muda dengan ID card dan stetoskop.', meshes: ['sweater', 'pants', 'coat', 'coat_buttons', 'idcard', 'steth_tube', 'steth_metal', 'skin_neck', 'watch'], colors: { sweater: '#17181b', pants: '#23262d', coat: '#eeece6', shoe_upper: '#d9d5cc', shoe_sole: '#efece4' } },
  scrubs: { name: 'Scrubs', unlock: 3, desc: 'Scrub teal untuk jaga IGD dan ruang tindakan.', meshes: ['scrubtop', 'pants', 'skin_arms', 'skin_neck', 'watch'], colors: { scrubtop: '#1f6a70', pants: '#1c5f65', shoe_upper: '#e4e2dc', shoe_sole: '#f4f2ec' } },
  training: { name: 'Hospital Training', unlock: 5, desc: 'Scrub navy di atas kaus lengan panjang, untuk skills lab dan OSCE.', meshes: ['shirt', 'scrubtop', 'pants', 'skin_neck', 'watch'], colors: { shirt: '#c9ccd0', scrubtop: '#22314f', pants: '#1f2c47', shoe_upper: '#30343c', shoe_sole: '#e9e6de' } },
  formal: { name: 'Formal University', unlock: 7, desc: 'Blazer navy, kemeja putih, dan dasi untuk ujian akhir.', meshes: ['shirt', 'blazer', 'tie', 'pants', 'skin_neck', 'watch'], colors: { shirt: '#ece9e2', blazer: '#1b2438', tie: '#6b1f28', pants: '#1a2032', shoe_upper: '#2a1a12', shoe_sole: '#17110d' } },
}
const ACC = { steth: ['steth_tube', 'steth_metal'], id: ['idcard'], watch: ['watch'] }

function idCard() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 380; const g = c.getContext('2d')!
  g.fillStyle = '#f7f4ee'; g.fillRect(0, 0, 256, 380); g.fillStyle = '#12324a'; g.fillRect(0, 0, 256, 74); g.fillStyle = '#ffb45e'; g.fillRect(0, 74, 256, 6)
  g.fillStyle = '#fff'; g.font = '700 30px system-ui'; g.fillText('MEDVERSE', 24, 40); g.font = '500 16px system-ui'; g.fillText('Teaching Hospital', 24, 62)
  g.fillStyle = '#c8ccd0'; g.fillRect(74, 104, 108, 128); g.fillStyle = '#7d8790'; g.beginPath(); g.arc(128, 152, 28, 0, 7); g.fill(); g.beginPath(); g.ellipse(128, 232, 44, 44, 0, Math.PI, 0); g.fill()
  g.fillStyle = '#20262b'; g.font = '700 22px system-ui'; g.textAlign = 'center'; g.fillText('DOKTER MUDA', 128, 270); g.font = '500 17px system-ui'; g.fillText('Fakultas Kedokteran', 128, 296)
  for (let i = 0; i < 44; i++) if ((i * 7919) % 5 > 1) g.fillRect(40 + i * 4, 316, 2.4, 38)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; return t
}

export type NpcKind = keyof typeof npcInfo
interface Proto { scene: THREE.Object3D; clips: THREE.AnimationClip[]; head: THREE.Material; eye: THREE.Material; mouth: THREE.Material; hair: THREE.Material; lod: THREE.BufferGeometry | null; hairLod: THREE.BufferGeometry | null }
const protos = new Map<NpcKind, Promise<Proto>>()
let npcEye: Promise<THREE.Texture> | null = null
const SKIN: Record<string, string> = { stuM: '#b0785a', stuF: '#cf9d7d', stuH: '#c18d6c', docM: '#b57f5d', docF: '#c4906f', nurF: '#b88363', nurM: '#9f6b4a', prof: '#b98863', patM: '#a57452', patF: '#b27f5e' }
export type Look = Partial<Record<'top' | 'bottom' | 'coat' | 'shoe' | 'sole' | 'accent' | 'hair', string>>
/** A third of the strands on the same vertex buffers, for people further away. Strands are the connected pieces of the mesh. */
function thin(scene: THREE.Object3D) {
  let src: THREE.BufferGeometry | null = null; scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !(m as THREE.SkinnedMesh).isSkinnedMesh && (m.material as THREE.Material).name === 'hair') src = m.geometry }); if (!src) return null
  const g = src as THREE.BufferGeometry, ix = g.index!.array, up = new Int32Array(g.attributes.position.count).map((_, i) => i), find = (a: number) => { while (up[a] !== a) a = up[a] = up[up[a]]; return a }
  for (let i = 0; i < ix.length; i += 3) { const a = find(ix[i]); up[find(ix[i + 1])] = a; up[find(ix[i + 2])] = a }
  const id = new Map<number, number>(), out: number[] = []; for (let i = 0; i < ix.length; i += 3) { const r = find(ix[i]); if (!id.has(r)) id.set(r, id.size); if (id.get(r)! % 3 === 0) out.push(ix[i], ix[i + 1], ix[i + 2]) }
  const n = new THREE.BufferGeometry(); for (const k in g.attributes) n.setAttribute(k, g.attributes[k]); n.setIndex(out); n.boundingSphere = g.boundingSphere; n.boundingBox = g.boundingBox; return id.size > 30 ? n : null
}
async function proto(k: NpcKind): Promise<Proto> {
  npcEye ??= loadTex('char/eye.webp')
  const [g, t, e] = await Promise.all([loadGLB(`npc/${k}.glb`), loadTex(`npc/${k}.webp`), npcEye]); let lod: THREE.BufferGeometry | null = null
  await MeshoptSimplifier.ready
  g.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && (m.material as THREE.Material).name === 'body') { const p = m.geometry.attributes.position, f = new Float32Array(p.count * 3), v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).toArray(f, i * 3); const [ix] = MeshoptSimplifier.simplify(new Uint32Array(m.geometry.index!.array), f, 3, Math.floor(m.geometry.index!.count * 0.22 / 3) * 3, 0.03); lod = new THREE.BufferGeometry(); for (const a in m.geometry.attributes) lod.setAttribute(a, m.geometry.attributes[a]); lod.setIndex(new THREE.BufferAttribute(ix, 1)) } })
  const grey = k === 'prof'; return { scene: g.scene, clips: g.animations, head: skinMat({ map: t }), eye: eyeMat(e), mouth: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, color: 0x999999 }), hair: hairMat(grey ? 0x6e6c6a : 0x0f0b09), lod, hairLod: thin(g.scene) }
}
const SLOPE = 0.0
type Bones = Record<string, THREE.Bone>
const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), qI = new THREE.Quaternion()
const v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1)
const e0 = new THREE.Euler()
export const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt))
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

export type Gesture = 'none' | 'phone' | 'examine' | 'talk' | 'door' | 'wave' | 'write' | 'cross' | 'stetho'
interface ArmPose { L?: ArmT; R?: ArmT }
/** Hand target in character space relative to the shoulder, elbow hint, palm direction and finger direction. */
interface ArmT { p: [number, number, number]; pole: [number, number, number]; fing: [number, number, number]; palm: [number, number, number]; curl: number }
const POSES: Record<Gesture, (t: number) => ArmPose> = {
  none: () => ({}),
  phone: (t) => ({ R: { p: [0.10, -0.19 + 0.004 * Math.sin(t), 0.29], pole: [-0.5, -1, -0.15], fing: [0.35, 0.86, 0.35], palm: [0.25, 0.30, -0.92], curl: 0.55 } }),
  examine: (t) => ({ R: { p: [0.14, -0.16 + 0.02 * Math.sin(t * 1.3), 0.38 + 0.015 * Math.sin(t * 0.9)], pole: [-0.6, -1, 0], fing: [0.35, 0.15, 0.92], palm: [0.5, -0.8, 0.05], curl: 0.35 }, L: { p: [-0.10, -0.24 + 0.012 * Math.sin(t * 1.1 + 1), 0.33], pole: [0.6, -1, 0], fing: [-0.45, 0.2, 0.86], palm: [-0.2, 0.95, -0.1], curl: 0.4 } }),
  talk: (t) => { const a = Math.sin(t * 2.1) * 0.5 + Math.sin(t * 3.3 + 1) * 0.3, b = Math.sin(t * 1.7 + 2); return { R: { p: [-0.02 + 0.05 * b, -0.27 + 0.05 * a, 0.30 + 0.03 * b], pole: [-0.7, -1, -0.2], fing: [0.35, 0.35 + 0.25 * a, 0.85], palm: [0.55, 0.75, -0.2], curl: 0.3 + 0.1 * b }, L: { p: [0.02 + 0.03 * a, -0.31 + 0.04 * b, 0.27], pole: [0.7, -1, -0.2], fing: [-0.4, 0.25 + 0.2 * b, 0.86], palm: [-0.6, 0.7, -0.2], curl: 0.35 } } },
  door: () => ({ R: { p: [0.02, -0.18, 0.52], pole: [-0.5, -1, 0], fing: [0.1, 0.75, 0.65], palm: [0, -0.4, 0.9], curl: 0.08 } }),
  wave: (t) => ({ R: { p: [-0.20 + 0.055 * Math.sin(t * 8.5), 0.26, 0.20], pole: [-1, -0.6, 0], fing: [-0.05 + 0.28 * Math.sin(t * 8.5), 0.98, 0.1], palm: [0.05, -0.05, 1], curl: 0.05 } }),
  write: (t) => ({ L: { p: [-0.13, -0.27, 0.27], pole: [0.8, -1, 0], fing: [-0.85, 0.25, 0.45], palm: [0.0, 0.75, -0.65], curl: 0.3 }, R: { p: [0.10 + 0.012 * Math.sin(t * 7), -0.22 + 0.006 * Math.sin(t * 11), 0.31], pole: [-0.8, -1, 0], fing: [0.65, -0.15, 0.7], palm: [0.35, -0.85, 0.1], curl: 0.75 } }),
  cross: () => ({ L: { p: [-0.23, -0.27, 0.19], pole: [0.9, -1, 0.3], fing: [-0.95, 0.10, 0.12], palm: [0, 0.05, -1], curl: 0.25 }, R: { p: [0.25, -0.23, 0.17], pole: [-0.9, -1, 0.3], fing: [0.95, 0.15, 0.10], palm: [0, 0, -1], curl: 0.25 } }),
  stetho: (t) => ({ R: { p: [0.10, -0.06, 0.45 + 0.01 * Math.sin(t)], pole: [-0.7, -1, 0], fing: [0.25, 0.1, 0.96], palm: [0.6, -0.7, 0], curl: 0.45 } }),
}

export interface LocoState { speed: number; accel: number; turn: number; grounded: boolean; vy: number }

/** Skinned character: outfits, layered animation, IK, face and secondary cloth motion. */
export class Avatar {
  readonly root = new THREE.Group()
  readonly bones: Bones = {}
  readonly meshes: Record<string, THREE.Mesh> = {}
  outfit: Outfit = 'coat'
  look: THREE.Vector3 | null = null
  gesture: Gesture = 'none'
  sit = 0; private sitW = 0
  /** Semi-reclined in a bed: torso tilt from vertical in radians, 0 when not used. */
  recline = 0
  talking = false; mood = 0
  t = Math.random() * 10
  onStep: (() => void) | null = null
  private mixer!: THREE.AnimationMixer
  private act: Record<string, THREE.AnimationAction> = {}
  private w = { idle: 1, walk: 0, run: 0 }
  private phase = 0; private lastHalf = 0
  private gW = 0; private gCur: Gesture = 'none'
  private hy = 0; private hp = 0; private blinkT = 2; private blink = 0; private sacc = new THREE.Vector2(); private saccT = 0
  private lean = 0; private roll = 0; private speed = 0
  private coat = [0, 1, 2, 3].map(() => ({ p: 0, r: 0, vp: 0, vr: 0 })); private lastHip = new THREE.Vector3(); private hv = new THREE.Vector3(); private first = true
  private vis: Record<string, number> = {}
  private morphMeshes: THREE.Mesh[] = []
  private L = { ua: 0, fa: 0 }
  private restDir: Record<string, THREE.Vector3> = {}
  private groundAt: ((x: number, z: number, y: number) => number) | null = null
  private footOff = [0, 0]; private hipOff = 0
  accessories = { steth: true, id: true, watch: true }
  hairTop?: THREE.Mesh; hairSide?: THREE.Mesh; phoneMesh?: THREE.Mesh

  static async player() {
    const [g, c, n, r, e] = await Promise.all([loadGLB('char/player.glb'), loadTex('char/head_c.webp'), loadTex('char/head_n.webp', false), loadTex('char/head_r.webp', false), loadTex('char/eye.webp')])
    const a = new Avatar(); a.bind(g.scene, g.animations)
    const m: Record<string, THREE.Material> = {
      head: skinMat({ map: c, normalMap: n, roughnessMap: r }), skin: skinMat({ color: new THREE.Color().setRGB(0.52, 0.29, 0.175), vertexColors: true }), eye: eyeMat(e), hair: hairMat(0x0d0a09),
      mouth: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, color: 0x888888 }), teeth: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, color: 0xb8b2a8 }), lashes: new THREE.MeshStandardMaterial({ color: 0x0b0807, roughness: 0.8, side: THREE.DoubleSide }),
      plastic: new THREE.MeshStandardMaterial({ color: 0xe6e2d8, roughness: 0.4 }), idcard: new THREE.MeshStandardMaterial({ map: idCard(), roughness: 0.28, side: THREE.DoubleSide }),
      shoe_upper: new THREE.MeshStandardMaterial({ color: 0xd9d5cc, roughness: 0.62 }), shoe_sole: new THREE.MeshStandardMaterial({ color: 0xefece4, roughness: 0.7 }), shoe_lace: new THREE.MeshStandardMaterial({ color: 0xf5f3ee, roughness: 0.9, side: THREE.DoubleSide }),
      steth: new THREE.MeshStandardMaterial({ color: 0x14181d, roughness: 0.38 }), metal: new THREE.MeshStandardMaterial({ color: 0xc9ced4, roughness: 0.22, metalness: 1 }), watch: new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.3, metalness: 0.55 }),
    }
    for (const [name, o] of Object.entries(a.meshes)) {
      const mn = (o.material as THREE.Material).name
      if (['coat', 'blazer'].includes(name)) { const c = o.geometry.attributes.color; if (c) for (let i = 0; i < c.count; i++) { const k = (v: number) => 1 - (1 - v) * 0.28; c.setXYZ(i, k(c.getX(i)), k(c.getY(i)), k(c.getZ(i))) } }
      if (mn === 'cloth') o.material = clothMat('#888', { scale: name === 'sweater' ? 13 : name === 'coat' ? 34 : 26, weave: name === 'sweater' ? 0.7 : 0.32, sheen: name === 'coat' ? 0.25 : 0.7, rough: name === 'tie' ? 0.55 : 0.88, side: ['coat', 'blazer'].includes(name) ? THREE.DoubleSide : THREE.FrontSide })
      else o.material = m[mn] ?? m.plastic
      o.castShadow = !['lashes', 'mouthin', 'tongue', 'upper-teeth', 'lower-teeth', 'eyeballL', 'eyeballR', 'idcard', 'coat_buttons'].includes(name); o.receiveShadow = true
    }
    a.hairTop = a.meshes.hair_top; a.hairSide = a.meshes.hair_side
    const ph = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.152, 0.008), new THREE.MeshStandardMaterial({ color: 0x0c0d10, roughness: 0.18, metalness: 0.4, emissive: 0x3a5d80, emissiveIntensity: 0.0 }))
    ph.visible = false; a.bones.RightHand.add(ph); a.phoneMesh = ph
    a.setOutfit('coat'); return a
  }

  private C: any = info.clips
  /** Low and medium tiers: strands cast no shadow and thin out sooner. */
  static thrift = false
  private hairMesh: THREE.Mesh | null = null; private hairHi: THREE.BufferGeometry | null = null; private hairLo: THREE.BufferGeometry | null = null
  private bodyMesh: THREE.Mesh | null = null; private bodyHi: THREE.BufferGeometry | null = null; private bodyLo: THREE.BufferGeometry | null = null
  /** Fetch the remaining character types one at a time while nothing is happening, so nobody is unpacked mid-walk. */
  static async preload(tex: (t: THREE.Texture) => void) { for (const k of Object.keys(npcInfo) as NpcKind[]) { if (protos.has(k)) continue; protos.set(k, proto(k)); const P = await protos.get(k)!; const m = (P.head as THREE.MeshStandardMaterial).map; if (m) tex(m); await new Promise((r) => setTimeout(r, 250)) } }
  static async npc(k: NpcKind, look: Look = {}) {
    if (!protos.has(k)) protos.set(k, proto(k)); const P = await protos.get(k)!, a = new Avatar(); a.C = (npcInfo as any)[k].clips; a.bind(skClone(P.scene), P.clips)
    const top = look.top ?? '#5c6b7a', pal = [SKIN[k], top, look.bottom ?? '#2b2e35', look.coat ?? '#eeece6', look.shoe ?? '#cfcac0', look.sole ?? '#e9e5dc', look.accent ?? '#7c2a34', '#1a1c20']
    for (const m of Object.values(a.meshes)) { const n = (m.material as THREE.Material).name; m.receiveShadow = true; m.castShadow = n === 'body' || n === 'head' || n === 'hair'
      m.material = n === 'body' ? bodyMat(pal) : n === 'head' ? P.head : n === 'eye' ? P.eye : n === 'mouth' ? P.mouth : look.hair ? hairMat(look.hair) : P.hair; if (n === 'hair') { m.castShadow = !Avatar.thrift; if (P.hairLod && !(m as THREE.SkinnedMesh).isSkinnedMesh) { a.hairMesh = m; a.hairHi = m.geometry; a.hairLo = P.hairLod } } if (n === 'body') { a.bodyMesh = m; a.bodyHi = m.geometry; a.bodyLo = P.lod } }
    return a
  }
  /** 0 near, 1 mid, 2 far. Far figures drop strands, mouth and eyes. */
  setLod(l: number) { if (this.bodyMesh && this.bodyLo) this.bodyMesh.geometry = l > 0 ? this.bodyLo : this.bodyHi!; for (const [n, m] of Object.entries(this.meshes)) { if (n.startsWith('eyeball') || n === 'mouth') m.visible = l < 2; } if (this.hairMesh) this.hairMesh.geometry = l > (Avatar.thrift ? 0 : 1) ? this.hairLo! : this.hairHi! }

  bind(scene: THREE.Object3D, clips: THREE.AnimationClip[]) {
    this.root.add(scene)
    scene.traverse((o) => { if ((o as THREE.Bone).isBone) this.bones[o.name] = o as THREE.Bone; const m = o as THREE.Mesh; if (m.isMesh) { const nm = o.name || o.parent!.name; this.meshes[nm] = m; m.frustumCulled = false; if (m.morphTargetDictionary) this.morphMeshes.push(m) } })
    const B = this.bones, dir = (a: string, b: string) => (this.restDir[a] = B[b].position.clone().normalize())
    for (const S of ['Left', 'Right']) { dir(S + 'Arm', S + 'ForeArm'); dir(S + 'ForeArm', S + 'Hand'); dir(S + 'Hand', S + 'HandMiddle1'); dir(S + 'UpLeg', S + 'Leg'); dir(S + 'Leg', S + 'Foot') }
    this.L.ua = B.LeftForeArm.position.length(); this.L.fa = B.LeftHand.position.length()
    this.mixer = new THREE.AnimationMixer(scene)
    for (const c of clips) { const a = this.mixer.clipAction(c); a.play(); a.setEffectiveWeight(c.name === 'idle' ? 1 : 0); this.act[c.name] = a }
  }
  setGround(f: (x: number, z: number, y: number) => number) { this.groundAt = f }

  setOutfit(o: Outfit) {
    this.outfit = o; const d = OUTFITS[o], on = new Set([...d.meshes, 'head', 'skin_hands', 'mouthin', 'upper-teeth', 'lower-teeth', 'tongue', 'lashes', 'eyeballL', 'eyeballR', 'shoe_sole', 'shoe_upper', 'shoe_lace', 'hair_top', 'hair_side'])
    for (const [k, l] of Object.entries(ACC)) for (const n of l) if (!(this.accessories as any)[k]) on.delete(n)
    for (const [n, m] of Object.entries(this.meshes)) { m.visible = on.has(n); const c = d.colors[n]; if (c) ((m.material as THREE.MeshStandardMaterial).color as THREE.Color).set(c) }
    if (this.meshes.shoe_lace) this.meshes.shoe_lace.visible = o !== 'formal'
  }
  /** Share of the strands that is drawn. The shadow only needs the silhouette, so it uses far fewer. */
  hairQuality(f: number) { for (const [m, k] of [[this.hairTop, 48], [this.hairSide, 18]] as const) if (m) { const g = m.geometry, n = g.index!.count, part = (q: number) => Math.floor((n / k) * q) * k, full = part(f), lite = part(Math.min(f, 0.14)); g.setDrawRange(0, full); m.castShadow = true; m.onBeforeShadow = () => { g.setDrawRange(0, lite) }; m.onAfterShadow = () => { g.setDrawRange(0, full) } } }
  morph(n: string, v: number) { for (const m of this.morphMeshes) { const i = m.morphTargetDictionary![n]; if (i !== undefined) m.morphTargetInfluences![i] = v } }
  headPos(out: THREE.Vector3) { return out.setFromMatrixPosition(this.bones.Head.matrixWorld).add(v0.set(0, 0.09, 0)) }

  update(dt: number, s: LocoState) {
    dt = Math.min(dt, 0.05); this.t += dt; const B = this.bones, C = this.C, sp = (this.speed = s.speed)
    // ---- locomotion blend tree: idle / walk / run, phase locked and stride matched
    const ws = C.walk.speed, rs = C.run.speed
    const run = THREE.MathUtils.smoothstep(sp, 2.15, 3.3), mv = THREE.MathUtils.smoothstep(sp, 0.05, 0.75), air = s.grounded ? 0 : 1
    const k = 1 - Math.exp(-11 * dt); this.w.run += (mv * run - this.w.run) * k; this.w.walk += (mv * (1 - run) - this.w.walk) * k; this.w.idle = Math.max(0, 1 - this.w.run - this.w.walk)
    const W = this.w, m = W.walk + W.run + 1e-5, stride = (W.walk * ws * C.walk.dur + W.run * rs * C.run.dur) / m
    this.phase = (this.phase + (sp / Math.max(stride, 0.4)) * dt * (s.grounded ? 1 : 0.35)) % 1
    const A_ = this.act; A_.walk.time = this.phase * C.walk.dur; A_.run.time = ((this.phase + 0.0) % 1) * C.run.dur; A_.idle.time = this.t % C.idle.dur
    A_.idle.setEffectiveWeight(W.idle); A_.walk.setEffectiveWeight(W.walk); A_.run.setEffectiveWeight(W.run); for (const n of ['agree', 'headShake']) A_[n]?.setEffectiveWeight(0)
    A_.walk.timeScale = A_.run.timeScale = A_.idle.timeScale = 0; this.mixer.update(dt)
    const half = Math.floor(this.phase * 2); if (half !== this.lastHalf) { this.lastHalf = half; if (mv > 0.4 && s.grounded) this.onStep?.() }
    const low = C.walk.low * W.walk + C.run.low * W.run + C.idle.low * W.idle; B.Hips.position.y -= low

    // ---- procedural body layer
    const br = Math.sin(this.t * 1.55), fidget = Math.sin(this.t * 0.31) * Math.sin(this.t * 0.173 + 1)
    this.lean = damp(this.lean, THREE.MathUtils.clamp(s.accel * 0.018, -0.16, 0.16) + W.run * 0.03, 7, dt); this.roll = damp(this.roll, THREE.MathUtils.clamp(-s.turn * sp * 0.014, -0.14, 0.14), 6, dt)
    this.addLocal('Spine', this.lean * 0.5, fidget * 0.05 * W.idle, this.roll * 0.5 + fidget * 0.018 * W.idle); this.addLocal('Spine1', this.lean * 0.4 - br * 0.008, 0, this.roll * 0.4); this.addLocal('Spine2', -br * 0.012, fidget * 0.03 * W.idle, 0)
    for (const [S, k] of [['Left', 1], ['Right', -1]] as const) { this.addLocal(S + 'Shoulder', 0, 0, k * (br * 0.012 - SLOPE)); const ab = 0.07 * W.idle + 0.05 * W.walk; q0.setFromAxisAngle(Z, k * (SLOPE + ab)); B[S + 'Arm'].quaternion.premultiply(q0) }
    { const st = 0.085 * W.idle + 0.03 * W.walk + 0.02 * W.run; for (const [S, k] of [['Left', -1], ['Right', 1]] as const) { q0.setFromAxisAngle(Z, st * k); B[S + 'UpLeg'].quaternion.premultiply(q0); q0.setFromAxisAngle(Z, -st * k * 0.9); B[S + 'Foot'].quaternion.premultiply(q0); q0.setFromAxisAngle(Y, k * 0.16 * W.idle); B[S + 'Foot'].quaternion.premultiply(q0) } }
    if (air) { this.addLocal('LeftUpLeg', -0.5, 0, 0); this.addLocal('LeftLeg', 0.7, 0, 0); this.addLocal('RightUpLeg', -0.12, 0, 0); this.addLocal('RightLeg', 0.45, 0, 0); this.addLocal('LeftArm', 0, 0, 0.35); this.addLocal('RightArm', 0, 0, -0.35) }

    // ---- sitting
    this.sitW = damp(this.sitW, this.sit, 4.2, dt); if (this.recline) this.applyRecline(); else if (this.sitW > 0.002) this.applySit(this.sitW)
    // ---- arms
    if (this.gesture !== this.gCur) { this.gW = damp(this.gW, 0, 11, dt); if (this.gW < 0.04) this.gCur = this.gesture } else this.gW = damp(this.gW, this.gCur === 'none' ? 0 : 1, 6.5, dt)
    this.root.updateMatrixWorld(true)
    if (this.gCur !== 'none' && this.gW > 0.003) { const P = POSES[this.gCur](this.t); if (P.L) this.arm('Left', P.L, this.gW); if (P.R) this.arm('Right', P.R, this.gW) }
    if (this.phoneMesh) { this.phoneMesh.visible = this.gCur === 'phone' && this.gW > 0.5; if (this.phoneMesh.visible) { const f = this.restDir.RightHand; this.phoneMesh.position.copy(f).multiplyScalar(0.095).add(v0.set(0.030, 0.0, 0.035)); this.phoneMesh.quaternion.setFromUnitVectors(Y, f); (this.phoneMesh.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.5 } }
    // forearm twist follows half of the wrist roll
    for (const S of ['Left', 'Right']) { const h = B[S + 'Hand'].quaternion, a = this.restDir[S + 'ForeArm'], d = h.x * a.x + h.y * a.y + h.z * a.z; q0.set(a.x * d, a.y * d, a.z * d, h.w).normalize(); if (q0.w < 0) q0.set(-q0.x, -q0.y, -q0.z, -q0.w); B[S + 'ForeTwist'].quaternion.copy(qI).slerp(q0, 0.55) }
    this.head(dt); this.face(dt); this.feet(dt); this.coatSim(dt)
  }
  private addLocal(n: string, x: number, y: number, z: number) { this.bones[n].quaternion.multiply(q0.setFromEuler(e0.set(x, y, z))) }
  /** Rotate a bone so that its rest direction points to `dir` (character space). */
  private aim(n: string, dir: THREE.Vector3, w: number, roll?: { rest: THREE.Vector3; to: THREE.Vector3 }) {
    const b = this.bones[n], rd = this.restDir[n]; b.parent!.getWorldQuaternion(q1); this.root.getWorldQuaternion(q2); q1.premultiply(q2.invert()) // parent in character space
    q0.setFromUnitVectors(rd, dir)
    if (roll) { v3.copy(roll.rest).applyQuaternion(q0); v3.addScaledVector(dir, -v3.dot(dir)).normalize(); v4.copy(roll.to).addScaledVector(dir, -roll.to.dot(dir)).normalize(); const a = Math.atan2(v0.crossVectors(v3, v4).dot(dir), v3.dot(v4)); q0.premultiply(q2.setFromAxisAngle(dir, a)) }
    q1.invert().multiply(q0); if (b.quaternion.dot(q1) < 0) q1.set(-q1.x, -q1.y, -q1.z, -q1.w); b.quaternion.slerp(q1, w); b.updateMatrixWorld(true)
  }
  private arm(S: 'Left' | 'Right', a: ArmT, w: number) {
    const sg = S === 'Left' ? 1 : -1, ua = this.L.ua, fa = this.L.fa, t = new THREE.Vector3(...a.p); let d = t.length(); const mx = (ua + fa) * 0.985; if (d > mx) { t.multiplyScalar(mx / d); d = mx }
    const n = t.clone().normalize(), pole = new THREE.Vector3(...a.pole); pole.addScaledVector(n, -pole.dot(n)).normalize(); const ca = THREE.MathUtils.clamp((ua * ua + d * d - fa * fa) / (2 * ua * d), -1, 1), sa = Math.sqrt(1 - ca * ca)
    const el = n.clone().multiplyScalar(ca * ua).addScaledVector(pole, sa * ua), fd = t.clone().sub(el).normalize(); el.normalize()
    this.aim(S + 'Arm', el, w); this.aim(S + 'ForeArm', fd, w)
    // rest palm normal: hands in the A-pose face the body and slightly down
    const pr = v1.set(-sg * 0.72, -0.55, 0.12); const f = new THREE.Vector3(...a.fing).normalize(), pa = new THREE.Vector3(...a.palm).normalize(); this.aim(S + 'Hand', f, w, { rest: pr.clone(), to: pa })
    for (const fn of ['Index', 'Middle', 'Ring', 'Pinky']) for (let j = 1; j <= 3; j++) { const b = this.bones[`${S}Hand${fn}${j}`]; if (!b) continue; const ax = v2.crossVectors(this.restDir[S + 'Hand'], pr).normalize(); q0.setFromAxisAngle(ax, a.curl * (j === 1 ? 0.7 : 1) * (fn === 'Index' && a.curl > 0.3 ? 0.75 : 1)); b.quaternion.slerp(q0, w) }
  }
  private applyRecline() {
    const B = this.bones; B.Hips.position.set(0, 0.80, -0.16); B.Hips.quaternion.setFromAxisAngle(X, -this.recline); B.Hips.updateMatrixWorld(true)
    for (const S of ['Left', 'Right']) { const s = S === 'Left' ? 1 : -1; this.aim(S + 'UpLeg', v1.set(0.09 * s, 0.03, 0.99).normalize().clone(), 1); this.aim(S + 'Leg', v1.set(0.02 * s, -0.05, 1).normalize().clone(), 1); B[S + 'Foot'].quaternion.setFromEuler(e0.set(0.35, 0.15 * s, 0))
      if (this.gCur === 'none' || this.gW < 0.5) this.arm(S as any, { p: [0.05 * s, -0.36, 0.30], pole: [0.9 * s, -0.4, -0.5], fing: [-0.35 * s, -0.15, 0.9], palm: [0, -1, -0.1], curl: 0.25 }, 1 - this.gW) }
  }
  private applySit(w: number) {
    const B = this.bones; B.Hips.position.y = THREE.MathUtils.lerp(B.Hips.position.y, 0.545, w); B.Hips.position.z -= 0.05 * w; B.Hips.quaternion.slerp(qI, w * 0.9); B.Hips.updateMatrixWorld(true)
    for (const S of ['Left', 'Right']) { const s = S === 'Left' ? 1 : -1; this.aim(S + 'UpLeg', v1.set(0.17 * s, -0.10, 0.98).normalize().clone(), w); this.aim(S + 'Leg', v1.set(0.03 * s, -0.995, 0.05).normalize().clone(), w); this.bones[S + 'Foot'].quaternion.slerp(q0.setFromEuler(e0.set(0, 0.1 * s, 0)), w)
      if (this.gCur === 'none' || this.gW < 0.5) this.arm(S as any, { p: [-0.03 * s, -0.36, 0.33], pole: [0.8 * s, -0.6, -0.5], fing: [-0.15 * s, -0.25, 0.95], palm: [0, -1, -0.1], curl: 0.3 }, w * (1 - this.gW)) }
  }
  private head(dt: number) {
    const B = this.bones; let ty = 0, tp = 0; B.Neck.parent!.updateWorldMatrix(true, false)
    if (this.look) { v1.setFromMatrixPosition(B.Head.matrixWorld); v2.copy(this.look).sub(v1); B.Spine2.getWorldQuaternion(q1); v2.applyQuaternion(q1.invert()); const y = Math.atan2(v2.x, v2.z), p = -Math.atan2(v2.y, Math.hypot(v2.x, v2.z)); const f = Math.abs(y) > 2.2 ? 0 : 1; ty = THREE.MathUtils.clamp(y, -1.15, 1.15) * f; tp = THREE.MathUtils.clamp(p, -0.55, 0.5) * f }
    else if (this.gCur === 'phone') { ty = -0.12; tp = 0.42 } else if (this.w.idle > 0.8) { ty = Math.sin(this.t * 0.37) * Math.sin(this.t * 0.21 + 2) * 0.42; tp = Math.sin(this.t * 0.29) * 0.05 }
    this.hy = damp(this.hy, ty, 5.5, dt); this.hp = damp(this.hp, tp, 5.5, dt)
    const nod = this.talking ? Math.sin(this.t * 3.1) * 0.025 + Math.sin(this.t * 5.3) * 0.015 : 0, L = this.look || this.gCur === 'phone' ? 0.6 : 0.15
    B.Neck.quaternion.slerp(qI, L); B.Head.quaternion.slerp(qI, L); this.addLocal('Neck', this.hp * 0.35, this.hy * 0.4, 0); this.addLocal('Head', this.hp * 0.65 + nod, this.hy * 0.6, this.talking ? Math.sin(this.t * 1.3) * 0.02 : 0)
    if ((this.saccT -= dt) < 0) { this.saccT = 0.6 + Math.random() * 2.4; this.sacc.set((Math.random() - 0.5) * 0.14, (Math.random() - 0.5) * 0.06) }
    const ey = THREE.MathUtils.clamp((ty - this.hy) * 0.7, -0.4, 0.4) + this.sacc.x, ep = THREE.MathUtils.clamp((tp - this.hp) * 0.7, -0.25, 0.25) + this.sacc.y; for (const n of ['EyeL', 'EyeR']) B[n].quaternion.setFromEuler(e0.set(ep, ey, 0))
  }
  private face(dt: number) {
    if (!this.morphMeshes.length) return
    if ((this.blinkT -= dt) < 0) { this.blinkT = 1.8 + Math.random() * 3.6; this.blink = 1 }
    const bl = this.blink > 0 ? Math.sin(Math.min(1, 1 - this.blink) * Math.PI) : 0; this.blink = Math.max(0, this.blink - dt / 0.19); this.morph('blinkL', bl); this.morph('blinkR', bl)
    const T = this.talking ? 1 : 0, t = this.t, sy = Math.max(0, Math.sin(t * 11.5) * 0.6 + Math.sin(t * 7.3 + 1) * 0.5), g: Record<string, number> = { jawOpen: T * sy * 0.42, oo: T * Math.max(0, Math.sin(t * 5.1)) * 0.38, ee: T * Math.max(0, Math.sin(t * 6.7 + 2)) * 0.4, press: T * Math.max(0, Math.sin(t * 4.3 + 4) - 0.6) * 0.8, smile: Math.max(0, this.mood) * 0.55 + (T ? 0.1 : 0.05), frown: Math.max(0, -this.mood) * 0.6, browUp: T * Math.max(0, Math.sin(t * 1.9)) * 0.35, browDown: 0 }
    for (const n in g) { this.vis[n] = damp(this.vis[n] ?? 0, g[n], 16, dt); this.morph(n, this.vis[n]) }
  }
  /** Plant the feet on uneven ground: lower the pelvis to the lowest foot, then bend the higher leg. */
  private feet(dt: number) {
    if (!this.groundAt || this.sitW > 0.3 || this.recline) return; const B = this.bones, ry = this.root.position.y; this.root.updateMatrixWorld(true); const off: number[] = []
    for (const S of ['Left', 'Right']) { v1.setFromMatrixPosition(B[S + 'Foot'].matrixWorld); off.push(THREE.MathUtils.clamp(this.groundAt(v1.x, v1.z, ry) - ry, -0.24, 0.24)) }
    for (let i = 0; i < 2; i++) this.footOff[i] = damp(this.footOff[i], off[i], 14, dt)
    this.hipOff = damp(this.hipOff, Math.min(0, this.footOff[0], this.footOff[1]), 12, dt); if (Math.abs(this.footOff[0]) + Math.abs(this.footOff[1]) < 0.004) return
    B.Hips.position.y += this.hipOff; B.Hips.updateMatrixWorld(true); this.root.getWorldQuaternion(q2); const inv = q2.clone().invert()
    ;['Left', 'Right'].forEach((S, i) => {
      const lift = this.footOff[i] - this.hipOff; if (lift < 0.004) return; const up = B[S + 'UpLeg'], lg = B[S + 'Leg'], ft = B[S + 'Foot']
      const h = v1.setFromMatrixPosition(up.matrixWorld).clone(), kn = v1.setFromMatrixPosition(lg.matrixWorld).clone(), f = v1.setFromMatrixPosition(ft.matrixWorld).clone(), fq = ft.getWorldQuaternion(new THREE.Quaternion()); f.y += lift
      const a = kn.distanceTo(h), b = f.clone().setY(f.y - lift).distanceTo(kn), t = f.clone().sub(h).applyQuaternion(inv), d = Math.min(t.length(), (a + b) * 0.998), n = t.normalize(), ca = THREE.MathUtils.clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), pole = kn.sub(h).applyQuaternion(inv).add(v0.set(0, 0, 0.25)); pole.addScaledVector(n, -pole.dot(n)).normalize()
      const kd = n.clone().multiplyScalar(ca * a).addScaledVector(pole, Math.sqrt(1 - ca * ca) * a), sd = n.clone().multiplyScalar(d).sub(kd).normalize(); this.aim(S + 'UpLeg', kd.normalize(), 1); this.aim(S + 'Leg', sd, 1); lg.getWorldQuaternion(q1); ft.quaternion.copy(q1.invert().multiply(fq)); ft.updateMatrixWorld(true)
    })
  }
  /** Four damped pendulums drive the skirt of the coat; thighs push the panels out so legs never cut through. */
  private coatSim(dt: number) {
    const B = this.bones; if (!B.CoatFL) return; B.Hips.updateMatrixWorld(true); v1.setFromMatrixPosition(B.Hips.matrixWorld); if (this.first) { this.lastHip.copy(v1); this.first = false }
    v2.copy(v1).sub(this.lastHip).divideScalar(Math.max(dt, 1e-3)); this.lastHip.copy(v1); if (v2.length() > 12) v2.set(0, 0, 0); this.root.getWorldQuaternion(q1); v2.applyQuaternion(q1.invert()); v3.copy(v2).sub(this.hv).divideScalar(Math.max(dt, 1e-3)).clampLength(0, 40); this.hv.lerp(v2, 0.5)
    const pit = (n: string) => { const q = B[n].quaternion; v4.copy(this.restDir[n]).applyQuaternion(q); return Math.atan2(-v4.z, -v4.y) }, lp = pit('LeftUpLeg'), rp = pit('RightUpLeg')
    const N = ['CoatFL', 'CoatFR', 'CoatBL', 'CoatBR'], wind = Math.sin(this.t * 1.7) * 0.02 + Math.sin(this.t * 2.9) * 0.012, drag = Math.min(this.hv.z, 6) * 0.045, sub = Math.max(1, Math.ceil(dt / 0.012)), h = dt / sub
    for (let i = 0; i < 4; i++) {
      const c = this.coat[i], front = i < 2, left = i % 2 === 0, th = left ? lp : rp, B_ = Math.min(rp, lp), Bm = Math.max(rp, lp)
      for (let s = 0; s < sub; s++) {
        const tp = drag * (front ? 0.55 : 1) + wind * (front ? -1 : 1), ap = -(c.p - tp) * 95 - c.vp * 10 + v3.z * 1.1, ar = -(c.r - (left ? 0.03 : -0.03)) * 95 - c.vr * 10 - v3.x * 0.9
        c.vp += ap * h; c.vr += ar * h; c.p += c.vp * h; c.r += c.vr * h
        if (front) { const lim = Math.min(th * 0.86, B_ * 0.55 + 0.03) ; if (c.p > lim) { c.p = lim; if (c.vp > 0) c.vp *= -0.1 } } else { const lim = Math.max(th * 0.80, Bm * 0.55 - 0.03); if (c.p < lim) { c.p = lim; if (c.vp < 0) c.vp *= -0.1 } }
        c.p = THREE.MathUtils.clamp(c.p, -1.35, 1.0); c.r = THREE.MathUtils.clamp(c.r, -0.4, 0.4)
      }
      B[N[i]].quaternion.setFromEuler(e0.set(c.p, 0, c.r))
    }
  }
  /** Freeze helper for photo/portrait mode. */
  resetSprings() { this.first = true; this.coat.forEach((c) => (c.p = c.r = c.vp = c.vr = 0)) }
}
export { wrap }
