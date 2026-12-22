import * as THREE from 'three'
import { canvas, toTex } from '../tex'
import { addMat } from './mats'
import type { Geo } from './kit'

let n = 0
export interface SignOpt { w?: number; h?: number; bg?: string | null; fg?: string; font?: string; sub?: string; size?: number; glow?: number; align?: CanvasTextAlign; accent?: string; icon?: string; metal?: boolean }
/** Text rendered to a texture; returned as a material name for use with Geo.quad. */
export function textMat(text: string, o: SignOpt = {}) {
  const W = o.w ?? 1024, H = o.h ?? 256, [c, g] = canvas(W, H); g.clearRect(0, 0, W, H); if (o.bg) { g.fillStyle = o.bg; g.fillRect(0, 0, W, H) }
  if (o.accent) { g.fillStyle = o.accent; g.fillRect(0, 0, W * 0.02 + 6, H) }
  let s = o.size ?? H * 0.5; const al = o.align ?? 'center', x = al === 'center' ? W / 2 : W * 0.07, f = o.font ?? '600 %px "Inter", system-ui, sans-serif'; g.fillStyle = o.fg ?? '#fff'; g.textAlign = al; g.textBaseline = 'middle'
  const L = text.split('\n'); for (;;) { g.font = f.replace('%', String(s | 0)); if (Math.max(...L.map((t) => g.measureText(t).width)) < W * (o.accent ? 0.86 : 0.94) || s < 12) break; s *= 0.94 }
  const sub = o.sub ? s * 0.5 : 0, tot = L.length * s * 1.12 + (sub ? sub * 1.3 : 0); let y = H / 2 - tot / 2 + s * 0.56; for (const t of L) { g.fillText(t, x, y); y += s * 1.12 } if (o.sub) { g.globalAlpha = 0.75; g.font = f.replace('600', '500').replace('%', String(sub | 0)); g.fillText(o.sub, x, y - s * 0.56 + sub * 0.75) }
  const t = toTex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; const k = `txt${n++}`, m = new THREE.MeshStandardMaterial({ map: t, transparent: !o.bg, roughness: 0.45, metalness: o.metal ? 0.8 : 0, alphaTest: o.bg ? 0 : 0.04, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }); if (o.glow) { m.emissive.set(0xffffff); m.emissiveMap = t; m.emissiveIntensity = o.glow } m.userData.noShadow = true; m.userData.sign = o.glow ?? 0
  addMat(k, m); return k
}
export function sign(g: Geo, text: string, x: number, y: number, z: number, w: number, h: number, ry: number, o: SignOpt = {}) { const k = textMat(text, { w: Math.min(2048, Math.round((1024 * Math.max(1, w / 3)) / 4) * 4), h: Math.round((Math.min(2048, (1024 * Math.max(1, w / 3)) | 0) * h) / w), ...o }); g.quad(k, x, y, z, w, h, ry); return k }
