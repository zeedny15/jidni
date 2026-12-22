import '@fontsource/barlow/latin-500.css'; import '@fontsource/barlow/latin-600.css'; import '@fontsource/barlow-condensed/latin-600.css'; import '@fontsource/barlow-condensed/latin-700.css'; import '@fontsource/barlow-condensed/latin-800.css';
import './ui/gaya.css';
import * as THREE from 'three';
import K from './data/kampus.json';
import { bangunDunia } from './dunia/dunia.js';
import { MENARA } from './dunia/gedung/menara.js';
import { langit } from './dunia/langit.js';
import { buatFisika } from './inti/fisika.js';
import { Kamera } from './inti/kamera.js';
import { Masukan } from './inti/masukan.js';
import { Pemain } from './inti/pemain.js';
import { gambarDasar, Minimap, namaGedung, NAMA_STATUS, PetaBesar, pusat } from './ui/peta.js';
import { Label } from './ui/label.js';
import { pasangSentuh } from './ui/sentuh.js';

const $ = (s) => document.querySelector(s), jeda = () => new Promise((r) => setTimeout(r, 20));
const maju = async (t, p) => { $('#muat-ket').textContent = t; $('#muat-bilah i').style.width = p + '%'; await jeda(); };

async function mulai() {
  await maju('Memuat huruf dan tekstur…', 10); await Promise.all(['700 40px "Barlow Condensed"', '800 40px "Barlow Condensed"', '500 16px Barlow'].map((f) => document.fonts.load(f).catch(() => {})));
  const kanvas = $('#layar'), renderer = new THREE.WebGLRenderer({ canvas: kanvas, antialias: true, powerPreference: 'high-performance' }); renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene(), kam = new THREE.PerspectiveCamera(62, 1, .3, 2600); const L = langit(scene, renderer);
  await maju('Membangun gedung kampus…', 30); const D = bangunDunia(scene, K);
  await maju('Menyiapkan fisika…', 65); const F = await buatFisika(D.cetak, D.dataPohon);
  await maju('Menggambar peta…', 85); const dasar = gambarDasar(K, 3), mini = new Minimap($('#mini'), dasar), label = new Label($('#label'), K, F);
  const m = new Masukan(kanvas), p = new Pemain(F, scene), k = new Kamera(kam, F); const O = MENARA.asal, a = MENARA.arah * Math.PI / 180, titikMenara = (x, z) => [O[0] - Math.cos(a) * x + Math.sin(a) * z, O[1] + Math.sin(a) * x + Math.cos(a) * z];
  F.dunia.step(); const [sx, sy] = titikMenara(14, 56); p.pindah(sx, sy, .2, Math.atan2(-Math.sin(a), Math.cos(a))); k.yaw = p.hadap + Math.PI; k.pitch = -.06;

  let pesanT = 0; const pesan = (t, d = 3.2) => { $('#keadaan').textContent = t; $('#keadaan').classList.add('tampil'); pesanT = d; };
  const setSentuh = m.sentuh ? pasangSentuh($('#sentuh'), m, { lompat: () => p.lompat(), terbang: () => terbang() }) : null; setSentuh?.(false);
  const terbang = () => { const t = p.alihTerbang(); setSentuh?.(t); pesan(t ? (m.sentuh ? 'Terbang aktif. Tombol Naik dan Turun mengatur ketinggian.' : 'Terbang aktif. Spasi naik, C turun, Shift lebih cepat, F mendarat.') : 'Terbang dimatikan.'); };
  // titik pandang gedung yang sisi berfotonya diketahui
  const PANDANG = { menara: titikMenara(14, 56), rektorat: [148, -12], gkb: [-54, 66], riset: [82, -32], feb: [46, 13], putih: [92, -6], giriloka: [-104, 70], giriyasa: [-118, 30], girireka: [-52, 34], techno: [-79, -106] };
  // gedung lain: sisi yang paling sedikit terhalang
  const arahBebas = (c, r) => { let b = null; for (let i = 0; i < 8; i++) { const a = Math.PI + i / 4 * Math.PI, q = bebas(c[0] + Math.sin(a) * r, c[1] + Math.cos(a) * r), geser = Math.hypot(q[0] - c[0] - Math.sin(a) * r, q[1] - c[1] - Math.cos(a) * r), l = Math.hypot(c[0] - q[0], c[1] - q[1]), h = F.dunia.castRay(new F.RAPIER.Ray({ x: q[0], y: 2.2, z: -q[1] }, { x: (c[0] - q[0]) / l, y: 0, z: -(c[1] - q[1]) / l }), l, true, undefined, undefined, undefined, p.badan), n = geser + (h ? Math.max(0, l - h.timeOfImpact - r * .75) : 0); if (!b || n < b[0]) b = [n, q]; } return b[1]; };
  const pergi = (g, x, y) => { // pindah ke depan gedung atau ke titik peta
    if (g) {
      const c = g.khusus === 'feb' ? [40, 54] : pusat(g), t = PANDANG[g.khusus]; let q;
      if (t) q = bebas(...t); else { const r = Math.max(...g.titik.map((w) => Math.hypot(w[0] - c[0], w[1] - c[1]))) + Math.max(9, g.tinggi * .75); q = arahBebas(c, r); }
      p.pindah(...q, .3); k.yaw = Math.atan2(q[0] - c[0], -(q[1] - c[1])); p.hadap = k.yaw + Math.PI; k.pitch = -.12; pesan(namaGedung(g));
    } else p.pindah(...bebas(x, y), .3);
    p.terbang = false; setSentuh?.(false); k.mulai = true;
  };
  const kapsul = new F.RAPIER.Capsule(.5, .6); // cari titik terdekat yang tidak menembus benda
  const bebas = (x, y) => { for (let r = 0; r < 40; r += 1.5) for (let i = 0; i < (r ? 12 : 1); i++) { const a = x + Math.cos(i / 6 * Math.PI) * r, b = y + Math.sin(i / 6 * Math.PI) * r; if (!F.dunia.intersectionWithShape({ x: a, y: 1.75, z: -b }, { x: 0, y: 0, z: 0, w: 1 }, kapsul, undefined, undefined, undefined, p.badan)) return [a, b]; } return [x, y]; };
  const peta = new PetaBesar($('#peta'), K, dasar, pergi), bukaPeta = () => { document.exitPointerLock?.(); peta.buka({ x: p.pos.x, y: -p.pos.z, hadap: p.hadap }); };
  $('#bantuan-isi').innerHTML = `<dl>${(m.sentuh ? [['Lingkaran kiri', 'berjalan'], ['Geser layar', 'melihat sekeliling'], ['Lompat, Lari', 'tombol kanan'], ['Terbang', 'aktifkan, lalu Naik dan Turun'], ['Minimap', 'ketuk untuk membuka peta dan pindah tempat']] : [['W A S D', 'berjalan'], ['Shift', 'lari, atau terbang cepat'], ['Spasi', 'lompat, atau naik saat terbang'], ['F', 'terbang atau mendarat'], ['C', 'turun saat terbang'], ['Tetikus', 'klik layar, lalu gerakkan untuk melihat'], ['Roda', 'jarak kamera'], ['M', 'peta kampus dan pindah tempat'], ['L', 'tampilkan atau sembunyikan label gedung'], ['Esc', 'melepas tetikus']]).map(([q, w]) => `<dt>${q}</dt><dd>${w}</dd>`).join('')}</dl><p>Tokoh abu-abu adalah manekin sementara. Tujuh karakter asli dibuat di Tahap 2 dari foto wajah.</p>`;
  const bukaBantuan = () => { document.exitPointerLock?.(); $('#bantuan').showModal(); }, alihLabel = () => { label.aktif = !label.aktif; pesan(label.aktif ? 'Label gedung ditampilkan.' : 'Label gedung disembunyikan.'); }, aksi = { peta: bukaPeta, label: alihLabel, bantuan: bukaBantuan };
  document.querySelectorAll('[data-aksi]').forEach((b) => { b.onclick = () => { aksi[b.dataset.aksi](); b.blur(); }; }); $('#mini').onclick = bukaPeta; document.querySelectorAll('[data-tutup]').forEach((b) => { b.onclick = () => b.closest('dialog').close(); });

  // nama tempat: gedung terdekat, atau kawasan
  const didalam = (t, x, y) => { let q = false; for (let i = 0, j = t.length - 1; i < t.length; j = i++) if (t[i][1] > y !== t[j][1] > y && x < (t[j][0] - t[i][0]) * (y - t[i][1]) / (t[j][1] - t[i][1]) + t[i][0]) q = !q; return q; };
  const jarakPoli = (t, x, y) => { let d = 1e9; t.forEach(([ax, ay], i) => { const [bx, by] = t[(i + 1) % t.length], dx = bx - ax, dy = by - ay, s = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); d = Math.min(d, Math.hypot(x - ax - s * dx, y - ay - s * dy)); }); return didalam(t, x, y) ? 0 : d; };
  const G = K.gedung.filter((g) => g.dalam && (g.nama || g.luas > 100)); const tempat = () => { const x = p.pos.x, y = -p.pos.z; let nama, ket; const [d, g] = G.map((q) => [jarakPoli(q.titik, x, y), q]).sort((q, w) => q[0] - w[0])[0]; if (didalam(K.plaza, x, y) && d > 6) [nama, ket] = ['Lapangan Menara Wimaya', 'Lapangan upacara']; else if (d < 13) [nama, ket] = [namaGedung(g), `${NAMA_STATUS[g.foto]}${g.ket ? ', ' + g.ket : ''}`]; else if (didalam(K.parkir[3], x, y)) [nama, ket] = ['Parkiran Giri Loka', 'Di antara Giri Loka dan jalan utama']; else if (K.parkir.some((t) => didalam(t, x, y))) [nama, ket] = ['Parkiran', '']; else if (didalam(K.batas, x, y)) [nama, ket] = ['Kampus Gunung Anyar', 'UPN "Veteran" Jawa Timur']; else [nama, ket] = ['Di luar kampus', 'Jl. Rungkut Madya, Gunung Anyar']; $('#tempat-nama').textContent = nama; $('#tempat-ket').textContent = ket; };

  // resolusi menyesuaikan diri supaya mendekati 60 FPS
  let rasio = Math.min(devicePixelRatio, m.sentuh ? 1.5 : 1.75), W = 1, H = 1; const ukur = () => { W = innerWidth; H = innerHeight; renderer.setPixelRatio(rasio); renderer.setSize(W, H, false); kam.aspect = W / H; kam.updateProjectionMatrix(); }; ukur(); addEventListener('resize', ukur);
  let lalu = performance.now(), sisa = 0, n = 0, hitung = 0, waktuHitung = 0, lambat = 0, manual = false; const FPS = { nilai: 60 }, S = 1 / 60;
  const gambar = (dt) => { L.ikuti(p.tampil); if (n < 4 || n % 2 === 0) renderer.shadowMap.needsUpdate = true; D.pohon.waktu.value += dt; renderer.render(scene, kam); };
  function bingkai(t) {
    if (!manual) requestAnimationFrame(bingkai); const dt = Math.min(.1, (t - lalu) / 1000); lalu = t; n++; m.mati = $('#peta').open || $('#bantuan').open;
    if (!m.mati) { if (m.tekan('Space') && !p.terbang) p.lompat(); if (m.tekan('KeyF')) terbang(); if (m.tekan('KeyL')) alihLabel(); if (m.tekan('KeyH')) bukaBantuan(); } if (m.tekan('KeyM')) m.mati ? $('#peta').close() : bukaPeta();
    sisa += dt; while (sisa >= S) { p.langkah(S, m, k.yaw); F.dunia.step(); sisa -= S; } p.gambar(dt, sisa / S); k.perbarui(dt, m, p); m.akhir(); gambar(dt);
    if (n % 2 === 0) mini.gambar(p.tampil.x, -p.tampil.z, k.yaw, p.hadap, p.terbang ? 150 : 85); label.perbarui(kam, W, H); if (n % 20 === 0) tempat(); if (pesanT > 0 && (pesanT -= dt) <= 0) $('#keadaan').classList.remove('tampil');
    hitung++; waktuHitung += dt; if (waktuHitung > 1) { FPS.nilai = hitung / waktuHitung; hitung = waktuHitung = 0; if (FPS.nilai < 50 && rasio > .7 && n > 120) { if (++lambat >= 2) { rasio = Math.max(.7, rasio * .85); lambat = 0; ukur(); } } else lambat = 0; }
  }
  renderer.compile(scene, kam); tempat(); $('#hud').hidden = false; $('#muat').classList.add('selesai'); pesan(m.sentuh ? 'Geser layar untuk melihat, lingkaran kiri untuk berjalan.' : 'WASD berjalan, Shift lari, Spasi lompat, F terbang, M peta.', 6); requestAnimationFrame((t) => { lalu = t; bingkai(t); });

  // alat uji: tangkapan layar dan kamera hasil reseksi foto
  window.__uji = { THREE, scene, renderer, kam, p, k, m, F, L, D, K, FPS, pergi, terbang, label, titikMenara, bingkai, ukur, setRasio: (r) => { rasio = r; ukur(); }, berhenti: () => { manual = true; }, gambar: () => { renderer.shadowMap.needsUpdate = true; renderer.render(scene, kam); },
    kameraFoto(c, w = 1450, h = 2576) { const [x, z, t, yaw, pit, rol, f] = c, C = Math.cos, Q = Math.sin, R = [[C(yaw), 0, -Q(yaw)], [Q(yaw), 0, C(yaw)]], b1 = R[0], d = R[1], r1 = [-Q(pit) * d[0], C(pit), -Q(pit) * d[2]], r2 = [C(pit) * d[0], Q(pit), C(pit) * d[2]], kn = b1.map((v, i) => C(rol) * v - Q(rol) * r1[i]), at = b1.map((v, i) => Q(rol) * v + C(rol) * r1[i]);
      const [px, py] = titikMenara(x, z), dunia = ([u, v, q]) => new THREE.Vector3(-C(a) * u - Q(a) * q, v, -(Q(a) * u - C(a) * q)); const M = new THREE.Matrix4().makeBasis(dunia(kn), dunia(at), dunia(r2).negate()); kam.position.set(px, t, -py); kam.quaternion.setFromRotationMatrix(M); kam.fov = 2 * Math.atan(h / 2 / f) * 180 / Math.PI; kam.aspect = w / h; kam.updateProjectionMatrix(); kam.updateMatrixWorld(); } };
}
mulai().catch((e) => { console.error(e); $('#muat-ket').textContent = 'Kampus gagal dimuat. Muat ulang halaman, atau pakai peramban yang mendukung WebGL 2.'; });
