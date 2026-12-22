// Membuat ILUSTRASI skematik (bukan spesimen) dinding trakea. Fungsi yang sama dapat menggambar granuloma ("tb"), tetapi atlas kini memakai foto asli.
// Dipakai karena tidak ada preparat berlisensi terbuka yang dapat diakses saat pembangunan. Jalankan: node scripts/ilustrasi-histologi.mjs
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");
const b = await chromium.launch(), p = await b.newPage();
const draw = (kind) => {
  const W = 2200, H = 1540, c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d");
  let s = kind === "trakea" ? 7 : 11; const R = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646, r = (a, b) => a + (b - a) * R(), G = () => (R() + R() + R() - 1.5) / 1.5;
  const nuc = (px, py, a, e, rot, col = "#5a3a86", al = 0.9) => { x.save(); x.translate(px, py); x.rotate(rot); x.globalAlpha = al; const g = x.createRadialGradient(-a * 0.2, -a * e * 0.2, 1, 0, 0, a); g.addColorStop(0, "#8a6bb5"); g.addColorStop(0.55, col); g.addColorStop(1, "#3f2866"); x.fillStyle = g; x.beginPath(); x.ellipse(0, 0, a, a * e, 0, 0, 7); x.fill(); x.globalAlpha = al * 0.5; x.fillStyle = "#2d1a4f"; for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(G() * a * 0.55, G() * a * e * 0.55, a * 0.11, 0, 7); x.fill(); } x.restore(); };
  const fibre = (px, py, len, rot, col, w, al) => { x.save(); x.translate(px, py); x.rotate(rot); x.globalAlpha = al; x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.moveTo(-len / 2, 0); x.bezierCurveTo(-len / 5, G() * 16, len / 5, G() * 16, len / 2, G() * 6); x.stroke(); x.restore(); };
  if (kind === "trakea") {
    x.fillStyle = "#faf6f7"; x.fillRect(0, 0, W, H); const top = (u) => 250 + Math.sin(u / 260) * 16 + Math.sin(u / 97) * 6, bm = (u) => 432 + Math.sin(u / 300 + 1) * 14;
    // jaringan ikat
    x.fillStyle = "#f3d3df"; x.beginPath(); x.moveTo(0, bm(0)); for (let u = 0; u <= W; u += 20) x.lineTo(u, bm(u)); x.lineTo(W, 1090); x.lineTo(0, 1090); x.fill();
    for (let i = 0; i < 2600; i++) fibre(r(-40, W + 40), r(450, 1060), r(40, 190), G() * 0.35, R() < 0.5 ? "#dc8fae" : "#e9b3c8", r(1.5, 5), r(0.25, 0.7));
    for (let i = 0; i < 330; i++) { const y = r(450, 1000); nuc(r(0, W), y, r(9, 15), R() < 0.6 ? 0.36 : 0.9, G() * 0.6, "#553681", 0.85); }
    // kapiler
    for (const [cx, cy, a] of [[330, 545, 46], [1010, 560, 38], [1620, 530, 52], [2050, 590, 36]]) { x.globalAlpha = 1; x.fillStyle = "#fdf4f5"; x.strokeStyle = "#c66f93"; x.lineWidth = 7; x.beginPath(); x.ellipse(cx, cy, a * 1.5, a * 0.72, 0.12, 0, 7); x.fill(); x.stroke(); for (let i = 0; i < 9; i++) { x.fillStyle = "#e4555f"; x.globalAlpha = 0.85; x.beginPath(); x.ellipse(cx + G() * a, cy + G() * a * 0.34, 13, 11, 0, 0, 7); x.fill(); } nuc(cx + a * 1.42, cy, 14, 0.4, 1.3); }
    // kelenjar seromukosa
    const gl = []; for (let i = 0; i < 400 && gl.length < 34; i++) { const g = [r(120, W - 120), r(690, 930), r(44, 72)]; if (gl.every((q) => Math.hypot(q[0] - g[0], q[1] - g[1]) > q[2] + g[2] + 8)) gl.push(g); }
    for (const [cx, cy, a] of gl) { const muc = R() < 0.62, n = Math.round(a / 6); for (let i = 0; i < n; i++) { const t0 = (i / n) * 6.283, t1 = ((i + 1) / n) * 6.283; x.globalAlpha = 1; x.fillStyle = muc ? (R() < 0.5 ? "#e9e2f2" : "#f3edf7") : (R() < 0.5 ? "#c98ab4" : "#b978a8"); x.strokeStyle = "#a9709b"; x.lineWidth = 1.6; x.beginPath(); x.moveTo(cx + Math.cos(t0) * a * 0.2, cy + Math.sin(t0) * a * 0.2); x.lineTo(cx + Math.cos(t0) * a, cy + Math.sin(t0) * a); x.arc(cx, cy, a, t0, t1); x.lineTo(cx + Math.cos(t1) * a * 0.2, cy + Math.sin(t1) * a * 0.2); x.closePath(); x.fill(); x.stroke(); const m = (t0 + t1) / 2; nuc(cx + Math.cos(m) * a * (muc ? 0.86 : 0.7), cy + Math.sin(m) * a * (muc ? 0.86 : 0.7), muc ? 8 : 8.5, muc ? 0.42 : 0.95, m + 1.57); } x.fillStyle = "#fbf7fb"; x.beginPath(); x.arc(cx, cy, a * 0.2, 0, 7); x.fill(); }
    // duktus kelenjar
    x.globalAlpha = 1; x.lineCap = "butt"; for (const [w, col, y0] of [[66, "#cfa0c6", 256], [26, "#fbf7fb", 236]]) { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.moveTo(1322, y0); x.bezierCurveTo(1330, 420, 1290, 520, 1340, 700); x.stroke(); }
    for (let i = 0; i < 38; i++) { const y = 280 + i * 10.8, t = (y - 256) / 444, cx = 1322 + 24 * t * (1 - t) * (1 - t) * 3 * 0.33 - 32 * 3 * t * t * (1 - t) + 18 * t * t * t; nuc(cx - 23, y, 9, 0.8, 0.2); nuc(cx + 23, y + 6, 9, 0.8, 0.2); }
    // epitel
    for (let u = -10; u < W; u += r(17, 24)) { const t = top(u), q = bm(u); if (Math.abs(u - 1320) < 40) continue; const gob = R() < 0.16; x.globalAlpha = 1; x.fillStyle = ["#e2b4cd", "#dba9c6", "#e7bed3"][(R() * 3) | 0]; x.beginPath(); x.moveTo(u, t); x.lineTo(u + 22, top(u + 22)); x.lineTo(u + 19, q); x.lineTo(u + 3, q); x.fill(); x.strokeStyle = "rgba(150,90,140,.35)"; x.lineWidth = 1.3; x.stroke();
      if (gob) { x.fillStyle = "#f1ecf8"; x.strokeStyle = "#b79ac4"; x.lineWidth = 2; x.beginPath(); x.ellipse(u + 11, t + 40, 16, 40, 0, 0, 7); x.fill(); x.stroke(); nuc(u + 11, q - r(48, 62), 12, 0.6, 1.57); }
      else { x.strokeStyle = "#9f6f9c"; x.lineWidth = 3.4; x.beginPath(); x.moveTo(u, t); x.lineTo(u + 21, top(u + 21)); x.stroke(); x.lineWidth = 1.5; x.globalAlpha = 0.7; for (let k = 0; k < 7; k++) { x.beginPath(); x.moveTo(u + k * 3, t); x.quadraticCurveTo(u + k * 3 + 3, t - 15, u + k * 3 + 8 + G() * 3, t - r(24, 33)); x.stroke(); } nuc(u + 10, r(t + 62, q - 62), r(12, 15), 0.6, 1.57 + G() * 0.15); }
      if (R() < 0.75) nuc(u + 10, q - r(15, 26), r(9, 11), 0.85, 0.3); }
    x.globalAlpha = 0.95; x.strokeStyle = "#d77fa3"; x.lineWidth = 7; x.beginPath(); for (let u = 0; u <= W; u += 20) x.lineTo(u, bm(u)); x.stroke();
    // perikondrium + tulang rawan
    const ct = (u) => 1072 + Math.sin(u / 500) * 26; const g = x.createLinearGradient(0, 1060, 0, H); g.addColorStop(0, "#e6c9e2"); g.addColorStop(0.18, "#cdbfe6"); g.addColorStop(1, "#b9b4e4"); x.globalAlpha = 1; x.fillStyle = g; x.beginPath(); x.moveTo(0, H); for (let u = 0; u <= W; u += 20) x.lineTo(u, ct(u)); x.lineTo(W, H); x.fill();
    for (let i = 0; i < 700; i++) { const u = r(0, W); fibre(u, ct(u) - r(-6, 62), r(90, 240), G() * 0.06, R() < 0.5 ? "#d67fa5" : "#e6a5bf", r(3, 7), 0.6); } for (let i = 0; i < 110; i++) { const u = r(0, W); nuc(u, ct(u) - r(0, 55), r(13, 19), 0.24, G() * 0.08); }
    for (let i = 0; i < 125; i++) { const cx = r(20, W - 20), d = R() ** 0.8, cy = ct(cx) + 34 + d * 430, n = d > 0.3 ? 1 + ((R() * 3.2) | 0) : 1, a = d > 0.3 ? r(17, 25) : r(11, 15); x.globalAlpha = 0.5; const h = x.createRadialGradient(cx, cy, a, cx, cy, a * 2.7); h.addColorStop(0, "#8d80cc"); h.addColorStop(1, "rgba(141,128,204,0)"); x.fillStyle = h; x.beginPath(); x.arc(cx, cy, a * 2.7, 0, 7); x.fill(); for (let k = 0; k < n; k++) { const t = (k / n) * 6.28 + 0.6, o = n > 1 ? a * 0.92 : 0, qx = cx + Math.cos(t) * o, qy = cy + Math.sin(t) * o; x.globalAlpha = 1; x.fillStyle = "#f5f1fb"; x.beginPath(); x.ellipse(qx, qy, a * 0.88, a * (d > 0.3 ? 0.74 : 0.42), t, 0, 7); x.fill(); nuc(qx, qy, a * 0.42, 0.85, t); } }
  } else {
    x.fillStyle = "#f6e6ec"; x.fillRect(0, 0, W, H); const cx = 1060, cy = 770, wob = (t) => 1 + 0.05 * Math.sin(3 * t + 1) + 0.035 * Math.sin(5 * t), ring = (a, col) => { x.fillStyle = col; x.beginPath(); for (let t = 0; t < 6.29; t += 0.05) x.lineTo(cx + Math.cos(t) * a * wob(t) * 1.13, cy + Math.sin(t) * a * wob(t) * 0.98); x.fill(); };
    // alveolus di sekeliling
    for (let i = 0; i < 90; i++) { const px = r(-60, W + 60), py = r(-60, H + 60), a = r(80, 150); if (Math.hypot((px - cx) / 1.13, py - cy) < 800) continue; x.globalAlpha = 1; x.fillStyle = "#fdfafb"; x.strokeStyle = "#dc9db8"; x.lineWidth = 13; x.beginPath(); x.ellipse(px, py, a, a * r(0.7, 1), r(0, 3), 0, 7); x.fill(); x.stroke(); for (let k = 0; k < 8; k++) { const t = r(0, 6.28); nuc(px + Math.cos(t) * a, py + Math.sin(t) * a * 0.85, 11, 0.5, t + 1.57); } }
    x.globalAlpha = 1; ring(770, "#f0cbd8"); for (let i = 0; i < 2200; i++) { const t = r(0, 6.28), a = r(650, 790) * wob(t); fibre(cx + Math.cos(t) * a * 1.13, cy + Math.sin(t) * a * 0.98, r(80, 190), t + 1.57 + G() * 0.18, R() < 0.5 ? "#d9819f" : "#e6a9be", r(3, 7), 0.5); }
    for (let i = 0; i < 230; i++) { const t = r(0, 6.28), a = r(670, 780) * wob(t); nuc(cx + Math.cos(t) * a * 1.13, cy + Math.sin(t) * a * 0.98, r(14, 21), 0.25, t + 1.57 + G() * 0.2); }
    // limfosit
    for (let i = 0; i < 2500; i++) { const t = r(0, 6.28), a = (625 + G() * 78) * wob(t); nuc(cx + Math.cos(t) * a * 1.13, cy + Math.sin(t) * a * 0.98, r(9.5, 12.5), 0.94, t, "#4a2c79", 0.94); }
    // epiteloid
    ring(560, "#eebfd2"); for (let i = 0; i < 1900; i++) { const t = r(0, 6.28), a = r(300, 580) * wob(t); x.save(); x.translate(cx + Math.cos(t) * a * 1.13, cy + Math.sin(t) * a * 0.98); x.rotate(t + G() * 0.5); x.globalAlpha = 0.55; x.fillStyle = ["#efb7cd", "#e7a4c0", "#f5cddc"][(R() * 3) | 0]; x.beginPath(); x.ellipse(0, 0, r(30, 52), r(11, 18), 0, 0, 7); x.fill(); x.restore(); }
    for (let i = 0; i < 620; i++) { const t = r(0, 6.28), a = r(335, 575) * wob(t); nuc(cx + Math.cos(t) * a * 1.13, cy + Math.sin(t) * a * 0.98, r(15, 21), 0.38, t + G() * 0.5, "#8b69b4", 0.78); }
    for (let i = 0; i < 160; i++) { const t = r(0, 6.28), a = r(400, 580) * wob(t); nuc(cx + Math.cos(t) * a * 1.13, cy + Math.sin(t) * a * 0.98, 10, 0.94, t, "#4a2c79"); }
    // nekrosis kaseosa
    x.globalAlpha = 1; const g = x.createRadialGradient(cx, cy, 60, cx, cy, 400); g.addColorStop(0, "#eda0b5"); g.addColorStop(0.8, "#e88fa9"); g.addColorStop(1, "rgba(232,143,169,0)"); x.fillStyle = g; x.beginPath(); for (let t = 0; t < 6.29; t += 0.05) x.lineTo(cx + Math.cos(t) * 385 * wob(t) * 1.15, cy + Math.sin(t) * 370 * wob(t)); x.fill();
    for (let i = 0; i < 9000; i++) { const t = r(0, 6.28), a = Math.sqrt(R()) * 340 * wob(t); x.globalAlpha = r(0.08, 0.35); x.fillStyle = ["#f6c3d0", "#d9738f", "#f9d9e1", "#c75c7d"][(R() * 4) | 0]; x.beginPath(); x.arc(cx + Math.cos(t) * a * 1.13, cy + Math.sin(t) * a, r(2, 9), 0, 7); x.fill(); }
    for (let i = 0; i < 260; i++) { const t = r(0, 6.28), a = (0.55 + 0.45 * R()) * 340 * wob(t); x.globalAlpha = 0.65; x.fillStyle = "#5b3a80"; x.beginPath(); x.arc(cx + Math.cos(t) * a * 1.13, cy + Math.sin(t) * a, r(1.5, 5), 0, 7); x.fill(); }
    // sel raksasa Langhans
    for (const [px, py, a, rot] of [[1545, 560, 108, 2.6], [560, 940, 98, -0.5], [1240, 1235, 92, -1.5]]) { x.globalAlpha = 0.97; const q = x.createRadialGradient(px, py, 10, px, py, a * 1.2); q.addColorStop(0, "#f2b3c8"); q.addColorStop(1, "#e295b3"); x.fillStyle = q; x.strokeStyle = "#c9789b"; x.lineWidth = 4; x.beginPath(); for (let t = 0; t < 6.29; t += 0.1) x.lineTo(px + Math.cos(t) * a * (1.1 + 0.09 * Math.sin(t * 5)), py + Math.sin(t) * a * (0.92 + 0.07 * Math.sin(t * 4))); x.closePath(); x.fill(); x.stroke(); for (let i = 0; i < 19; i++) { const t = rot + (i / 18 - 0.5) * 3.9; nuc(px + Math.cos(t) * a * 0.86 + G() * 5, py + Math.sin(t) * a * 0.71 + G() * 5, 17, 0.62, t + 1.57 + G() * 0.4, "#6b4a9b"); } }
  }
  // butiran halus seperti pewarnaan, lalu sedikit kabur
  x.globalAlpha = 1; const d = x.getImageData(0, 0, W, H), D = d.data; for (let i = 0; i < D.length; i += 4) { const n = (R() - 0.5) * 13; D[i] += n; D[i + 1] += n; D[i + 2] += n; } x.putImageData(d, 0, 0);
  const o = document.createElement("canvas"); o.width = W; o.height = H; const y = o.getContext("2d"); y.filter = "blur(1.1px) saturate(1.08)"; y.drawImage(c, 0, 0); return o.toDataURL("image/webp", 0.82);
};
for (const k of ["trakea"]) { const u = await p.evaluate(draw, k); writeFileSync(`public/histology/${k}-ilustrasi.webp`, Buffer.from(u.split(",")[1], "base64")); }
await b.close();
