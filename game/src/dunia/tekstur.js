// Tekstur digambar lewat kanvas: warna, relief (peta normal), dan kekasaran/kelogaman. Pola mengikuti foto/video kampus.
import * as THREE from 'three';
import { kirim, kosongkan } from '../inti/hemat.js';

export function acak(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const buatKanvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); const g = c.getContext('2d', { willReadFrequently: true }); return [c, g]; };
const jadikan = (c, warna, ulang) => { const t = new THREE.CanvasTexture(c); if (warna) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (ulang) t.wrapS = t.wrapT = THREE.RepeatWrapping; return kirim(t); };
export function kanvas(w, h, f, { ulang = true, benih = 7 } = {}) { const [c, g] = buatKanvas(w, h); f(g, w, h, acak(benih)); return jadikan(c, true, ulang); }
/** Relief dari kanvas ketinggian (terang = menonjol), digabung dengan kekasaran dan kelogaman; lihat inti/hemat.js. */
function gabungRelief(ct, co, kuat, ulang, abu2 = false) {
  const w = ct.width, h = ct.height, baca = (c) => c.getContext('2d').getImageData(0, 0, w, h).data, d = baca(ct), m = baca(co), H = new Float32Array(w * h), q = new Uint8Array(w * h * 4); for (let i = 0; i < H.length; i++) H[i] = d[i * 4] / 255; kosongkan(ct, co);
  for (let y = 0; y < h; y++) { const a = ((y - 1 + h) % h) * w, b = y * w, e = ((y + 1) % h) * w, z = (h - 1 - y) * w; for (let x = 0; x < w; x++) { const l = (x - 1 + w) % w, r = (x + 1) % w, dx = (H[b + r] - H[b + l]) * 2 + (H[a + r] - H[a + l] + H[e + r] - H[e + l]) * .5, dy = (H[e + x] - H[a + x]) * 2 + (H[e + l] - H[a + l] + H[e + r] - H[a + r]) * .5, nx = -dx * kuat, ny = dy * kuat, n = 1 / Math.sqrt(nx * nx + ny * ny + 1), i = (z + x) * 4, j = (b + x) * 4; q[i] = nx * n * 127.5 + 128; q[i + 1] = m[j + 1]; q[i + 2] = abu2 ? 0 : m[j + 2]; q[i + 3] = ny * n * 127.5 + 128; } }
  const t = new THREE.DataTexture(q, w, h, THREE.RGBAFormat); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (ulang) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return kirim(t);
}
/** Satu set PBR. f(g warna, t tinggi, o kekasaran[G]/kelogaman[B], w, h, r). */
export function pbr(w, h, f, { ulang = true, benih = 7, kuat = 2, kasar = .9 } = {}) {
  const [c, g] = buatKanvas(w, h), [ct, t] = buatKanvas(w, h), [co, o] = buatKanvas(w, h); t.fillStyle = '#808080'; t.fillRect(0, 0, w, h); o.fillStyle = kl(kasar, 0); o.fillRect(0, 0, w, h); f(g, t, o, w, h, acak(benih));
  const n = gabungRelief(ct, co, kuat, ulang); return { map: jadikan(c, true, ulang), normalMap: n, roughnessMap: n, metalnessMap: n, defines: { STANDARD: '', RELIEF_GABUNG: '' } };
}
// Tekstur dari foto. Gambar relief berisi dua bidang abu-abu berdampingan: kiri ketinggian, kanan kekasaran.
// Bidang bertiga: arah permukaan x, y, lalu kekasaran. Gambar dibuka satu per satu dan langsung dilepas, supaya puncak memori di HP tetap rendah.
const FOTO = new Map(), RELIEF = new Map(), buka = (u) => new Promise((ok, gagal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => gagal(new Error('tekstur ' + u)); i.src = u; });
export async function siapkanFoto(daftar) {
  const [ck, k] = buatKanvas(1, 1), piksel = (i, x, w, h) => { ck.width = w; ck.height = h; k.drawImage(i, -x, 0); return k.getImageData(0, 0, w, h).data; };
  for (const [url, reliefUrl, kuat] of daftar) {
    const i = await buka(url), [c, g] = buatKanvas(i.width, i.height); g.drawImage(i, 0, 0); i.src = ''; const t = jadikan(c, true, true);
    if (!RELIEF.has(reliefUrl)) { const j = await buka(reliefUrl), h = j.height; let n;
      if (j.width === h * 3) { const x = piksel(j, 0, h, h), y = piksel(j, h, h, h), r = piksel(j, h * 2, h, h), b = new Uint8Array(h * h * 4), kait = (v) => Math.max(0, Math.min(255, 127.5 + (v - 127.5) * kuat)); for (let q = 0; q < b.length; q += 4) { b[q] = kait(x[q]); b[q + 1] = r[q]; b[q + 3] = kait(y[q]); }
        n = new THREE.DataTexture(b, h, h, THREE.RGBAFormat); n.wrapS = n.wrapT = THREE.RepeatWrapping; n.flipY = true; n.generateMipmaps = true; n.minFilter = THREE.LinearMipmapLinearFilter; n.magFilter = THREE.LinearFilter; n.anisotropy = 8; n.needsUpdate = true; kirim(n);
      } else { const w = j.width / 2, [ct, t2] = buatKanvas(w, h), [co, o] = buatKanvas(w, h); t2.drawImage(j, 0, 0); o.drawImage(j, -w, 0); n = gabungRelief(ct, co, kuat, true, true); }
      j.src = ''; RELIEF.set(reliefUrl, n); }
    FOTO.set(url, [t, RELIEF.get(reliefUrl)]);
  } ck.width = ck.height = 1;
}
export const foto = (url) => { const [map, n] = FOTO.get(url); return { map, normalMap: n, roughnessMap: n, metalnessMap: n, defines: { STANDARD: '', RELIEF_GABUNG: '' } }; };
export const selesaiFoto = () => { FOTO.clear(); RELIEF.clear(); };
const kl = (kasar, logam) => `rgb(255,${kasar * 255 | 0},${logam * 255 | 0})`, abu = (v, a = 1) => `rgba(${v | 0},${v | 0},${v | 0},${a})`;
function bintik(g, w, h, r, n, a, uk = 2) { for (let i = 0; i < n; i++) { g.fillStyle = r() < .5 ? `rgba(0,0,0,${a * r()})` : `rgba(255,255,255,${a * r()})`; const s = uk * (.4 + r()); g.fillRect(r() * w, r() * h, s, s); } }
function noda(g, w, h, r, n, a, uk) { for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, s = uk * (.4 + r()), v = r() < .5 ? 0 : 255; for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { if (x + dx < -s || x + dx > w + s || y + dy < -s || y + dy > h + s) continue; const q = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, s); q.addColorStop(0, `rgba(${v},${v},${v},${a})`); q.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = q; g.fillRect(x + dx - s, y + dy - s, 2 * s, 2 * s); } } }
const retak = (gs, w, h, r, n, l = 10) => { for (let i = 0; i < n; i++) { let x = r() * w, y = r() * h, a = r() * 6.28; const p = [[x, y]]; for (let k = 0; k < l; k++) { a += (r() - .5) * 1.1; p.push([x += Math.cos(a) * w * .035, y += Math.sin(a) * h * .035]); } for (const [g, warna, lb] of gs) { g.strokeStyle = warna; g.lineWidth = lb; g.beginPath(); p.forEach(([u, v], j) => (j ? g.lineTo(u, v) : g.moveTo(u, v))); g.stroke(); } } };

