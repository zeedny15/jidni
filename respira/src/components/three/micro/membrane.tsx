"use client";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { rng } from "@/lib/geo/field";
import { useQuality } from "../stage";
import { BLUE, RED, rbcGeometry } from "./alveolus";
import { phys } from "./mats";

/** Batas lapisan (y) pada potongan membran; ketebalan diperbesar agar terbaca. */
const W = 4.6, D0 = -1.5, D1 = 0.75;
const bump = (x: number, z: number, cx: number, cz: number, w: number) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2 * 1.4) / (w * w));
const wav = (x: number, z: number) => 0.035 * Math.sin(x * 1.7 + 0.6) + 0.025 * Math.sin(z * 2.4 + x);
export const Y = {
  surf: (x: number, z: number) => 0.62 + wav(x, z) + 0.34 * bump(x, z, 1.55, 0.05, 0.5),
  t1: (x: number, z: number) => 0.56 + wav(x, z) + 0.33 * bump(x, z, 1.55, 0.05, 0.5),
  bm: (x: number, z: number) => 0.34 + wav(x, z) * 0.6,
  en: (x: number, z: number) => 0.26 + wav(x, z) * 0.6,
  cap: (x: number, z: number) => 0.08 + wav(x, z) * 0.4 - 0.3 * bump(x, z, -1.75, 0.1, 0.42),
  low: (x: number) => -2.02 + 0.04 * Math.sin(x * 2),
  lowb: (x: number) => -2.2 + 0.04 * Math.sin(x * 2),
};
type YF = (x: number, z: number) => number;
function slab(top: YF, bot: YF, nx = 90, nz = 26) {
  const P: number[] = [], I: number[] = [], sheet = (nu: number, nv: number, f: (u: number, v: number) => number[]) => { const o = P.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(...f(i / nu, j / nv)); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * (nu + 1) + i; I.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); } };
  const X = (u: number) => -W / 2 + W * u, Z = (v: number) => D0 + (D1 - D0) * v;
  sheet(nx, nz, (u, v) => [X(u), top(X(u), Z(v)), Z(v)]); sheet(nx, nz, (u, v) => [X(u), bot(X(u), Z(v)), Z(v)]);
  sheet(nx, 5, (u, v) => [X(u), bot(X(u), D1) + (top(X(u), D1) - bot(X(u), D1)) * v, D1]);
  for (const s of [0, 1]) sheet(nz, 5, (u, v) => { const x = X(s), z = Z(u); return [x, bot(x, z) + (top(x, z) - bot(x, z)) * v, z]; });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const FADE = "alpha*=smoothstep(2.3,1.75,abs(vP.x));";
