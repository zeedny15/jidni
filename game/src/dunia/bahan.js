// Daftar bahan bersama. meter = ukuran nyata satu petak tekstur [lebar, tinggi].
import * as THREE from 'three';
import * as T from './tekstur.js';
import emblemUrl from '../data/emblem.webp';

export function buatBahan() {
  const b = {}, std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, metalness: 0, ...o });
  const tambah = (nama, meter, o, sifat = {}) => { b[nama] = { mat: std(o), meter, ...sifat }; b[nama].mat.name = nama; };
  const tanah = (n) => ({ polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -n * 2 });

  // dinding & atap
  tambah('polos', [3, 3], { map: T.plester() });
  tambah('licin', [1, 1], { roughness: .55 });
  tambah('logam', [1, 1], { roughness: .38, metalness: .6 });
  tambah('genteng', [4, 4], { map: T.genteng(), roughness: .8 });
  tambah('seng', [.5, 2], { map: T.seng(), roughness: .5, metalness: .15 });
  tambah('kaca', [1.4, 1.4], { color: '#ffffff', map: T.jendela({ w: 1.4, h: 1.4, ppm: 90, tebal: .02, kusen: '#d5dde2', kaca: ['#ffffff', '#dfe8ee'], petak: [{ x: 0, y: 0, w: 1.4, h: 1.4 }] }), roughness: .12, metalness: .75 });
  tambah('maket', [6, 6], { map: T.maket(), roughness: .95 });
  tambah('ukiran', [.7, 1.4], { map: T.ukiran() });
  tambah('roster', [.5, .5], { map: T.roster() });

  // Menara Wimaya
  tambah('louver', [1.38, 4.8], { map: T.louver(), roughness: .6 });
  tambah('balustrade', [3.2, 1.1], { map: T.balustrade() });
  tambah('jendelaMenara', [3.2, 2.2], { map: T.jendela({ w: 3.2, h: 2.2, ppm: 120, dinding: '#efd9a8', kusen: '#e9eef0', kaca: ['#7d99a6', '#2f444f'], tebal: .05, petak: [{ x: 0, y: .5, w: 3.2, h: 1.7, kol: 3, bar: 1 }] }), roughness: .4 });
