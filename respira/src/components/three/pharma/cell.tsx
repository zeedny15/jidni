"use client";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { rng } from "@/lib/geo/field";
import { Tag } from "../rig";
import { molGeo } from "./mols";
import { AC12, Bilayer, Filaments, GPCR7, blobGeo, dnaGeo, ease, helixGeo, protMat, type V3 } from "./parts";
import type { Ent, Flow, Mech } from "@/data/mechanisms";

const SHAPE: Record<string, { l: [number, number, number, number][]; s?: number }> = {
  ga: { l: [[0, 0, 0, 0.3], [0.2, -0.14, 0.05, 0.24], [-0.16, -0.16, 0.06, 0.2]] }, gbg: { l: [[0, 0, 0, 0.27], [0.17, 0.1, 0, 0.2], [-0.2, 0.05, 0.02, 0.13]] },
  kat: { l: [[-0.2, 0, 0, 0.27], [0.2, 0, 0, 0.27], [0, -0.17, 0.05, 0.2]] }, pka: { l: [[0, 0, 0, 0.26], [0.22, 0.12, 0, 0.21], [-0.2, 0.14, 0.03, 0.21]] }, katpka: { l: [[0, 0, 0, 0.2], [0.13, -0.1, 0.03, 0.15]] },
  enz: { l: [[0, 0, 0, 0.3], [0.24, 0.1, 0.05, 0.22], [-0.22, -0.08, 0, 0.23], [0.02, -0.24, 0.04, 0.18]] }, pde: { l: [[-0.21, 0.02, 0, 0.29], [0.23, 0.04, 0, 0.29], [-0.16, -0.26, 0, 0.17], [0.18, -0.26, 0, 0.17]] },
  gr: { l: [[0, 0.1, 0, 0.27], [0.04, -0.22, 0.03, 0.2], [-0.2, -0.04, 0, 0.16]] }, hsp: { l: [[0, 0.2, 0, 0.23], [0, -0.13, 0, 0.27], [0.18, 0.02, 0, 0.17]] }, tf: { l: [[-0.13, 0, 0, 0.21], [0.15, 0.02, 0, 0.21]] }, hdac: { l: [[0, 0, 0, 0.26], [0.2, 0.12, 0, 0.16]] },
  chan: { l: [[-0.17, 0.12, 0, 0.17], [0.17, 0.12, 0, 0.17], [-0.17, -0.18, 0, 0.18], [0.17, -0.18, 0, 0.18], [0, -0.3, -0.15, 0.17]] }, small: { l: [[0, 0, 0, 0.17], [0.11, 0.06, 0, 0.11]] },
};
const geoCache = new Map<string, THREE.BufferGeometry>();
const get = (k: string, f: () => THREE.BufferGeometry) => { let g = geoCache.get(k); if (!g) { g = f(); geoCache.set(k, g); } return g; };
/** nilai terakhir yang berlaku sampai langkah s */
const upto = <T,>(m: Record<number, T>, s: number): T | undefined => { let r: T | undefined; for (const k of Object.keys(m).map(Number).sort((a, b) => a - b)) if (k <= s) r = m[k]; return r; };

