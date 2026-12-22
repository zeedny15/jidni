// Merakit seluruh kampus dan mengembalikan daftar benda untuk fisika.
import * as THREE from 'three';
import { Cetak } from './cetak.js';
import { buatBahan } from './bahan.js';
import { tanah, plaza, parkiran, jalanUtama, gerbang, pohonFoto } from './dasar.js';
import { massa } from './massa.js';
import { pohon } from './pohon.js';
import { menara } from './gedung/menara.js';
import { rektorat, gkb, riset } from './gedung/utama.js';
import { feb, putih, giriLoka, giriYasa, giriReka, techno, kiosOranye, hurufFTS } from './gedung/fakultas.js';

export function bangunDunia(scene, K) {
  const bahan = buatBahan(), akar = new THREE.Group(), cetak = []; akar.name = 'kampus'; scene.add(akar);
  const buat = (nama, f, o) => { const c = new Cetak(bahan), r = f(c, K); c.bangun(akar, { nama, ...o }); cetak.push(c); return r; };
  buat('tanah', tanah, { bayang: false }); buat('plaza', plaza); const p = buat('parkiran', parkiran);
  buat('jalan', (c) => { jalanUtama(c); gerbang(c, K); kiosOranye(c); hurufFTS(c); });
  for (const [n, f] of Object.entries({ menara, rektorat, gkb, riset, feb, putih, giriLoka, giriYasa, giriReka, techno })) buat(n, f);
  for (const c of massa(bahan, K)) { c.bangun(akar, { nama: 'massa' }); cetak.push(c); }
  // pohon: hasil raster kanopi, kecuali di parkiran yang barisnya terlihat jelas di video
  const lot = K.parkir[3], diLot = (x, y) => { let a = false; for (let i = 0, j = lot.length - 1; i < lot.length; j = i++) { const [xi, yi] = lot[i], [xj, yj] = lot[j]; if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) a = !a; } return a; };
  const data = K.pohon.filter(([x, y]) => !diLot(x, y)).map(([x, y, h]) => [x, y, h, 'rimbun', h > 9 ? .95 : 1.1]);
  for (const [x, y, h] of p.pohon) data.push([x, y, h, 'ketapang', 1.05, .15]); for (const [x, y, h] of p.semak) data.push([x, y, h, 'rimbun', 1.15, -h * .22]); data.push(...pohonFoto(K));
  return { bahan, akar, cetak, pohon: pohon(akar, data), dataPohon: data };
}