tambah('jendelaPodium', [3.3, 4.3], { map: T.jendela({ w: 3.3, h: 4.3, ppm: 100, dinding: '#4b3d35', kusen: '#5b4c42', kaca: ['#66747a', '#1b2124'], tebal: .06, petak: [{ x: .02, y: .05, w: 3.26, h: 4.25, kol: 3, bar: 1 }] }), roughness: .3, metalness: .25 });
  tambah('jendelaTirai', [3.3, 3.9], { map: T.jendela({ w: 3.3, h: 3.9, ppm: 100, dinding: '#8f8a80', kusen: '#a9a69c', kaca: ['#b8bdb8', '#8f9693'], tebal: .06, petak: [{ x: .02, y: .05, w: 3.26, h: 3.8, kol: 4, bar: 1 }] }), roughness: .4, metalness: .1 });
  const emb = new THREE.TextureLoader().load(emblemUrl); emb.colorSpace = THREE.SRGBColorSpace; emb.anisotropy = 8;
  tambah('emblem', [1, 1], { map: emb, transparent: true, alphaTest: .4, roughness: .5, metalness: .1 }, { tanpaBayang: true });
  tambah('papanMenara', [1, 1], { map: T.tulisan('MENARA WIMAYA', { warna: '#e8c46a', latar: '#5d3527', font: '700 165px Georgia, serif', jarak: '10px' }), roughness: .5 }, { tanpaBayang: true });

  // Rektorat
  tambah('jendelaRektorat', [4, 3.6], { map: T.jendela({ w: 4, h: 3.6, dinding: '#efece4', kusen: '#f8f6ef', kaca: ['#b9c4c4', '#4b5a5c'], petak: [{ x: .2, y: .35, w: 3.6, h: 1.75, kol: 4, bar: 1 }, { x: .2, y: .35, w: 3.6, h: .5, kol: 4, bar: 1 }], tambahan: (g, s) => { g.fillStyle = '#d9d7cf'; g.fillRect(2.5 * s, 2.55 * s, .85 * s, .6 * s); g.fillStyle = '#8d8f8c'; g.beginPath(); g.arc(2.8 * s, 2.85 * s, .22 * s, 0, 7); g.fill(); g.fillStyle = '#7c2f22'; g.fillRect(0, 3.45 * s, 4 * s, .15 * s); } }) });
  tambah('lantaiRektorat', [4, 3.4], { map: T.jendela({ w: 4, h: 3.4, dinding: '#d9d2c4', kusen: '#5e2a20', kaca: ['#5e6a6c', '#23292b'], petak: [{ x: .35, y: .6, w: 3.3, h: 2.1, kol: 3, bar: 1 }], tambahan: (g, s) => { g.fillStyle = '#7c2f22'; g.fillRect(0, 0, .22 * s, 3.4 * s); } }) });
  tambah('tulisUPN', [1, 1], { map: T.tulisan('UPN', { warna: '#f3eee6', font: '900 250px "Arial Black", Arial, sans-serif', jarak: '40px' }), transparent: true, alphaTest: .35, ...tanah(3) }, { tanpaBayang: true });

  // GKB
  tambah('louverKrem', [1.4, 2.1], { map: T.louverKrem() });
  tambah('jendelaGkb', [5.2, 4.2], { map: T.jendela({ w: 5.2, h: 4.2, dinding: '#f4f4f1', kusen: '#dfe4e4', kaca: ['#4d5f63', '#26322f'], petak: [{ x: .5, y: .7, w: 1.05, h: 2.9, kaca: ['#b9dcea', '#7fb2cb'] }, { x: 2.3, y: .7, w: 2.2, h: 2.9, kol: 2, bar: 4 }], tambahan: (g, s, W) => { g.fillStyle = 'rgba(90,95,95,.35)'; g.fillRect(0, 0, W, .05 * s); } }), roughness: .5 });
  tambah('panelGkb', [4, 4.2], { map: T.jendela({ w: 4, h: 4.2, dinding: '#f6f6f3', kusen: '#8d8f8c', kaca: ['#3c4446', '#23282a'], petak: [{ x: 1.65, y: 1, w: .7, h: .42, kol: 2 }], tambahan: (g, s, W) => { g.fillStyle = 'rgba(80,85,85,.5)'; g.fillRect(0, 0, W, .06 * s); } }) });
  tambah('jendelaGkbBarat', [3.4, 4.2], { map: T.jendela({ w: 3.4, h: 4.2, dinding: '#f2f4f5', kusen: '#e7edf0', kaca: ['#5f95c4', '#23507e'], petak: [{ x: .3, y: .8, w: 1.2, h: 2.7, bar: 2 }, { x: 1.95, y: .8, w: 1.2, h: 2.7, bar: 2 }] }), roughness: .45, metalness: .1 });
  tambah('hurufGkb', [1, 1], { map: T.tulisan('JAWA TIMUR', { warna: '#c9ccd0', garis: '#6e7276', font: '800 210px "Barlow Condensed", Arial', jarak: '6px' }), transparent: true, alphaTest: .3, side: THREE.DoubleSide, roughness: .4, metalness: .4 });

  // Research Center
  tambah('jendelaRiset', [5.4, 4.4], { map: T.jendela({ w: 5.4, h: 4.4, dinding: '#8f9195', kusen: '#f5f6f7', kaca: ['#e3d6b8', '#6d7076'], tebal: .08, petak: [{ x: .25, y: .55, w: 4.9, h: 1.7, kol: 6, bar: 2 }], tambahan: (g, s) => { g.fillStyle = '#74767a'; g.fillRect(0, 0, 5.4 * s, .3 * s); const x0 = .15 * s, y0 = 2.3 * s, W = 5.1 * s, H = 1.45 * s; g.fillStyle = '#9b9da1'; g.fillRect(x0, y0, W, H); g.save(); g.beginPath(); g.rect(x0, y0, W, H); g.clip(); g.strokeStyle = '#f7f8f9'; g.lineWidth = .07 * s; const k = .36 * s; for (let i = -6; i < 24; i++) { g.beginPath(); g.moveTo(x0 + i * k, y0); g.lineTo(x0 + i * k + H, y0 + H); g.moveTo(x0 + i * k + H, y0); g.lineTo(x0 + i * k, y0 + H); g.stroke(); } g.restore(); g.strokeStyle = '#f7f8f9'; g.lineWidth = .08 * s; g.strokeRect(x0, y0, W, H); } }) });

  // FEB, gedung putih, Giri Yasa, Giri Reka, Giri Loka, Techno Park
  tambah('jendelaFeb', [4.6, 4], { map: T.jendela({ w: 4.6, h: 4, dinding: '#dfe0de', kusen: '#f2f2ef', kaca: ['#c5cdd0', '#6d787c'], petak: [{ x: .25, y: .35, w: 4.1, h: 2.05, kol: 5, bar: 1 }, { x: .25, y: .35, w: 4.1, h: .6, kol: 5, bar: 1 }], tambahan: (g, s) => { g.fillStyle = '#eceae4'; g.fillRect(1.9 * s, 2.75 * s, .8 * s, .6 * s); g.fillStyle = '#80837f'; g.beginPath(); g.arc(2.2 * s, 3.05 * s, .22 * s, 0, 7); g.fill(); } }) });
  tambah('jendelaPutih', [2.6, 4], { map: T.jendela({ w: 2.6, h: 4, dinding: '#eceded', kusen: '#2a2c2e', kaca: ['#4a5054', '#17191b'], petak: [{ x: .75, y: 1.1, w: 1.05, h: 1.25 }] }), roughness: .5 });
  tambah('kacaPutih', [6, 4], { map: T.jendela({ w: 6, h: 4, dinding: '#eef0f0', kusen: '#17191b', kaca: ['#59626a', '#15181b'], petak: [{ x: .4, y: .5, w: 5.2, h: 2.7, kol: 4, bar: 1 }] }), roughness: .3, metalness: .2 });
  tambah('jendelaYasa', [4.2, 3.9], { map: T.jendela({ w: 4.2, h: 3.9, dinding: '#efeeea', kusen: '#d6d3cc', kaca: ['#8fa3a3', '#2f3a3c'], petak: [{ x: .3, y: .25, w: 3.6, h: 1.8, kol: 4, bar: 2 }], tambahan: (g, s) => { g.fillStyle = '#e6e4dd'; g.fillRect(1.5 * s, 2.3 * s, .85 * s, .62 * s); g.fillStyle = '#6f726f'; g.beginPath(); g.arc(1.8 * s, 2.6 * s, .23 * s, 0, 7); g.fill(); g.fillStyle = '#87317f'; g.fillRect(0, 3.1 * s, 4.2 * s, .8 * s); } }) });
  tambah('pintuYasa', [5.6, 3.4], { map: T.jendela({ w: 5.6, h: 3.4, dinding: '#efeeea', kusen: '#dfe3e3', kaca: ['#93a4a6', '#222a2c'], tebal: .07, petak: [{ x: 1.0, y: .2, w: 3.6, h: 3.2, kol: 4, bar: 2 }] }), roughness: .35 });
  tambah('papanYasa', [1, 1], { map: T.tulisan('GIRI YASA', { warna: '#e2c07a', latar: '#87317f', font: '700 170px Georgia, serif', jarak: '18px' }) }, { tanpaBayang: true });
  tambah('jendelaReka', [4.4, 3.7], { map: T.jendela({ w: 4.4, h: 3.7, dinding: '#eef0f1', kusen: '#dfe3e6', kaca: ['#7f95a3', '#26323b'], petak: [{ x: .35, y: .35, w: 3.7, h: 1.9, kol: 4, bar: 2 }], tambahan: (g, s) => { g.fillStyle = '#4d7fc4'; g.fillRect(0, 2.75 * s, 4.4 * s, .95 * s); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, 2.75 * s, 4.4 * s, .05 * s); } }) });
  tambah('dindingLoka', [6, 3.8], { map: T.jendela({ w: 6, h: 3.8, dinding: '#e2d3ba', kusen: '#4a3a30', kaca: ['#5d5a52', '#211d1a'], petak: [{ x: 1.2, y: .9, w: 2.2, h: 1.7, kol: 3 }, { x: 4.3, y: .9, w: .95, h: 2.9 }] }) });
  tambah('jendelaLoka', [6, 3.8], { map: T.jendela({ w: 6, h: 3.8, dinding: '#d9cbb4', kusen: '#6a5a4c', kaca: ['#8c8a80', '#2f2b27'], petak: [{ x: .4, y: .4, w: 5.2, h: 2.1, kol: 5 }], tambahan: (g, s) => { for (const x of [1, 3.2]) { g.fillStyle = '#e9e6df'; g.fillRect(x * s, 2.65 * s, .8 * s, .58 * s); g.fillStyle = '#777a76'; g.beginPath(); g.arc((x + .28) * s, 2.94 * s, .21 * s, 0, 7); g.fill(); } } }) });
  tambah('kacaTechno', [4.2, 4], { map: T.jendela({ w: 4.2, h: 4, dinding: '#3f7fb5', kusen: '#8fb9d8', kaca: ['#6fb0dc', '#1f5d8f'], tebal: .05, petak: [{ x: 0, y: .75, w: 4.2, h: 3.25, kol: 3, bar: 2 }] }), roughness: .2, metalness: .35 });
  tambah('hurufFTS', [1, 1], { map: T.tulisan('FAKULTAS TEKNIK & SAINS', { warna: '#f4f5f6', garis: '#8e9296', w: 2048, h: 220, font: '800 200px "Barlow Condensed", Arial', jarak: '4px' }), transparent: true, alphaTest: .35, side: THREE.DoubleSide, roughness: .45 });

  // tanah
  tambah('aspal', [8, 8], { map: T.aspal(), color: '#d2ccc4', roughness: .97, ...tanah(2) }, { tanpaBayang: true });
  tambah('rumput', [7, 7], { map: T.rumput(), color: '#a7a98a', roughness: 1, ...tanah(1) }, { tanpaBayang: true });
  tambah('beton', [6, 6], { map: T.beton(), roughness: .95 }, { tanpaBayang: true });
  tambah('pavingAbu', [1.68, 1.68], { map: T.tulangIkan(['#a5a49f', '#97979a', '#b0aca4', '#8f9294'], 3), ...tanah(3) }, { tanpaBayang: true });
  tambah('pavingMerah', [1.68, 1.68], { map: T.tulangIkan(['#a77468', '#9c6a60', '#b07f70', '#94655d'], 4), ...tanah(3) }, { tanpaBayang: true });
  tambah('pavingGelap', [1.68, 1.68], { map: T.tulangIkan(['#74787c', '#6a6e73', '#7f8286'], 5), ...tanah(3) }, { tanpaBayang: true });
  tambah('marka', [1, 1], { roughness: .8, ...tanah(4) }, { tanpaBayang: true });
  tambah('kerb', [1, 1], { map: T.kerb() }); tambah('polisiTidur', [1, 1], { map: T.pitaKuning(), ...tanah(5) }, { tanpaBayang: true });
  tambah('air', [1, 1], { color: '#5f7a72', roughness: .22, metalness: 0 }, { tanpaBayang: true });
  tambah('airKolam', [1, 1], { color: '#4fa9c4', roughness: .1, metalness: .2 }, { tanpaBayang: true });
  return b;
}
