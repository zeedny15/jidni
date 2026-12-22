"use client";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useField } from "@/lib/geo/use-field";
import { rng } from "@/lib/geo/field";
import { useQuality } from "../stage";
import { phys } from "./mats";

/** Cakram bikonkaf eritrosit (rasio tebal menurut profil Evans–Fung). */
export function rbcGeometry(seg = 28) {
  const pts: THREE.Vector2[] = [], N = 14, h = (r: number) => 0.5 * Math.sqrt(Math.max(0, 1 - r * r)) * (0.207 + 2.003 * r * r - 1.123 * r ** 4);
  for (let i = 0; i <= N; i++) { const r = Math.sin((i / N) * Math.PI / 2); pts.push(new THREE.Vector2(Math.max(r, 1e-4), -h(r))); }
  for (let i = N - 1; i >= 0; i--) { const r = Math.sin((i / N) * Math.PI / 2); pts.push(new THREE.Vector2(Math.max(r, 1e-4), h(r))); }
  const g = new THREE.LatheGeometry(pts, seg); g.computeVertexNormals(); return g;
}
export const BLUE = new THREE.Color("#6a4a9c"), RED = new THREE.Color("#e02b33");
const FR = /* glsl */ `
float cut=step(vB,-.5),ox=smoothstep(.2,.75,max(vB,0.));float f=fbm(vP*7.);vec3 al=mix(vec3(.97,.77,.73),vec3(.88,.58,.58),f);
vec3 v=vor3(vP*4.2);al=mix(al*.86,al,smoothstep(0.,.05,v.y-v.x));
vec3 cp=mix(vec3(.55,.5,.82),vec3(.9,.36,.34),ox);col=mix(al,cp,vA*.85*(1.-cut));
if(cut>.5){float c2=fbm(vP*24.);col=mix(vec3(.9,.5,.54),vec3(.98,.78,.76),c2);vec2 q=vP.xy*17.;vec3 w=vor2(q);col=mix(col,vec3(.4,.24,.55),smoothstep(.2,.15,w.x)*step(.78,w.z));col=mix(col,vec3(.8,.16,.2),vA*.8);}
alpha=mix(1.,uCap,vA*(1.-cut))*smoothstep(2.42,1.95,length(vP.xy));H=fbm(vP*16.)*.35;rough=mix(.34,.2,vA);
`;
interface Mol { p: THREE.Vector3; v: THREE.Vector3; k: 0 | 1; s: number; t: number; q: THREE.Quaternion; path: number; u: number }
export interface AlveolusProps {
  /** 0..1: kecepatan relatif animasi */ speed?: number; playing?: boolean;
  /** aliran darah relatif, 1 = normal, 0 = tak ada perfusi */ perf?: number;
  /** ventilasi relatif, 1 = normal, 0 = tak ada ventilasi */ vent?: number;
  /** saturasi awal dan akhir kapiler */ s0?: number; s1?: number; molecules?: boolean; cellFocus?: string | null; step?: number;
  /** cairan alveolus 0..1 */ fluid?: number;
}
const O2C = new THREE.Color("#5fd4ff"), CO2C = new THREE.Color("#ffb14a");
export function Alveolus({ speed = 1, playing = true, perf = 1, vent = 1, s0 = 0.75, s1 = 0.98, molecules = true, step = 0, fluid = 0 }: AlveolusProps) {
  const q = useQuality(), low = q === "low", r = useField("alveolus", low ? 0.042 : 0.029), root = useRef<THREE.Group>(null);
  const mat = useMemo(() => phys("alveolus", { side: THREE.FrontSide, roughness: 0.32, clearcoat: 0.9, clearcoatRoughness: 0.18, transparent: true }, { uCap: { value: 0.62 }, uB: { value: 0 } }, { vhead: "attribute float aA,aB;varying float vA,vB;uniform float uB;", vert: "vA=aA;vB=aB;transformed*=1.+uB*.045;", fhead: "varying float vA,vB;uniform float uCap;", frag: FR, bump: 0.016 }), []);
  const back = useMemo(() => phys("alv-back", { side: THREE.BackSide, roughness: 0.5, transparent: true }, mat.u, { vhead: "attribute float aA,aB;varying float vA,vB;uniform float uB;", vert: "vA=aA;vB=aB;transformed*=1.+uB*.045;", fhead: "varying float vA,vB;", frag: "col=mix(vec3(.5,.42,.72),vec3(.86,.3,.3),smoothstep(.2,.75,max(vB,0.)));emi=col*.28;alpha=smoothstep(2.42,1.95,length(vP.xy));" }), [mat]);
  useEffect(() => () => { mat.dispose(); back.dispose(); }, [mat, back]);
  const NR = low ? 70 : 130, NM = low ? 90 : 190;
  const rbc = useRef<THREE.InstancedMesh>(null), o2 = useRef<THREE.InstancedMesh>(null), co2 = useRef<THREE.InstancedMesh>(null), water = useRef<THREE.Mesh>(null);
  const geos = useMemo(() => {
    const a = new THREE.SphereGeometry(1, 12, 10), merge = (l: [number, number, string?][]) => { const g = new THREE.BufferGeometry(), P: number[] = [], N: number[] = [], C: number[] = [], I: number[] = []; l.forEach(([x, s, c]) => { const o = P.length / 3, p = a.attributes.position, n = a.attributes.normal, col = new THREE.Color(c ?? "#fff"); for (let i = 0; i < p.count; i++) { P.push(p.getX(i) * s + x, p.getY(i) * s, p.getZ(i) * s); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(col.r, col.g, col.b); } for (const i of a.index!.array) I.push(i + o); }); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g; };
    return { rbc: rbcGeometry(low ? 16 : 26), o2: merge([[-0.55, 0.8], [0.55, 0.8]]), co2: merge([[-1.05, 0.66], [0, 0.8, "#8d6a3c"], [1.05, 0.66]]) };
  }, [low]);
  const sim = useMemo(() => {
    const R = rng(3), cells = Array.from({ length: NR }, (_, i) => ({ path: Math.floor(R() * 1000), u: (i + R()) / NR, w: 0.8 + R() * 0.4, r: R() * 6.28 }));
    const mol: Mol[] = Array.from({ length: NM }, (_, i) => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), k: i % 5 < 3 ? 0 : 1, s: 0, t: R(), q: new THREE.Quaternion().random(), path: 0, u: 0 }));
    mol.forEach((m) => { do m.p.set(R() * 2 - 1, R() * 2 - 1, R() * 1.1 - 0.85); while (m.p.length() > 0.8); });
    return { cells, mol, R, T: 0 };
  }, [NR, NM]);
  const cyc = 4.6;
  useFrame((_, dt0) => {
    if (!r) return;
    const dt = playing ? Math.min(dt0, 0.05) * speed : 0, S = sim, d = new THREE.Object3D(), c = new THREE.Color();
    S.T += dt;
    const ph = (S.T % cyc) / cyc, insp = ph < 0.42, B = vent * (insp ? Math.sin((ph / 0.42) * Math.PI / 2) : Math.cos(((ph - 0.42) / 0.58) * Math.PI / 2));
    mat.u.uB.value = B; const sc = 1 + B * 0.045;
    if (rbc.current) {
      S.cells.forEach((e, i) => {
        e.u += dt * 0.085 * perf * e.w; if (e.u > 1) { e.u -= 1; e.path = Math.floor(S.R() * 1000); }
        const P = r.paths[e.path % r.paths.length], n = P.length / 3 - 1, x = e.u * n, k = Math.min(n - 1, Math.floor(x)), f = x - k, a = k * 3;
        d.position.set(P[a] + (P[a + 3] - P[a]) * f, P[a + 1] + (P[a + 4] - P[a + 1]) * f, P[a + 2] + (P[a + 5] - P[a + 2]) * f).multiplyScalar(sc);
        const z = d.position.z; d.lookAt(d.position.x + P[a + 3] - P[a], d.position.y + P[a + 4] - P[a + 1], d.position.z + P[a + 5] - P[a + 2]); d.rotateX(Math.PI / 2 + 0.5 * Math.sin(e.r + e.u * 20)); d.rotateZ(e.r);
        d.scale.setScalar(z > 0.31 ? 0 : 0.052 * Math.min(1, Math.max(0, (2.35 - Math.hypot(d.position.x, d.position.y)) / 0.3))); d.updateMatrix(); rbc.current!.setMatrixAt(i, d.matrix);
        const ox = s0 + (s1 - s0) * Math.min(1, Math.max(0, (e.u - 0.22) / 0.4)); rbc.current!.setColorAt(i, c.lerpColors(BLUE, RED, Math.min(1, Math.max(0, (ox - 0.6) / 0.38))));
      });
      rbc.current.instanceMatrix.needsUpdate = true; if (rbc.current.instanceColor) rbc.current.instanceColor.needsUpdate = true;
    }
    let ia = 0, ib = 0;
    const show = molecules;
    for (const m of S.mol) {
      const M = m.k ? co2.current : o2.current; if (!M) continue;
      if (dt) {
        // 0 = di ruang alveolus, 1 = menembus membran/kapiler, 2 = masuk lewat duktus, 3 = keluar
        const j = 0.85 * Math.sqrt(dt);
        m.v.multiplyScalar(1 - 2.2 * dt); m.v.x += (S.R() - 0.5) * j; m.v.y += (S.R() - 0.5) * j; m.v.z += (S.R() - 0.5) * j;
        if (m.s === 0) {
          if (insp && m.k === 0 && m.p.y > 0.2) m.v.y -= 0.5 * dt * vent; if (!insp && m.p.y > 0.1) { m.v.y += (m.k ? 1.5 : 0.5) * dt * vent; m.v.x -= m.p.x * dt * 1.2; }
          m.p.addScaledVector(m.v, dt * 1.6);
          const l = m.p.length(), inDuct = m.p.y > 0.75 && Math.hypot(m.p.x, m.p.z - 0.15) < 0.36;
          if (m.p.z > 0.24) { m.p.z = 0.24; m.v.z *= -0.6; }
          if (inDuct) { if (m.p.y > 1.9) { m.s = 2; m.k = m.k; m.t = 0; } }
          else if (l > 0.86) {
            if (m.k === 0 && perf > 0.03 && vent > 0.03 && S.R() < 0.5 && m.p.z < 0.1) { m.s = 1; m.t = 0; } else { m.p.multiplyScalar(0.86 / l); m.v.addScaledVector(m.p, -1.4 * m.v.dot(m.p) / (l * l)); }
          }
        } else if (m.s === 1) {
          m.t += dt * 0.9; const l = m.p.length(); m.p.multiplyScalar((m.k ? l - dt * 0.12 : l + dt * 0.16) / l);
          if (m.t > 1) { if (m.k) { m.s = 0; m.v.copy(m.p).multiplyScalar(-0.5); } else { m.s = 2; m.t = 0; } }
        } else if (m.s === 2) {
          m.t += dt;
          if (m.k === 1) { if (perf > 0.03 && m.t > 0.4) { const a = S.R() * 6.28, z = -S.R() * 0.95, w = Math.sqrt(1 - z * z); m.p.set(Math.cos(a) * w, Math.sin(a) * w * 0.8 - 0.1, z).normalize().multiplyScalar(1.0); m.s = 1; m.t = 0; m.v.set(0, 0, 0); } }
          else if (insp && vent > 0.03 && m.t > 0.2) { m.p.set((S.R() - 0.5) * 0.4, 1.6 + S.R() * 0.5, 0.12 + (S.R() - 0.5) * 0.2); m.v.set(0, -1.3 * vent, 0); m.s = 0; }
        }
      }
      const hide = !show || (m.s === 2) || (step === 1 && m.k === 1) || (step === 5 && m.k === 0 && m.s === 1);
      m.q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0.3, 0.8, 0.52).normalize(), dt * 1.5));
      d.position.copy(m.p); d.quaternion.copy(m.q); d.scale.setScalar(hide ? 0 : 0.026 * (m.s === 1 ? 1.15 : 1)); d.updateMatrix(); M.setMatrixAt(m.k ? ib++ : ia++, d.matrix);
    }
    if (o2.current) { o2.current.count = ia; o2.current.instanceMatrix.needsUpdate = true; } if (co2.current) { co2.current.count = ib; co2.current.instanceMatrix.needsUpdate = true; }
    if (water.current) { water.current.visible = fluid > 0.02; }
  });
  const fluidGeo = useMemo(() => { const g = new THREE.SphereGeometry(0.93, 48, 32); const p = g.attributes.position, lv = -0.95 + 1.55 * fluid; for (let i = 0; i < p.count; i++) { if (p.getY(i) > lv) p.setY(i, lv); if (p.getZ(i) > 0.28) p.setZ(i, 0.28); } g.computeVertexNormals(); return g; }, [fluid]);
  const t2 = useMemo(() => { const g = new THREE.SphereGeometry(1, 40, 30); g.scale(1, 0.82, 1); return g; }, []);
  const t2m = useMemo(() => phys("t2", { roughness: 0.35, clearcoat: 0.6 }, {}, { vert: "transformed+=normal*(.06*step(.0,normal.y)*fract(sin(dot(floor(position*16.),vec3(12.9,78.2,37.7)))*43758.5));", frag: "vec3 v=vor3(vP*2.6);col=mix(vec3(.62,.55,.86),vec3(.46,.38,.74),fbm(vP*5.));col=mix(col,vec3(.98,.94,.82),smoothstep(.34,.22,v.x)*step(.35,v.z));H=fbm(vP*14.)*.6;", bump: 0.03 }), []);
  const mac = useMemo(() => phys("mac", { roughness: 0.4, clearcoat: 0.5 }, { uT: { value: 0 } }, { vhead: `uniform float uT;${"float hh(vec3 p){return sin(p.x*3.1+uT)*sin(p.y*2.7-uT*.8)*sin(p.z*3.4+uT*.6);}"}`, vert: "transformed+=normal*(.22*hh(position)+.12*hh(position*2.3+2.));", frag: "vec3 v=vor3(vP*4.);col=mix(vec3(.93,.83,.62),vec3(.8,.62,.42),fbm(vP*4.));col=mix(col,vec3(.13,.12,.14),smoothstep(.26,.2,v.x)*step(.72,v.z));H=fbm(vP*9.);", bump: 0.05 }), []);
  useFrame(({ clock }) => { mac.u.uT.value = clock.elapsedTime * 0.8; });
  if (!r) return null;
  return (
    <group ref={root}>
      <instancedMesh ref={rbc} args={[geos.rbc, undefined, NR]} frustumCulled={false}><meshPhysicalMaterial roughness={0.35} clearcoat={0.6} side={THREE.DoubleSide} /></instancedMesh>
      <instancedMesh ref={o2} args={[geos.o2, undefined, NM]} frustumCulled={false}><meshStandardMaterial color={O2C} emissive={O2C} emissiveIntensity={0.35} roughness={0.3} /></instancedMesh>
      <instancedMesh ref={co2} args={[geos.co2, undefined, NM]} frustumCulled={false}><meshStandardMaterial vertexColors color={CO2C} emissive={CO2C} emissiveIntensity={0.25} roughness={0.3} /></instancedMesh>
      {r.cells.map((c, i) => {
        const qn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...c.n));
        return c.k === "t1" ? <mesh key={i} position={c.p} quaternion={qn} scale={[0.17, 0.035, 0.12]}><sphereGeometry args={[1, 28, 18]} /><meshPhysicalMaterial color="#b06a8f" roughness={0.4} clearcoat={0.5} /></mesh>
          : c.k === "t2" ? <mesh key={i} geometry={t2} material={t2m} position={c.p} quaternion={qn} scale={0.115} />
          : <mesh key={i} position={c.p} quaternion={qn} scale={[0.15, 0.1, 0.15]} material={mac}><icosahedronGeometry args={[1, 24]} /></mesh>;
      })}
      <mesh geometry={r.geo} material={back} renderOrder={-1} /><mesh geometry={r.geo} material={mat} renderOrder={1} />
      <mesh ref={water} geometry={fluidGeo} renderOrder={2}><meshPhysicalMaterial color="#e8c98c" transparent opacity={0.5} roughness={0.08} clearcoat={1} /></mesh>
    </group>
  );
}
