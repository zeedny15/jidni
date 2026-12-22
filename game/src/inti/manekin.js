// Manekin netral sementara. Karakter asli (7 teman) dibuat di Tahap 2 dari foto wajah; di sini sengaja tanpa wajah.
import * as THREE from 'three';
export function manekin() {
  const m = new THREE.MeshStandardMaterial({ color: '#d8dbe0', roughness: .55 }), s = new THREE.MeshStandardMaterial({ color: '#c08a2e', roughness: .5 }), akar = new THREE.Group(), badan = new THREE.Group(); akar.add(badan);
  const kapsul = (r, l, mat = m) => { const q = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 5, 12), mat); q.castShadow = true; return q; }, sendi = (x, y, z, ind) => { const g = new THREE.Group(); g.position.set(x, y, z); ind.add(g); return g; }, bola = (r, mat = s) => { const q = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), mat); q.castShadow = true; return q; };
  const pinggul = sendi(0, .92, 0, badan), dada = sendi(0, .1, 0, pinggul); const t = kapsul(.15, .3); t.position.y = .22; t.scale.set(1.12, 1, .78); dada.add(t); const p = kapsul(.13, .1); p.rotation.z = Math.PI / 2; p.position.y = .02; p.scale.set(1, 1, .85); pinggul.add(p); const pr = kapsul(.115, .16); pr.position.y = .14; pr.scale.set(1.05, 1, .8); pinggul.add(pr);
  const leher = sendi(0, .52, 0, dada), kpl = kapsul(.098, .085); kpl.position.y = .13; leher.add(kpl); const l1 = bola(.055); l1.position.y = .01; leher.add(l1);
  const anggota = (x, y, ind, r, a, b) => { const s1 = sendi(x, y, 0, ind); s1.add(bola(r * 1.18)); const q = kapsul(r, a - r); q.position.y = -a / 2; s1.add(q); const s2 = sendi(0, -a, 0, s1); s2.add(bola(r * .98)); const w = kapsul(r * .82, b - r); w.position.y = -b / 2; s2.add(w); return [s1, s2]; };
  const lk = anggota(-.225, .42, dada, .048, .29, .26), ln = anggota(.225, .42, dada, .048, .29, .26), kk = anggota(-.095, -.04, pinggul, .068, .42, .4), kn = anggota(.095, -.04, pinggul, .068, .42, .4);
  for (const k of [kk, kn]) { const q = kapsul(.045, .13); q.rotation.x = Math.PI / 2; q.position.set(0, -.42, .055); k[1].add(q); }
  let f = 0, terbang = 0, udara = 0;
  return { akar, perbarui(dt, st) {
    const v = st.laju, lari = Math.min(1, Math.max(0, (v - 3.4) / 4)); f += dt * (v > .2 ? 2.2 + v * 1.12 : 0); terbang += ((st.terbang ? 1 : 0) - terbang) * Math.min(1, dt * 7); udara += ((st.udara && !st.terbang ? 1 : 0) - udara) * Math.min(1, dt * 10);
    const g = Math.min(1, v / 2) * (1 - terbang) * (1 - udara), a = Math.sin(f), b = Math.cos(f), amp = .5 + lari * .45, sus = .3 + lari * 1.0, maju = Math.min(1, v / 16) * terbang;
    kk[0].rotation.x = -a * amp * g - udara * .5 + maju * .15; kn[0].rotation.x = a * amp * g + udara * .15 + maju * .1; kk[1].rotation.x = Math.max(0, -b) * sus * g + .08 + udara * .9 + terbang * .15; kn[1].rotation.x = Math.max(0, b) * sus * g + .08 + udara * .5 + terbang * .3;
    lk[0].rotation.x = a * amp * .85 * g - maju * 2.9 * .1 + udara * -.5; ln[0].rotation.x = -a * amp * .85 * g - maju * 2.9 + udara * -.5; lk[0].rotation.z = -.09 - udara * .7 - terbang * (.35 - maju * .25); ln[0].rotation.z = .09 + udara * .7 + terbang * (.35 - maju * .3); lk[1].rotation.x = ln[1].rotation.x = -(.18 + lari * 1.15) * g - .12;
    dada.rotation.y = a * .1 * g; dada.rotation.x = .05 * g + lari * .16 * g; badan.rotation.x = maju * 1.25; badan.position.y = Math.abs(b) * .045 * g * (1 + lari) - .03 * g + maju * .35; leher.rotation.x = -maju * .9 - lari * .1 * g; leher.rotation.y = -dada.rotation.y;
  } };
}
