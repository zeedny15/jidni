// Kompres model: 3 tingkat detail + Meshopt. Pakai: node kompres.mjs <rakit> <public/model> [bagian,...]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, simplifyPrimitive, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { statSync, mkdirSync } from 'node:fs';
const [IN, OUT, HANYA] = process.argv.slice(2); mkdirSync(OUT, { recursive: true });
await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
// segitiga sasaran per bagian untuk LOD 0 / 1 / 2 (tak tercantum: 100% / 45% / 20%, minimal 600)
const T = {
  mukosa_napas: [22784, 14000, 8000], trakea_atas: [22784, 9000, 5000], rawan_trakea: [22000, 9000, 4500], rawan_bronkus: [42000, 16000, 6000],
  iga_ka: [30000, 14000, 6000], iga_ki: [30000, 14000, 6000], rawan_iga: [24000, 12000, 5000], sternum: [7000, 4000, 1800], vertebra: [34000, 15000, 6000], diskus: [12000, 6000, 2200],
  gelang_bahu: [16000, 8000, 3600], diafragma: [24000, 12000, 6000], interkostal_eksterna: [30000, 14000, 6000], interkostal_interna: [30000, 14000, 6000],
  ventrikel_kiri: [9350, 7000, 3500], ventrikel_kanan: [22000, 9000, 4000], atrium_kiri: [20000, 8000, 3500], atrium_kanan: [24000, 9000, 4000], katup_mitral: [6400, 4500, 2500], katup_trikuspid: [6000, 3000, 1500], katup_pulmonal: [5000, 2400, 1200],
  aorta: [12000, 6000, 3000], vena_kava: [18000, 8000, 3500], arteri_pulmonalis: [12000, 6000, 3000], vena_pulmonalis: [9800, 5000, 2500],
  tonsil_kiri: [8000, 4000, 1800], tonsil_kanan: [8000, 4000, 1800], palatofaringeus: [10000, 5000, 2000], tulang_wajah: [22000, 11000, 5000], mandibula: [12000, 6000, 3000], dasar_tengkorak: [12000, 6000, 3000], servikal: [9000, 5000, 2400],
  kulit: [30000, 14000, 6000], ginjal: [14000, 7000, 3000], piramid_ginjal: [12000, 6000, 2600], medula: [14000, 7000, 3000], pons: [18000, 8000, 3000], serebelum: [40000, 16000, 6000], rongga_ka: [14000, 7000, 3000], rongga_ki: [14000, 7000, 3000],
  bronkus_1: [40000, 18000, 8000], bronkus_2: [40000, 18000, 8000], bronkus_3: [40000, 18000, 8000], infiltrat_1: [30000, 14000, 7000], infiltrat_2: [24000, 12000, 6000], infiltrat_3: [10000, 7000, 4000],
};
const UTUH = /^paru_k[ai]_|^rawan_(tiroid|krikoid|aritenoid)$|^epiglotis$|^pita_suara$|^tiroaritenoid$|^uvula$|^lidah$/;
for (const n of HANYA ? HANYA.split(',') : ['dada', 'jantung', 'tenggorok', 'kulit', 'ginjal', 'otak', 'pleura', 'tb']) {
  for (const L of [0, 1, 2]) {
    const d = await io.read(`${IN}/${n}.glb`); await d.transform(dedup(), weld()); let tot = 0;
    for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
      const t = p.getIndices().getCount() / 3, k = m.getName(); let s = T[k]?.[L] ?? Math.max(600, t * [1, .45, .2][L]); if (UTUH.test(k)) s = t;
      if (s < t) simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: s / t, error: .02 });
      p.setMaterial(null); tot += p.getIndices().getCount() / 3;
    }
    await d.transform(prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 13 }));
    const f = `${OUT}/${n}.${L}.glb`; await io.write(f, d); console.log(n, L, Math.round(tot), (statSync(f).size / 1024).toFixed(0) + ' KB');
  }
}