function Entity({ e, step, labels, playing, drug }: { e: Ent; step: number; labels: boolean; playing: boolean; drug: string }) {
  const g = useRef<THREE.Group>(null), k = useRef(0), first = useRef(true), on = !!e.on?.includes(step), target = upto(e.at, step) ?? null, last = useRef<V3>(target ?? Object.values(e.at).find((v): v is V3 => !!v)!);
  const mol = e.mol === "$" ? drug : e.mol;
  const mat = useMemo(() => (mol ? new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 0.6, emissive: "#ffffff", emissiveIntensity: 0.05 }) : protMat(e.color ?? "#8aa", e.kind === "gpcr" || e.kind === "ac" ? 11 : 7)), [mol, e.color, e.kind]);
  useEffect(() => () => mat.dispose(), [mat]);
  const geo = mol ? molGeo(mol) : e.kind === "gpcr" ? get("gpcr", () => helixGeo(GPCR7)) : e.kind === "ac" ? get("ac", () => helixGeo(AC12)) : get(`b${e.shape}`, () => blobGeo(SHAPE[e.shape ?? "enz"].l, (e.shape ?? "").length + 1));
  useFrame(({ clock }, dt) => {
    const G = g.current; if (!G) return; if (target) last.current = target; const p = last.current, a = first.current ? 1 : ease(dt, 2.6), t = clock.elapsedTime * (playing ? 1 : 0), w = e.kind === "gpcr" || e.kind === "ac" ? 0.006 : 0.03;
    G.position.x += (p[0] + Math.sin(t * 1.3 + p[1] * 4) * w - G.position.x) * a; G.position.y += (p[1] + Math.sin(t * 1.7 + p[0] * 5) * w - G.position.y) * a; G.position.z += (p[2] - G.position.z) * a;
    const s = target ? (e.r ?? 1) : 0.0001; G.scale.setScalar(first.current ? s : G.scale.x + (s - G.scale.x) * ease(dt, 4)); G.visible = G.scale.x > 0.01;
    k.current += ((on ? 1 : 0) - k.current) * ease(dt, 4); const pulse = k.current * (0.32 + 0.16 * Math.sin(clock.elapsedTime * 3.2));
    if ("u" in mat) (mat as ReturnType<typeof protMat>).u.uGlow.value = pulse; else (mat as THREE.MeshPhysicalMaterial).emissiveIntensity = 0.05 + pulse * 0.4;
    if (e.spin) G.rotation.y = Math.sin(t * 0.5 + p[0]) * 0.4; if (e.kind === "gpcr" && G.children[0]) G.children[0].rotation.z += ((on ? 0.08 : 0) - G.children[0].rotation.z) * ease(dt, 3); first.current = false;
  });
  return <group ref={g} rotation={e.rot}><mesh geometry={geo} material={mat} />{e.kind === "ac" && <mesh geometry={get("bkat", () => blobGeo(SHAPE.kat.l, 4))} material={mat} position={[0, -0.72, 0]} scale={1.25} />}{e.t && target && <Tag at={e.tag ?? [0.3, 0.3, 0.2]} side={e.side} on={on || labels}>{e.t}</Tag>}</group>;
}
const N = 420;
function Flows({ flows, step, playing, speed, drug }: { flows: Flow[]; step: number; playing: boolean; speed: number; drug: string }) {
  const m = useRef<THREE.InstancedMesh>(null), mm = useRef<Record<number, THREE.InstancedMesh | null>>({}), t = useRef(0), lev = useRef<number[]>([]), ball = useMemo(() => new THREE.SphereGeometry(1, 12, 9), []), mat = useMemo(() => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 0.6 }), []);
  const seed = useMemo(() => { const R = rng(9); return Array.from({ length: 128 }, () => [R(), R(), R(), R()]); }, []);
  useFrame((_, dt) => {
    if (playing) t.current += Math.min(dt, 0.05) * speed; const o = new THREE.Object3D(), c = new THREE.Color(); let n = 0;
    flows.forEach((f, fi) => {
      const L = (lev.current[fi] = (lev.current[fi] ?? 0) + ((f.on.includes(step) ? 1 : 0) - (lev.current[fi] ?? 0)) * ease(dt, 3)), M = f.mol ? mm.current[fi] : m.current; if (!M) return; let j = f.mol ? 0 : n;
      if (L > 0.01) for (let i = 0; i < f.n; i++) {
        const s = seed[(i * 7 + fi * 13) % 128], u = (t.current / (f.dur ?? 2.6) + s[0]) % 1, sp = f.spread ?? 0.14; let x: number, y: number, z: number, k = 1;
        if (f.cloud) { const T = t.current; x = f.to[0] + (s[1] - 0.5) * 2 * f.cloud[0] + 0.12 * Math.sin(T * (0.6 + s[2]) + s[0] * 9); y = f.to[1] + (s[2] - 0.5) * 2 * f.cloud[1] + 0.12 * Math.sin(T * (0.7 + s[1]) + s[3] * 9); z = f.to[2] + (s[3] - 0.5) * 2 * f.cloud[2]; if (f.from) { const q = Math.min(1, u * 2.2); x = f.from[0] + (x - f.from[0]) * q; y = f.from[1] + (y - f.from[1]) * q; z = f.from[2] + (z - f.from[2]) * q; k = Math.min(1, u * 8, (1 - u) * 5); } }
        else { const A = f.from ?? f.to, B = f.to, V = f.via ?? [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2 + 0.25, (A[2] + B[2]) / 2], a = (1 - u) * (1 - u), b = 2 * u * (1 - u), d = u * u, w = sp * (1 - 0.7 * Math.abs(2 * u - 1)); x = A[0] * a + V[0] * b + B[0] * d + (s[1] - 0.5) * 2 * w; y = A[1] * a + V[1] * b + B[1] * d + (s[2] - 0.5) * 2 * w; z = A[2] * a + V[2] * b + B[2] * d + (s[3] - 0.5) * 2 * w; k = Math.min(1, u * 7, (1 - u) * 7); if (f.bounce && u > 0.5) { y += (u - 0.5) * 2.4; x += (s[1] - 0.5) * (u - 0.5) * 4; } }
        if (!f.mol && j >= N) break; o.position.set(x, y, z); o.rotation.set(s[0] * 6 + t.current * 0.8, s[1] * 6, s[2] * 6 + t.current * 0.5); o.scale.setScalar(Math.max(0.0001, f.r * k * L)); o.updateMatrix(); M.setMatrixAt(j, o.matrix); if (!f.mol) M.setColorAt(j, c.set(f.color ?? "#fff")); j++;
      }
      if (f.mol) { M.count = j; M.instanceMatrix.needsUpdate = true; } else n = j;
    });
    if (m.current) { m.current.count = n; m.current.instanceMatrix.needsUpdate = true; if (m.current.instanceColor) m.current.instanceColor.needsUpdate = true; }
  });
  return <><instancedMesh ref={m} args={[ball, undefined, N]} frustumCulled={false}><meshPhysicalMaterial roughness={0.25} clearcoat={0.7} emissive="#ffffff" emissiveIntensity={0.07} /></instancedMesh>{flows.map((f, i) => f.mol && <instancedMesh key={`${i}${f.mol === "$" ? drug : f.mol}`} ref={(q) => { mm.current[i] = q; }} args={[molGeo(f.mol === "$" ? drug : f.mol), mat, f.n]} frustumCulled={false} />)}</>;
}
function Reticulum() {
  const g = useMemo(() => blobGeo([[-0.75, 0, 0, 0.32], [-0.3, 0.1, 0.05, 0.36], [0.2, 0.02, 0, 0.4], [0.7, 0.08, 0.05, 0.33], [1.05, -0.05, 0, 0.24], [-0.05, -0.28, 0.02, 0.28], [0.5, -0.27, 0, 0.27]], 3, 5), []), mat = useMemo(() => protMat("#f0b35c", 3, 0.42), []);
  return <mesh geometry={g} material={mat} scale={[1.15, 0.85, 0.8]} renderOrder={4} />;
}
function Nucleus({ at }: { at: V3 }) {
  const mat = useMemo(() => protMat("#7d74c9", 2.4, 0.24), []), rim = useMemo(() => protMat("#a59be8", 5, 0.9), []), dna = useMemo(() => dnaGeo(2.5, 3.4, 0.17), []), pores = useMemo(() => { const R = rng(3), o: [V3, V3][] = []; for (let i = 0; i < 26; i++) { const a = R() * 6.28, b = Math.acos(2 * R() - 1); if (Math.sin(b) * Math.sin(a) > 0.72) continue; o.push([[Math.sin(b) * Math.cos(a) * 1.56, Math.cos(b) * 1.18, Math.sin(b) * Math.sin(a) * 1.1], [0, 0, 0]]); } return o; }, []), d = useRef<THREE.Group>(null);
  useFrame((_, dt) => { if (d.current) d.current.rotation.x += dt * 0.15; });
  return <group position={at}><mesh material={mat} scale={[1.55, 1.18, 1.1]} renderOrder={6}><icosahedronGeometry args={[1, 24]} /></mesh>{pores.map(([p], i) => <mesh key={i} position={p} material={rim} ref={(m) => { m?.lookAt(at[0] * 2, at[1] * 2, at[2] * 2); }}><torusGeometry args={[0.08, 0.032, 8, 18]} /></mesh>)}<group ref={d}><mesh geometry={dna}><meshPhysicalMaterial vertexColors roughness={0.4} clearcoat={0.4} /></mesh></group></group>;
}
export function CellScene({ mech, step, drug, playing, speed, labels }: { mech: Mech; step: number; drug: string; playing: boolean; speed: number; labels: boolean }) {
  return <group><Bilayer gaps={mech.gaps} />{mech.ents.map((e) => <Entity key={e.id} e={e} step={step} labels={labels} playing={playing} drug={drug} />)}<Flows flows={mech.flows} step={step} playing={playing} speed={speed} drug={drug} />
    {mech.sr && <group position={mech.sr}><Reticulum /><Tag at={[1.05, 0.12, 0.3]} on={labels || !!mech.srOn?.includes(step)}>Retikulum sarkoplasma</Tag></group>}{mech.fil && <Filaments con={upto(mech.fil.con, step) ?? 0} at={mech.fil.at} />}{mech.nuc && <Nucleus at={mech.nuc} />}</group>;
}
