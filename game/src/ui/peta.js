// Peta besar dan minimap, digambar langsung dari data kampus.json.
export const NAMA_STATUS = { ada: 'Sudah ada foto', sebagian: 'Foto baru sebagian', belum: 'Foto belum ada' };
const WARNA = { ada: '#f7ecd4', sebagian: '#e3ac3f', belum: '#d96f4e', luar: '#4c3b33' };
export const namaGedung = (g) => g.nama ?? `Gedung #${g.id}`;
/** Titik label. FEB terdiri atas dua blok; labelnya diletakkan di blok utara supaya tidak menimpa GKB. */
export const pusat = (g) => { if (g.khusus === 'feb') return [0, 97]; let a = 0, x = 0, y = 0; g.titik.forEach(([x0, y0], i) => { const [x1, y1] = g.titik[(i + 1) % g.titik.length], k = x0 * y1 - x1 * y0; a += k; x += (x0 + x1) * k; y += (y0 + y1) * k; }); return [x / (3 * a), y / (3 * a)]; };

export function gambarDasar(K, s) {
  const [x0, y0, x1, y1] = K.area, c = document.createElement('canvas'); c.width = (x1 - x0) * s; c.height = (y1 - y0) * s; const g = c.getContext('2d'), P = ([x, y]) => [(x - x0) * s, (y1 - y) * s];
  const jalur = (t, tutup = true) => { t.forEach((q, i) => { const p = P(q); i ? g.lineTo(...p) : g.moveTo(...p); }); if (tutup) g.closePath(); }, isi = (t, w) => { g.beginPath(); jalur(t); g.fillStyle = w; g.fill(); };
  g.fillStyle = '#2c1e18'; g.fillRect(0, 0, c.width, c.height); isi(K.batas, '#5a4a3e');
  for (const h of K.hijau) { g.beginPath(); jalur(h.luar); h.lubang.forEach((l) => jalur(l)); g.fillStyle = '#5f7a48'; g.fill('evenodd'); }
  for (const p of K.parkir) isi(p, '#8b8078'); isi(K.plaza, '#a08a80'); isi(K.pulau, '#b3796b'); for (const p of K.lapangan) isi(p, '#4f8a68');
  g.lineCap = g.lineJoin = 'round'; for (const r of K.sungai) { g.beginPath(); jalur(r.titik, false); g.strokeStyle = '#4f8ba3'; g.lineWidth = (r.kelas === 'river' ? 10.5 : 3) * s; g.stroke(); } for (const p of [...K.kolam, ...K.renang]) isi(p, '#5aa4c0');
  for (const j of K.jalan) { g.beginPath(); jalur(j.titik, false); g.strokeStyle = '#a79a8d'; g.lineWidth = j.lebar * s; g.stroke(); }
  for (const b of K.gedung) { g.beginPath(); jalur(b.titik); b.lubang?.forEach((l) => jalur(l)); g.fillStyle = WARNA[b.foto]; g.fill('evenodd'); if (b.dalam) { g.strokeStyle = '#241713'; g.lineWidth = .8 * s; g.stroke(); } }
  g.fillStyle = 'rgba(80,120,58,.75)'; for (const [x, y, h] of K.pohon) { const p = P([x, y]); g.beginPath(); g.arc(...p, h * .22 * s, 0, 7); g.fill(); }
  g.beginPath(); jalur(K.batas); g.strokeStyle = '#e3ac3f'; g.lineWidth = 1.4 * s; g.stroke();
  return { kanvas: c, s, P, balik: (px, py) => [px / s + x0, y1 - py / s] };
}
export class Minimap {
  constructor(el, dasar) { this.c = el.querySelector('canvas'); this.g = this.c.getContext('2d'); this.u = el.querySelector('span'); this.d = dasar; }
  gambar(x, y, yaw, hadap, radius, tanda = []) {
    const { g, c, d } = this, R = c.width / 2, k = R / (radius * d.s), [px, py] = d.P([x, y]); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#2c1e18'; g.fillRect(0, 0, c.width, c.height); g.translate(R, R); g.rotate(yaw); g.scale(k, k); g.drawImage(d.kanvas, -px, -py); if (this.lintasan) { if (this.lintasan !== this.lp) { this.lp = this.lintasan; this.jalur = new Path2D(); this.lintasan.forEach((q, i) => { const [a, b] = d.P(q); i ? this.jalur.lineTo(a, b) : this.jalur.moveTo(a, b); }); this.jalur.closePath(); } g.translate(-px, -py); g.lineJoin = 'round'; g.lineWidth = 9 * d.s; g.strokeStyle = 'rgba(36, 23, 19, .85)'; g.stroke(this.jalur); g.lineWidth = 5.5 * d.s; g.strokeStyle = '#ffc64a'; g.stroke(this.jalur); }
    if (this.lingkar) { const [a, b] = d.P(this.lingkar); g.setTransform(1, 0, 0, 1, R, R); g.rotate(yaw); g.scale(k, k); g.translate(-px, -py); g.beginPath(); g.arc(a, b, this.lingkar[2] * d.s, 0, 7); g.lineWidth = 2.5 * d.s; g.strokeStyle = '#ffc64a'; g.stroke(); }
    // penanda: [x, y, warna, ukuran, bentuk, menempel di tepi]
    const C = Math.cos(yaw), S = Math.sin(yaw), q = R / radius; for (const [tx, ty, w, u, b, tepi] of tanda) { const a = (tx - x) * q, e = -(ty - y) * q; let sx = a * C - e * S, sy = a * S + e * C; const l = Math.hypot(sx, sy), M = R - 26; if (l > M) { if (!tepi) continue; sx *= M / l; sy *= M / l; } g.setTransform(1, 0, 0, 1, R + sx, R + sy); g.beginPath(); if (b === 'wajik') { g.moveTo(0, -u * 1.35); g.lineTo(u, 0); g.lineTo(0, u * 1.35); g.lineTo(-u, 0); g.closePath(); } else g.arc(0, 0, u, 0, 7); g.fillStyle = w; g.strokeStyle = '#241713'; g.lineWidth = 4; g.stroke(); g.fill(); }
    g.setTransform(1, 0, 0, 1, R, R); g.rotate(yaw - hadap + Math.PI); g.fillStyle = '#241713'; g.beginPath(); g.moveTo(0, -25); g.lineTo(17, 19); g.lineTo(0, 10); g.lineTo(-17, 19); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(0, -18); g.lineTo(11, 13); g.lineTo(0, 6); g.lineTo(-11, 13); g.fill();
    const r = this.c.clientWidth / 2 - 4; this.u.style.transform = `translate(${Math.sin(yaw) * r}px, ${-Math.cos(yaw) * r}px)`;
  }
}
export class PetaBesar {
  constructor(dlg, K, dasar, pergi) {
    this.dlg = dlg; this.K = K; this.d = dasar; this.pergi = pergi; this.c = dlg.querySelector('canvas'); this.g = this.c.getContext('2d'); const xs = K.batas.map((q) => q[0]), ys = K.batas.map((q) => q[1]); this.kotak = [Math.min(...xs) - 30, Math.min(...ys) - 25, Math.max(...xs) + 40, Math.max(...ys) + 35];
    const dalam = K.gedung.filter((g) => g.dalam), n = (s) => dalam.filter((g) => g.foto === s).length; dlg.querySelector('#legenda').innerHTML = ['ada', 'sebagian', 'belum'].map((s) => `<p><i style="background:${WARNA[s]}"></i>${NAMA_STATUS[s]}: ${n(s)} gedung</p>`).join('');
    const ur = { ada: 0, sebagian: 1, belum: 2 }, d = [...dalam].filter((g) => g.nama || g.luas >= 140).sort((a, b) => ur[a.foto] - ur[b.foto] || !!b.nama - !!a.nama || b.luas - a.luas), ul = dlg.querySelector('#daftar');
    for (const g of d) { const li = document.createElement('li'), b = document.createElement('button'); b.className = g.foto; b.innerHTML = '<b></b><span></span>'; b.firstChild.textContent = namaGedung(g); b.lastChild.textContent = `${NAMA_STATUS[g.foto]}, tinggi ${String(g.tinggi).replace('.', ',')} m`; b.onclick = () => { dlg.close(); pergi(g); }; li.append(b); ul.append(li); }
    this.c.onclick = (e) => { const r = this.c.getBoundingClientRect(), k = this.c.width / r.width, [x, y] = [(e.clientX - r.left) * k / this.sk + this.kotak[0], this.kotak[3] - (e.clientY - r.top) * k / this.sk]; dlg.close(); pergi(null, x, y); };
  }
  buka(p) { this.dlg.showModal(); this.gambar(p); }
  gambar({ x, y, hadap, tanda = [] }) {
    const [x0, y0, x1, y1] = this.kotak, c = this.c, g = this.g, W = 1900, s = this.sk = W / (x1 - x0); c.width = W; c.height = (y1 - y0) * s; const [px, py] = this.d.P([x0, y1]); g.drawImage(this.d.kanvas, px, py, (x1 - x0) * this.d.s, (y1 - y0) * this.d.s, 0, 0, c.width, c.height);
    const P = (a, b) => [(a - x0) * s, (y1 - b) * s]; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    for (const b of this.K.gedung) { if (!b.dalam || (!b.nama && b.luas < 140)) continue; const [a, q] = P(...pusat(b)); g.font = b.nama ? '700 23px "Barlow Condensed", sans-serif' : '600 18px "Barlow Condensed", sans-serif'; const t = b.nama ? b.nama.replace(/ \((?!GKB).*\)/, '') : `#${b.id}`, kata = t.split(' '), baris = []; for (const w of kata) { if (baris.length && (baris.at(-1) + ' ' + w).length <= 15) baris[baris.length - 1] += ' ' + w; else baris.push(w); } baris.forEach((w, i) => { const yy = q + (i - (baris.length - 1) / 2) * 22; g.strokeStyle = 'rgba(36,23,19,.9)'; g.lineWidth = 6; g.strokeText(w, a, yy); g.fillStyle = '#fff6e2'; g.fillText(w, a, yy); }); }
    for (const [tx, ty, w, u, b] of tanda) { const [e, f] = P(tx, ty), z = u * 1.1; g.beginPath(); if (b === 'wajik') { g.moveTo(e, f - z * 1.35); g.lineTo(e + z, f); g.lineTo(e, f + z * 1.35); g.lineTo(e - z, f); g.closePath(); } else g.arc(e, f, z, 0, 7); g.fillStyle = w; g.strokeStyle = '#241713'; g.lineWidth = 4; g.stroke(); g.fill(); }
    const [a, q] = P(x, y); g.save(); g.translate(a, q); g.rotate(Math.PI - hadap); g.fillStyle = '#241713'; g.beginPath(); g.moveTo(0, -24); g.lineTo(17, 18); g.lineTo(0, 9); g.lineTo(-17, 18); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(0, -17); g.lineTo(11, 12); g.lineTo(0, 5); g.lineTo(-11, 12); g.fill(); g.restore();
  }
}
