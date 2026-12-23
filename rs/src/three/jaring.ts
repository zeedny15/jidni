import * as THREE from 'three';
const BLOK = 5, LANDAI = 1.6;
/**
 * Permukaan dari fungsi jarak bertanda (surface nets). f < 0 berarti di dalam bahan.
 * Blok titik yang pasti jauh dari permukaan tidak dihitung satu per satu (kemiringan f dianggap tidak lebih dari LANDAI),
 * dan tiap titik ditarik tepat ke permukaan supaya lengkungnya mulus.
 */
export function permukaan(f: (x: number, y: number, z: number) => number, min: [number, number, number], max: [number, number, number], langkah: number) {
  const nx = Math.ceil((max[0] - min[0]) / langkah) + 1, ny = Math.ceil((max[1] - min[1]) / langkah) + 1, nz = Math.ceil((max[2] - min[2]) / langkah) + 1, d = new Float32Array(nx * ny * nz), id = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  const tengah = (BLOK - 1) / 2, aman = LANDAI * langkah * (tengah * Math.sqrt(3) + 1.8);
  for (let K = 0; K < nz; K += BLOK) for (let J = 0; J < ny; J += BLOK) for (let I = 0; I < nx; I += BLOK) {
    const c = f(min[0] + (I + tengah) * langkah, min[1] + (J + tengah) * langkah, min[2] + (K + tengah) * langkah), jauh = Math.abs(c) > aman, k1 = Math.min(nz, K + BLOK), j1 = Math.min(ny, J + BLOK), i1 = Math.min(nx, I + BLOK);
    for (let k = K; k < k1; k++) for (let j = J; j < j1; j++) for (let i = I; i < i1; i++) d[id(i, j, k)] = jauh ? c : f(min[0] + i * langkah, min[1] + j * langkah, min[2] + k * langkah);
  }
  const pos: number[] = [], sel = new Int32Array(nx * ny * nz).fill(-1), idx: number[] = [], sudut = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], rusuk = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; for (let s = 0; s < 8; s++) { v[s] = d[id(i + sudut[s][0], j + sudut[s][1], k + sudut[s][2])]; if (v[s] < 0) m |= 1 << s; } if (m === 0 || m === 255) continue;
    let x = 0, y = 0, z = 0, n = 0; for (const [a, b] of rusuk) { if (v[a] < 0 === v[b] < 0) continue; const t = v[a] / (v[a] - v[b]), A = sudut[a], B = sudut[b]; x += A[0] + (B[0] - A[0]) * t; y += A[1] + (B[1] - A[1]) * t; z += A[2] + (B[2] - A[2]) * t; n++; }
    sel[id(i, j, k)] = pos.length / 3; pos.push(min[0] + (i + x / n) * langkah, min[1] + (j + y / n) * langkah, min[2] + (k + z / n) * langkah);
  }
  const segi = (a: number, b: number, c: number, e: number, balik: boolean) => { if (a < 0 || b < 0 || c < 0 || e < 0) return; if (balik) idx.push(a, c, b, a, e, c); else idx.push(a, b, c, a, c, e); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const a = d[id(i, j, k)] < 0;
    if (a !== d[id(i + 1, j, k)] < 0) segi(sel[id(i, j - 1, k - 1)], sel[id(i, j, k - 1)], sel[id(i, j, k)], sel[id(i, j - 1, k)], !a);
    if (a !== d[id(i, j + 1, k)] < 0) segi(sel[id(i - 1, j, k - 1)], sel[id(i, j, k - 1)], sel[id(i, j, k)], sel[id(i - 1, j, k)], a);
    if (a !== d[id(i, j, k + 1)] < 0) segi(sel[id(i - 1, j - 1, k)], sel[id(i, j - 1, k)], sel[id(i, j, k)], sel[id(i - 1, j, k)], !a);
  }
  const nor = new Float32Array(pos.length), e = langkah * 0.6, geser = langkah * 0.45;
  for (let q = 0; q < pos.length; q += 3) {
    const x = pos[q], y = pos[q + 1], z = pos[q + 2], a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = Math.sqrt(a * a + b * b + c * c) || 1;
    nor[q] = a / l; nor[q + 1] = b / l; nor[q + 2] = c / l; const g = l / (2 * e); if (g < 0.35) continue;
    const t = Math.max(-geser, Math.min(geser, f(x, y, z) / g)); pos[q] = x - nor[q] * t; pos[q + 1] = y - nor[q + 1] * t; pos[q + 2] = z - nor[q + 2] * t;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
/** gabungan halus dua jarak */
export const lebur = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
