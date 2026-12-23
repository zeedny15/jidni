import * as THREE from 'three'
import { bindAtm } from '../atmosphere'
import { def } from '../materials'
import { canvas, normalFrom, pixels, rngFrom, tileNoise, toTex } from '../tex'

export const NIGHT = { value: 0 }
const lib = new Map<string, THREE.Material>(), indoorLib = new Map<string, THREE.Material>()
let indoorEnv: THREE.Texture | null = null
export function setIndoorEnv(t: THREE.Texture) { indoorEnv = t; for (const m of indoorLib.values()) (m as THREE.MeshStandardMaterial).envMap = t }
export const getIndoorEnv = () => indoorEnv
const mk = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o })
const cl = (x: number) => Math.max(0, Math.min(255, x))

/** Tiled slab surface: colour + normal, with grout lines and per-tile tone. */
function tiles(n: number, nx: number, ny: number, base: [number, number, number], varia: number, grout: number, gcol: number, seed: number, noiseK = 10, bond = false) {
  const N = tileNoise(n, 6, 5, seed), F = tileNoise(n, 48, 2, seed + 5), r = rngFrom(seed), tone = Array.from({ length: nx * ny * 2 }, () => (r() - 0.5) * varia), h = new Float32Array(n * n)
  const c = pixels(n, (x, y, i) => { const ty = Math.floor((y / n) * ny), sh = bond && ty % 2 ? 0.5 : 0; let fx = (x / n) * nx + sh; const tx = Math.floor(fx) % nx; fx -= Math.floor(fx); const fy = (y / n) * ny - ty, e = Math.min(Math.min(fx, 1 - fx) * (n / nx), Math.min(fy, 1 - fy) * (n / ny)), g = e < grout ? 1 : 0, t = tone[ty * nx + tx], k = (N[i] - 0.5) * noiseK * 2 + (F[i] - 0.5) * noiseK; h[i] = (g ? 0 : Math.min(1, e / (grout * 2.5))) + F[i] * 0.10 + t * 0.004; return g ? [gcol, gcol * 0.97, gcol * 0.92] : [cl(base[0] + t + k), cl(base[1] + t + k), cl(base[2] + t * 0.95 + k)] })
  return { c, n: normalFrom(h, n, 2.2) }
}
function noisy(n: number, base: [number, number, number], amp: number, fine: number, seed: number, bump = 1.2) { const N = tileNoise(n, 5, 5, seed), F = tileNoise(n, 64, 2, seed + 3); const c = pixels(n, (_x, _y, i) => { const k = (N[i] - 0.5) * amp * 2 + (F[i] - 0.5) * fine * 2; return [cl(base[0] + k), cl(base[1] + k), cl(base[2] + k)] }); const h = F.map((f, i) => f * 0.7 + N[i] * 0.6); return { c, n: normalFrom(h, n, bump) } }
const rep = (t: { c: THREE.Texture; n: THREE.Texture }, m: number, my = m) => { t.c.repeat.set(1 / m, 1 / my); t.n.repeat.set(1 / m, 1 / my); return { map: t.c, normalMap: t.n } }

function woodTex(seed: number, a: [number, number, number], b: [number, number, number]) { const n = 512, N = tileNoise(n, 4, 5, seed), r = rngFrom(seed), pl = 6, off = Array.from({ length: pl }, () => r() * 9), tn = Array.from({ length: pl }, () => (r() - 0.5) * 0.35), h = new Float32Array(n * n); const c = pixels(n, (x, y, i) => { const p = Math.floor((x / n) * pl), fx = ((x / n) * pl) % 1, e = Math.min(fx, 1 - fx), w = Math.sin((fx * 5 + off[p] + N[(i + p * 7919) % (n * n)] * 5 + Math.sin((y / n) * 6.283 + off[p]) * 0.35) * 5) * 0.5 + 0.5, k = Math.max(0, Math.min(1, w * 0.55 + N[i] * 0.4 + tn[p])), g = e < 0.02 ? 0.45 : 1; h[i] = g + w * 0.08; return [cl((a[0] + (b[0] - a[0]) * k) * g), cl((a[1] + (b[1] - a[1]) * k) * g), cl((a[2] + (b[2] - a[2]) * k) * g)] }); return { c, n: normalFrom(h, n, 1.5) } }

