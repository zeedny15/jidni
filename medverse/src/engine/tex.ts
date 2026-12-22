import * as THREE from 'three'
/** Small procedural texture kit (all original, generated at load time). */
export function rngFrom(seed: number) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
export function canvas(w: number, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })!] as const }
export let MAX_ANISO = 8
export function setAniso(n: number) { MAX_ANISO = n }
export function toTex(c: HTMLCanvasElement, srgb = true, rep = 1, repY = rep) {
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, repY); t.anisotropy = MAX_ANISO
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t
}
/** Tileable value-noise fbm in [0,1]. */
export function tileNoise(n: number, freq: number, oct: number, seed: number) {
  const out = new Float32Array(n * n); let amp = 1, tot = 0
  for (let o = 0; o < oct; o++) {
    const f = freq << o, r = rngFrom(seed + o * 77), g = new Float32Array(f * f); for (let i = 0; i < g.length; i++) g[i] = r()
    for (let y = 0; y < n; y++) { const fy = (y / n) * f, y0 = fy | 0, y1 = (y0 + 1) % f, ty = fy - y0, sy = ty * ty * (3 - 2 * ty)
      for (let x = 0; x < n; x++) { const fx = (x / n) * f, x0 = fx | 0, x1 = (x0 + 1) % f, tx = fx - x0, sx = tx * tx * (3 - 2 * tx)
        out[y * n + x] += amp * ((g[y0 * f + x0] * (1 - sx) + g[y0 * f + x1] * sx) * (1 - sy) + (g[y1 * f + x0] * (1 - sx) + g[y1 * f + x1] * sx) * sy) } }
    tot += amp; amp *= 0.5
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot; return out
}
export function normalFrom(h: Float32Array, n: number, k: number, rep = 1) {
  const [c, g] = canvas(n), im = g.createImageData(n, n), d = im.data
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const l = h[y * n + ((x + n - 1) % n)], r = h[y * n + ((x + 1) % n)], u = h[((y + n - 1) % n) * n + x], b = h[((y + 1) % n) * n + x]
    let nx = (l - r) * k, ny = (b - u) * k, nz = 1; const q = 1 / Math.hypot(nx, ny, nz), i = (y * n + x) * 4
    d[i] = (nx * q * 0.5 + 0.5) * 255; d[i + 1] = (ny * q * 0.5 + 0.5) * 255; d[i + 2] = (nz * q * 0.5 + 0.5) * 255; d[i + 3] = 255
  }
  g.putImageData(im, 0, 0); return toTex(c, false, rep)
}
export function pixels(n: number, f: (x: number, y: number, i: number) => [number, number, number], srgb = true, rep = 1) {
  const [c, g] = canvas(n), im = g.createImageData(n, n), d = im.data
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, v = f(x, y, i); d[i * 4] = v[0]; d[i * 4 + 1] = v[1]; d[i * 4 + 2] = v[2]; d[i * 4 + 3] = 255 }
  g.putImageData(im, 0, 0); return toTex(c, srgb, rep)
}
let _weave: THREE.Texture | null = null
export function weaveNormal() {
  if (_weave) return _weave; const n = 128, h = new Float32Array(n * n), r = rngFrom(4), p = 8
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = Math.sin((x / p) * Math.PI) ** 2, b = Math.sin((y / p) * Math.PI) ** 2, o = ((x / p | 0) + (y / p | 0)) % 2; h[y * n + x] = (o ? a * 0.8 + b * 0.25 : b * 0.8 + a * 0.25) + r() * 0.18 }
  return (_weave = normalFrom(h, n, 1.3))
}
