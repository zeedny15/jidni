// Pemanasan: semua efek yang baru muncul di tengah permainan digambar sekali di balik layar muat, supaya shader, tekstur, dan bentuknya
// sudah siap. Tanpa ini, ledakan, gedung runtuh, atau musuh pertama membuat permainan tersendat sementara kartu grafis menyusun shader.
import * as THREE from 'three';
import { gelembung, Jejak, kepalan, pusaran, WARNA } from '../aksi/efek.js';
import { bersama } from '../dunia/bahan.js';
import { lepas } from './hemat.js';
import { siapkanMusuh } from '../aksi/musuh.js';
import { pasangSenjata, SENJATA } from '../aksi/senjata.js';

const w0 = (a) => WARNA[a.id], kepingan = (sifat) => { const g = new THREE.PlaneGeometry(.4, .4); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(12).fill(1), 3)); for (const [n, k] of sifat) g.setAttribute(n, new THREE.Float32BufferAttribute(new Float32Array(4 * k), k)); return g; };

/** Bahan contoh sengaja tidak dibuang: three.js menghapus shader yang bahannya sudah tidak ada, dan pemanasannya jadi sia-sia. */
const SIMPAN = [];

export async function panaskan({ renderer, scene, kam, pasca, L, D, rusak, efek, serang, T, geng, tambahan = [], rombongan = [] }, lapor = async () => {}) {
  const sementara = new THREE.Group(), arah = kam.getWorldDirection(new THREE.Vector3()), pusat = kam.position.clone().addScaledVector(arah, 5); sementara.position.copy(pusat); scene.add(sementara); const buang = [], taruh = (o) => { o.traverse((q) => { q.frustumCulled = false; }); sementara.add(o); return o; };
  // 1. shader seluruh kampus, disusun untuk sasaran gambar yang benar-benar dipakai
  pasca.ukur(renderer.domElement.width, renderer.domElement.height); renderer.setRenderTarget(pasca.A); await lapor(0);
  // 2. potongan gedung runtuh: satu contoh untuk tiap jenis shader bahan
  const jenis = new Map(), semua = new Set(Object.values(D.bahan).map((q) => q.mat)); for (const b of D.bangunan) for (const m of b.mesh ?? b.rentang.map(([q]) => q)) semua.add(m.material); for (const q of semua) { if (!q) continue; const k = [q.customProgramCacheKey(), !!q.map, !!q.normalMap, q.alphaTest, q.transparent, q.side, !!q.emissiveMap, !!q.roughnessMap].join('|'); if (!jenis.has(k)) jenis.set(k, q); }
  const tex = new THREE.DataTexture(new Float32Array(3 * 256 * 4), 768, 1, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true; const g = kepingan([['aI', 1], ['aT', 2]]), rt = rusak.rt.rakit({ hasil: [...jenis.values()].map((m) => [m, g, true]), tex }); rt.mulai(); rt.mesh.forEach((m) => taruh(m)); SIMPAN.push(...rt.mesh.flatMap((m) => [m.material, m.customDepthMaterial])); buang.push(() => { g.dispose(); tex.dispose(); });
  for (const n of ['rongga', 'puing', 'polos', 'genteng', 'dalam', 'tanahKawah']) if (D.bahan[n]) { const m = new THREE.Mesh(kepingan([['aPusat', 4]]), D.bahan[n].mat); m.receiveShadow = true; m.castShadow = true; taruh(m); buang.push(() => m.geometry.dispose()); }
  // 3. efek kekuatan, jejak senjata, proyektil, dan zirah
  const w = [.5, .5, 1], bola = gelembung(w), a1 = pusaran(w), a2 = pusaran(w, true); [bola, a1, a2, kepalan(w)].forEach((o) => { taruh(o); o.visible = true; }); const j = new Jejak(efek, w, { n: 6, umur: 1 }); if (j.mesh.parent !== scene) taruh(j.mesh); j.mesh.visible = true; buang.push(() => { j.mesh.removeFromParent(); j.mesh.geometry.dispose(); const i = efek.jejak.indexOf(j); if (i >= 0) efek.jejak.splice(i, 1); });
  for (const f of Object.values(T.buat ?? {})) taruh(f()); taruh(serang.buatBom()); const terpasang = []; geng.daftar.forEach((a, i) => { terpasang.push(a); pasangSenjata(a, SENJATA[1 + i % (SENJATA.length - 1)][0]); a.o.zirah?.(1, w0(a)); });
  // 4. musuh: bentuk dan kulitnya dirakit sekarang, bukan saat gelombang pertama datang
  const musuh = siapkanMusuh(); musuh.forEach((b, i) => { b.akar.position.set((i % 5) * .5 - 1, -1, 0); b.akar.scale.setScalar(.2); b.akar.visible = true; taruh(b.akar); }); await lapor(.3);
  for (const o of tambahan) taruh(o);
  // 5. kumpulan yang jumlahnya masih nol, ditampilkan satu buah dulu
  const nol = []; for (const m of [rusak.mangkuk, rusak.puing?.mesh, efek.es]) if (m?.isInstancedMesh && !m.count) { m.count = 1; m.setMatrixAt(0, new THREE.Matrix4().makeTranslation(pusat.x, pusat.y, pusat.z)); m.instanceMatrix.needsUpdate = true; nol.push(m); }
  // orang dan kendaraan digambar satu buah di depan kamera
  for (const m of rombongan) { m.visible = true; if (m.isInstancedMesh) { m.count = 1; m.setMatrixAt(0, new THREE.Matrix4().makeTranslation(pusat.x, pusat.y - 1, pusat.z)); m.instanceMatrix.needsUpdate = true; nol.push(m); } else { m.geometry.instanceCount = 1; const p = m.userData.a[0]; p.setXYZW(0, pusat.x, pusat.y - 1, pusat.z, 0); p.needsUpdate = true; m.userData.a[1].setXYZW(0, 0, 0, 0, 1); m.userData.a[1].needsUpdate = true; } }
  efek.cincin(pusat.x, pusat.y, pusat.z, .3, .2, w, .01); efek.garis?.(pusat, pusat.clone().setY(pusat.y + .1), .01, w, .1); for (let i = 0; i < 7; i++) rusak.P.lahir(i, pusat.x, pusat.y, pusat.z, 0, 0, 0, .2, .02, .05); rusak.bekas.cap(0, pusat.x, -40, pusat.z, 0, 1, 0, .1); rusak.unggah(kam.position); efek.perbarui(.001);
  await renderer.compileAsync(scene, kam).catch(() => {}); await lapor(.7);
  // 6. kirim tekstur, lalu gambar sungguhan (termasuk peta bayangan) supaya kartu grafis menyusun semuanya
  const tekstur = new Set(Object.values(bersama).map((u) => u.value).filter((v) => v?.isTexture)); scene.traverse((o) => { for (const m of [].concat(o.material ?? [])) for (const v of Object.values(m)) if (v?.isTexture && v.image && !v.isRenderTargetTexture) tekstur.add(v); }); let n = 0; for (const t of tekstur) { renderer.initTexture(t); if (++n % 6 === 0) await lapor(.7 + .2 * n / tekstur.size); }
  L.segarkan(); L.ikuti(kam.position); pasca.gambar(0); pasca.gambar(0);
  for (const m of nol) m.count = 0; for (const m of rombongan) if (!m.isInstancedMesh) m.geometry.instanceCount = 0; for (const a of terpasang) { a.o.zirah?.(0, w0(a)); pasangSenjata(a, 'laser'); } for (const b of musuh) b.akar.removeFromParent(); buang.forEach((f) => f()); scene.remove(sementara); L.segarkan(); renderer.setRenderTarget(null);
  // 7. semua sudah ada di kartu grafis: buang gambar sumbernya
  for (const t of tekstur) lepas(t);
}
