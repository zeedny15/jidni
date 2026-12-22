// Dunia fisika: tanah ditangani sendiri (supaya bisa berlubang), gedung dan pohon punya pemilik supaya bisa dirusak.
import RAPIER from '@dimforge/rapier3d-compat';
export async function buatFisika(D) {
  await RAPIER.init(); const w = new RAPIER.World({ x: 0, y: -22, z: 0 }), pemilik = new Map(), tipis = new Set(); let n = 0;
  const statis = (d, milik) => { const c = w.createCollider(d); n++; if (milik) { pemilik.set(c.handle, milik); (milik.benda ??= []).push(c); } return c; };
  const tanah = statis(new RAPIER.ColliderDesc(new RAPIER.HalfSpace({ x: 0, y: 1, z: 0 })));
  const kotak = (k, m) => statis(RAPIER.ColliderDesc.cuboid(...k.h.map((v) => Math.max(v, .01))).setTranslation(...k.p).setRotation({ x: 0, y: Math.sin(k.putar / 2), z: 0, w: Math.cos(k.putar / 2) }), m), cembung = (t, m) => { const d = RAPIER.ColliderDesc.convexHull(new Float32Array(t)); return d && statis(d, m); };
  const jala = (j, a, b, m) => { const peta = new Map(), p = [], i = []; for (let k = a; k < b; k++) { const v = j.i[k]; if (!peta.has(v)) { peta.set(v, p.length / 3); p.push(j.p[v * 3], j.p[v * 3 + 1], j.p[v * 3 + 2]); } i.push(peta.get(v)); } return i.length ? statis(RAPIER.ColliderDesc.trimesh(new Float32Array(p), new Uint32Array(i)), m) : null; };
  const punya = new Set(D.bangunan.map((b) => b.cetak));
  for (const c of D.cetak) { if (punya.has(c)) continue; for (const k of c.kotakFisika) { const q = kotak(k); if (k.h[1] < .5) tipis.add(q.handle); } c.cembungFisika.forEach((t) => cembung(t)); const q = jala(c.jala, 0, c.jala.i.length); if (q) tipis.add(q.handle); }
  const pasangGedung = (b) => {
    b.jenis = 'gedung'; if (b.mesh) { b.cetak.kotakFisika.forEach((k) => kotak(k, b)); b.cetak.cembungFisika.forEach((t) => cembung(t, b)); jala(b.cetak.jala, 0, b.cetak.jala.i.length, b); }
    else { b.cetak.cembungFisika.slice(...b.cembung).forEach((t) => cembung(t, b)); jala(b.cetak.jala, ...b.jala, b); }
  }, pasangPohon = (p) => { p.jenis = 'pohon'; if (p.h > 4) statis(RAPIER.ColliderDesc.cylinder(p.h * .2, Math.max(.12, p.L * .022)).setTranslation(p.x, p.dasar + p.h * .2, -p.y), p); };
  D.bangunan.forEach(pasangGedung); D.pohon.daftar.forEach(pasangPohon);
  const F = { RAPIER, dunia: w, jumlah: n, pemilik, tanah, tipis, statis, pasangGedung, pasangPohon, kawah: [], timbunan: [] };
  F.cabut = (m) => { for (const c of m.benda ?? []) { pemilik.delete(c.handle); w.removeCollider(c, false); } m.benda = []; };
  /** Tinggi permukaan tanah termasuk kawah. */
  F.tinggiTanah = (x, z) => { let h = 0; for (const k of F.kawah) { const d = Math.hypot(x - k.x, z - k.z) / k.r; if (d < 1.7) h = d < 1 ? Math.min(h, k.r * (-.36 * (1 - d * d) + .10 * d * d)) : h === 0 ? k.r * .10 * (1.7 - d) / .7 : h; } return h; };
  F.diKawah = (x, z) => F.kawah.some((k) => Math.hypot(x - k.x, z - k.z) < k.r * 1.1);
  return F;
}
