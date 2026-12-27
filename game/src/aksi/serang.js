// Laser mata dan bom: membidik lewat titik tengah layar, menembak, dan meneruskan akibatnya ke modul kerusakan.
import * as THREE from 'three';
import { API, ASAP, BARA, KILAT, PERCIK } from './partikel.js';
import { mahir, sifat } from '../inti/tokoh.js';
import { sinarMata } from './efek.js';
import { lapor } from '../jaring/kait.js';
const { min, max, random, hypot, atan2, asin, sqrt, exp } = Math, V = (x, y, z) => new THREE.Vector3(x, y, z);

/** Arah hadap permukaan, selalu berlawanan dengan arah datangnya tembakan. */
export const arahLuar = (n, d) => (n.dot(d) > 0 ? n.clone().negate() : n.clone());

export class Serang {
  constructor({ scene, kam, F, D, rusak, p, k, suara, bidik }) {
    Object.assign(this, { scene, kam, F, D, rusak, p, k, suara, bidik }); this.arah = V(); this.asal = V(); this.kiri = V(); this.kanan = V(); this.panas = { x: 0, y: 0, z: 0, n: 0 }; this.isi = 0; this.jeda = 0; this.bom = []; this.w = 0; this.jedaE = 0; this.sinar = new F.RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1].flatMap((i) => [0, -1, i, 1, -1, i, 1, 1, i, 0, 1, i]), 3)); g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
    this.uL = { uA: { value: [V(), V()] }, uB: { value: V() }, uT: { value: 0 }, uK: { value: 0 }, uS: { value: 1 }, uInti: { value: new THREE.Color(1, .55, .42) }, uPijar: { value: new THREE.Color(1, .035, .012) } };
    this.berkas = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.uL, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
      vertexShader: 'uniform vec3 uA[2],uB; uniform float uK,uS; varying vec3 q; void main(){ vec3 a=position.z<.5?uA[0]:uA[1]; vec3 A=a,B=uB; vec3 d=normalize(B-A); A-=d*.004; float L=length(B-A); vec3 p=mix(A,B,position.x); vec3 s=normalize(cross(d,cameraPosition-p)); float jauh=length(cameraPosition-p); p+=s*position.y*(.085*uS+jauh*.0016)*uK; q=vec3(position.x*L,position.y,L); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
      fragmentShader: 'uniform float uT,uK,uS; uniform vec3 uInti,uPijar; varying vec3 q; void main(){ float x=min(1.,abs(q.y)/mix(.15,1.,smoothstep(0.,2.4*uS,q.x))); float g=.86+.14*sin(q.x*5.-uT*90.)*sin(q.x*1.7-uT*41.); float inti=exp(-x*x*70.),pijar=exp(-x*x*9.)*(1.-x); float ujung=1.+.8*exp(-q.x*4./uS)+1.4*exp(-(q.z-q.x)*3.); gl_FragColor=vec4((uInti*inti*7.+uPijar*pijar*6.5)*g*ujung*uK,1.); }' }));
    this.berkas.frustumCulled = false; this.berkas.visible = false; scene.add(this.berkas);
    // bom: bola logam bergaris pijar
    const bola = new THREE.SphereGeometry(.17, 24, 16), m = new THREE.MeshStandardMaterial({ color: '#23262b', roughness: .32, metalness: .85 }), pita = new THREE.TorusGeometry(.172, .017, 8, 28), mp = new THREE.MeshStandardMaterial({ color: '#200', emissive: '#ff3a12', emissiveIntensity: 7 }); this.buatBom = () => { const o = new THREE.Group(); for (const r of [0, Math.PI / 2]) { const t = new THREE.Mesh(pita, mp); t.rotation.x = r; o.add(t); } const b = new THREE.Mesh(bola, m); b.castShadow = true; o.add(b); return o; }; this.contoh = this.buatBom(); this.contoh.visible = false; scene.add(this.contoh);
  }
  get energi() { return this.T?.pemain?.energi ?? 1; }
  set energi(n) { const a = this.T?.pemain; if (a) a.energi = n; }
  pakai(n) { this.energi = max(0, this.energi - n); this.jedaE = .55; }
  /** Sinar dari o ke arah d: musuh, benda fisika, kawah, dan tajuk pohon. */
  kena(o, d, jauh, tajuk = true, tanpaMusuh = false) {
    const { F } = this, s = this.sinar; Object.assign(s.origin, { x: o.x, y: o.y, z: o.z }); Object.assign(s.dir, { x: d.x, y: d.y, z: d.z }); const h = F.dunia.castRayAndGetNormal(s, jauh, true, undefined, undefined, undefined, this.p.badan, (c) => !(F.kawah.length && F.tipis.has(c.handle) && this.tipisKawah)); let r = { t: jauh, jenis: null, n: V(0, 1, 0) };
    if (h) { const m = F.pemilik.get(h.collider.handle); r = { t: h.timeOfImpact, jenis: m ? m.jenis : 'tanah', benda: m, n: V(h.normal.x, h.normal.y, h.normal.z) }; }
    if (r.jenis === 'tanah' && F.kawah.length) { let t = r.t; const g = (t) => F.tinggiTanah(o.x + d.x * t, o.z + d.z * t), y = (t) => o.y + d.y * t; if (F.diKawah(o.x + d.x * t, o.z + d.z * t)) { for (let i = 0; i < 60 && y(t) > g(t) + .03 && d.y < 0; i++) t += max(.05, (y(t) - g(t)) * .5); r.t = t; } }
    if (tajuk) for (const p of this.D.pohon.daftar) { if (p.hilang || p.tumbang || p.bakar >= .9) continue; const R = p.L * (p.h < 4 ? .42 : .34), cx = p.x - o.x, cy = p.dasar + p.h * (p.h < 4 ? .5 : .70) - o.y, cz = -p.y - o.z, b = cx * d.x + cy * d.y + cz * d.z; if (b < 0 || b - R > r.t) continue; const e = cx * cx + cy * cy + cz * cz - b * b; if (e > R * R) continue; const t = b - sqrt(R * R - e) * .7; if (t > .5 && t < r.t) r = { t, jenis: 'pohon', benda: p, n: d.clone().negate(), tajuk: true }; }
    if (!tanpaMusuh && this.T) { const m = this.T.kenaMusuh(o, d, r.t, this.tebal ?? .08); if (m) r = { t: m.t, jenis: 'musuh', musuh: m.m, n: m.n }; }
    r.titik = V(o.x + d.x * r.t, o.y + d.y * r.t, o.z + d.z * r.t); return r;
  }
  bidikan() { // titik yang ditunjuk bidikan layar, dimulai dari depan tokoh supaya tidak mengenai benda di belakangnya
    this.kam.getWorldDirection(this.arah); const S = this.p.skala, mata = this.p.tampil.y + .74 * S, o = this.kam.position, l = max(0, (this.p.tampil.x - o.x) * this.arah.x + (mata - o.y) * this.arah.y + (this.p.tampil.z - o.z) * this.arah.z) + .35 * S; this.asal.copy(o).addScaledVector(this.arah, l); return this.kena(this.asal, this.arah, 420);
  }
  perbarui(dt, m) {
    const { p, rusak: R, suara } = this, ML = mahir(this.T?.pemain, 'laser'), SF = sifat(this.T?.pemain), S = p.skala, laser = !p.pingsan && m.laser() && this.energi > .02 && !this.habis; this.w += dt; this.uL.uT.value = this.w % 100; this.jeda = max(0, this.jeda - dt); if (this.energi <= .02) this.habis = true; if (!m.laser() || this.energi > .35) this.habis = false; this.jedaE = max(0, this.jedaE - dt); if (laser) this.energi = max(0, this.energi - dt / 9 * ML.hemat); else if (this.jedaE <= 0) this.energi = min(1, this.energi + dt / 6 * SF.energi);
    const bom = m.bom() && !p.pingsan, h = this.sasaran = this.bidikan(), aktif = laser || bom || p.bidik > 0; if (laser || bom) p.bidik = .45; this.pitch = 0;
    // kepala dan badan mengikuti bidikan
    const e = V(p.tampil.x, p.tampil.y + .74 * S, p.tampil.z), d = h.titik.clone().sub(e).normalize(); if (aktif) { let s = atan2(d.x, d.z) - p.hadap; s = atan2(Math.sin(s), Math.cos(s)); p.kepala.x = -asin(d.y); p.kepala.y = s; } else { p.kepala.x *= exp(-dt * 6); p.kepala.y *= exp(-dt * 6); }
    this.pitch = asin(d.y); p.laser = laser; const K = this.uL.uK; K.value += ((laser ? 1 : 0) - K.value) * min(1, dt * (laser ? 22 : 16)); this.uL.uS.value = 1 + (S - 1) * .55; this.berkas.visible = K.value > .03; suara?.laser(laser); R.lampuLaser = [];
    if (p.boneka.posisiMata) p.boneka.posisiMata(this.kiri, this.kanan); else { const a = p.hadap; this.kiri.set(e.x + Math.cos(a) * .03 + Math.sin(a) * .12, e.y, e.z - Math.sin(a) * .03 + Math.cos(a) * .12); this.kanan.set(e.x - Math.cos(a) * .03 + Math.sin(a) * .12, e.y, e.z + Math.sin(a) * .03 + Math.cos(a) * .12); }
    this.uL.uA.value[0].copy(this.kiri); this.uL.uA.value[1].copy(this.kanan); if (laser) { const w = sinarMata(this.T?.geng.dipakai); this.uL.uB.value.copy(h.titik); this.uL.uInti.value.setRGB(...w.inti); this.uL.uPijar.value.setRGB(...w.pijar); }
    if (laser && h.jenis && (this.tBahaya = (this.tBahaya ?? 0) - dt) < 0) { this.tBahaya = .35; R.saatBahaya?.(h.titik.x, h.titik.y, h.titik.z, 22, 0); }
    if (laser && h.jenis) this.bakarLaser(h, d, dt); else this.panas.n = max(0, this.panas.n - dt * 2);
    // bom: tahan untuk mengisi, lepas untuk melempar
    if (bom && this.jeda <= 0 && !this.lempar) this.isi = min(1, this.isi + dt / 1.3 * SF.bomIsi); else if (this.isi > 0) { this.lempar = { t: 0, k: this.isi }; this.isi = 0; p.boneka.mulaiAksi?.('lempar'); suara?.lempar(); }
    const tangan = this.p.boneka.t?.handR; this.contoh.visible = !!(this.isi > 0 || this.lempar); if (this.contoh.visible) { if (tangan) this.contoh.position.set(0, -.09, .02).applyMatrix4(tangan.matrixWorld); else this.contoh.position.set(e.x, e.y + .3, e.z); this.contoh.scale.setScalar((1 + (this.lempar?.k ?? this.isi) * .5) * S); }
    if (this.lempar && (this.lempar.t += dt) > .27) { const o = this.contoh.position.clone(), k = this.lempar.k, t = h.titik.clone().sub(o), l = t.length(), waktu = max(.18, min(2.6, l / (34 + k * 10))), v = t.divideScalar(waktu); v.y += 7 * waktu; const mak = 95; if (v.length() > mak) v.setLength(mak); const b = this.buatBom(); b.scale.setScalar((1 + k * .5) * S); b.position.copy(o); this.scene.add(b); lapor('b', o, v, k, S); this.bom.push({ o: b, v, k, t: 0, R: (6.2 + k * 6.6) * (S > 1.5 ? 1.25 : 1) * SF.bomLuas, n: (95 + k * 90) * SF.bomDaya }); this.lempar = null; this.jeda = .32; p.bidik = .3; }
    for (const b of this.bom) { b.t += dt; b.v.y -= 14 * dt; const l = b.v.length() * dt, a = b.v.clone().normalize(), q = this.kena(b.o.position, a, l + .18, false); b.o.rotation.x += dt * 9; b.o.rotation.z += dt * 6; if (random() < dt * 60) R.P.lahir(BARA, b.o.position.x, b.o.position.y, b.o.position.z, 0, .2, 0, .5, .04, .02); if (random() < dt * 40) R.P.lahir(ASAP, b.o.position.x, b.o.position.y, b.o.position.z, 0, .2, 0, .9, .08, .32); if (q.jenis || b.t > 7) { if (!b.jauh) this.meledak(q.titik, b.R, true, b.n, q.jenis === 'gedung' ? arahLuar(q.n, a) : null); b.mati = true; this.scene.remove(b.o); } else b.o.position.addScaledVector(a, l); }
    this.bom = this.bom.filter((b) => !b.mati); this.tampilan(h, laser);
  }
  /** Bom milik teman: hanya terlihat, ledakannya dikabarkan oleh pelemparnya. */
  bomJauh(o, v, k, S, dari) { const b = this.buatBom(); b.scale.setScalar((1 + k * .5) * S); b.position.copy(o); this.scene.add(b); this.bom.push({ o: b, v, k, t: 0, jauh: dari }); }
  meledak(T, R, dari = true, n = 80, muka = null) { if (dari === true || dari === this.T?.pemain) lapor('l', T, R, muka); this.rusak.ledak(T.x, T.y, T.z, R, { n: muka }); this.T?.area(T.x, T.y, T.z, R * 1.05, n, { dari, dorong: 14 }); this.terdorong(T, R); }
  /** Pemain di dekat ledakan ikut terlempar. */
  terdorong(T, R) { const p = this.p; if (p.naik) return; const d = V(p.pos.x - T.x, p.pos.y - T.y, p.pos.z - T.z), l = d.length(); if (l < R * 1.3) { d.setLength((1.3 - l / R) * 17); p.v.x += d.x; p.v.z += d.z; if (!p.terbang) { p.v.y = max(p.v.y, 4 + (1 - l / R / 1.3) * 9); p.tanah = false; p.sejakTanah = 1; } } }
  /** Sinar tokoh berkeahlian pantul melompat dari musuh yang kena (m) ke musuh lain di dekatnya. Di layar teman (n = 0) hanya digambar. */
  pantulkan(a, m, t, n) {
    const jml = sifat(a).pantul; if (!jml) return; const T = this.T, E = T.efek, w = sinarMata(a.id).garis, lewat = [m], sah = (s) => !lewat.includes(s) && s.a !== a; let p = t; if (!m) { m = T.terdekat(t.x, t.y - 1, t.z, 1.2, sah); if (!m) return; lewat.push(m); }
    for (let i = 0; i < jml; i++) { const b = T.terdekat(p.x, p.y - 1, p.z, 11, sah); if (!b) return; const u = V(b.x, b.y + b.tinggi * .55, b.z); E.garis(p, u, .030, w, 1.1); E.pijar(u, .24, w, .8); if (n) T.lukai(b, n * .55, { dari: a, halus: true, bakar: .3 }); lewat.push(b); p = u; }
  }
  bakarLaser(h, d, dt) {
    const R = this.rusak, P = R.P, { x, y, z } = h.titik, n = h.n, q = this.panas, sm = sinarMata(this.T.geng.dipakai); R.lampuLaser = [{ x: x + n.x * .3, y: y + n.y * .3, z: z + n.z * .3, r: 9, w: sm.lampu }]; if (sm.lampu[1] > 1) this.T.efek.pijar(V(x + n.x * .04, y + n.y * .04, z + n.z * .04), .42, sm.garis, .9);
    P.lahir(KILAT, x, y, z, 0, 0, 0, .07, .28, .5); if (random() < dt * 90) { const s = 3 + random() * 7; P.lahir(PERCIK, x, y, z, n.x * s + (random() - .5) * 8, n.y * s + random() * 5, n.z * s + (random() - .5) * 8, .35 + random() * .5, .016, .012); } if (random() < dt * 16) P.lahir(ASAP, x, y, z, n.x, .8, n.z, 2 + random() * 2, .12, .8);
    if (h.jenis === 'musuh') { const a = this.T.pemain; this.T.lukai(h.musuh, 66 * mahir(a, 'laser').daya * dt * (a.skala > 1.5 ? 2.2 : 1) * (a.armor > 0 ? 1.4 : 1), { arah: d, dorong: dt * 9, titik: h.titik, dari: true, halus: true, bakar: .5 }); this.pantulkan(a, h.musuh, h.titik, 66 * mahir(a, 'laser').daya * dt * (a.skala > 1.5 ? 2.2 : 1) * (a.armor > 0 ? 1.4 : 1)); q.n = 0; return; }
    if (h.jenis === 'pohon') { const p = h.benda; p.hp -= dt * 75; R.bakar(p, h.tajuk ? .13 : .09); if (random() < dt * 30) P.lahir(API, x, y, z, 0, 1.2, 0, .6, .2, .6); if (!h.tajuk) R.bekas.cap(1, x, y, z, n.x, n.y, n.z, .3); if (p.hp < 0 && !p.tumbang) R.tumbangkan(p, atan2(d.x, d.z), 1.3); return; }
    if (hypot(x - q.cx, y - q.cy, z - q.cz) > .16 || !(q.cx + 1)) { const l = q.cx === undefined ? 9 : hypot(x - q.cx, y - q.cy, z - q.cz), k = l < 3.2 ? Math.ceil(l / .22) : 1; for (let i = 1; i <= k; i++) { const t = i / k; R.bekas.cap(1, k > 1 ? q.cx + (x - q.cx) * t : x, k > 1 ? q.cy + (y - q.cy) * t : y, k > 1 ? q.cz + (z - q.cz) * t : z, n.x, n.y, n.z, .26 + random() * .12); } Object.assign(q, { cx: x, cy: y, cz: z }); }
    if (h.jenis === 'tanah' && y < .4 && random() < dt * 3) { R.nyala(x, y + .03, z, .22, 2.5 + random() * 3); this.D.rumput.hapus(x, -z, .5); }
    if (h.benda?.jenis === 'gedung') { R.lukai(h.benda, dt * 9, x, y, z, 1, 9); if (random() < dt * 5) R.nyala(x, y, z, .3, 2 + random() * 3); }
    // titik yang terus dipanaskan akhirnya meledak
    if (hypot(x - q.x, y - q.y, z - q.z) < 1.6) q.n += dt; else { q.x = x; q.y = y; q.z = z; q.n = max(0, q.n * .4); } if (q.n > .95) { q.n = 0; lapor('l', h.titik, 3.4, h.jenis === 'gedung' ? arahLuar(h.n, d) : null); R.ledak(h.titik.x, h.titik.y, h.titik.z, 3.4, { n: h.jenis === 'gedung' ? arahLuar(h.n, d) : null }); this.T?.area(h.titik.x, h.titik.y, h.titik.z, 3.6, 40, { dari: true }); }
  }
  tampilan(h, laser) { const b = this.bidik; if (!b) return; b.classList.toggle('kena', !!h.benda); b.classList.toggle('musuh', !!h.musuh); b.classList.toggle('tembak', laser); b.style.setProperty('--isi', this.isi); b.style.setProperty('--energi', this.energi); }
}
