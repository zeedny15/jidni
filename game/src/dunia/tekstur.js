// Semua tekstur digambar lewat kanvas. Warna dan pola mengikuti foto/video kampus, bukan stok gambar.
import * as THREE from 'three';

export function acak(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function kanvas(w, h, f, { ulang = true, benih = 7 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); f(g, w, h, acak(benih));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (ulang) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const abu = (v, a = 1) => `rgba(${v},${v},${v},${a})`;
function bintik(g, w, h, r, n, a, uk = 2) { for (let i = 0; i < n; i++) { g.fillStyle = r() < .5 ? `rgba(0,0,0,${a * r()})` : `rgba(255,255,255,${a * r()})`; const s = uk * (.4 + r()); g.fillRect(r() * w, r() * h, s, s); } }
function noda(g, w, h, r, n, a, uk) { for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, s = uk * (.4 + r()), v = r() < .5 ? 0 : 255; for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { if (x + dx < -s || x + dx > w + s || y + dy < -s || y + dy > h + s) continue; const q = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, s); q.addColorStop(0, `rgba(${v},${v},${v},${a})`); q.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = q; g.fillRect(x + dx - s, y + dy - s, 2 * s, 2 * s); } } }

export const plester = () => kanvas(256, 256, (g, w, h, r) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); noda(g, w, h, r, 26, .035, 70); bintik(g, w, h, r, 1800, .05); });
export const genteng = () => kanvas(512, 512, (g, w, h, r) => {           // 4 m x 4 m
  const kol = 16, bar = 12, a = w / kol, b = h / bar;
  for (let j = 0; j < bar; j++) for (let i = 0; i < kol; i++) {
    const v = 205 + r() * 50 | 0, x = i * a, y = j * b, q = g.createLinearGradient(x, 0, x + a, 0);
    q.addColorStop(0, abu(v * .62 | 0)); q.addColorStop(.35, abu(v)); q.addColorStop(.75, abu(v * .9 | 0)); q.addColorStop(1, abu(v * .6 | 0)); g.fillStyle = q; g.fillRect(x, y, a + 1, b + 1);
    g.fillStyle = 'rgba(0,0,0,.38)'; g.fillRect(x, y + b - 5, a + 1, 5); g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(x, y, a + 1, 3);
  }
});
export const seng = () => kanvas(64, 256, (g, w, h) => {                   // 0,5 m x 2 m; alur mendatar
  for (let j = 0; j < 4; j++) { const y = j * h / 4, q = g.createLinearGradient(0, y, 0, y + h / 4); q.addColorStop(0, abu(255)); q.addColorStop(.62, abu(215)); q.addColorStop(.7, abu(70)); q.addColorStop(.85, abu(110)); q.addColorStop(1, abu(240)); g.fillStyle = q; g.fillRect(0, y, w, h / 4 + 1); }
});
export const louver = () => kanvas(256, 512, (g, w, h) => {                 // 1,38 m x 4,8 m : 8 bilah
  g.fillStyle = '#5d5a55'; g.fillRect(0, 0, w, h); const b = h / 8;
  for (let j = 0; j < 8; j++) { const y = j * b, q = g.createLinearGradient(0, y, 0, y + b * .72); q.addColorStop(0, '#fffdf5'); q.addColorStop(.8, '#efe8d8'); q.addColorStop(1, '#c9c0ad'); g.fillStyle = q; g.fillRect(0, y, w, b * .72); }
  g.fillStyle = 'rgba(120,112,98,.55)'; g.fillRect(0, 0, 5, h);
});
export const louverKrem = () => kanvas(128, 256, (g, w, h) => { g.fillStyle = '#6f684f'; g.fillRect(0, 0, w, h); const b = h / 6; for (let j = 0; j < 6; j++) { g.fillStyle = '#e9e0c0'; g.fillRect(0, j * b, w, b * .56); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, j * b + b * .5, w, b * .06); } });
export const balustrade = () => kanvas(512, 176, (g, w, h) => {            // 3,2 m x 1,1 m : ram cokelat, tiang putih
  g.fillStyle = '#5b4a3a'; g.fillRect(0, 0, w, h); const n = 14, a = w / n;
  for (let i = 0; i < n; i++) { const x = i * a + a * .22, q = g.createLinearGradient(x, 0, x + a * .56, 0); q.addColorStop(0, '#d9d2c4'); q.addColorStop(.45, '#fffdf6'); q.addColorStop(1, '#bdb4a3'); g.fillStyle = q; g.beginPath(); g.moveTo(x + a * .14, 28); g.lineTo(x + a * .42, 28); g.quadraticCurveTo(x + a * .66, 90, x + a * .44, 150); g.lineTo(x + a * .12, 150); g.quadraticCurveTo(x - a * .1, 90, x + a * .14, 28); g.fill(); }
  g.fillStyle = '#8c4c38'; g.fillRect(0, 0, w, 30); g.fillStyle = '#f2ead9'; g.fillRect(0, 148, w, 28);
});
/** Satu petak jendela. Ukuran meter; petak: [{x,y,w,h,kol,bar}] dari kiri-atas. */
export function jendela({ w, h, dinding = '#ffffff', kusen = '#ffffff', kaca = ['#7fa6bd', '#24384a'], petak, tebal = .06, tambahan, ppm = 96, benih = 5 }) {
  return kanvas(Math.round(w * ppm), Math.round(h * ppm), (g, W, H, r) => {
    const s = W / w; g.fillStyle = dinding; g.fillRect(0, 0, W, H); bintik(g, W, H, r, 500, .04);
    for (const p of petak) {
      const x = p.x * s, y = p.y * s, a = p.w * s, b = p.h * s, t = tebal * s, k = p.kol ?? 1, m = p.bar ?? 1;
      g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x - t, y - t, a + 2 * t, b + 2 * t); g.fillStyle = p.kusen ?? kusen; g.fillRect(x, y, a, b);
      for (let i = 0; i < k; i++) for (let j = 0; j < m; j++) {
        const q = g.createLinearGradient(x, y, x + a * .3, y + b), [c0, c1] = p.kaca ?? kaca; q.addColorStop(0, c0); q.addColorStop(.55, c1); q.addColorStop(1, c1); g.fillStyle = q;
        const cx = x + t / 2 + i * (a - t / 2) / k + t / 2, cy = y + t + j * (b - t) / m, cw = (a - t) / k - t, ch = (b - t) / m - t; g.fillRect(cx, cy, cw, ch);
        if (r() < .4) { g.fillStyle = 'rgba(255,255,255,.10)'; g.beginPath(); g.moveTo(cx, cy + ch * .6); g.lineTo(cx + cw * .6, cy); g.lineTo(cx + cw * .85, cy); g.lineTo(cx, cy + ch * .95); g.fill(); }
      }
    }
    tambahan?.(g, s, W, H, r);
  });
}
/** Paving tulang ikan (herringbone) seperti di lapangan: balok 21 x 10,5 cm. */
export function tulangIkan(warna, benih) {
  return kanvas(1024, 1024, (g, W, H, r) => {
    const N = 16, s = W / N; g.fillStyle = '#4b4a48'; g.fillRect(0, 0, W, H); const c = new THREE.Color();
    const balok = (i, j, tegak) => { const v = .84 + r() * .26; c.set(warna[r() * warna.length | 0]); g.fillStyle = `rgb(${[c.r, c.g, c.b].map((q) => Math.min(255, Math.pow(q, 1 / 2.2) * 255 * v) | 0)})`; const a = tegak ? s : 2 * s, b = tegak ? 2 * s : s; for (const dx of [0, -W]) for (const dy of [0, -H]) { g.fillRect(i * s + dx + 2, j * s + dy + 2, a - 4, b - 4); } };
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const k = ((i - j) % 4 + 4) % 4; if (k === 0) balok(i, j, false); else if (k === 3) balok(i, j, true); }
    bintik(g, W, H, r, 7000, .10, 3); noda(g, W, H, r, 14, .05, 200);
  }, { benih });
}
export const aspal = () => kanvas(512, 512, (g, w, h, r) => { g.fillStyle = '#8b8a88'; g.fillRect(0, 0, w, h); noda(g, w, h, r, 22, .06, 130); bintik(g, w, h, r, 16000, .16, 2.2); g.strokeStyle = 'rgba(30,30,30,.16)'; g.lineWidth = 1.2; for (let i = 0; i < 4; i++) { let x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) g.lineTo(x += (r() - .4) * 40, y += (r() - .4) * 40); g.stroke(); } });
export const rumput = () => kanvas(512, 512, (g, w, h, r) => { g.fillStyle = '#b9c48c'; g.fillRect(0, 0, w, h); noda(g, w, h, r, 40, .07, 110); for (let i = 0; i < 15000; i++) { const v = r(); g.strokeStyle = v < .4 ? 'rgba(70,92,38,.30)' : v < .8 ? 'rgba(214,224,150,.30)' : 'rgba(168,140,88,.26)'; const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 5, y - 3 - r() * 6); g.stroke(); } });
export const beton = () => kanvas(512, 512, (g, w, h, r) => { g.fillStyle = '#d6d3cb'; g.fillRect(0, 0, w, h); noda(g, w, h, r, 26, .05, 120); bintik(g, w, h, r, 7000, .08); g.fillStyle = 'rgba(0,0,0,.13)'; for (let i = 0; i < 4; i++) { g.fillRect(i * w / 4, 0, 2, h); g.fillRect(0, i * h / 4, w, 2); } });
export const kerb = () => kanvas(128, 32, (g, w, h) => { g.fillStyle = '#f1efe8'; g.fillRect(0, 0, w, h); g.fillStyle = '#26262a'; g.fillRect(0, 0, w / 2, h); });
export const pitaKuning = () => kanvas(128, 32, (g, w, h) => { g.fillStyle = '#2b2b2b'; g.fillRect(0, 0, w, h); g.fillStyle = '#e2ae27'; g.fillRect(0, 0, w / 2, h); });
export const roster = () => kanvas(128, 128, (g, w, h) => { g.fillStyle = '#8d8f93'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f4f5f6'; g.lineWidth = 15; for (let i = -1; i < 3; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64 + 128, 128); g.moveTo(i * 64 + 128, 0); g.lineTo(i * 64, 128); g.stroke(); } });
export const ukiran = () => kanvas(64, 128, (g, w, h) => { g.fillStyle = '#c79a78'; g.fillRect(0, 0, w, h); g.fillStyle = '#6d3f32'; for (let j = 0; j < 4; j++) { const y = j * 32 + 16; g.beginPath(); g.moveTo(32, y - 13); g.lineTo(50, y); g.lineTo(32, y + 13); g.lineTo(14, y); g.fill(); g.fillStyle = '#e3bfa0'; g.fillRect(28, y - 4, 8, 8); g.fillStyle = '#6d3f32'; g.fillRect(4, y + 12, 8, 8); g.fillRect(52, y + 12, 8, 8); } });
export const maket = () => kanvas(256, 256, (g, w, h, r) => { g.fillStyle = '#f0f1f2'; g.fillRect(0, 0, w, h); bintik(g, w, h, r, 900, .03); g.strokeStyle = 'rgba(60,80,110,.13)'; g.lineWidth = 2; for (let i = -1; i < 2; i++) { g.beginPath(); g.moveTo(i * 256, 256); g.lineTo(i * 256 + 256, 0); g.stroke(); } });
export function tulisan(teks, { warna = '#fff', latar = null, font = '700 200px "Barlow Condensed", Arial', w = 1024, h = 256, jarak = '0px', garis = null } = {}) {
  return kanvas(w, h, (g) => { if (latar) { g.fillStyle = latar; g.fillRect(0, 0, w, h); } g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; if ('letterSpacing' in g) g.letterSpacing = jarak; const l = g.measureText(teks).width, k = Math.min(1, w * .97 / l); g.translate(w / 2, h / 2); g.scale(k, 1); if (garis) { g.strokeStyle = garis; g.lineWidth = 10; g.strokeText(teks, 0, 6); } g.fillStyle = warna; g.fillText(teks, 0, 6); }, { ulang: false });
}
/** Atlas pohon: [warna, tembus]. Kiri = rumpun daun, tengah = ranting ketapang (pangkal di bawah), kanan = kulit batang. */
export const daun = () => {
  let bentuk; const isi = (g, w, h, r) => {
    const helai = (x, y, L, a, k) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.ellipse(0, 0, L, L * k, 0, 0, 6.283); g.fill(); g.restore(); };
    for (let i = 0; i < 520; i++) { const a = r() * 6.283, q = Math.pow(r(), .62), R = 168 * (.72 + .28 * Math.sin(a * 5 + 1)), v = r(); g.fillStyle = `hsl(${80 + v * 24},${26 + r() * 18}%,${30 + r() * 30}%)`; helai(192 + Math.cos(a) * q * R, 256 + Math.sin(a) * q * R * 1.28, 8 + r() * 9, r() * 6.283, .45); }
    const ranting = (x, y, a, l, t) => { const x1 = x + Math.cos(a) * l, y1 = y + Math.sin(a) * l; g.strokeStyle = '#8c7c62'; g.lineWidth = t; g.beginPath(); g.moveTo(x, y); g.lineTo(x1, y1); g.stroke(); return [x1, y1]; };
    const rumbai = (x, y, n, R) => { for (let i = 0; i < n; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * R; g.fillStyle = `hsl(${72 + r() * 18},${40 + r() * 18}%,${36 + r() * 28}%)`; helai(x + Math.cos(a) * d, y + Math.sin(a) * d, 6 + r() * 6, r() * 6.283, .6); } };
    g.lineCap = 'round'; ranting(576, 506, -Math.PI / 2, 470, 7); for (let k = 0; k < 11; k++) { const y = 470 - k * 41, L = 165 * Math.sin(Math.min(1, (k + 2.2) / 7) * Math.PI / 2) * (k > 7 ? 1 - (k - 7) * .2 : 1); for (const s of [-1, 1]) { const a = -Math.PI / 2 + s * (.95 - k * .02 + r() * .2), [x1, y1] = ranting(576, y, a, L, 3.5); for (let t = .3; t <= 1.01; t += .175) rumbai(576 + (x1 - 576) * t, y + (y1 - y) * t, 13, 21); } } rumbai(576, 40, 22, 26);
    const q = g.createLinearGradient(800, 0, 1024, 0); q.addColorStop(0, '#8d7d69'); q.addColorStop(.5, '#b3a48e'); q.addColorStop(1, '#85745f'); g.fillStyle = q; g.fillRect(790, 0, 234, h); for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(50,40,30,${.25 * r()})`; g.fillRect(800 + r() * 224, r() * h, 2 + r() * 3, 8 + r() * 34); }
  };
  const warna = kanvas(1024, 512, (g, w, h, r) => { bentuk = document.createElement('canvas'); bentuk.width = w; bentuk.height = h; isi(bentuk.getContext('2d'), w, h, r); g.fillStyle = '#6f7f45'; g.fillRect(0, 0, w, h); g.drawImage(bentuk, 0, 0); });
  const tembus = kanvas(1024, 512, (g, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const k = c.getContext('2d'); k.drawImage(bentuk, 0, 0); k.globalCompositeOperation = 'source-in'; k.fillStyle = '#fff'; k.fillRect(0, 0, w, h); g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.drawImage(c, 0, 0); });
  return [warna, tembus];
};