/** Derau berulang 4 kanal untuk noda dan variasi di shader: R besar, G sedang, B lelehan tegak, A halus. */
export function derau(n = 256) {
  const r = acak(31), kisi = (p, q) => { const G = Float32Array.from({ length: p * q }, r); return (x, y) => { x *= p; y *= q; const a = Math.floor(x), b = Math.floor(y); let u = x - a, v = y - b; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const g = (i, j) => G[((j % q + q) % q) * p + (i % p + p) % p]; return (g(a, b) * (1 - u) + g(a + 1, b) * u) * (1 - v) + (g(a, b + 1) * (1 - u) + g(a + 1, b + 1) * u) * v; }; };
  const F = [[[4, 4], [8, 8], [16, 16], [32, 32]], [[16, 16], [32, 32], [64, 64], [128, 128]], [[32, 3], [64, 4], [128, 6], [128, 14]], [[128, 128], [256, 256]]].map((l) => l.map(([p, q]) => kisi(p, q))), d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) F.forEach((l, k) => { let s = 0, a = .5, t = 0; for (const f of l) { s += a * f(x / n, y / n); t += a; a *= .55; } d[(y * n + x) * 4 + k] = Math.max(0, Math.min(255, ((s / t - .5) * 1.75 + .5) * 255)); });
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; t.userData.data = d.slice(); return t;
}