/** Curtain-wall glass with ray-traced fake rooms behind it, so facades read as inhabited buildings. */
function facadeGlass() {
  const m = new THREE.MeshStandardMaterial({ color: 0x0a0d10, roughness: 0.055, metalness: 0, vertexColors: true }); m.envMapIntensity = 1.75; m.userData.facade = true
  m.onBeforeCompile = (sh) => {
    bindAtm(sh); sh.uniforms.uNight = NIGHT
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;').replace('#include <project_vertex>', '#include <project_vertex>\nvWp = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz; vWn = normalize( mat3( modelMatrix ) * normal );')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWp; varying vec3 vWn; uniform float uNight; float hs( vec3 p ){ p = fract( p * vec3( .1031, .1030, .0973 ) ); p += dot( p, p.yzx + 33.33 ); return fract( ( p.x + p.y ) * p.z ); }`)
      .replace('#include <emissivemap_fragment>', `
{ vec3 n = normalize( vWn ), tx = normalize( cross( vec3( 0., 1., 0. ), n ) ), V = normalize( vWp - cameraPosition );
  vec3 rm = vec3( 4.8, 4.2, 5.5 ); vec2 uv = vec2( dot( vWp, tx ), vWp.y ) / rm.xy; vec2 id = floor( uv ); vec2 f = fract( uv );
  vec3 ro = vec3( f, 0.0 ), rd = vec3( dot( V, tx ) / rm.x, V.y / rm.y, max( -dot( V, n ), 0.02 ) / rm.z );
  vec3 t3 = vec3( ( ( rd.x > 0. ? 1. : 0. ) - ro.x ) / rd.x, ( ( rd.y > 0. ? 1. : 0. ) - ro.y ) / rd.y, 1.0 / rd.z ); float t = min( t3.x, min( t3.y, t3.z ) ); vec3 h = ro + rd * t;
  float rnd = hs( vec3( id, floor( dot( vWp, n ) * .2 ) + 3. ) ), r2 = hs( vec3( id.yx, 9. ) ); float lit = step( 0.42 - uNight * 0.12, rnd );
  vec3 wall = mix( vec3( .62, .58, .52 ), mix( vec3( .45, .56, .62 ), vec3( .72, .62, .46 ), r2 ), .5 ); vec3 cc;
  if ( t == t3.z ) { cc = wall * .8; float sh = step( .18, h.x ) * step( h.x, .62 ) * step( h.y, .55 ) * step( .3, r2 ); cc = mix( cc, vec3( .22, .17, .13 ) * ( .7 + .5 * hs( floor( vec3( h.xy * vec2( 22., 6. ), id.x ) ) ) ), sh ); }
  else if ( t == t3.y ) { cc = rd.y > 0. ? vec3( .8 ) : vec3( .28, .24, .2 ); if ( rd.y > 0. ) cc += lit * 3.2 * step( .32, h.x ) * step( h.x, .68 ) * step( .1, abs( fract( h.z * 3. ) - .5 ) - .1 ); }
  else cc = wall * .62;
  float dp = exp( -h.z * 1.1 ); float warm = .5 + .5 * r2; vec3 lampc = mix( vec3( .86, .94, 1. ), vec3( 1., .82, .58 ), warm );
  cc *= lit * lampc * ( .16 + .85 * uNight ) + ( 1. - uNight ) * dp * .10 * vec3( 1., .86, .7 );
  float bl = step( .72, hs( vec3( id, 21. ) ) ); float slat = .75 + .25 * step( .5, fract( vWp.y * 14. ) ); if ( bl > .5 && f.y > .35 + .5 * r2 ) cc = vec3( .55, .52, .47 ) * slat * ( ( 1. - uNight ) * .22 + lit * uNight * .35 );
  float fd = smoothstep( 70., 230., distance( vWp, cameraPosition ) ); cc = mix( cc, vec3( .085, .08, .075 ) * ( 1. - uNight ) + lit * lampc * uNight * .55, fd );
  totalEmissiveRadiance += cc * .9; }`)
  }
  m.customProgramCacheKey = () => 'facade'; return m
}

export function screenMat(draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, w = 512, h = 320, k = 0.9) { const [c, g] = canvas(w, h); draw(g, w, h); const t = toTex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; const m = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.25, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: k }); m.userData.noShadow = true; m.userData.redraw = () => { draw(g, w, h); t.needsUpdate = true }; return m }

