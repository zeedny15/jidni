// Balapan motor keliling kampus: delapan teman, dua putaran, di jalan yang asli. Catatan waktu terbaik disimpan di peramban.
import * as THREE from 'three';
import { WARNA } from '../aksi/efek.js';
import { ASAP, KILAT } from '../aksi/partikel.js';
import { nama } from '../inti/tokoh.js';
import { TENAGA } from '../warga/kemudi.js';
import { B } from '../jaring/keadaan.js';
import { Lintasan } from './lintasan.js';
import { jam, simpanan } from './pengatur.js';

const { abs, atan2, ceil, cos, floor, hypot, max, min, PI, random, sign, sin } = Math, lur = (a) => atan2(sin(a), cos(a)), jepit = (v, a, b) => min(b, max(a, v)), KUNCI = 'geng-wimaya-balap', MAK = TENAGA[0].mak;
export const warnaCss = (w) => `rgb(${w.map((v) => Math.round(255 * min(1, v * .75 + .25))).join(' ')})`;
export const rekorBalap = () => simpanan.baca(KUNCI, {});

export class Balap {
  constructor(alat) { Object.assign(this, alat); this.nama = 'balap'; this.tanpaSerang = true; this.tombolTurun = 'Balik'; this.putaran = 2; this.kunciTokoh = true; this.larangTerbang = 'Balapannya di jalan, jadi terbang dimatikan dulu.'; this.o = []; this.q = []; }
  get L() { return this.lintas ??= new Lintasan(this.K, this.warga.G); }

