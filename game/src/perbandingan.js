// Halaman perbandingan: foto asli di kiri, model 3D yang bisa diputar di kanan.
import '@fontsource/barlow/latin-500.css'; import '@fontsource/barlow/latin-600.css'; import '@fontsource/barlow-condensed/latin-700.css';
import './ui/perbandingan.css';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { muatOrang, Orang } from './inti/orang.js';
import { TEMAN } from './inti/geng.js';

const TINGGI = { P1: 1.71, P2: 1.71, P3: 1.74, P4: 1.69, P5: 1.68, P6: 1.70, P7: 1.72, P8: 1.72 }, daftar = document.querySelector('#daftar'); let mode = 'wajah';
const r = new THREE.WebGLRenderer({ antialias: true, alpha: false }); r.toneMapping = THREE.NeutralToneMapping; r.setClearColor('#5b646c');
const s = new THREE.Scene(); s.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), .04).texture; s.environmentIntensity = .46; const d = new THREE.DirectionalLight('#fff6ec', .74); d.position.set(1, 2, 4); s.add(d); const k = new THREE.PerspectiveCamera(20, 1, .05, 50), semua = [];

function gambar(q) {
  const c = q.kanvas, w = Math.round(c.clientWidth * Math.min(2, devicePixelRatio)), h = Math.round(c.clientHeight * Math.min(2, devicePixelRatio)); if (!q.o || !w) return; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const badan = mode === 'badan', y = badan ? q.tinggi * .5 : q.mata - .015, j = badan ? 6.2 : 1.55;
  r.setSize(w, h, false); k.fov = badan ? 19 : 14.5; k.aspect = w / h; k.position.set(Math.sin(q.putar) * j, y + (badan ? .15 : .01), Math.cos(q.putar) * j); k.lookAt(0, y, 0); k.updateProjectionMatrix(); d.position.set(Math.sin(q.putar + .3) * 4, 2.4, Math.cos(q.putar + .3) * 4); q.o.akar.visible = true; r.render(s, k); q.o.akar.visible = false; c.getContext('2d').drawImage(r.domElement, 0, 0);
}
const gambarSemua = () => semua.forEach(gambar);
for (const [id, baju] of TEMAN) {
  const a = document.createElement('article'); a.innerHTML = `<h2>${id}</h2><p>${baju}. Tinggi di game ${TINGGI[id].toFixed(2).replace('.', ',')} m.</p><div class="duo"><img alt="Foto asli ${id}" src="./orang/foto_${id}.jpg"><canvas tabindex="0" aria-label="Model 3D ${id}, geser atau pakai panah kiri dan kanan untuk memutar"></canvas></div>`; daftar.append(a);
  const c = a.querySelector('canvas'), q = { id, kanvas: c, putar: 0, tinggi: TINGGI[id], mata: 1.6 }; semua.push(q); let x0 = null;
  c.onpointerdown = (e) => { x0 = e.clientX; c.setPointerCapture(e.pointerId); }; c.onpointermove = (e) => { if (x0 === null) return; q.putar -= (e.clientX - x0) * .011; x0 = e.clientX; gambar(q); }; c.onpointerup = c.onpointercancel = () => { x0 = null; };
  c.onkeydown = (e) => { const g = { ArrowLeft: .2, ArrowRight: -.2 }[e.key]; if (g) { q.putar += g; gambar(q); e.preventDefault(); } };
  muatOrang(id).then((g) => { q.o = new Orang(g); q.o.akar.visible = false; s.add(q.o.akar); q.o.perbarui(1, { laju: 0 }); q.o.waktu = 0; q.o.perbarui(1e-4, { laju: 0 }); q.o.akar.updateMatrixWorld(true); const u = new THREE.Vector3(), v = new THREE.Vector3(); q.o.posisiMata(u, v); q.mata = u.y; gambar(q); }).catch(() => { a.remove(); if (!daftar.children.length) daftar.textContent = 'Model dan foto tidak ada di salinan ini. Keduanya hanya disimpan di halaman privat.'; });
}
document.querySelectorAll('#mode button').forEach((b) => { b.onclick = () => { mode = b.dataset.m; document.querySelectorAll('#mode button').forEach((q) => q.setAttribute('aria-pressed', q === b)); daftar.classList.toggle('badan', mode === 'badan'); gambarSemua(); }; });
addEventListener('resize', gambarSemua); window.__semua = semua; window.__gambar = gambarSemua;