export function buildMaterials(ext: { grass: THREE.Texture; barkC: THREE.Texture; barkN: THREE.Texture }) {
  const S = (k: string, m: THREE.Material) => lib.set(k, m)
  S('plaza', mk({ ...rep(tiles(1024, 8, 8, [176, 162, 144], 26, 1.6, 104, 1), 4.8), roughness: 0.62, normalScale: new THREE.Vector2(0.55, 0.55) }))
  S('path', mk({ ...rep(tiles(1024, 6, 12, [158, 142, 124], 30, 2.0, 96, 2, 12, true), 3), roughness: 0.78, normalScale: new THREE.Vector2(0.8, 0.8) }))
  S('asphalt', mk({ ...rep(noisy(512, [62, 61, 62], 9, 26, 3, 2.2), 3), roughness: 0.80, normalScale: new THREE.Vector2(0.7, 0.7) }))
  S('concrete', mk({ ...rep(noisy(512, [178, 170, 158], 13, 8, 4, 0.9), 4), roughness: 0.82, normalScale: new THREE.Vector2(0.4, 0.4) }))
  S('stone', mk({ ...rep(tiles(1024, 4, 6, [214, 200, 178], 16, 1.3, 128, 6, 14), 4.8, 3.6), roughness: 0.62, normalScale: new THREE.Vector2(0.4, 0.4) }))
  S('white', mk({ ...rep(tiles(512, 2, 4, [232, 228, 220], 6, 1.2, 168, 8, 4), 4.8, 4.2), roughness: 0.5, normalScale: new THREE.Vector2(0.35, 0.35) }))
  S('wood', mk({ ...rep(woodTex(9, [92, 58, 34], [168, 116, 72]), 1.2, 3), roughness: 0.55, normalScale: new THREE.Vector2(0.5, 0.5) }))
  S('oak', mk({ ...rep(woodTex(19, [170, 132, 92], [216, 182, 138]), 1.2, 3), roughness: 0.5, normalScale: new THREE.Vector2(0.4, 0.4) }))
  S('roof', mk({ ...rep(noisy(256, [150, 142, 132], 14, 20, 5, 1), 3), roughness: 0.95 }))
  S('metal', mk({ roughness: 0.32, metalness: 0.9, color: 0xb9bcc0 })); S('dark', mk({ roughness: 0.42, metalness: 0.65, color: 0x2a2d31 })); S('bronze', mk({ roughness: 0.34, metalness: 0.95, color: 0xb38a55 }))
  S('paint', mk({ roughness: 0.55 })); S('gloss', mk({ roughness: 0.22 })); S('fabric', def(mk({ roughness: 0.92 }), { MV_CLOTH: '0.500' })); S('rubber', mk({ roughness: 0.85, color: 0x1b1c1e })); S('soil', mk({ ...rep(noisy(256, [70, 52, 38], 20, 26, 31, 2), 1.5), roughness: 1 }))
  S('car', new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.04 })); S('carglass', mk({ color: 0x0b0e11, roughness: 0.04, metalness: 0.1 }))
  S('facade', facadeGlass()); { const t = facadeGlass(); t.userData.noShadow = true; S('facadeT', t) }
  const gl = new THREE.MeshStandardMaterial({ color: 0x9fb4bd, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.16, depthWrite: false }); gl.envMapIntensity = 1.3; gl.userData.noShadow = true; gl.userData.noReceive = true; S('glass', gl)
  const fr = gl.clone(); fr.opacity = 0.45; fr.roughness = 0.35; fr.color.set(0xe6efef); fr.userData = { noShadow: true, noReceive: true }; S('frost', fr)
  const lm = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xffe2b8, emissiveIntensity: 0.5, vertexColors: true }); lm.userData.noShadow = true; lm.userData.lamp = [0.25, 5]; S('lamp', lm)
  const em = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xffffff, emissiveIntensity: 1.5 }); em.userData.noShadow = true; S('panel', em)
  const emc = new THREE.ShaderMaterial({ vertexColors: true, fog: false, vertexShader: 'varying vec3 vC; void main(){ vC=color; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 vC; void main(){ gl_FragColor=vec4(vC*1.6,1.); }' }); emc.userData.noShadow = true; emc.userData.noReceive = true; S('neon', emc)
  // interior surfaces
  S('wallp', mk({ ...rep(noisy(256, [236, 233, 226], 3, 4, 41, 0.3), 3), roughness: 0.85, normalScale: new THREE.Vector2(0.15, 0.15) }))
  S('vinyl', mk({ ...rep(noisy(512, [206, 208, 206], 5, 12, 42, 0.15), 3), roughness: 0.40, normalScale: new THREE.Vector2(0.06, 0.06) }))
  { const n = 512, r = rngFrom(7), sp = new Float32Array(n * n), bcol: [number, number, number][] = [[196, 170, 140], [150, 140, 130], [232, 224, 210], [120, 104, 92]], id = new Int8Array(n * n).fill(-1); for (let k = 0; k < 2600; k++) { const x = r() * n, y = r() * n, s = 1 + r() * r() * 7, t = (r() * 4) | 0, a = r() * 3; for (let i = -s; i <= s; i++) for (let j = -s; j <= s; j++) if (Math.abs(i * Math.cos(a) + j * Math.sin(a)) + Math.abs(j) * 0.7 < s * 0.8) id[(((y + j) | 0) + n) % n * n + ((((x + i) | 0) + n) % n)] = t } const F = tileNoise(n, 8, 4, 2); S('terrazzo', mk({ map: (() => { const t = pixels(n, (_x, _y, i) => { const b = id[i] < 0 ? [222, 214, 202] : bcol[id[i]], k = (F[i] - 0.5) * 12; return [cl(b[0] + k), cl(b[1] + k), cl(b[2] + k)] }); t.repeat.set(1 / 2.2, 1 / 2.2); return t })(), roughness: 0.18 })); void sp }
  S('ceil', mk({ emissive: 0xfff6ea, emissiveIntensity: 0.16, ...rep(tiles(512, 4, 4, [238, 237, 233], 2, 1.6, 205, 44, 3), 2.4), roughness: 0.95, normalScale: new THREE.Vector2(0.5, 0.5) }))
  S('carpet', def(mk({ ...rep(noisy(256, [120, 116, 112], 8, 40, 45, 2.4), 1.2), roughness: 1 }), { MV_CLOTH: '0.300' }))
  ext.grass.wrapS = ext.grass.wrapT = THREE.RepeatWrapping; const gm = mk({ map: ext.grass, roughness: 0.95 }); gm.color.setRGB(1.35, 1.5, 0.85)
  gm.onBeforeCompile = (sh) => { bindAtm(sh); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vGw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGw = position.xz;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vGw;').replace('#include <map_fragment>', 'vec4 g1 = texture2D( map, vGw / 3.7 ), g2 = texture2D( map, vGw.yx / 17.3 + .3 ), g3 = texture2D( map, vGw / 61. ); diffuseColor.rgb *= mix( g1.rgb, g2.rgb, .45 ) * ( .55 + 2.2 * g3.g );') }
  gm.customProgramCacheKey = () => 'grassg'; S('grass', gm)
  S('bark', mk({ map: ext.barkC, normalMap: ext.barkN, roughness: 0.95 }))
  for (const t of [ext.barkC, ext.barkN]) { t.wrapS = t.wrapT = THREE.RepeatWrapping }
}
export function mat(k: string) { const m = lib.get(k); if (!m) throw new Error('material ' + k); return m }
export function addMat(k: string, m: THREE.Material) { lib.set(k, m); return m }
/** Same surface lit by the neutral interior probe instead of the sky. */
export function imat(k: string) { let m = indoorLib.get(k); if (m) return m; const s = mat(k); if (!(s as any).isMeshStandardMaterial || s.userData.facade || k === 'glass') { return s } m = s.clone(); m.onBeforeCompile = s.onBeforeCompile; m.customProgramCacheKey = s.customProgramCacheKey; m.userData = { ...s.userData }; (m as THREE.MeshStandardMaterial).envMap = indoorEnv; (m as THREE.MeshStandardMaterial).envMapIntensity = 0.74; indoorLib.set(k, m); return m }
export const allMats = () => [...lib.values(), ...indoorLib.values()]
export function indoorProbe(r: THREE.WebGLRenderer) {
  const s = new THREE.Scene(), g = new THREE.BoxGeometry(12, 5, 12), c = (h: number, i = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(h).multiplyScalar(i), side: THREE.BackSide })
  s.add(new THREE.Mesh(g, [c(0xe8e2d8, 0.60), c(0xffd9a8, 1.0), c(0xf4f4f2, 0.85), c(0xb8b0a4, 0.62), c(0xe8e4dc, 0.60), c(0xe8e4dc, 0.60)]))
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(5.0, 4.9, 4.6) })); p.rotation.x = Math.PI / 2; p.position.set(i * 3.4, 2.4, j * 3.6); s.add(p) }
  const w = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.0, 2.2, 1.35) })); w.position.set(-5.9, 0.3, 0); w.rotation.y = Math.PI / 2; s.add(w)
  const p = new THREE.PMREMGenerator(r), t = p.fromScene(s, 0.03, 0.1, 40).texture; p.dispose(); return t
}
