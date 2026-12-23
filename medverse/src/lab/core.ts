import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { bindAtm } from '../engine/atmosphere'
import type { BlockId } from '../data/blocks'

export interface PartDef { id: string; name: string; desc: string; layer: string; ex?: [number, number, number]; at?: THREE.Vector3 }
export interface Part extends PartDef { objs: THREE.Object3D[]; base: THREE.Vector3[]; at: THREE.Vector3 }
export type Ctl = { id: string; name: string; k: 'range'; min: number; max: number; step: number; v: number; u?: string; hint?: string } | { id: string; name: string; k: 'toggle'; v: boolean; hint?: string } | { id: string; name: string; k: 'pick'; v: string; opts: [string, string][]; hint?: string }
export type Read = [string, string, string?]
export const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)

const GLSL_N = `
float lh(vec3 p){ p = fract(p*0.3183099+vec3(.1,.17,.13)); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float ln3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(mix(lh(i),lh(i+vec3(1,0,0)),f.x),mix(lh(i+vec3(0,1,0)),lh(i+vec3(1,1,0)),f.x),f.y),mix(mix(lh(i+vec3(0,0,1)),lh(i+vec3(1,0,1)),f.x),mix(lh(i+vec3(0,1,1)),lh(i+vec3(1,1,1)),f.x),f.y),f.z); }
float lfbm(vec3 p){ return ln3(p)*0.52+ln3(p*2.03+3.1)*0.28+ln3(p*4.1+7.7)*0.14+ln3(p*8.3+1.3)*0.06; }
float lo(float w, float f){ return 1.0 - smoothstep(0.12, 0.42, w*f); }
float lfbmL(vec3 p, float w){ return 0.5 + (ln3(p)-0.5)*0.52*lo(w,1.0)+(ln3(p*2.03+3.1)-0.5)*0.28*lo(w,2.03)+(ln3(p*4.1+7.7)-0.5)*0.14*lo(w,4.1)+(ln3(p*8.3+1.3)-0.5)*0.06*lo(w,8.3); }`
export interface TOpt { rough?: number; coat?: number; bump?: number; scale?: number; mott?: number; fiber?: [number, number, number]; side?: THREE.Side; op?: number; cut?: boolean; emis?: number; vc?: boolean; metal?: number; vert?: { head: string; body: string; u: Record<string, THREE.IUniform> }; frag?: string; fragHead?: string; fresnel?: number }
export interface TMat extends THREE.MeshPhysicalMaterial { uHi: { value: number }; uDim: { value: number } }
/** Wet living tissue: object-space noise drives colour mottling, roughness and micro-relief. */
export function tissue(color: THREE.ColorRepresentation, o: TOpt = {}): TMat {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: o.rough ?? 0.42, metalness: o.metal ?? 0, clearcoat: o.coat ?? 0.55, clearcoatRoughness: 0.24, side: o.side ?? THREE.FrontSide, transparent: (o.op ?? 1) < 1 || !!o.fresnel, opacity: o.op ?? 1, depthWrite: (o.op ?? 1) >= 0.9 && !o.fresnel, vertexColors: !!o.vc }) as unknown as TMat
  if (o.emis) { m.emissive.set(color); m.emissiveIntensity = o.emis }
  m.uHi = { value: 0 }; m.uDim = { value: 0 }; const f = o.fiber ?? [1, 1, 1]
  m.onBeforeCompile = (s) => {
    bindAtm(s); s.uniforms.uHi = m.uHi; s.uniforms.uDim = m.uDim; if (o.vert) Object.assign(s.uniforms, o.vert.u)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;' + (o.vert?.head ?? '')).replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position;' + (o.vert?.body ?? ''))
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; uniform float uHi, uDim;' + GLSL_N + (o.fragHead ?? ''))
      .replace('#include <color_fragment>', `#include <color_fragment>\nvec3 lq = vOP * ${(o.scale ?? 40).toFixed(2)} * vec3(${f.map((x) => x.toFixed(3)).join(',')}); vec3 lw = fwidth(lq); float lnz = lfbmL(lq, max(lw.x, max(lw.y, lw.z))); diffuseColor.rgb *= mix(1.0, 0.55 + 0.9 * lnz, ${(o.mott ?? 0.5).toFixed(3)});${o.frag ?? ''}\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.33))) * 0.45, uDim * 0.72);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (lnz - 0.5) * 0.35, 0.08, 1.0);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{ float bk = ${(o.bump ?? 0.35).toFixed(3)}; vec3 sx = dFdx(vViewPosition), sy = dFdy(vViewPosition); float hx = dFdx(lnz), hy = dFdy(lnz); vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1); vec3 gr = sign(dt) * (hx * r1 + hy * r2) * bk * 0.05 * lo(max(lw.x, max(lw.y, lw.z)), 1.6); normal = normalize(abs(dt) * normal + gr); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n{ float fr = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.4); totalEmissiveRadiance += uHi * (vec3(1.0, 0.72, 0.38) * (0.10 + fr * 0.9) + diffuseColor.rgb * 0.18);${o.fresnel ? ` diffuseColor.a = mix(diffuseColor.a, 1.0, fr * ${o.fresnel.toFixed(2)});` : ''} }`)
  }
  m.customProgramCacheKey = () => 'lab' + [o.scale ?? 40, o.mott ?? 0.5, o.bump ?? 0.35, f.join('_'), o.fresnel ?? 0, o.frag?.length ?? 0, o.vert ? o.vert.body.length + '_' + o.vert.head.length : 0].join('|')
  return m
}
const cache = new Map<string, Promise<Record<string, THREE.BufferGeometry>>>()
/** Anatomy archive with every node dequantised into one shared metric space. */
export function loadAnat(name: string) {
  let p = cache.get(name); if (p) return p
  p = new Promise((ok, no) => { const L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder); L.load(`${import.meta.env.BASE_URL}assets/anat/${name}.glb`, (g) => { const R: Record<string, THREE.BufferGeometry> = {}; g.scene.updateMatrixWorld(true); g.scene.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; let n = m.name; if (!n || /^mesh/i.test(n)) n = m.parent?.name || n; const s = m.geometry, P = s.attributes.position, N = s.attributes.normal, b = new THREE.BufferGeometry(), a = new Float32Array(P.count * 3), q = new Float32Array(P.count * 3), v = v3(), nm = new THREE.Matrix3().getNormalMatrix(m.matrixWorld); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld).toArray(a, i * 3); if (N) v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize().toArray(q, i * 3) } b.setAttribute('position', new THREE.BufferAttribute(a, 3)); if (s.index) b.setIndex(s.index.clone()); if (N) b.setAttribute('normal', new THREE.BufferAttribute(q, 3)); else b.computeVertexNormals(); R[n] = b }); ok(R) }, undefined, no) })
  cache.set(name, p); return p
}
export const curve = (p: number[][], closed = false, t = 0.5) => new THREE.CatmullRomCurve3(p.map((a) => v3(a[0], a[1], a[2])), closed, 'catmullrom', t)
/** Tube whose radius follows r(t). */
export function vtube(c: THREE.Curve<THREE.Vector3>, r: (t: number) => number, seg = 64, rs = 14, cap = true) {
  const f = c.computeFrenetFrames(seg, false), p: number[] = [], u: number[] = [], ix: number[] = [], P = v3(); for (let i = 0; i <= seg; i++) { const t = i / seg; c.getPointAt(t, P); const R = r(t), N = f.normals[i], B = f.binormals[i]; for (let j = 0; j <= rs; j++) { const a = (j / rs) * Math.PI * 2, x = Math.cos(a) * R, y = Math.sin(a) * R; p.push(P.x + N.x * x + B.x * y, P.y + N.y * x + B.y * y, P.z + N.z * x + B.z * y); u.push(t, j / rs) } }
  for (let i = 0; i < seg; i++) for (let j = 0; j < rs; j++) { const a = i * (rs + 1) + j, b = a + rs + 1; ix.push(a, b + 1, b, a, a + 1, b + 1) } if (cap) for (const [i, s] of [[0, 1], [seg, -1]]) { c.getPointAt(i / seg, P); const o = p.length / 3; p.push(P.x, P.y, P.z); u.push(i / seg, 0.5); for (let j = 0; j < rs; j++) { const a = i * (rs + 1) + j; s > 0 ? ix.push(o, a + 1, a) : ix.push(o, a, a + 1) } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); return g
}
export abstract class Lab {
  g = new THREE.Group(); parts: Part[] = []; layers: { id: string; name: string; on: boolean }[] = []; ctls: Ctl[] = []; focus: string | null = null; iso = false; ex = 0; private exS = 0; r = 2.0; rMin = 0.7; rMax = 3.6; pitch = 0.12; yaw = 0; t = 0; note = ''; hidden = new Set<string>()
  abstract id: BlockId
  abstract build(): Promise<void>
  tickLab(_dt: number) { /* per lab */ }
  onSet(_id: string, _v: any) { /* per lab */ }
  read(): Read[] { return [] }
  /** Optional live strip under the readouts. */
  strip: ((c: CanvasRenderingContext2D, w: number, h: number) => void) | null = null
  sound: { lub(k: 0 | 1, g?: number): void } | null = null
  layer(id: string, name: string, on = true) { this.layers.push({ id, name, on }) }
  part(d: PartDef, ...objs: THREE.Object3D[]) {
    for (const o of objs) { o.traverse((x) => { x.userData.part = d.id }); if (!o.parent) this.g.add(o) }
    let at = d.at; if (!at) { const b = new THREE.Box3(); this.g.updateMatrixWorld(true); const iv = this.g.matrixWorld.clone().invert(); b.setFromObject(objs[0]); at = b.getCenter(v3()).applyMatrix4(iv) } const p = { ...d, objs, base: objs.map((o) => o.position.clone()), at }; this.parts.push(p); return p
  }
  mesh(g: THREE.BufferGeometry, m: THREE.Material, sh = true) { const o = new THREE.Mesh(g, m); o.castShadow = sh; o.receiveShadow = sh; return o }
  set(id: string, v: any) { const c = this.ctls.find((q) => q.id === id); if (c) (c as any).v = v; this.onSet(id, v) }
  val<T = number>(id: string) { return (this.ctls.find((q) => q.id === id) as any)?.v as T }
  setFocus(id: string | null) { this.focus = id; this.refresh() }
  setLayer(id: string, on: boolean) { const l = this.layers.find((q) => q.id === id); if (l) l.on = on; this.refresh() }
  shown(p: Part) { return (this.layers.find((l) => l.id === p.layer)?.on ?? true) && !this.hidden.has(p.id) && !(this.iso && this.focus && p.id !== this.focus) }
  /** Reachable from the list: its layer is on and the current view contains it. */
  listed(p: Part) { return (this.layers.find((l) => l.id === p.layer)?.on ?? true) && !this.hidden.has(p.id) }
  refresh() { for (const p of this.parts) { const v = this.shown(p); for (const o of p.objs) o.visible = v } }
  tick(dt: number) {
    this.t += dt; this.exS += (this.ex - this.exS) * (1 - Math.exp(-7 * dt)); const F = this.focus
    for (const p of this.parts) { if (p.ex) p.objs.forEach((o, i) => o.position.set(p.base[i].x + p.ex![0] * this.exS, p.base[i].y + p.ex![1] * this.exS, p.base[i].z + p.ex![2] * this.exS)); const hi = F === p.id ? 1 : 0, dim = F && F !== p.id ? 1 : 0; for (const o of p.objs) o.traverse((x) => { const m = (x as THREE.Mesh).material as TMat; if (m?.uHi) { m.uHi.value += (hi * (0.75 + 0.25 * Math.sin(this.t * 4)) - m.uHi.value) * Math.min(1, dt * 9); m.uDim.value += (dim - m.uDim.value) * Math.min(1, dt * 8) } }) }
    this.tickLab(dt)
  }
  anchor(p: Part, out: THREE.Vector3) { out.copy(p.at); if (p.ex) out.set(out.x + p.ex[0] * this.exS, out.y + p.ex[1] * this.exS, out.z + p.ex[2] * this.exS); return this.g.localToWorld(out) }
  dispose() { this.g.removeFromParent(); this.g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { if (!m.userData.shared) m.geometry.dispose(); const a = m.material as any; (Array.isArray(a) ? a : [a]).forEach((x: any) => x.dispose()) } }) }
}
export const smooth = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp
