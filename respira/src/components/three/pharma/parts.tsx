"use client";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { rng } from "@/lib/geo/field";
import { phys, type Mat } from "../micro/mats";
import { useQuality } from "../stage";

export type V3 = [number, number, number];
/** Gabungan bola yang dibuat bergelombang seperti permukaan protein. */
export function blobGeo(L: [number, number, number, number][], seed = 1, det = 4) {
  const P: number[] = [], I: number[] = [], s = new THREE.IcosahedronGeometry(1, det), q = s.attributes.position;
  L.forEach(([x, y, z, r], k) => { const o = P.length / 3; for (let i = 0; i < q.count; i++) { const a = q.getX(i), b = q.getY(i), c = q.getZ(i), n = 1 + 0.09 * Math.sin(a * 5 + seed + k) * Math.sin(b * 6 + k * 2) + 0.06 * Math.sin(c * 9 + seed * 2) * Math.sin(a * 8); P.push(x + a * r * n, y + b * r * n, z + c * r * n); I.push(o + i); } });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  // haluskan normal per bola
  const n = g.attributes.normal; let i = 0; for (const [x, y, z] of L) for (let k = 0; k < q.count; k++, i++) { const v = new THREE.Vector3(P[i * 3] - x, P[i * 3 + 1] - y, P[i * 3 + 2] - z).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  return g;
}
export function protMat(color: string, scale = 7, opacity = 1): Mat {
  return phys("protein", { color, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.5, transparent: opacity < 1, opacity, depthWrite: opacity > 0.9 }, { uGlow: { value: 0 }, uS: { value: scale } }, { fhead: "uniform float uGlow,uS;", frag: "vec3 v=vor3(vP*uS);float b=1.-smoothstep(0.,.8,v.x);H=b;col*=.6+.55*b+.08*v.z;emi=col*uGlow*(.5+.5*b);", bump: 0.05 });
}
const EASE = 1 - Math.exp(-1 / 60 * 3.2);
export const ease = (dt: number, k = 3.2) => 1 - Math.exp(-Math.min(dt, 0.1) * k);
export { EASE };

/** Reseptor tujuh heliks transmembran, digambar sebagai pita heliks. */
export function helixGeo(list: [number, number, number, number][], h = 1.05, r = 0.075, tube = 0.034) {
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  const push = (c: THREE.Curve<THREE.Vector3>, seg: number, t: number) => { const g = new THREE.TubeGeometry(c, seg, t, 7), o = pos.length / 3; pos.push(...(g.attributes.position.array as Float32Array)); nor.push(...(g.attributes.normal.array as Float32Array)); for (const i of Array.from(g.index!.array)) idx.push(i + o); };
  const ends: [THREE.Vector3, THREE.Vector3][] = list.map(([x, z, tx, tz]) => { const pts: THREE.Vector3[] = []; for (let i = 0; i <= 64; i++) { const t = i / 64, y = -h / 2 + h * t, a = t * h * 38; pts.push(new THREE.Vector3(x + tx * (t - 0.5) + Math.cos(a) * r, y, z + tz * (t - 0.5) + Math.sin(a) * r)); } push(new THREE.CatmullRomCurve3(pts), 150, tube); return [pts[0], pts[64]]; });
  ends.forEach(([lo, hi], i) => { const n = ends[i + 1]; if (!n) return; const up = i % 2 === 0, a = up ? hi : lo, b = up ? n[1] : n[0], m = a.clone().add(b).multiplyScalar(0.5); m.y += up ? 0.2 : -0.2; push(new THREE.CatmullRomCurve3([a, m, b]), 16, tube * 0.6); });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
export const GPCR7: [number, number, number, number][] = [0, 1, 2, 3, 4, 5, 6].map((i) => { const a = (i / 7) * Math.PI * 2 + 0.4; return [Math.cos(a) * 0.29, Math.sin(a) * 0.25, 0.1 * Math.sin(i * 2), 0.08 * Math.cos(i * 3)]; });
export const AC12: [number, number, number, number][] = Array.from({ length: 12 }, (_, i) => { const s = i < 6 ? -0.36 : 0.36, a = ((i % 6) / 6) * Math.PI * 2; return [s + Math.cos(a) * 0.23, Math.sin(a) * 0.24, 0.05 * Math.sin(i), 0.05 * Math.cos(i * 2)]; });

/** Lapis ganda fosfolipid dengan celah untuk protein transmembran. */
export function Bilayer({ w = 6.6, d = 2.3, gaps = [], y = 0, bend, head = "#d9a486", tail = "#f1dcb0" }: { w?: number; d?: number; gaps?: [number, number, number][]; y?: number; bend?: (x: number, z: number) => number; head?: string; tail?: string }) {
  const q = useQuality(), step = q === "low" ? 0.175 : 0.14, hr = useRef<THREE.InstancedMesh>(null), tr = useRef<THREE.InstancedMesh>(null), key = JSON.stringify(gaps);
  const pts = useMemo(() => { const R = rng(5), o: [number, number, number, number][] = [], G = JSON.parse(key) as [number, number, number][]; for (let x = -w / 2; x < w / 2; x += step) for (let z = -d / 2; z < d / 2; z += step) { const px = x + (R() - 0.5) * step * 0.55, pz = z + (R() - 0.5) * step * 0.55 - 0.15; if (G.some(([gx, gz, r]) => Math.hypot(px - gx, pz - gz) < r)) continue; o.push([px, pz, R() * 6, R()]); } return o; }, [w, d, step, key]);
  const geo = useMemo(() => ({ h: new THREE.SphereGeometry(step * 0.52, 12, 9), t: new THREE.CapsuleGeometry(step * 0.13, 0.24, 2, 6) }), [step]);
  useFrame(({ clock }) => {
    const H = hr.current, T = tr.current; if (!H || !T) return; const t = clock.elapsedTime, o = new THREE.Object3D(); let n = 0, m = 0;
    for (const [x, z, p, r] of pts) { const e = Math.min(1, (w / 2 - Math.abs(x)) / 0.35) , yy = y + (bend ? bend(x, z) : 0.03 * Math.sin(x * 1.3 + t * 0.7) + 0.02 * Math.sin(z * 2 + t * 0.5)); for (const s of [1, -1]) { const wob = 0.018 * Math.sin(t * 2.2 + p * 3 * s); o.rotation.set(0, 0, 0); o.position.set(x + wob, yy + s * (0.33 + 0.02 * r), z); o.scale.setScalar(Math.max(0.01, e)); o.updateMatrix(); H.setMatrixAt(n++, o.matrix); for (const k of [-1, 1]) { o.position.set(x + k * step * 0.2 + wob * 0.5, yy + s * 0.155, z); o.rotation.set(0.1 * Math.sin(t * 1.7 + p), 0, 0.12 * k + 0.12 * Math.sin(t * 1.9 + p * 2)); o.updateMatrix(); T.setMatrixAt(m++, o.matrix); } } }
    H.count = n; T.count = m; H.instanceMatrix.needsUpdate = true; T.instanceMatrix.needsUpdate = true;
  });
  return <><instancedMesh key={`h${pts.length}`} ref={hr} args={[geo.h, undefined, pts.length * 2]} frustumCulled={false}><meshPhysicalMaterial color={head} roughness={0.45} clearcoat={0.3} /></instancedMesh><instancedMesh key={`t${pts.length}`} ref={tr} args={[geo.t, undefined, pts.length * 4]} frustumCulled={false}><meshStandardMaterial color={tail} roughness={0.6} /></instancedMesh></>;
}
/** Untai DNA ganda. */
export function dnaGeo(len = 3, turns = 3, r = 0.16) {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [], add = (g: THREE.BufferGeometry, c: string) => { const o = pos.length / 3, k = new THREE.Color(c); pos.push(...(g.attributes.position.array as Float32Array)); nor.push(...(g.attributes.normal.array as Float32Array)); for (let i = 0; i < g.attributes.position.count; i++) col.push(k.r, k.g, k.b); for (const i of Array.from(g.index!.array)) idx.push(i + o); };
  const P = (t: number, p: number) => new THREE.Vector3(-len / 2 + len * t, Math.cos(t * turns * 6.283 + p) * r, Math.sin(t * turns * 6.283 + p) * r);
  for (const [p, c] of [[0, "#7fb4ff"], [2.2, "#ff9f7a"]] as [number, string][]) add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 80 }, (_, i) => P(i / 79, p))), 200, r * 0.2, 6), c);
  const n = Math.round(turns * 9); for (let i = 1; i < n; i++) { const a = P(i / n, 0), b = P(i / n, 2.2), g = new THREE.CylinderGeometry(r * 0.09, r * 0.09, a.distanceTo(b), 6); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); add(g, ["#e8d6a0", "#a8e0c8", "#d9b8f0", "#f0b8c4"][i % 4]); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g;
}
/** Filamen aktin dan miosin otot polos. `con` 0 relaks, 1 kontraksi. */
export function Filaments({ con, at = [0, 0, 0] }: { con: number; at?: V3 }) {
  const L = useRef<THREE.Group>(null), R = useRef<THREE.Group>(null), c = useRef(con);
  const geo = useMemo(() => { const act = blobGeo(Array.from({ length: 26 }, (_, i) => [i * 0.075 - 0.95, 0.03 * Math.sin(i * 0.9), 0.03 * Math.cos(i * 0.9), 0.052]), 2, 1), myo: [number, number, number, number][] = []; for (let i = 0; i < 24; i++) myo.push([i * 0.085 - 0.98, 0, 0, 0.065]); for (let i = 0; i < 20; i++) if (Math.abs(i - 9.5) > 1) for (const s of [-1, 1]) myo.push([i * 0.1 - 0.95, s * 0.125, 0.03 * (i % 3 - 1), 0.048]); return { act, myo: blobGeo(myo, 3, 1) }; }, []);
  const mat = useMemo(() => ({ a: protMat("#5b9bd5", 12), m: protMat("#e0708f", 12), d: protMat("#b58bd6", 9) }), []);
  useFrame((_, dt) => { c.current += (con - c.current) * ease(dt, 1.4); const o = 1.22 - 0.42 * c.current; if (L.current) L.current.position.x = -o; if (R.current) R.current.position.x = o; });
  const rows = [-0.52, 0, 0.52];
  return <group position={at} scale={0.92}>{rows.map((y) => <mesh key={y} geometry={geo.myo} material={mat.m} position={[0, y, 0]} />)}{[[L, 1], [R, -1]].map(([r, s]) => <group key={s as number} ref={r as React.RefObject<THREE.Group>}>{[-0.78, -0.26, 0.26, 0.78].map((y) => <mesh key={y} geometry={geo.act} material={mat.a} position={[0, y, 0.02]} />)}<mesh material={mat.d} position={[-(s as number) * 1.05, 0, 0]} scale={[0.13, 1, 0.24]}><icosahedronGeometry args={[1, 6]} /></mesh></group>)}</group>;
}
