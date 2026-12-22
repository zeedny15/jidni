import * as THREE from 'three'
import { bindAtm } from '../atmosphere'
import { loadGLB, loadTex } from '../avatar'
import { def } from '../materials'
import { rngFrom } from '../tex'

const WIND = `
uniform float uTime, uWind;
vec3 mvSway( vec3 p, vec4 c, vec3 wp ){ float h = c.b * c.b; float g = sin( uTime * .55 + wp.x * .06 + wp.z * .05 ) * .5 + .5; float a = ( .35 + .65 * g ) * uWind;
 p.x += h * a * ( .16 * sin( uTime * 1.1 + wp.x * .3 ) + .10 ); p.z += h * a * .10 * sin( uTime * .9 + wp.z * .3 + 1. );
 #ifdef MV_LEAF
 float f = c.g * 6.283; p += vec3( sin( uTime * 3.1 + f * 3. + wp.x ), sin( uTime * 4.3 + f * 5. ) * .6, cos( uTime * 3.7 + f * 4. + wp.z ) ) * .022 * a;
 #endif
 return p; }`
const IW = 'vec3( instanceMatrix[3].x, 0., instanceMatrix[3].z )'
function windy<T extends THREE.Material>(m: T, leaf: boolean, key: string): T {
  if (leaf) def(m, { MV_LEAF: 1 })
  m.onBeforeCompile = (sh) => {
    bindAtm(sh)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${key.includes('depth') ? 'attribute vec4 color;' : ''}${WIND}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n transformed = mvSway( transformed, vec4( color${key.includes('depth') ? '' : '.rgb, 1.'} ), ${IW} );`)
    sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', leaf ? 'diffuseColor.rgb *= vColor.r * ( .78 + .5 * vColor.g );' : '').replace('#include <alphatest_fragment>', leaf ? '{ vec2 dq = fwidth( vMapUv ) * 512.; float ml = max( 0., log2( max( dq.x, dq.y ) ) ); diffuseColor.a *= 1. + ml * .32; if ( diffuseColor.a < .42 ) discard; }' : '#include <alphatest_fragment>')
  }
  m.customProgramCacheKey = () => key; return m
}
interface Kind { parts: { hi: THREE.InstancedMesh; lo: THREE.InstancedMesh }[]; items: { x: number; y: number; z: number; s: number; m: THREE.Matrix4; c: THREE.Color }[] }

export class Vegetation {
  group = new THREE.Group()
  private kinds: Record<string, Kind> = {}
  private last = new THREE.Vector3(1e9, 0, 0); private lastF = new THREE.Vector3()
  nearR = 26; farR = 260
  grass: THREE.InstancedMesh | null = null
  private grassU = { uC: { value: new THREE.Vector3() }, uMask: { value: null as THREE.Texture | null }, uR: { value: 22 } }
  private src: Record<string, THREE.BufferGeometry> = {}
  static async load() {
    const v = new Vegetation(), [g, bc, bn, oak, ash, aspen] = await Promise.all([loadGLB('tex/trees.glb'), loadTex('tex/bark_c.webp'), loadTex('tex/bark_n.webp', false), loadTex('tex/leaf_oak.webp'), loadTex('tex/leaf_ash.webp'), loadTex('tex/leaf_aspen.webp')])
    g.scene.updateMatrixWorld(true)
    g.scene.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const s = m.geometry, n = s.attributes.position.count, b = new THREE.BufferGeometry(), P = new Float32Array(n * 3), N = new Float32Array(n * 3), t = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m.matrixWorld)
      for (let i = 0; i < n; i++) { t.fromBufferAttribute(s.attributes.position, i).applyMatrix4(m.matrixWorld).toArray(P, i * 3); t.fromBufferAttribute(s.attributes.normal, i).applyMatrix3(nm).normalize().toArray(N, i * 3) }
      const U = new Float32Array(n * 2); for (let i = 0; i < n; i++) { U[i * 2] = s.attributes.uv.getX(i); U[i * 2 + 1] = s.attributes.uv.getY(i) }
      b.setAttribute('position', new THREE.BufferAttribute(P, 3)); b.setAttribute('normal', new THREE.BufferAttribute(N, 3)); b.setAttribute('uv', new THREE.BufferAttribute(U, 2)); b.setAttribute('color', s.attributes.color); b.setIndex(s.index); b.computeBoundingSphere(); v.src[m.name || o.parent!.name] = b })
    for (const t of [bc, bn]) t.wrapS = t.wrapT = THREE.RepeatWrapping
    const bark = windy(new THREE.MeshStandardMaterial({ map: bc, normalMap: bn, roughness: 0.95, vertexColors: true }), false, 'bark'), bd = windy(new THREE.MeshDepthMaterial(), false, 'barkdepth')
    const leaf = (t: THREE.Texture, c: number[]) => { const m = windy(new THREE.MeshStandardMaterial({ map: t, roughness: 0.72, side: THREE.DoubleSide, vertexColors: true }), true, 'leaf'); m.color.setRGB(c[0], c[1], c[2]); m.envMapIntensity = 0.8; return m }
    const ld = (t: THREE.Texture) => windy(new THREE.MeshDepthMaterial({ map: t, side: THREE.DoubleSide, alphaTest: 0.4 }), true, 'leafdepth')
    const L: Record<string, [THREE.Texture, number[]]> = { oak: [oak, [1.35, 1.35, 0.95]], oakb: [oak, [1.7, 1.45, 0.75]], ash: [ash, [1.45, 1.5, 0.95]], aspen: [aspen, [1.45, 1.2, 0.75]], bush: [ash, [1.05, 1.3, 0.85]] }
    v.mk = (k, n) => {
      const [t, c] = L[k], lm = leaf(t, c), dm = ld(t), K: Kind = { parts: [], items: [] }
      const im = (g: THREE.BufferGeometry, m: THREE.Material, d: THREE.Material, sh: boolean) => { const i = new THREE.InstancedMesh(g, m, n); i.customDepthMaterial = d; i.castShadow = sh; i.receiveShadow = true; i.frustumCulled = false; i.count = 0; i.instanceMatrix.setUsage(THREE.DynamicDrawUsage); v.group.add(i); return i }
      if (k !== 'bush') K.parts.push({ hi: im(v.src[k + '_b0'], bark, bd, true), lo: im(v.src[k + '_b1'], bark, bd, true) })
      K.parts.push({ hi: im(v.src[k + '_l0'], lm, dm, true), lo: im(v.src[k + '_l1'], lm, dm, true) }); return K
    }
    v.barkC = bc; v.barkN = bn; return v
  }
  barkC!: THREE.Texture; barkN!: THREE.Texture
  private mk!: (k: string, n: number) => Kind
  private pend: [string, number, number, number, number, number][] = []
  add(kind: 'oak' | 'oakb' | 'ash' | 'aspen' | 'bush', x: number, z: number, s = 1, r = Math.random() * 6.28, y = 0) { this.pend.push([kind, x, z, s, r, y]) }
  build() {
    const cnt: Record<string, number> = {}; for (const p of this.pend) cnt[p[0]] = (cnt[p[0]] ?? 0) + 1
    for (const k in cnt) this.kinds[k] = this.mk(k, cnt[k]); const rg = rngFrom(4)
    for (const [k, x, z, s, r, y] of this.pend) { const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r), new THREE.Vector3(s, s * (0.92 + rg() * 0.16), s)), t = 0.86 + rg() * 0.28; this.kinds[k].items.push({ x, y, z, s, m, c: new THREE.Color(t * (0.95 + rg() * 0.12), t, t * (0.9 + rg() * 0.1)) }) }
    this.pend = []
  }
  setGrass(count: number, mask: THREE.Texture, r = 22) {
    if (this.grass) { this.group.remove(this.grass); this.grass.geometry.dispose(); this.grass = null } if (!count) return
    this.grassU.uMask.value = mask; this.grassU.uR.value = r
    const p: number[] = [], n: number[] = [], c: number[] = [], ix: number[] = [], rg = rngFrom(8)
    for (let b = 0; b < 5; b++) { const a = rg() * 6.28, w = 0.006 + rg() * 0.004, h = 0.075 + rg() * 0.075, ox = (rg() - 0.5) * 0.11, oz = (rg() - 0.5) * 0.11, cx = Math.cos(a), cz = Math.sin(a), bd = 0.02 + rg() * 0.05; const o = p.length / 3; for (let s = 0; s < 3; s++) { const t = s / 2, ww = w * (1 - t); for (const sd of s === 2 ? [0] : [-1, 1]) { p.push(ox + cx * ww * sd - cz * bd * t * t, h * t, oz + cz * ww * sd + cx * bd * t * t); n.push(-cz * 0.35, 0.94, cx * 0.35); c.push(t, 0, 0) } } ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('blade', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix)
    const m = def(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, side: THREE.DoubleSide }), { MV_LEAF: 1 }); m.envMapIntensity = 0.7
    m.onBeforeCompile = (sh) => { bindAtm(sh); Object.assign(sh.uniforms, this.grassU)
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 blade; uniform float uTime, uWind, uR; uniform vec3 uC; uniform sampler2D uMask; varying float vT; varying float vTn;`)
        .replace('#include <begin_vertex>', `vec3 transformed = position; vec2 b0 = instanceMatrix[3].xz; vec2 wp = b0 + floor( ( uC.xz - b0 ) / ( 2. * uR ) + .5 ) * 2. * uR;
        float mk = texture2D( uMask, wp / 400. + .5 ).r; float d = length( wp - uC.xz ); float sc = step( .5, mk ) * smoothstep( uR, uR * .7, d ) * ( .7 + .6 * fract( b0.x * 7.3 + b0.y * 3.1 ) );
        vT = blade.x; vTn = fract( b0.x * 13.7 ); float gw = sin( uTime * 1.3 + wp.x * .35 + wp.y * .2 ) * .5 + .5; transformed.x += blade.x * blade.x * ( .02 + .05 * gw ) * uWind; transformed *= sc; transformed.xz += wp - instanceMatrix[3].xz;`)
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vT; varying float vTn;').replace('#include <color_fragment>', 'diffuseColor.rgb = mix( vec3( .035, .062, .014 ), mix( vec3( .15, .20, .045 ), vec3( .23, .22, .07 ), vTn ), vT );') }
    m.customProgramCacheKey = () => 'grassb'
    const im = new THREE.InstancedMesh(g, m, count), mx = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1); for (let i = 0; i < count; i++) im.setMatrixAt(i, mx.compose(new THREE.Vector3((rg() * 2 - 1) * r, 0, (rg() * 2 - 1) * r), q.setFromEuler(e.set(0, 0, 0)), one))
    im.frustumCulled = false; im.receiveShadow = true; im.castShadow = false; this.grass = im; this.group.add(im)
  }
  update(p: THREE.Vector3, f: THREE.Vector3, force = false) {
    this.grassU.uC.value.copy(p); if (!force && p.distanceToSquared(this.last) < 6 && f.dot(this.lastF) > 0.985) return
    this.last.copy(p); this.lastF.copy(f); const n2 = this.nearR ** 2
    for (const k in this.kinds) { const K = this.kinds[k]; let a = 0, b = 0; const nr = k === 'bush' ? n2 * 0.35 : n2, fr = k === 'bush' ? 90 ** 2 : this.farR ** 2
      for (const i of K.items) { const dx = i.x - p.x, dz = i.z - p.z, d = dx * dx + dz * dz; if (d > fr) continue; if (d > 45 * 45 && (dx * f.x + dz * f.z) < Math.sqrt(d) * 0.32) continue
        if (d < nr) { for (const q of K.parts) { q.hi.setMatrixAt(a, i.m); q.hi.setColorAt(a, i.c) } a++ } else { for (const q of K.parts) { q.lo.setMatrixAt(b, i.m); q.lo.setColorAt(b, i.c) } b++ } }
      for (const q of K.parts) { for (const [m, c] of [[q.hi, a], [q.lo, b]] as const) { m.count = c; m.visible = c > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true } } }
  }
}
