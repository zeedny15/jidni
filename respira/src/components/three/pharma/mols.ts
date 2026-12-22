import * as THREE from "three";
type A = [string, number, number];
const hex = (x: number, y: number, el: Record<number, string> = {}): A[] => [90, 30, -30, -90, -150, 150].map((d, i) => [el[i] ?? "C", x + Math.cos((d * Math.PI) / 180), y + Math.sin((d * Math.PI) / 180)]);
const chain = (x: number, y: number, s: string, up = 1): A[] => s.split("").map((e, i) => [e, x + i * 0.87, y + (i % 2 ? -0.5 * up : 0)]);
const ring = (x: number, y: number, r: number, s: string, o = 0): A[] => s.split("").map((e, i) => { const a = o + (i / s.length) * Math.PI * 2; return [e, x + Math.cos(a) * r, y + Math.sin(a) * r]; });
/** Tata letak dua dimensi yang disederhanakan (tanpa hidrogen dan stereokimia). */
const SAL: A[] = [...hex(0, 0), ["O", -1.73, -1], ["C", -1.73, 1], ["O", -2.6, 0.5], ["C", 1.73, 1], ["O", 1.73, 2], ["C", 2.6, 0.5], ["N", 3.46, 1]];
export const MOLS: Record<string, A[]> = {
  salbutamol: [...SAL, ["C", 4.33, 0.5], ["C", 5.2, 1], ["C", 4.83, -0.37], ["C", 3.83, -0.37]],
  formoterol: [...hex(0, 0), ["O", -1.73, -1], ["N", -1.73, 1], ["C", -2.6, 0.5], ["O", -3.46, 1], ["C", 1.73, 1], ["O", 1.73, 2], ["C", 2.6, 0.5], ["N", 3.46, 1], ["C", 4.33, 0.5], ["C", 4.33, -0.5], ["C", 5.2, 1], ...hex(6.93, 1), ["O", 8.66, 1.5], ["C", 9.53, 1]],
  salmeterol: [...SAL, ...chain(4.33, 0.5, "CCCCCCOCCCC", -1), ...hex(14.3, 1.5)],
  ipratropium: [...hex(0, 0), ["C", 1.73, 0.5], ["C", 1.73, 1.5], ["O", 2.6, 2], ["C", 2.6, 0], ["O", 3.46, 0.5], ["O", 2.6, -1], ...ring(5.1, 0.2, 1.15, "CCCNCCC", Math.PI), ["C", 6.6, 1.5], ["C", 7.0, 0.2]],
  tiotropium: [["S", -1.4, 1.2], ...ring(-1.9, 2.1, 0.85, "CCCC", 0.8), ["S", -1.4, -1.2], ...ring(-1.9, -2.1, 0.85, "CCCC", 0.8), ["C", 0, 0], ["C", -0.9, 0.7], ["C", -0.9, -0.7], ["O", 0.2, 1], ["C", 1, 0], ["O", 1.5, 0.87], ["O", 1.5, -0.87], ...ring(3.3, -0.6, 1.15, "CCCNCCC", Math.PI), ["C", 5.2, -0.6], ["O", 3.6, -1.9]],
  steroid: [...hex(0, 0), ...hex(1.73, 0), ...hex(2.6, 1.5), ...ring(4.15, 2.1, 0.85, "CCCCC", 0.2), ["O", -1.73, -0.8], ["O", 1.0, 2.4], ["C", 5.3, 2.7], ["O", 5.4, 3.7], ["C", 6.2, 2.2], ["O", 7.1, 2.7], ["F", 0.9, -1.6]],
  montelukast: [...hex(0, 0), ...hex(1.73, 0, { 3: "N" }), ["F", -1.73, -0.9], ["C", 3.46, 0.6], ["C", 4.33, 0.1], ...hex(6, 0.4), ["C", 7.7, 0.9], ["S", 8.0, 1.9], ["C", 9.0, 2.0], ["C", 9.7, 2.7], ["O", 10.6, 2.3], ["O", 9.6, 3.7], ["C", 8.5, 0.3], ["C", 9.3, -0.3], ...hex(11, -0.6), ["C", 11.0, -2.6], ["O", 11.9, -3.1]],
  ltd4: [["O", -2.6, 0.5], ["C", -1.73, 0], ["O", -1.73, -1], ...chain(-0.87, 0.5, "CCCC"), ["O", 1.73, 1.4], ["C", 2.6, 0], ["S", 2.6, -1], ["C", 3.4, -1.6], ["C", 4.3, -1.2], ["N", 5.1, -1.7], ["C", 6, -1.3], ["O", 6, -0.3], ...chain(3.46, 0.5, "CCCCCCCC")],
  ach: [["C", -0.9, 0.7], ["C", -0.9, -0.7], ["C", 0, 1.1], ["N", 0, 0], ["C", 0.95, -0.3], ["C", 1.7, 0.4], ["O", 2.6, 0], ["C", 3.4, 0.6], ["O", 3.3, 1.6], ["C", 4.3, 0.1]],
  teofilin: [...hex(0, 0, { 1: "N", 4: "N", 5: "C", 0: "C", 2: "C", 3: "C" }), ["O", 0, 2], ["O", -1.75, 1.0], ["C", -1.75, -1], ["N", 1.75, 0.75], ["C", 2.3, 0], ["N", 1.75, -0.75]],
  adenosin: [...hex(0, 0, { 1: "N", 3: "N" }), ["N", 0, 2], ["N", 1.75, 0.75], ["C", 2.3, 0], ["N", 1.75, -0.75], ...ring(2.4, -2.3, 0.85, "CCCOC", 1.4), ["O", 1.6, -3.4], ["O", 3.1, -3.4]],
  nac: [["S", -1.73, 0], ["C", -0.87, 0.5], ["C", 0, 0], ["C", 0.87, 0.5], ["O", 0.87, 1.5], ["O", 1.73, 0], ["N", 0, -1], ["C", 0.87, -1.5], ["O", 1.73, -1], ["C", 0.87, -2.5]],
  betalaktam: [["C", 0, 0], ["C", 1, 0], ["N", 1, -1], ["C", 0, -1], ["O", -0.75, -1.7], ["S", 2, 0.4], ["C", 2.7, -0.4], ["C", 2, -1.3], ["C", 3.6, -0.1], ["C", 3.3, -1.2], ["C", 2.2, -2.3], ["O", 3.1, -2.8], ["N", -0.8, 0.6], ["C", -1.7, 0.2], ["O", -1.8, -0.8], ["C", -2.5, 0.9], ...hex(-4.2, 1.2)],
  makrolid: [...ring(0, 0, 2.3, "CCCCOCCCCCNCCC"), ["O", -3.3, 0], ["O", 0.3, 3.3], ["O", 2.6, 1.9], ...ring(4.4, -0.4, 0.95, "CCOCCC", 0.3), ["N", 5.8, -0.6], ...ring(0.4, -4.4, 0.95, "CCOCCC", 0.3)],
  doksisiklin: [...hex(0, 0), ...hex(1.73, 0), ...hex(3.46, 0), ...hex(5.2, 0), ["O", 0, -2], ["O", 1.73, -2], ["O", 3.46, -2], ["O", 5.2, -2], ["O", 4.33, -1.4], ["C", 1.73, 2], ["O", 3.46, 2], ["N", 5.2, 2], ["C", 6.0, 2.5], ["C", 4.4, 2.5], ["C", 6.93, -1], ["O", 7.8, -0.5], ["N", 6.93, -2]],
  kuinolon: [...hex(0, 0), ...hex(1.73, 0, { 3: "N" }), ["F", -1.73, 1], ["O", 1.73, 2], ["C", 3.46, 1], ["O", 4.3, 0.5], ["O", 3.46, 2], ...ring(-2.6, -1.4, 0.98, "NCCNCC", 0.6), ["C", 1.73, -2]],
  isoniazid: [...hex(0, 0, { 4: "N" }), ["C", 1.73, 1], ["O", 1.73, 2], ["N", 2.6, 0.5], ["N", 3.46, 1]],
  rifampisin: [...hex(0, 0), ...hex(1.73, 0), ["O", 0, 2], ["O", 1.73, 2], ...ring(1.2, -3, 2.1, "CCCCCCOCCCCN", 0.4), ["C", 3.46, 0.6], ["N", 4.3, 0.1], ["N", 5.2, 0.5], ...ring(6.6, 0.4, 0.98, "NCCNCC", 3.1)],
  pirazinamid: [...hex(0, 0, { 0: "N", 3: "N" }), ["C", 1.73, 1], ["O", 1.73, 2], ["N", 2.6, 0.5]],
  etambutol: [["O", -4.3, 0.5], ...chain(-3.46, 0, "CCNCCNCC", -1), ["O", 3.46, 0.5], ["C", -2.6, 1.5], ["C", 1.73, -1]],
  oseltamivir: [...hex(0, 0), ["C", -1.73, 1], ["O", -1.73, 2], ["O", -2.6, 0.5], ["C", -3.46, 1], ["O", 1.73, 1], ["C", 2.6, 0.5], ["C", 3.46, 1], ["C", 2.6, -0.5], ["N", 1.73, -1], ["C", 2.6, -1.5], ["O", 2.6, -2.5], ["N", 0, -2]],
  remdesivir: [...hex(0, 0, { 1: "N", 3: "N" }), ["N", 0, 2], ...ring(-2.6, -1.6, 0.85, "CCOCC", 0.6), ["N", -3.2, -3], ["O", -4.1, -0.9], ["O", -1.4, -3.4], ["P", -0.5, -4], ["O", 0.3, -3.3], ...hex(1.6, -4.6)],
};
const COL: Record<string, string> = { C: "#93a4b8", O: "#ff5f57", N: "#5b8cff", S: "#ffd34d", F: "#78e08f", P: "#ffa94d" };
const cache = new Map<string, THREE.BufferGeometry>();
/** Geometri bola-batang berwarna, dinormalkan ke lebar 1. */
export function molGeo(id: string, tint?: string) {
  const key = id + (tint ?? ""), hit = cache.get(key); if (hit) return hit;
  const a = MOLS[id], P: number[] = [], N: number[] = [], C: number[] = [], xs = a.map((q) => q[1]), ys = a.map((q) => q[2]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2, w = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) + 1.2;
  const v = a.map(([, x, y], i) => new THREE.Vector3(x - cx, y - cy, 0.35 * Math.sin(i * 1.7 + x)).divideScalar(w)), k = Math.min(1, 7 / w) ** 0.4 / w;
  const add = (g: THREE.BufferGeometry, m: THREE.Matrix4, col: string) => { const h = g.toNonIndexed(); h.applyMatrix4(m); const p = h.attributes.position, n = h.attributes.normal, c = new THREE.Color(col); for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(c.r, c.g, c.b); } h.dispose(); };
  const s = new THREE.SphereGeometry(1, 14, 10), y = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);
  v.forEach((p, i) => { const r = (a[i][0] === "C" ? 0.36 : 0.42) * k; add(s, new THREE.Matrix4().compose(p, new THREE.Quaternion(), new THREE.Vector3(r, r, r)), a[i][0] === "C" && tint ? tint : COL[a[i][0]]); });
  for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) { const d = Math.hypot(a[i][1] - a[j][1], a[i][2] - a[j][2]); if (d > 1.24 || d < 0.3) continue; const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v[j].clone().sub(v[i]).normalize()); add(y, new THREE.Matrix4().compose(v[i].clone().add(v[j]).multiplyScalar(0.5), q, new THREE.Vector3(0.13 * k, v[i].distanceTo(v[j]), 0.13 * k)), tint ?? "#7d8da0"); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); cache.set(key, g); return g;
}