  // ---------- gapura, garis mulai, panah, dan papan tikungan ----------
  /** Dirakit di layar muat supaya shadernya ikut dipanaskan. */
  rakit() {
    const { L } = this, grup = this.grup = new THREE.Group(); grup.visible = false; this.scene.add(grup); const kanvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }, catur = (g, x, y, n, m, s) => { for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { g.fillStyle = (i + j) % 2 ? '#15110f' : '#f4efe4'; g.fillRect(x + i * s, y + j * s, s, s); } };
    const kain = kanvas(1024, 160, (g, w, h) => { g.fillStyle = '#5c150f'; g.fillRect(0, 0, w, h); catur(g, 0, 0, 5, 5, 32); catur(g, w - 160, 0, 5, 5, 32); g.fillStyle = '#f7ecd4'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 116px "Barlow Condensed", sans-serif'; g.fillText('BALAP WIMAYA', w / 2, h / 2 + 8, w - 360); }), aspal = kanvas(512, 96, (g) => catur(g, 0, 0, 16, 3, 32)), panah = kanvas(256, 128, (g, w, h) => { g.fillStyle = '#e8b21e'; g.fillRect(0, 0, w, h); g.fillStyle = '#17120f'; for (let i = 0; i < 3; i++) { const x = 22 + i * 78; g.beginPath(); g.moveTo(x, 12); g.lineTo(x + 32, 12); g.lineTo(x + 66, 64); g.lineTo(x + 32, 116); g.lineTo(x, 116); g.lineTo(x + 34, 64); g.fill(); } });
    const [x, z, h] = L.titik(0), y = this.warga.G.tinggi(x, z), kiri = L.ki[0] + .9, kanan = L.ka[0] + .9, lebar = kiri + kanan, tgh = (kiri - kanan) / 2, besi = new THREE.MeshStandardMaterial({ color: '#2b2d31', roughness: .42, metalness: .75 }), G = new THREE.Group(); G.position.set(x, y, z); G.rotation.y = h;
    // tiang rangka: empat pipa dan palang silang, seperti gapura acara
    const pipa = []; const batang = (a, b, r = .028) => { const d = new THREE.Vector3().subVectors(b, a), g = new THREE.CylinderGeometry(r, r, d.length(), 6, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); pipa.push(g); }, V = (a, b, c) => new THREE.Vector3(a, b, c), T = 5.3, e = .17;
    for (const s of [kiri, -kanan]) { for (const [a, b] of [[-e, -e], [e, -e], [e, e], [-e, e]]) batang(V(s + a, 0, b), V(s + a, T, b)); for (let i = 0; i < 10; i++) { const p = i * T / 10, q = p + T / 10, k = i % 2 ? 1 : -1; batang(V(s - e * k, p, -e), V(s + e * k, q, -e), .014); batang(V(s - e * k, p, e), V(s + e * k, q, e), .014); batang(V(s - e, p, -e * k), V(s - e, q, e * k), .014); batang(V(s + e, p, -e * k), V(s + e, q, e * k), .014); } const g = new THREE.BoxGeometry(.8, .14, .8); g.translate(s, .07, 0); pipa.push(g); }
    for (const [b, c] of [[T, -e], [T, e], [T - .34, -e], [T - .34, e]]) batang(V(-kanan, b, c), V(kiri, b, c)); for (let i = 0, n = ceil(lebar / .7); i < n; i++) { const a = -kanan + lebar * i / n, b = -kanan + lebar * (i + 1) / n, k = i % 2; batang(V(a, T - .34 * k, -e), V(b, T - .34 * (1 - k), -e), .014); batang(V(a, T - .34 * k, e), V(b, T - .34 * (1 - k), e), .014); }
    const satu = (L) => { const g = L.map((q) => q.toNonIndexed()), n = g.reduce((a, q) => a + q.attributes.position.count, 0), p = new Float32Array(n * 3), N = new Float32Array(n * 3); let o = 0; for (const q of g) { p.set(q.attributes.position.array, o); N.set(q.attributes.normal.array, o); o += q.attributes.position.array.length; } const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.BufferAttribute(p, 3)); r.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return r; };
    const rangka = new THREE.Mesh(satu(pipa), besi); rangka.castShadow = rangka.receiveShadow = true; G.add(rangka); const mk = new THREE.MeshStandardMaterial({ color: '#a8a29a', map: kain, roughness: .9, emissive: '#ffffff', emissiveMap: kain, emissiveIntensity: .05 }); for (const s of [1, -1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(lebar - .5, (lebar - .5) * 160 / 1024), mk); m.position.set(tgh, T - .42 - (lebar - .5) * 80 / 1024, s * .03); m.rotation.y = s > 0 ? 0 : PI; m.castShadow = s > 0; G.add(m); }
    const garis = new THREE.Mesh(new THREE.PlaneGeometry(lebar - 1.5, 1.05), new THREE.MeshStandardMaterial({ map: aspal, roughness: .8, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); garis.rotation.x = -PI / 2; garis.position.set(tgh, .035, 0); garis.receiveShadow = true; G.add(garis); grup.add(G); this.tiang = [kiri, -kanan].map((s) => [x + cos(h) * s, z - sin(h) * s]);
    // panah di aspal: emas bila lajunya aman, merah bila tikungan di depan menuntut rem
    const bp = new THREE.Shape([[-.62, -.30], [0, .22], [.62, -.30], [.62, .08], [0, .60], [-.62, .08]].map((q) => new THREE.Vector2(...q))), gp = new THREE.ShapeGeometry(bp); gp.rotateX(-PI / 2); gp.rotateY(PI); this.panah = new THREE.InstancedMesh(gp, new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 14); this.panah.frustumCulled = false; this.panah.renderOrder = 3; for (let i = 0; i < 14; i++) this.panah.setColorAt(i, new THREE.Color(1, .7, .2)); this.panah.count = 0; grup.add(this.panah);
    // papan panah di sisi luar tikungan tajam
    const P = []; let lalu = -99; for (let i = 0; i < L.n; i++) { const k = L.k[i]; if (abs(k) < .05 || abs(k) < abs(L.k[L.i(i + 1)]) || abs(k) < abs(L.k[L.i(i - 1)]) || i - lalu < 9) continue; lalu = i; for (const j of [-3, 0, 3]) { const n = L.i(i + j), s = -sign(k), g = (s > 0 ? L.ki[n] : L.ka[n]) + .75, a = L.h[n]; P.push({ x: L.x[n] + cos(a) * s * g, z: L.z[n] - sin(a) * s * g, h: a + PI, kiri: k > 0 }); } }
    this.papan = new THREE.Group(); const gt = new THREE.CylinderGeometry(.03, .03, 1.25, 6); gt.translate(0, .62, -.03); const mt = new THREE.InstancedMesh(gt, besi, P.length), bingkai = new THREE.PlaneGeometry(1.2, .6), balik = bingkai.clone(); balik.attributes.uv.array.forEach((v, i, A) => { if (i % 2 === 0) A[i] = 1 - v; }); const mp = new THREE.MeshStandardMaterial({ map: panah, roughness: .5, emissive: '#ffffff', emissiveMap: panah, emissiveIntensity: .22, side: THREE.DoubleSide }), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = V(0, 1, 0), S1 = V(1, 1, 1);
    const kr = P.filter((q) => q.kiri), kn = P.filter((q) => !q.kiri); P.forEach((q, i) => mt.setMatrixAt(i, M.compose(V(q.x, this.warga.G.tinggi(q.x, q.z), q.z), Q.setFromAxisAngle(Y, q.h), S1))); this.papan.add(mt); for (const [D, g] of [[kr, balik], [kn, bingkai]]) { if (!D.length) continue; const m = new THREE.InstancedMesh(g, mp, D.length); D.forEach((q, i) => m.setMatrixAt(i, M.compose(V(q.x, this.warga.G.tinggi(q.x, q.z) + 1.12, q.z), Q.setFromAxisAngle(Y, q.h), S1))); m.castShadow = true; m.frustumCulled = false; this.papan.add(m); } mt.castShadow = true; mt.frustumCulled = false; grup.add(this.papan); return grup;
  }

  // ---------- mulai dan selesai ----------
  /** Motor untuk tiap petak start saat main bareng: sama di semua HP. Catnya dipinjamkan dan dikembalikan begitu pengendaranya turun. */
  sewakan(d) {
    const V = this.kendaraan, [x, z] = this.L.titik(0), M = V.unit.filter((u) => u.j === 0 && u.awal && u !== V.vespa && hypot(u.awal.x - x, u.awal.z - z) > 45); return d.ikut.map((n, i) => { const u = n === d.vespa ? V.vespa : M[i * 5 % M.length], id = d.tokoh[i]; u.sewa ??= { cat: u.cat }; if (u.rupa === 0) u.cat = WARNA[id].map((v) => min(.75, v * .42 + .02)); return u; });
  }
  /** opsi: { motor: 'motor' | 'vespa', daring: lihat Permainan.alat } */
  mulai(opsi) {
    this.opsi = opsi; const { L, geng, kemudi: J, kendaraan: V, p, k } = this, saya = geng.dipakai, D = this.daring = opsi.daring ?? null; this.t = -4.2; this.abaLalu = 9; this.fase = 'aba'; this.tHasil = 0; this.catat = rekorBalap(); this.grup.visible = true; V.liburkan(true); this.warga.penonton(L); this.mini.lintasan = L.garis();
    Object.assign(J, { temanIkut: false, konvoi: false, kunci: true, tetap: true, kebal: true }); J.larang = true; const urut = D ? D.ikut.slice() : geng.daftar.map((a) => a.id).filter((id) => id !== saya).sort(() => random() - .5); if (!D) urut.splice(4, 0, saya); this.tutup = this.tUmum = this.S = this.kS = null; this.tS = this.tKS = -9; this.ditutup = this.tampil = false; this.tSiar = 2; const sewa = D ? this.sewakan(D.d) : null; this.r = urut.map((id, i) => this.pasang(id, D ? D.petak(id) : i, id === saya, opsi.motor, sewa?.[D.petak(id)])).filter(Boolean); this.saya = this.r.find((r) => r.saya); this.urut = this.r.slice(); k.yaw = this.saya.s.hadap + PI; k.pitch = .16; k.mulai = true; k.tLihat = 0; this.suara.starter(false); this.perbarui(0);
  }
  pasang(id, i, saya, jenis, sewa = null) {
    const { L, geng, kemudi: J, kendaraan: V, p } = this, a = geng.anggota[id], d = -(3.2 + floor(i / 2) * 3.3 + (i % 2) * 1.3), lat = i % 2 ? -1.25 : 1.25, [x, z, h] = L.titik(d, lat), y = J.tanahDi(x, z, .5), r = { a, id, saya, d, lat, mau: lat, lajur: (random() - .5) * 2.2, ahli: 0, catatan: [], akhir: null, kata: 0, tSalah: 0, tKeluar: 0, hantu: 0, jauh: !!this.daring && !saya };
    if (r.jauh) { r.n = this.daring.nomorDari(id); r.u = sewa; r.s = { x, y, z, hadap: h, v: 0 }; return r; }
    let u = sewa ?? (saya && jenis === 'vespa' ? V.vespa : V.pinjam()); if (!u || u.st !== 'parkir' && !sewa) u = V.pinjam() ?? V.unit.find((q) => q.j === 0 && q.st === 'parkir' && q.awal && !q.pindah); if (!u) return null; r.u = u; r.cat = u.sewa?.cat ?? u.cat; if (u.rupa === 0) { const w = WARNA[id]; u.cat = w.map((v) => min(.75, v * .42 + .02)); }
    a.pingsan = 0; a.hp = a.hpMaks; if (saya) { p.terbang = false; p.pindah(x + cos(h), -(z - sin(h)), y, h); V.lepasKotak(u); Object.assign(u, { x, y, z, hadap: h, miring: 0 }); J.naik(u); r.s = J.s; r.s.kali = 1; a.naik.t = 1; }
    else { V.lepasKotak(u); Object.assign(u, { x, y, z, hadap: h, miring: 0 }); Object.assign(a, { x, y, z, hadap: h, terbang: false }); const s = r.s = J.siapkan(u, true); J.duduki(a, s, 0); a.naik.t = 1; r.ahli = [1, .985, .97, .955, .94, .925, .915][i > 4 ? i - 1 : i] ?? .95; s.kendali = (q, dt) => this.setir(r, q, dt); }
    return r;
  }
  selesai() {
    const { kemudi: J, kendaraan: V } = this; Object.assign(J, { tetap: false, kunci: false, otomatis: null, temanIkut: true, konvoi: true, kebal: false, larang: false }); for (const r of this.r) { if (r.jauh) continue; if (r.saya) { J.turun({ paksa: true }); V.pulangkan(r.u); } else if (J.mandiri.includes(r.s)) J.lepaskan(r.s); r.u.cat = r.cat; r.u.sewa = null; } this.r = []; V.liburkan(false); this.warga.bubarPenonton(); this.grup.visible = false; this.mini.lintasan = null; this.k.pitch = -.05;
  }

  // ---------- lawan ----------
  /** Arahkan lawan mengikuti garis balap, menyalip, dan mengerem sebelum tikungan. */
  setir(r, s, dt) {
    const { L, o, kemudi: J } = this; if (this.t < 0) { s.gas = random() < .04 ? 1 : 0; s.v = 0; s.henti = 1; return; } const v = s.v, i = L.i(floor((r.d + 6 + v * .6) / L.s)), P = this.saya; let mau = jepit(L.k[i] * 26, -1.9, 1.9) + r.lajur * (abs(L.k[i]) > .03 ? .25 : .7), vt = min(MAK * r.ahli, L.aman(r.d + 1 + v * .10) * (.90 + .10 * r.ahli));
    const g = r.d - P.d; if (r.akhir === null && P.akhir === null) vt *= g > 14 ? 1 - min(.27, (g - 14) / 170) : 1 + min(.05, max(0, -g - 14) / 300); if (r.akhir !== null) vt = min(vt, 7);
    for (const q of this.r) { if (q === r) continue; const dd = q.d - r.d, dl = q.lat - r.lat; if (dd > 0 && dd < 2.6 + v * .32 && abs(q.lat - mau) < .95 && q.s.v < v + 1.5) mau = q.lat + (q.lat > .15 || q.lat > -.15 && r.lat < q.lat ? -1.25 : 1.25); if (dd > 0 && dd < 2.35 && abs(dl) < .62) vt = min(vt, max(2, q.s.v - .4)); }
    r.mau += jepit(mau - r.mau, -2.6 * dt, 2.6 * dt); L.titik(r.d + 3.2 + v * .42, r.mau, o); s.kali = max(.14, 1 - (max(0, v) / MAK) ** 1.7); J.arahkan(s, o[0], o[1], vt, dt);
  }
  /** Kemudi otomatis untuk motor pemain sesudah garis akhir (juga dipakai uji). */
  pandu(s, dt, vt) { const { L, o } = this, r = this.saya, T = TENAGA[s.j]; vt = min(vt, L.aman(r.d + 2 + s.v * .12)); L.titik(r.d + 3.4 + s.v * .42, jepit(L.k[L.i(floor((r.d + 6 + s.v * .6) / L.s))] * 26, -1.6, 1.6), o); const e = lur(atan2(o[0] - s.x, o[1] - s.z) - s.hadap), m = min(abs(s.v) / T.R, T.pegang / max(abs(s.v), 1)) || .001; s.stir = jepit(-e * 3.6 / m, -1, 1); s.gas = vt > s.v + .1 ? 1 : 0; s.rem = vt < s.v - .6 ? 1 : 0; void dt; }
  /** Motor yang berdempetan saling menggeser, tidak saling menembus. */
  senggol() {
    const { L } = this; for (let i = 0; i < this.r.length; i++) for (let j = i + 1; j < this.r.length; j++) { const a = this.r[i], b = this.r[j], dd = b.d - a.d, dl = b.lat - a.lat; if (abs(dd) > 1.95 || abs(dl) > .66) continue; const g = (.66 - abs(dl)) * .5 * (dl >= 0 ? 1 : -1), h = L.h[L.i(floor(a.d / L.s))], cx = cos(h), cz = -sin(h), ka = a.jauh ? 0 : b.jauh ? 2 : 1, kb = b.jauh ? 0 : a.jauh ? 2 : 1; a.s.x -= cx * g * ka; a.s.z -= cz * g * ka; b.s.x += cx * g * kb; b.s.z += cz * g * kb; a.lat -= g * ka; b.lat += g * kb; const bl = dd > 0 ? a : b, dp = dd > 0 ? b : a; if (abs(dd) > 1.1 && !bl.jauh && bl.s.v > dp.s.v) bl.s.v = max(dp.s.v * .96, bl.s.v - 1.2); if ((a.saya || b.saya) && this.t > (this.tSenggol ?? 0)) { this.tSenggol = this.t + .5; this.suara.brak(3, .16); this.k.guncang = max(this.k.guncang, .16); } }
  }
  kembali(r) { const { L, kemudi: J } = this, s = r.s, [x, z, h] = L.titik(r.d, 0); Object.assign(s, { x, z, hadap: h, v: 0, miring: 0, stir: 0, y: J.tanahDi(x, z, 1), vy: 0 }); J.salin(s); r.tKeluar = r.tDiam = 0; this.k.yaw = h + PI; this.efek.cincin(x, s.y, z, 2, .5, WARNA[r.id], 1); this.rusak.P.lahir(KILAT, x, s.y + .8, z, 0, 0, 0, .25, .5, 1.5); }

  // ---------- main bareng ----------
  /** Motor teman mengikuti kabar dari HP-nya; di sini hanya dibaca letak dan lajunya. */
  tiru(r) { const s = this.daring.jauh(r.n)?.s; if (s) Object.assign(r.s, { x: s.x, y: s.y, z: s.z, hadap: s.hadap, v: s.v }); }
  /** Kabar teman selalu terlambat beberapa puluh sampai ratusan milidetik. Kalau digambar apa adanya, di tiap layar pemiliknya tampak paling depan. Jadi jarak tempuhnya diteruskan di sepanjang lintasan sampai saat ini. T: deretan keadaan yang diterima. */
  ramal(n, st, T, jam, dt) {
    const r = this.r.find((q) => q.n === n && q.jauh), z = T.at(-1); if (!r) return; if (!z || !(z.f & B.naik) || z.kursi) { r.dS = undefined; return; } const { L } = this, o = this.oR ??= [];
    if (z.t !== r.tKabar) {
      const jeda = jepit(z.t - (r.tKabar ?? z.t), 0, 20); r.tKabar = z.t; L.maju(r.dK ?? r.d, z.x, z.z, o, 5, 16 + ceil(jeda * 13)); r.luarK = o[1]; if (o[1] < 9) r.dK = o[0]; const h = L.h[L.i(floor((r.dK ?? r.d) / L.s))], a = T[T.length - 5], j = a ? z.t - a.t : 0; r.latK = o[2]; r.vK = z.vx * sin(h) + z.vz * cos(h); r.vlK = z.vx * cos(h) - z.vz * sin(h); r.serong = lur(z.hadap - h); r.aK = j > .1 && j < .8 ? jepit((hypot(z.vx, z.vz) - hypot(a.vx, a.vz)) / j, -9, 5) : 0;
    }
    if (r.luarK >= 9) { r.dS = undefined; return; } const e = jepit(jam - z.t, 0, 1.6), e1 = min(e, .5), v = r.vK > 0 ? max(0, r.vK + r.aK * e1) : r.vK, d = r.dK + (r.vK + v) / 2 * e1 + v * (e - e1), lat = r.latK + r.vlK * min(e, .25);
    if (r.dS === undefined || abs(d - r.dS) > 14) { r.dS = d; r.latS = lat; } else { const k = 1 - Math.exp(-dt * 7); r.dS += v * dt; r.dS += (d - r.dS) * k; r.latS += (lat - r.latS) * k; }
    const q = L.titik(r.dS, 0, o), h = q[2] + r.serong; st.x = q[0] + cos(q[2]) * r.latS; st.z = q[1] - sin(q[2]) * r.latS; st.y = this.kemudi.tanahDi(st.x, st.z, st.y + .5); st.hadap = h; st.vx = sin(h) * v; st.vz = cos(h) * v;
  }
  /** Satu HP mencatat urutan untuk semua (peserta bernomor terkecil), supaya posisi yang tampil sama di setiap layar. */
  pencatat() { const D = this.daring; let n = 99; for (const r of this.r) { const q = r.saya ? D.saya : r.n; if (q < n && (r.saya || !r.keluar && D.ada(q))) n = q; } return n; }
  urutkan(t) {
    const D = this.daring, U = this.urut, selesai = (a, b) => (a.akhir !== null && b.akhir !== null ? a.akhir - b.akhir : a.akhir !== null ? -1 : b.akhir !== null ? 1 : !!a.keluar - !!b.keluar); if (!D) { U.sort((a, b) => selesai(a, b) || b.d - a.d); return; }
    const saya = this.pencatat() === D.saya, S = !saya && t - (this.tS ?? -9) < 3.5 ? this.S : null; if (S) { const no = (r) => { const i = S.indexOf(r.saya ? D.saya : r.n); return i < 0 ? 99 : i; }; U.sort((a, b) => selesai(a, b) || no(a) - no(b)); return; }
    U.sort((a, b) => selesai(a, b)); for (let u = 0; u < U.length; u++) for (let i = 1; i < U.length; i++) if (!selesai(U[i - 1], U[i]) && U[i].d > U[i - 1].d + (t < 0 ? 0 : .5)) [U[i - 1], U[i]] = [U[i], U[i - 1]]; // selisih setengah meter dulu, supaya tidak berkedip saat berdampingan
    if (saya) { const L = U.map((r) => (r.saya ? D.saya : r.n)), k = L.join(); if (k !== this.kS && t > (this.tKS ?? -9) + .12 || t > (this.tKS ?? -9) + 1) { this.kS = k; this.tKS = t; D.kirim('urut', L); } }
  }
  terima(n, k, v, w) { if (k === 'urut') { if (Array.isArray(v) && n === this.pencatat()) { this.S = v; this.tS = this.t; } return; } const r = this.r.find((q) => q.n === n); if (!r || !Number.isFinite(v)) return; if (k === 'finis') { if (r.akhir !== null) return; r.akhir = v; this.pesan(`${nama(r.id)} finis, ${jam(v)}.`, 2.6); this.segarkan(); } else if (k === 'jarak' && abs(v - r.d) > 40) { r.d = r.dK = v; r.dS = undefined; void w; } }
  saatAnggota() { for (const r of this.r) if (r.jauh && !r.keluar && !this.daring.ada(r.n)) { r.keluar = true; this.segarkan(); } }
  /** Perbarui papan hasil yang sedang terbuka. */
  segarkan() { if (this.tampil && this.atur.el.skor.open) this.hasil(); }
  /** Kabar berkala: jarak tempuh dan waktu finis sendiri, supaya yang sempat terputus menyusul; dan batas waktu sesudah ada yang finis. */
  siarkan(dt, t) {
    const D = this.daring, P = this.saya; if ((this.tSiar -= dt) <= 0) { this.tSiar = 2; if (P.akhir !== null) D.kirim('finis', P.akhir); else if (t > 0) D.kirim('jarak', Math.round(P.d * 10) / 10); }
    if (this.tutup !== null && t > this.tutup && !this.ditutup) { this.ditutup = true; this.segarkan(); }
    if (this.tutup === null) { const f = this.r.filter((r) => r.akhir !== null); if (f.length) this.tutup = min(...f.map((r) => r.akhir)) + 75; } else if (this.fase === 'jalan' && P.akhir === null) { const s = ceil(this.tutup - t); if (s <= 10 && s > 0 && s !== this.sTutup) { this.sTutup = s; this.atur.aba(String(s), .95, 'Balapan hampir ditutup'); this.suara.aba(false); } if (t > this.tutup) { this.fase = 'usai'; this.tHasil = 2; this.tampil = false; this.no = this.r.length; this.rekor = false; this.kemudi.otomatis = (s) => { s.gas = 0; s.stir = 0; s.rem = s.v > .4 ? 1 : 0; }; this.atur.aba('Waktu habis', 2); D.beres(); } }
  }

  // ---------- tiap bingkai ----------
  perbarui(dt) {
    const { L, o, suara, atur, kemudi: J } = this, P = this.saya, N = this.putaran, JL = L.panjang; this.t = this.daring?.jam ? this.daring.jam() : this.t + dt; const t = this.t;
    if (this.fase === 'aba') { const n = ceil(-t); if (n !== this.abaLalu && n >= 0 && n <= 3) { this.abaLalu = n; suara.aba(n === 0); if (n) atur.aba(String(n)); } if (t >= 0) { this.fase = 'jalan'; J.kunci = false; atur.aba('Mulai!', .9); this.kata = 0; } }
    for (const r of this.r) { if (r.jauh) { this.tiru(r); if (r.dS !== undefined) { r.d = r.dS; r.lat = r.latS; r.luar = 0; continue; } } const s = r.s, sb = r.d; L.maju(r.d, s.x, s.z, o); r.lat = o[2]; if (o[1] < 9) r.d = o[0]; r.luar = o[1]; if (r.akhir !== null || t < 0 || r.jauh) continue; const a = floor(sb / JL), b = floor(r.d / JL); if (b > a && b >= 1 && b > r.kata) { r.kata = b; const tepat = t - (r.d - b * JL) / max(2, s.v), lama = tepat - (r.catatan.at(-1) ?? 0); r.catatan.push(tepat); if (b >= N) this.finis(r, tepat); else if (r.saya) { const c = this.catat.putaran; suara.capaian(); atur.aba(b === N - 1 ? 'Putaran terakhir' : `Putaran ${b + 1}`, 1.8, jam(lama)); if (!c || lama < c) { this.catat.putaran = +lama.toFixed(2); simpanan.tulis(KUNCI, this.catat); } } } }
    if (this.daring) this.siarkan(dt, t); this.senggol(); this.urutkan(t); if (this.tUmum !== null && t > this.tUmum) this.umumkan(t); const no = this.urut.indexOf(P) + 1, put = jepit(floor(P.d / JL) + 1, 1, N);
    atur.papan(`${no}<small>/${this.r.length}</small>`, P.akhir !== null ? 'Finis' : `Putaran ${put} dari ${N}`, [['Waktu', jam(P.akhir ?? max(0, t))], ['Rekor', this.catat.total ? jam(this.catat.total) : 'belum ada'], ...this.selisih(P, no)]);
    // peringatan arah dan keluar lintasan
    if (this.fase === 'jalan' && P.akhir === null && dt > 0) { const s = P.s, h = L.h[L.i(floor(P.d / L.s))], salah = s.v > 2 && cos(s.hadap - h) < -.25; P.tSalah = salah ? P.tSalah + dt : 0; P.tKeluar = P.luar > 9 ? P.tKeluar + dt : 0; P.tDiam = abs(s.v) < .8 && t > 3 ? (P.tDiam ?? 0) + dt : 0; if (P.tSalah > .7) atur.aba('Putar balik', .6); else if (P.tKeluar > .6) { atur.aba('Kembali ke lintasan', .6, `${max(1, ceil(3.6 - P.tKeluar))}`); if (P.tKeluar > 3.6) this.kembali(P); } else if (P.tDiam > 3.5 && P.tDiam - dt <= 3.5) this.pesan(this.m.sentuh ? 'Tersangkut? Ketuk Balik untuk kembali ke lintasan.' : 'Tersangkut? Tekan R untuk kembali ke lintasan.', 4); }
    this.gambarPanah(P); if (this.fase === 'usai' && dt >= 0) { this.k.tLihat = 1; this.k.yaw += dt * .34; if (!this.tampil && (this.tHasil -= dt) <= 0) { this.tampil = true; this.hasil(); } }
  }
  selisih(P, no) { const d = no > 1 ? this.urut[no - 2] : this.urut[1]; if (!d || P.akhir !== null || this.t < 1) return []; const g = abs(d.d - P.d); return [[no > 1 ? `Di depan: ${nama(d.id)}` : `Di belakang: ${nama(d.id)}`, `${Math.round(g)} m`]]; }
  gambarPanah(P) {
    const m = this.panah, { L } = this, ms = this.ms ??= { M: new THREE.Matrix4(), Q: new THREE.Quaternion(), v: new THREE.Vector3(), s: new THREE.Vector3(), y: new THREE.Vector3(0, 1, 0), c: new THREE.Color() }; if (P.akhir !== null) { m.count = 0; return; } const s0 = (floor(P.d / 5) + 1) * 5, v = P.s.v; let n = 0; for (let i = 0; i < 14; i++) { const d = s0 + i * 5, a = d - P.d, q = L.titik(d, 0, this.q), aman = L.aman(d), butuh = (v * v - aman * aman) / (2 * max(3, a)), k = jepit((butuh - 3.5) / 5, 0, 1), f = min(1, (a - 2) / 6) * min(1, (72 - a) / 22); if (f <= 0) continue; m.setMatrixAt(n, ms.M.compose(ms.v.set(q[0], this.warga.G.tinggi(q[0], q[1]) + .045, q[1]), ms.Q.setFromAxisAngle(ms.y, q[2]), ms.s.setScalar(1.05))); m.setColorAt(n, ms.c.setRGB((2.0 + k * 1.4) * f, (1.22 - k * 1.06) * f, (.24 - k * .18) * f)); n++; } m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }
  finis(r, t) {
    r.akhir = t; if (!r.saya) return; const { L, suara, atur, kemudi: J } = this; this.fase = 'usai'; this.tHasil = 3.2; this.tampil = false; J.otomatis = (s, dt) => this.pandu(s, dt, max(0, min(9, (r.d0 + 62 - r.d) * .5))); r.d0 = r.d; const no = 1 + this.r.filter((q) => q !== r && q.akhir !== null && q.akhir < t).length; this.no = no; const lama = this.catat.total; this.rekor = !lama || t < lama; const pu = r.catatan.map((v, i) => v - (r.catatan[i - 1] ?? 0)), terbaik = min(...pu); this.catat.putaran = min(this.catat.putaran ?? 1e9, +terbaik.toFixed(2)); if (this.rekor) { this.catat.total = +t.toFixed(2); this.catat.siapa = r.id; } this.lama = lama; simpanan.tulis(KUNCI, this.catat); this.confetti(); if (this.daring) { this.daring.kirim('finis', t); this.daring.beres(); suara.capaian(); atur.aba('Finis!', 1.8, jam(t)); this.tHasil = 4.8; this.tUmum = t + 1.1; } else this.sorak(no); void L;
  }
  sorak(no) { const t = jam(this.saya.akhir); no === 1 ? this.suara.menang() : this.suara.capaian(); this.atur.aba(no === 1 ? 'Juara 1!' : `Posisi ${no}`, 3, this.rekor && this.lama ? 'Rekor baru!' : t); }
  /** Juaranya baru diumumkan sesudah kabar finis semua yang sudah melewati garis sampai, supaya tidak ada dua orang yang merasa juara. */
  umumkan(t) { const P = this.saya, G = this.putaran * this.L.panjang; if (t < this.tUmum + 1.6 && this.r.some((r) => r.jauh && !r.keluar && r.akhir === null && r.d >= G)) return; this.tUmum = null; if (P.akhir === null) return; this.no = 1 + this.r.filter((r) => r !== P && r.akhir !== null && r.akhir < P.akhir).length; this.sorak(this.no); }
  confetti() { const { P } = this.rusak, [x, z, h] = this.L.titik(0); for (let i = 0; i < 70; i++) { const s = (random() - .5) * 7; P.lahir(3, x + cos(h) * s, 4.9, z - sin(h) * s, (random() - .5) * 7, 1 + random() * 5, (random() - .5) * 7, 1.1 + random() * .9, .022, .018); } P.lahir(ASAP, x, .2, z, 0, .4, 0, 1, .2, 1); }
  /** Perkiraan waktu lawan yang belum sampai, dari laju rata-ratanya sejauh ini. */
  kira(r) { return r.akhir ?? this.t + max(0, this.putaran * this.L.panjang - r.d) / max(6, r.d / max(1, this.t)); }
  hasil() {
    if (this.daring) { this.hasilBareng(); return; } const L = this.r.map((r) => [r, this.kira(r)]).sort((a, b) => a[1] - b[1]), P = this.saya, beda = this.lama && !this.rekor ? ` Kurang ${jam(P.akhir - this.lama, 1).replace(/^0:0?/, '')} detik dari rekormu.` : ''; this.atur.skor(this.no === 1 ? 'Juara 1!' : `Kamu di posisi ${this.no}`, (this.rekor ? (this.lama ? 'Rekor baru: ' : 'Catatan pertamamu: ') : 'Waktumu ') + jam(P.akhir, 2) + '.' + beda + ` Putaran terbaik ${jam(this.catat.putaran, 2)}.`, L.map(([r, t]) => [nama(r.id), jam(t, 2), r.akhir === null ? 'perkiraan' : '', warnaCss(WARNA[r.id]), r.saya]), this.daring ? this.daring.tombol : [['Balapan lagi', () => this.atur.mulai(this, this.opsi)], ['Selesai', () => this.atur.berhenti()]]);
  }
  hasilBareng() {
    const P = this.saya, usai = this.tutup !== null && this.t > this.tutup, nilai = (r) => r.akhir ?? (r.keluar ? 9e6 : 1e6 - r.d), U = [...this.r].sort((a, b) => nilai(a) - nilai(b)), no = this.no = U.indexOf(P) + 1; this.atur.skor(P.akhir === null ? 'Tidak finis' : no === 1 ? 'Juara 1!' : `Kamu di posisi ${no}`, P.akhir === null ? 'Waktunya habis sebelum kamu sampai garis akhir.' : `${this.rekor ? (this.lama ? 'Rekor baru: ' : 'Catatan pertamamu: ') : 'Waktumu '}${jam(P.akhir, 2)}. Putaran terbaik ${jam(this.catat.putaran, 2)}.`, U.map((r) => [nama(r.id), r.akhir !== null ? jam(r.akhir, 2) : '', r.akhir !== null ? '' : r.keluar ? 'keluar' : r.saya || usai ? 'tidak finis' : 'masih di jalan', warnaCss(WARNA[r.id]), r.saya]), this.daring.tombol);
  }
  /** Penanda pembalap di peta kecil. */
  tanda() { return this.r.filter((r) => !r.saya && !r.keluar).map((r) => [r.s.x, -r.s.z, warnaCss(WARNA[r.id]), 11]); }
  /** Tombol R atau Balik: kembali ke lintasan. */
  pulih() { if (this.fase === 'jalan' && this.t > (this.tPulih ?? 0)) { this.tPulih = this.t + 2; this.kembali(this.saya); } }
}