export const plester = () => pbr(512, 512, (g, t, o, w, h, r) => { g.fillStyle = '#f1f0ee'; g.fillRect(0, 0, w, h); noda(g, w, h, r, 26, .03, 130); bintik(g, w, h, r, 3000, .035); noda(t, w, h, r, 40, .05, 90); bintik(t, w, h, r, 14000, .20, 2.4); }, { kuat: 1.1, kasar: .92 });
export const genteng = () => pbr(1024, 1024, (g, t, o, w, h, r) => {          // 4 m x 4 m, genteng beralur dan bertumpuk
  const kol = 16, bar = 12, a = w / kol, b = h / bar; g.fillStyle = '#e8e4e0'; g.fillRect(0, 0, w, h);
  for (let j = 0; j < bar; j++) for (let i = 0; i < kol; i++) {
    const v = 190 + r() * 62, x = i * a, y = j * b, q = t.createLinearGradient(x, 0, x + a, 0); for (let k = 0; k <= 8; k++) { const u = k / 8; q.addColorStop(u, abu(70 + 120 * Math.pow(Math.sin(u * Math.PI), .75))); }
    t.fillStyle = q; t.fillRect(x, y, a + 1, b + 1); g.fillStyle = `rgb(${v},${v * (.95 + r() * .05)},${v * (.9 + r() * .08)})`; g.fillRect(x, y, a + 1, b + 1); g.fillStyle = 'rgba(30,20,15,.30)'; g.fillRect(x, y, a * .07, b); g.fillRect(x + a * .93, y, a * .07, b);
    const m = t.createLinearGradient(0, y, 0, y + b); m.addColorStop(0, 'rgba(0,0,0,.34)'); m.addColorStop(.86, 'rgba(255,255,255,.14)'); m.addColorStop(.93, 'rgba(255,255,255,.2)'); m.addColorStop(.97, 'rgba(0,0,0,.7)'); m.addColorStop(1, 'rgba(0,0,0,.7)'); t.fillStyle = m; t.fillRect(x, y, a + 1, b + 1); g.fillStyle = 'rgba(20,12,8,.42)'; g.fillRect(x, y + b * .95, a + 1, b * .05);
    if (r() < .35) { g.fillStyle = `rgba(40,42,34,${.08 + r() * .16})`; g.fillRect(x, y, a, b * .95); }
  } noda(g, w, h, r, 30, .07, 180); bintik(g, w, h, r, 9000, .10);
}, { kuat: 2.4, kasar: .82 });
export const seng = () => pbr(64, 256, (g, t, o, w, h) => { g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, w, h); for (let j = 0; j < 4; j++) { const y = j * h / 4, q = t.createLinearGradient(0, y, 0, y + h / 4); q.addColorStop(0, abu(200)); q.addColorStop(.6, abu(200)); q.addColorStop(.7, abu(60)); q.addColorStop(.85, abu(60)); q.addColorStop(1, abu(200)); t.fillStyle = q; t.fillRect(0, y, w, h / 4 + 1); g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, y + h * .17, w, h * .05); } }, { kuat: 1.6, kasar: .45 });
export const louver = () => pbr(256, 1024, (g, t, o, w, h) => {              // 1,38 m x 4,8 m : 8 bilah miring
  g.fillStyle = '#3f3c38'; g.fillRect(0, 0, w, h); t.fillStyle = abu(10); t.fillRect(0, 0, w, h); const b = h / 8;
  for (let j = 0; j < 8; j++) { const y = j * b; g.fillStyle = '#f3ecdd'; g.fillRect(0, y, w, b * .74); g.fillStyle = 'rgba(70,60,45,.35)'; g.fillRect(0, y + b * .66, w, b * .08); const q = t.createLinearGradient(0, y, 0, y + b * .74); q.addColorStop(0, abu(110)); q.addColorStop(.85, abu(235)); q.addColorStop(1, abu(200)); t.fillStyle = q; t.fillRect(0, y, w, b * .74); }
  g.fillStyle = 'rgba(90,82,68,.6)'; g.fillRect(0, 0, 5, h); t.fillStyle = abu(40); t.fillRect(0, 0, 4, h);
}, { kuat: 3, kasar: .6 });
export const louverKrem = () => pbr(128, 256, (g, t, o, w, h) => { g.fillStyle = '#5b553f'; g.fillRect(0, 0, w, h); t.fillStyle = abu(20); t.fillRect(0, 0, w, h); const b = h / 6; for (let j = 0; j < 6; j++) { g.fillStyle = '#e9e0c0'; g.fillRect(0, j * b, w, b * .58); t.fillStyle = abu(220); t.fillRect(0, j * b, w, b * .58); } }, { kuat: 2.4, kasar: .8 });
export const balustrade = () => pbr(512, 176, (g, t, o, w, h) => {           // 3,2 m x 1,1 m : ram cokelat, tiang putih
  g.fillStyle = '#463729'; g.fillRect(0, 0, w, h); t.fillStyle = abu(10); t.fillRect(0, 0, w, h); const n = 14, a = w / n;
  for (let i = 0; i < n; i++) { const x = i * a + a * .22; for (const [k, warna] of [[g, 0], [t, 1]]) { const q = k.createLinearGradient(x, 0, x + a * .56, 0); if (warna) { q.addColorStop(0, abu(90)); q.addColorStop(.5, abu(230)); q.addColorStop(1, abu(90)); } else { q.addColorStop(0, '#e2dccf'); q.addColorStop(.5, '#fbf7ed'); q.addColorStop(1, '#d8d1c3'); } k.fillStyle = q; k.beginPath(); k.moveTo(x + a * .14, 28); k.lineTo(x + a * .42, 28); k.quadraticCurveTo(x + a * .66, 90, x + a * .44, 150); k.lineTo(x + a * .12, 150); k.quadraticCurveTo(x - a * .1, 90, x + a * .14, 28); k.fill(); } }
  g.fillStyle = '#8c4c38'; g.fillRect(0, 0, w, 30); g.fillStyle = '#f2ead9'; g.fillRect(0, 148, w, 28); t.fillStyle = abu(240); t.fillRect(0, 0, w, 30); t.fillRect(0, 148, w, 28);
}, { kuat: 2, kasar: .78 });
/** Satu petak jendela. Ukuran meter; petak: [{x,y,w,h,kol,bar}] dari kiri-atas. Kaca memantulkan langit; kelogaman menandai kaca. */
export function jendela({ w, h, dinding = '#ffffff', kusen = '#ffffff', kaca = ['#7fa6bd', '#24384a'], petak, tebal = .06, tambahan, ppm = 96, benih = 5 }) {
  return pbr(Math.round(w * ppm), Math.round(h * ppm), (g, tg, or, W, H, r) => {
    const s = W / w; g.fillStyle = dinding; g.fillRect(0, 0, W, H); bintik(g, W, H, r, 700, .035); tg.fillStyle = abu(190); tg.fillRect(0, 0, W, H); bintik(tg, W, H, r, 2600, .06, 2.2); const col = new THREE.Color();
    for (const p of petak) {
      const x = p.x * s, y = p.y * s, a = p.w * s, b = p.h * s, t = tebal * s, k = p.kol ?? 1, m = p.bar ?? 1, [c0, c1] = p.kaca ?? kaca;
      const q = g.createLinearGradient(0, y - t * 1.5, 0, y + t * 2); q.addColorStop(0, 'rgba(0,0,0,.42)'); q.addColorStop(1, 'rgba(0,0,0,.30)'); g.fillStyle = q; g.fillRect(x - t * .8, y - t * .8, a + 1.6 * t, b + 1.6 * t); g.fillStyle = p.kusen ?? kusen; g.fillRect(x, y, a, b); g.fillStyle = 'rgba(0,0,0,.30)'; g.fillRect(x, y, a, t * .7);
      tg.fillStyle = abu(60); tg.fillRect(x - t * .8, y - t * .8, a + 1.6 * t, b + 1.6 * t); tg.fillStyle = abu(120); tg.fillRect(x, y, a, b); or.fillStyle = kl(.45, .1); or.fillRect(x, y, a, b);
      for (let i = 0; i < k; i++) for (let j = 0; j < m; j++) {
        const cx = x + t / 2 + i * (a - t / 2) / k + t / 2, cy = y + t + j * (b - t) / m, cw = (a - t) / k - t, ch = (b - t) / m - t, v = .82 + r() * .3; col.set(c0).lerp(new THREE.Color(c1), .25).multiplyScalar(v); g.fillStyle = `#${col.getHexString()}`; g.fillRect(cx, cy, cw, ch);
        const z = g.createLinearGradient(0, cy, 0, cy + ch * .35); z.addColorStop(0, 'rgba(0,0,0,.45)'); z.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = z; g.fillRect(cx, cy, cw, ch * .35); let lg = .85;
        if (r() < .34) { const th = ch * (.25 + r() * .5); g.fillStyle = `rgba(214,204,182,${.35 + r() * .3})`; g.fillRect(cx, cy, cw, th); or.fillStyle = kl(.16, .5); or.fillRect(cx, cy, cw, th); lg = .8; or.fillStyle = kl(.07, lg); or.fillRect(cx, cy + th, cw, ch - th); } else { or.fillStyle = kl(.06 + r() * .05, lg); or.fillRect(cx, cy, cw, ch); }
        tg.fillStyle = abu(78 + r() * 5); tg.fillRect(cx, cy, cw, ch); const m1 = tg.createLinearGradient(cx, 0, cx + cw, 0); m1.addColorStop(0, `rgba(255,255,255,${r() * .03})`); m1.addColorStop(1, `rgba(0,0,0,${r() * .03})`); tg.fillStyle = m1; tg.fillRect(cx, cy, cw, ch);
      }
      g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(x - t, y + b + t * .8, a + 2 * t, t * 1.6); tg.fillStyle = abu(235); tg.fillRect(x - t * 1.4, y + b, a + 2.8 * t, t * .9);
    }
    tambahan?.(g, s, W, H, r, tg, or);
  }, { benih, kuat: 1.5, kasar: .88 });
}
/** Paving tulang ikan (herringbone) seperti di lapangan: balok 21 x 10,5 cm. */
export function tulangIkan(warna, benih) {
  return pbr(1024, 1024, (g, t, o, W, H, r) => {
    const N = 16, s = W / N; g.fillStyle = '#3d3a36'; g.fillRect(0, 0, W, H); t.fillStyle = abu(40); t.fillRect(0, 0, W, H); const c = new THREE.Color();
    const balok = (i, j, tegak) => { const v = .78 + r() * .34, tg = 165 + r() * 60, ks = .62 + r() * .3; c.set(warna[r() * warna.length | 0]).multiplyScalar(v); g.fillStyle = `#${c.getHexString()}`; const a = tegak ? s : 2 * s, b = tegak ? 2 * s : s; for (const dx of [0, -W]) for (const dy of [0, -H]) { const x = i * s + dx + 2.5, y = j * s + dy + 2.5; g.fillRect(x, y, a - 5, b - 5); t.fillStyle = abu(tg - 34); t.fillRect(x, y, a - 5, b - 5); t.fillStyle = abu(tg); t.fillRect(x + 3, y + 3, a - 11, b - 11); o.fillStyle = kl(ks, 0); o.fillRect(x, y, a - 5, b - 5); } };
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const k = ((i - j) % 4 + 4) % 4; if (k === 0) balok(i, j, false); else if (k === 3) balok(i, j, true); }
    bintik(g, W, H, r, 16000, .12, 3); bintik(t, W, H, r, 22000, .10, 3); noda(g, W, H, r, 14, .06, 200);
  }, { benih, kuat: 1.7, kasar: .8 });
}
export const aspal = () => pbr(1024, 1024, (g, t, o, w, h, r) => {            // 6 m
  g.fillStyle = '#65625f'; g.fillRect(0, 0, w, h); noda(g, w, h, r, 26, .07, 240); bintik(g, w, h, r, 60000, .30, 2.6); bintik(t, w, h, r, 70000, .5, 2.8); noda(o, w, h, r, 10, .05, 260);
  noda(g, w, h, r, 14, .10, 320);   // tanpa tambalan persegi: berulang tiap 6 m dan terlihat jelas dari jauh
  retak([[g, 'rgba(16,15,14,.75)', 2.6], [t, 'rgba(0,0,0,.95)', 3.4]], w, h, r, 9, 14);
}, { kuat: 1.5, kasar: .84 });
export const beton = () => pbr(1024, 1024, (g, t, o, w, h, r) => {            // 6 m, 4 pelat
  g.fillStyle = '#b9b3a8'; g.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = abu(r() < .5 ? 0 : 255, r() * .09); g.fillRect(i * w / 4, j * h / 4, w / 4, h / 4); } noda(g, w, h, r, 34, .07, 220); bintik(g, w, h, r, 26000, .15, 2.6); bintik(t, w, h, r, 26000, .16, 2.6);
  for (let i = 0; i < 4; i++) for (const [k, warna] of [[g, 'rgba(25,22,18,.65)'], [t, '#000']]) { k.fillStyle = warna; k.fillRect(i * w / 4 - 2, 0, 5, h); k.fillRect(0, i * h / 4 - 2, w, 5); } retak([[g, 'rgba(35,30,25,.6)', 1.8], [t, 'rgba(0,0,0,.8)', 2.6]], w, h, r, 5, 12);
}, { kuat: 1.3, kasar: .88 });
export const kerb = () => kanvas(128, 32, (g, w, h, r) => { g.fillStyle = '#dcd8cd'; g.fillRect(0, 0, w, h); g.fillStyle = '#222226'; g.fillRect(0, 0, w / 2, h); bintik(g, w, h, r, 500, .3, 2.4); });
export const pitaKuning = () => kanvas(128, 32, (g, w, h, r) => { g.fillStyle = '#2b2b2b'; g.fillRect(0, 0, w, h); g.fillStyle = '#d8a424'; g.fillRect(0, 0, w / 2, h); bintik(g, w, h, r, 500, .3, 2.4); });
export const roster = () => pbr(128, 128, (g, t, o, w, h) => { g.fillStyle = '#55575b'; g.fillRect(0, 0, w, h); t.fillStyle = abu(10); t.fillRect(0, 0, w, h); for (const [k, c] of [[g, '#f4f5f6'], [t, abu(230)]]) { k.strokeStyle = c; k.lineWidth = 15; for (let i = -1; i < 3; i++) { k.beginPath(); k.moveTo(i * 64, 0); k.lineTo(i * 64 + 128, 128); k.moveTo(i * 64 + 128, 0); k.lineTo(i * 64, 128); k.stroke(); } } }, { kuat: 2 });
export const ukiran = () => pbr(64, 128, (g, t, o, w, h) => { g.fillStyle = '#c79a78'; g.fillRect(0, 0, w, h); for (let j = 0; j < 4; j++) { const y = j * 32 + 16; for (const [k, a, b] of [[g, '#6d3f32', '#e3bfa0'], [t, abu(60), abu(230)]]) { k.fillStyle = a; k.beginPath(); k.moveTo(32, y - 13); k.lineTo(50, y); k.lineTo(32, y + 13); k.lineTo(14, y); k.fill(); k.fillRect(4, y + 12, 8, 8); k.fillRect(52, y + 12, 8, 8); k.fillStyle = b; k.fillRect(28, y - 4, 8, 8); } } }, { kuat: 1.6 });
export function tulisan(teks, { warna = '#fff', latar = null, font = '700 200px "Barlow Condensed", Arial', w = 1024, h = 256, jarak = '0px', garis = null } = {}) {
  return kanvas(w, h, (g) => { if (latar) { g.fillStyle = latar; g.fillRect(0, 0, w, h); } g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; if ('letterSpacing' in g) g.letterSpacing = jarak; const l = g.measureText(teks).width, k = Math.min(1, w * .97 / l); g.translate(w / 2, h / 2); g.scale(k, 1); if (garis) { g.strokeStyle = garis; g.lineWidth = 10; g.strokeText(teks, 0, 6); } g.fillStyle = warna; g.fillText(teks, 0, 6); }, { ulang: false });
}
export const batuPoles = () => pbr(512, 512, (g, t, o, w, h, r) => { g.fillStyle = '#e9e6de'; g.fillRect(0, 0, w, h); noda(g, w, h, r, 40, .08, 70); bintik(g, w, h, r, 9000, .22, 2.6); for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) { g.fillStyle = abu(r() < .5 ? 0 : 255, r() * .08); g.fillRect(i * w / 3, j * h / 4, w / 3, h / 4); } for (const [k, c] of [[g, 'rgba(70,64,54,.55)'], [t, '#202020']]) { k.fillStyle = c; for (let j = 0; j < 4; j++) k.fillRect(0, j * h / 4, w, 2.5); for (let i = 0; i < 3; i++) k.fillRect(i * w / 3, 0, 2.5, h); } }, { kuat: 1, kasar: .38 });
export const bata = () => pbr(256, 128, (g, t, o, w, h, r) => { g.fillStyle = '#b9ab98'; g.fillRect(0, 0, w, h); t.fillStyle = abu(40); t.fillRect(0, 0, w, h); for (let j = 0; j < 8; j++) for (let i = -1; i < 5; i++) { const x = (i + (j % 2) * .5) * w / 4, v = 120 + r() * 60; for (const dx of [0]) { g.fillStyle = `rgb(${v},${v * .56 | 0},${v * .40 | 0})`; g.fillRect(x + dx + 1.5, j * 16 + 1.5, w / 4 - 3, 13); t.fillStyle = abu(190 + r() * 40); t.fillRect(x + dx + 1.5, j * 16 + 1.5, w / 4 - 3, 13); } } bintik(g, w, h, r, 1500, .15); }, { kuat: 1.6 });
export const acp = () => pbr(256, 256, (g, t, o, w, h) => { g.fillStyle = '#fbfbfb'; g.fillRect(0, 0, w, h); for (const [k, c] of [[g, 'rgba(0,0,0,.42)'], [t, '#101010']]) { k.fillStyle = c; k.fillRect(0, 0, w, 5); k.fillRect(0, 0, 5, h); } }, { kuat: 1.2, kasar: .28 });
export const pagarBesi = () => kanvas(128, 256, (g, w, h) => { g.fillStyle = '#fff'; for (let i = 0; i < 8; i++) { g.fillRect(i * 16 + 5, 14, 5, h - 14); g.beginPath(); g.moveTo(i * 16 + 3, 16); g.lineTo(i * 16 + 7.5, 0); g.lineTo(i * 16 + 12, 16); g.fill(); } for (const y of [26, 96, h - 30]) g.fillRect(0, y, w, 8); });
export const balkonWajik = () => kanvas(512, 208, (g, w, h, r) => { g.fillStyle = '#efe8d2'; g.fillRect(0, 0, w, h); g.fillStyle = '#c9c0a8'; for (let i = 0; i < 18; i++) g.fillRect(i * 29 + 6, 10, 9, 52); g.fillStyle = '#5f7488'; for (let i = 0; i < 3; i++) { const x = 256 + (i - 1) * 92; g.beginPath(); g.moveTo(x, 84); g.lineTo(x + 40, 124); g.lineTo(x, 164); g.lineTo(x - 40, 124); g.fill(); } g.fillRect(40, 119, 90, 10); g.fillRect(w - 130, 119, 90, 10); bintik(g, w, h, r, 900, .06); });
/** Tumpukan pecahan beton, bata, dan plester. */
export const puing = () => pbr(1024, 1024, (g, t, o, w, h, r) => { g.fillStyle = '#6f675c'; g.fillRect(0, 0, w, h); t.fillStyle = '#101010'; t.fillRect(0, 0, w, h); for (let i = 0; i < 1500; i++) { const s = 10 + 74 * (1 - i / 1500) ** 1.6 * (.4 + r()), x = r() * w, y = r() * h, n = 4 + (r() * 3 | 0), a0 = r() * 6.28, p = Array.from({ length: n }, (_, k) => { const a = a0 + k / n * 6.28 + (r() - .5) * .5, q = s * (.65 + r() * .5); return [Math.cos(a) * q, Math.sin(a) * q * .75]; }), j = r(), v = 110 + r() * 95, c = j < .16 ? [v * 1.0, v * .52, v * .38] : j < .3 ? [v * 1.12, v * 1.06, v * .95] : [v * .92, v * .88, v * .82]; for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { if (Math.abs(x + dx - w / 2) > w / 2 + s * 1.3 || Math.abs(y + dy - h / 2) > h / 2 + s * 1.3) continue; const jalur = (k, ox, oy) => { k.beginPath(); p.forEach(([a, b], z) => k[z ? 'lineTo' : 'moveTo'](x + dx + a + ox, y + dy + b + oy)); k.closePath(); }; g.fillStyle = 'rgba(20,16,12,.55)'; jalur(g, 3, 5); g.fill(); g.fillStyle = `rgb(${c.map((q) => Math.min(255, q) | 0)})`; jalur(g, 0, 0); g.fill(); const gr = t.createLinearGradient(x + dx - s, y + dy - s, x + dx + s, y + dy + s), b = 70 + i / 1500 * 110; gr.addColorStop(0, abu(b + 70 * r())); gr.addColorStop(1, abu(b + 70 * r())); t.fillStyle = gr; jalur(t, 0, 0); t.fill(); } } bintik(g, w, h, r, 9000, .2, 3); }, { kuat: 3.2, kasar: .95 });
