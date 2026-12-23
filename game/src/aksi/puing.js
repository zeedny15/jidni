// Bongkahan puing: terlempar, memantul, lalu diam. Satu InstancedMesh, posisi dihitung di CPU hanya untuk yang masih bergerak.
import * as THREE from 'three';
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), W = new THREE.Color();
function bongkah() { // balok tak beraturan bersisi datar
  const g = new THREE.BoxGeometry(1, .7, .85, 2, 2, 2), p = g.attributes.position, h = new Map(); for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(2)},${p.getY(i).toFixed(2)},${p.getZ(i).toFixed(2)}`; if (!h.has(k)) { const s = h.size * 12.9898, a = (n) => { const v = Math.sin(s + n * 78.233) * 43758.5453; return v - Math.floor(v) - .5; }; h.set(k, [a(1) * .24, a(2) * .17, a(3) * .22]); } const d = h.get(k); p.setXYZ(i, p.getX(i) + d[0], p.getY(i) + d[1], p.getZ(i) + d[2]); }
  const q = g.toNonIndexed(); q.computeVertexNormals(); q.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(q.attributes.position.count * 3).fill(1), 3)); return q;
}
export class Puing {
  constructor(scene, bahan, F, partikel, n = 900) {
    this.F = F; this.P = partikel; this.n = n; this.i = 0; this.mesh = new THREE.InstancedMesh(bongkah(), bahan, n); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.name = 'puing'; this.mesh.setColorAt(0, W.set(1, 1, 1)); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(this.mesh); this.b = Array.from({ length: n }, () => ({ hidup: false }));
  }
  tulis(i, b) { M.compose(P.set(b.x, b.y, b.z), Q.setFromEuler(E.set(b.rx, b.ry, b.rz)), S.setScalar(b.s)); this.mesh.setMatrixAt(i, M); this.mesh.instanceMatrix.needsUpdate = true; }
  tambah(x, y, z, v, s, warna, asap = false) { const i = this.i++ % this.n, b = this.b[i]; Object.assign(b, { x, y, z, vx: v?.[0] ?? 0, vy: v?.[1] ?? 0, vz: v?.[2] ?? 0, s, rx: Math.random() * 6, ry: Math.random() * 6, rz: Math.random() * 6, wx: (Math.random() - .5) * 14, wz: (Math.random() - .5) * 14, hidup: !!v, asap, t: 0 }); this.mesh.setColorAt(i, W.set(warna)); this.mesh.instanceColor.needsUpdate = true; this.mesh.count = Math.min(this.i, this.n); this.tulis(i, b); }
  perbarui(dt) {
    for (let i = 0; i < this.mesh.count; i++) { const b = this.b[i]; if (!b.hidup) continue; b.t += dt; b.vy -= 17 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.rx += b.wx * dt; b.rz += b.wz * dt; const g = this.F.tinggiPuing(b.x, b.z) + b.s * .26;
      if (b.y < g) { b.y = g; if (b.vy < -3) { b.vy *= -.27; b.vx *= .55; b.vz *= .55; b.wx *= .5; b.wz *= .5; if (b.s > .35) this.P.lahir(2, b.x, g, b.z, 0, .5, 0, 1.2, b.s * .5, b.s * 2); } else { b.vy = 0; b.vx *= .6; b.vz *= .6; if (Math.hypot(b.vx, b.vz) < .4) { b.hidup = false; b.rx = Math.round(b.rx / Math.PI) * Math.PI + (Math.random() - .5) * .5; b.rz = Math.round(b.rz / Math.PI) * Math.PI + (Math.random() - .5) * .5; } } }
      if (b.asap && b.t < 1.6 && Math.random() < dt * 24) this.P.lahir(1, b.x, b.y, b.z, 0, .3, 0, 1.5, b.s * .5, b.s * 2.6); if (b.t > 9) b.hidup = false; this.tulis(i, b); }
  }
  hapus() { this.i = 0; this.mesh.count = 0; this.b.forEach((b) => { b.hidup = false; }); }
}
