// Merakit seluruh kampus dan mengembalikan daftar benda untuk fisika.
import * as THREE from 'three';
import { Cetak } from './cetak.js';
import { buatBahan, FOTO } from './bahan.js';
import { siapkanFoto, selesaiFoto } from './tekstur.js';
import { tanah, plaza, parkiran, jalanUtama, gerbang, pohonFoto } from './dasar.js';
import { massa } from './massa.js';
import { pohon } from './pohon.js';
import { rerumputan } from './rerumputan.js';
import { hawa } from './hawa.js';
import { menara } from './gedung/menara.js';
import { rektorat, gkb, riset } from './gedung/utama.js';
import { feb, putih, giriLoka, giriYasa, giriReka, kiosOranye, hurufFTS } from './gedung/fakultas.js';
import * as I from './gedung/internet.js';

/** Pembuat gedung menurut nomor gedung di data peta. */
export const GEDUNG = { 0: ['feb', feb], 1: ['giriloka', giriLoka], 2: ['menara', menara], 3: ['rektorat', rektorat], 4: ['giriyasa', giriYasa], 5: ['tekkim', I.teknikKimia], 7: ['hukum', I.hukum], 8: ['gkb', gkb], 9: ['fik2', I.fik2], 10: ['fisip2', I.fisip2], 12: ['asrama', I.asrama], 13: ['techno', I.technoPark], 14: ['blokhukum', I.blokHukum], 15: ['girireka', giriReka], 17: ['riset', riset], 18: ['putih', putih], 19: ['fik1', I.fik1], 21: ['los', I.losPutih] };
const JALAN_GERBANG = [[-169, 160], [-142, 160], [-140, 134], [-106, 126], [-106, 112], [-166, 116]];

export async function bangunDunia(scene, K) {
  await siapkanFoto(FOTO); const bahan = buatBahan(), akar = new THREE.Group(), cetak = []; akar.name = 'kampus'; scene.add(akar);
  const buat = (nama, f, o) => { const c = new Cetak(bahan), r = f(c, K); c.bangun(akar, { nama, ...o }); cetak.push(c); return r; };
  selesaiFoto(); buat('tanah', tanah, { bayang: false }); buat('plaza', plaza); const p = buat('parkiran', parkiran);
  buat('jalan', (c) => { jalanUtama(c); gerbang(c, K); kiosOranye(c); hurufFTS(c); });
  buat('gerbang', I.gerbangUtama);
  const bangunan = []; for (const [id, [n, f]] of Object.entries(GEDUNG)) { const g = K.gedung.find((q) => q.id === +id), awal = akar.children.length; buat(n, f); bangunan.push({ g, cetak: cetak.at(-1), mesh: akar.children.slice(awal) }); }
  for (const c of massa(bahan, K, new Set([...Object.keys(GEDUNG).map(Number), 71, 72, 87]))) { const awal = akar.children.length; c.bangun(akar, { nama: 'massa' }); cetak.push(c); const m = Object.fromEntries(akar.children.slice(awal).map((q) => [q.name.split(':')[1], q])); for (const q of c.isi) bangunan.push({ g: q.g, cetak: c, rentang: q.rentang.map(([k, a, b]) => [m[k], a, b]), jala: q.jala, cembung: q.cembung }); }
  // pohon: hasil raster kanopi, kecuali di parkiran yang barisnya terlihat jelas di video
  const didalam = (t, x, y) => { let a = false; for (let i = 0, j = t.length - 1; i < t.length; j = i++) { const [xi, yi] = t[i], [xj, yj] = t[j]; if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) a = !a; } return a; }, lot = K.parkir[3], diLot = (x, y) => didalam(lot, x, y);
  const data = K.pohon.filter(([x, y]) => !diLot(x, y) && !didalam(JALAN_GERBANG, x, y) && Math.hypot(x + 155, y - 166) > 24).map(([x, y, h]) => [x, y, h, 'rimbun', h > 9 ? .95 : 1.1]);
  for (const [x, y, h] of p.pohon) data.push([x, y, h, 'ketapang', 1.05, .15]); for (const [x, y, h] of p.semak) data.push([x, y, h, 'rimbun', 1.15, -h * .22]); data.push(...pohonFoto(K));
  return { bahan, akar, cetak, bangunan, pohon: await pohon(akar, data), rumput: rerumputan(akar, K, 16000, 46), hawa: hawa(akar), dataPohon: data };
}