/** Tetramer hemoglobin: dua rantai α dan dua β dengan heme. */
export function hbGeometry() {
  const parts: { p: number[]; r: number; c: string }[] = [{ p: [-0.5, 0.42, 0.18], r: 0.6, c: "#ffffff" }, { p: [0.5, 0.42, -0.18], r: 0.6, c: "#ffffff" }, { p: [-0.5, -0.42, -0.18], r: 0.6, c: "#dcdcdc" }, { p: [0.5, -0.42, 0.18], r: 0.6, c: "#dcdcdc" }];
  const s = new THREE.IcosahedronGeometry(1, 2), P: number[] = [], C: number[] = [];
  parts.forEach(({ p, r, c }) => { const q = s.attributes.position, k = new THREE.Color(c); for (let i = 0; i < q.count; i++) { const n = 1 + 0.1 * Math.sin(q.getX(i) * 7 + p[0] * 4) * Math.sin(q.getY(i) * 6) * Math.sin(q.getZ(i) * 8 + 1); P.push(q.getX(i) * r * n + p[0], q.getY(i) * r * n + p[1], q.getZ(i) * r * n + p[2]); C.push(k.r, k.g, k.b); } });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g;
}
export interface MembraneProps { playing?: boolean; speed?: number; /** 1..5 langkah narasi, 0 = semua */ step?: number; /** ketebalan relatif */ thick?: number; /** rasio gradien O₂ terhadap normal */ o2?: number; co2?: number; perf?: number; s0?: number; s1?: number }
const O2C = "#5fd4ff", CO2C = "#ffb14a";
interface Mol { k: 0 | 1; x: number; y: number; z: number; vx: number; vy: number; vz: number; st: number; w: number; cell: number; ox: number; oy: number; oz: number; t: number }
export function Membrane({ playing = true, speed = 1, step = 0, thick = 1, o2 = 1, co2 = 1, perf = 1, s0 = 0.75, s1 = 0.98 }: MembraneProps) {
  const low = useQuality() === "low", NC = 4, HB = low ? 26 : 46, NM = low ? 120 : 230;
  const geo = useMemo(() => ({ surf: slab(Y.surf, Y.t1), t1: slab(Y.t1, Y.bm), bm: slab(Y.bm, Y.en), en: slab(Y.en, Y.cap), low: slab(Y.low, Y.lowb), pl: slab(Y.cap, Y.low), rbc: rbcGeometry(48), hb: hbGeometry() }), []);
  const mats = useMemo(() => ({
    surf: phys("m-surf", { color: "#8fe3f0", transparent: true, opacity: 0.45, roughness: 0.05, clearcoat: 1, side: THREE.DoubleSide }, {}, { frag: `H=fbm(vP*5.);${FADE}`, bump: 0.02 }),
    t1: phys("m-t1", { roughness: 0.4, clearcoat: 0.5, transparent: true, side: THREE.DoubleSide }, {}, { frag: `float f=fbm(vP*9.);col=mix(vec3(.98,.72,.70),vec3(.86,.5,.54),f);float n=length((vP-vec3(1.55,.6,.1))*vec3(1.,2.6,.8));col=mix(col,mix(vec3(.45,.28,.6),vec3(.3,.18,.45),fbm(vP*14.)),smoothstep(.42,.38,n));vec3 v=vor3(vP*vec3(5.,8.,5.));col=mix(col,vec3(.95,.85,.55),smoothstep(.2,.14,v.x)*step(.8,v.z));H=f*.5;${FADE}`, bump: 0.02 }),
    bm: phys("m-bm", { roughness: 0.6, transparent: true, side: THREE.DoubleSide }, {}, { frag: `float f=fbm(vP*vec3(6.,40.,6.));col=mix(vec3(.96,.8,.42),vec3(.74,.55,.22),f);H=f;${FADE}`, bump: 0.02 }),
    en: phys("m-en", { roughness: 0.4, clearcoat: 0.5, transparent: true, side: THREE.DoubleSide }, {}, { frag: `float f=fbm(vP*9.+4.);col=mix(vec3(.93,.52,.42),vec3(.78,.36,.34),f);float n=length((vP-vec3(-1.75,-.02,.12))*vec3(1.,2.6,.8));col=mix(col,mix(vec3(.42,.25,.56),vec3(.28,.16,.42),fbm(vP*14.)),smoothstep(.38,.34,n));H=f*.5;${FADE}`, bump: 0.02 }),
    pl: phys("m-pl", { color: "#f3d9a0", transparent: true, opacity: 0.13, roughness: 0.2, side: THREE.DoubleSide, depthWrite: false }, {}, { frag: FADE }),
  }), []);
  useEffect(() => () => { Object.values(geo).forEach((g) => g.dispose()); Object.values(mats).forEach((m) => m.dispose()); }, [geo, mats]);
  const g = useRef<THREE.Group>(null), up = useRef<THREE.Group>(null), hb = useRef<THREE.InstancedMesh>(null), mo = useRef<THREE.InstancedMesh>(null), cells = useRef<(THREE.Group | null)[]>([]), rm = useRef<(THREE.MeshPhysicalMaterial | null)[]>([]);
  const sim = useMemo(() => {
    const R = rng(21), site: THREE.Vector3[] = [];
    while (site.length < HB) { const r = Math.sqrt(R()) * 0.88, a = R() * 6.28, h = 0.5 * Math.sqrt(1 - r * r) * (0.207 + 2.003 * r * r - 1.123 * r ** 4) * 0.72; site.push(new THREE.Vector3(Math.cos(a) * r, (R() * 2 - 1) * h, Math.sin(a) * r)); }
    const mol: Mol[] = Array.from({ length: NM }, (_, i) => ({ k: i % 9 < 5 ? 0 : 1, x: (R() - 0.5) * W, y: i % 2 ? 0.95 + R() * 1.5 : -0.1 - R() * 1.6, z: D0 + R() * (D1 - D0), vx: 0, vy: 0, vz: 0, st: 0, w: R(), cell: -1, ox: 0, oy: 0, oz: 0, t: R() * 3 }));
    const rot = Array.from({ length: HB }, () => new THREE.Quaternion().random());
    return { R, site, mol, rot, off: 0 };
  }, [HB, NM]);
  const S = 0.78, gap = 1.95, tilt = 0.62, cellX = (i: number) => ((((i * gap + sim.off + NC * gap / 2) % (NC * gap)) + NC * gap) % (NC * gap)) - (NC * gap) / 2;
  const sat = (x: number) => s0 + (s1 - s0) * Math.min(1, Math.max(0, (x + 1.7) / 2.4)) * Math.min(1, o2);
  const mg = useMemo(() => new THREE.SphereGeometry(1, 14, 10), []);
  useFrame((_, dt0) => {
    const dt = playing ? Math.min(dt0, 0.05) * speed : 0, d = new THREE.Object3D(), c = new THREE.Color(), R = sim.R, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, 0, 0.12));
    sim.off += dt * 0.42 * perf;
    const T = 1 + (thick - 1) * 0.6;
    if (up.current) { up.current.scale.y += (T - up.current.scale.y) * 0.12; up.current.position.y = 0.08 * (1 - up.current.scale.y); }
    const Ty = up.current?.scale.y ?? 1, top = (x: number, z: number) => (Y.surf(x, z) - 0.08) * Ty + 0.08;
    let n = 0;
    for (let i = 0; i < NC; i++) {
      const x = cellX(i), e = cells.current[i]; if (!e) continue;
      e.position.set(x, -0.95, -0.1); const k = Math.min(1, Math.max(0, (sat(x) - 0.6) / 0.38)), fade = Math.min(1, Math.max(0, (2.35 - Math.abs(x)) / 0.7));
      const m = rm.current[i]; if (m) { m.color.lerpColors(BLUE, RED, k); m.opacity = 0.42 * fade; }
      c.lerpColors(new THREE.Color("#8d6fc0"), new THREE.Color("#ff4b45"), k);
      sim.site.forEach((s, j) => { d.position.copy(s).multiplyScalar(S).applyQuaternion(q).add(e.position); d.quaternion.copy(sim.rot[j]); d.scale.setScalar(0.043 * fade); d.updateMatrix(); hb.current?.setMatrixAt(n, d.matrix); hb.current?.setColorAt(n, c); n++; });
    }
    if (hb.current) { hb.current.instanceMatrix.needsUpdate = true; if (hb.current.instanceColor) hb.current.instanceColor.needsUpdate = true; }
    let j = 0;
    const M = mo.current; if (!M) return;
    const ball = (x: number, y: number, z: number, r: number, col: string) => { d.position.set(x, y, z); d.quaternion.identity(); d.scale.setScalar(r); d.updateMatrix(); M.setMatrixAt(j, d.matrix); M.setColorAt(j++, c.set(col)); };
    const run2 = step === 0 || step === 2 || step === 3 || step === 1, run4 = step === 0 || step === 4 || step === 5;
    for (const m of sim.mol) {
      if (dt) {
        const f = Math.sqrt(dt) * 1.5; m.t -= dt;
        if (m.st === 0) { // difusi acak di gas atau plasma
          const gas = m.y > 0.4, k = gas ? 1 : 0.55;
          m.vx += (R() - 0.5) * f * k; m.vy += (R() - 0.5) * f * k; m.vz += (R() - 0.5) * f * k; m.vx *= 1 - 2 * dt; m.vy *= 1 - 2 * dt; m.vz *= 1 - 2 * dt;
          m.x += (m.vx + (gas ? 0 : 0.3 * perf)) * dt; m.y += m.vy * dt; m.z += m.vz * dt;
          const lo = gas ? top(m.x, m.z) + 0.07 : -1.95, hi = gas ? 2.5 : 0.02;
          if (m.y < lo) { m.y = lo; m.vy = Math.abs(m.vy); if (gas && m.k === 0 && run2 && m.t < 0 && R() < 0.55 * o2 / thick) { m.st = 1; } } if (m.y > hi) { m.y = hi; m.vy = -Math.abs(m.vy); if (!gas && m.k === 1 && run4 && m.t < 0 && R() < 0.8 * co2 / Math.sqrt(thick)) { m.st = 1; } }
          if (m.k === 1 && !gas && m.t < 0 && run4) m.vy += dt * 1.4; if (m.k === 0 && gas && m.t < 0 && run2) m.vy -= dt * 0.9;
          if (m.k === 0 && !gas && m.cell < 0 && m.t < 0) { // cari hemoglobin
            let b = -1, bd = 0.7; for (let i = 0; i < NC; i++) { const dd = Math.abs(cellX(i) - m.x); if (dd < bd) { bd = dd; b = i; } }
            if (b >= 0 && step !== 2) { m.cell = b; const s = sim.site[Math.floor(R() * HB)].clone().multiplyScalar(S).applyQuaternion(q); m.ox = s.x; m.oy = s.y; m.oz = s.z; m.st = 2; m.w = 0; }
          }
        } else if (m.st === 1) { // menembus membran
          const v = (m.k ? 0.85 : -0.62) / thick; m.y += v * dt; m.x += (R() - 0.5) * f * 0.12; m.z += (R() - 0.5) * f * 0.12;
          if (m.k ? m.y > top(m.x, m.z) + 0.1 : m.y < -0.08) { m.st = 0; m.t = 1.2 + R() * 2.5; m.vy = m.k ? 0.7 : -0.3; m.cell = -1; }
        } else { m.w = Math.min(1, m.w + dt * 1.1); const cx = cellX(m.cell), tx = cx + m.ox, ty = -0.95 + m.oy, tz = -0.1 + m.oz, a = 1 - Math.exp(-dt * 3.2); m.x += (tx - m.x) * a; m.y += (ty - m.y) * a; m.z += (tz - m.z) * a; if (m.w >= 1) { m.x = tx; m.y = ty; m.z = tz; } }
        if (Math.abs(m.x) > W / 2 || (m.st === 2 && Math.abs(cellX(m.cell)) > 2.6)) { // daur ulang di tepi
          const back = m.x > 0; m.st = 0; m.cell = -1; m.vx = 0; m.t = R() * 2.5;
          if (m.k === 0) { m.x = (R() - 0.5) * W * 0.9; m.y = 2.3; } else if (m.y > 0.4) { m.x = -W / 2 + 0.1; m.y = -0.3 - R() * 1.3; } else m.x = back ? -W / 2 + 0.05 : W / 2 - 0.05;
          m.z = D0 + R() * (D1 - D0);
        }
        if (m.k === 1 && m.y > 2.35) { m.x = -W / 2 + 0.2 + R(); m.y = -0.3 - R() * 1.4; m.st = 0; m.t = R(); }
        m.z = Math.min(D1 - 0.05, Math.max(D0, m.z));
      }
      const fade = Math.min(1, Math.max(0, (W / 2 - Math.abs(m.x)) / 0.4)), r = (m.st === 1 ? 0.034 : 0.028) * fade, a = m.ox + m.t, cx = Math.cos(a) * r, cy = Math.sin(a) * r;
      const dim = (step === 2 || step === 3 || step === 1 ? m.k === 1 : step === 4 || step === 5 ? m.k === 0 : false) ? 0.45 : 1;
      if (m.k === 0) { ball(m.x - cx * 0.8, m.y - cy * 0.8, m.z, r * dim, O2C); ball(m.x + cx * 0.8, m.y + cy * 0.8, m.z, r * dim, O2C); } else { ball(m.x, m.y, m.z, r * dim, "#a87838"); ball(m.x - cx * 1.3, m.y - cy * 1.3, m.z, r * 0.82 * dim, CO2C); ball(m.x + cx * 1.3, m.y + cy * 1.3, m.z, r * 0.82 * dim, CO2C); }
    }
    M.count = j; M.instanceMatrix.needsUpdate = true; if (M.instanceColor) M.instanceColor.needsUpdate = true;
  });
  const qt = useMemo(() => new THREE.Euler(tilt, 0, 0.12), []);
  return (
    <group ref={g}>
      <instancedMesh ref={hb} args={[geo.hb, undefined, NC * HB]} frustumCulled={false}><meshStandardMaterial vertexColors roughness={0.45} /></instancedMesh>
      <instancedMesh ref={mo} args={[mg, undefined, NM * 3]} frustumCulled={false}><meshStandardMaterial roughness={0.25} emissive="#ffffff" emissiveIntensity={0.08} /></instancedMesh>
      {Array.from({ length: NC }, (_, i) => <group key={i} ref={(e) => { cells.current[i] = e; }}><mesh geometry={geo.rbc} rotation={qt} scale={S} renderOrder={3}><meshPhysicalMaterial ref={(m) => { rm.current[i] = m; }} transparent opacity={0.42} roughness={0.2} clearcoat={1} side={THREE.DoubleSide} depthWrite={false} /></mesh></group>)}
      <group ref={up}><mesh geometry={geo.en} material={mats.en} renderOrder={1} /><mesh geometry={geo.bm} material={mats.bm} renderOrder={1} /><mesh geometry={geo.t1} material={mats.t1} renderOrder={1} /><mesh geometry={geo.surf} material={mats.surf} renderOrder={4} /></group>
      <mesh geometry={geo.low} material={mats.en} renderOrder={1} /><mesh geometry={geo.pl} material={mats.pl} renderOrder={5} />
    </group>
  );
}
