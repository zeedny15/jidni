"use client";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useField } from "@/lib/geo/use-field";
import { useQuality } from "../stage";
import { phys } from "./mats";

const FR = /* glsl */ `
float br=vA;float cut=vB;vec3 v=vor3(vP*13.);float net=smoothstep(.2,.06,v.y-v.x)*(1.-br);
float ox=clamp(.5+vP.x*.42+vP.y*-.12,0.,1.);vec3 bl=mix(vec3(.34,.42,.78),vec3(.86,.18,.2),smoothstep(.25,.75,ox));
vec3 al=mix(vec3(.95,.74,.70),vec3(.9,.62,.6),fbm(vP*6.));vec3 wall=mix(al,vec3(.86,.5,.46),br);
float mus=br*smoothstep(.35,.75,.5+.5*sin(vP.y*52.+vP.x*22.+fbm(vP*4.)*4.));wall=mix(wall,vec3(.72,.28,.3),mus*.75);
col=mix(wall,bl,net*(1.-cut)*.92);col=mix(col,mix(vec3(.93,.5,.52),bl,.35),cut*.75);H=net*.8+mus*.6+fbm(vP*20.)*.2;rough=mix(.42,.3,net);
`;
/** Satu asinus paru yang dibelah: dari bronkiolus terminalis sampai sakus alveolaris. */
export function Acinus({ breath, spin = 0 }: { breath?: (t: number) => number; spin?: number }) {
  const q = useQuality(), r = useField("asinus", q === "low" ? 0.03 : 0.021), ref = useRef<THREE.Group>(null);
  const mat = useMemo(() => phys("acinus", { side: THREE.DoubleSide, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3 }, { uB: { value: 0 } }, { vhead: "attribute float aA,aB;varying float vA,vB;uniform float uB;", vert: "vA=aA;vB=aB;transformed*=1.+uB*.07*(1.-aA*.7);", fhead: "varying float vA,vB;", frag: FR, bump: 0.006 }), []);
  const tubes = useMemo(() => r?.tubes.map((t) => ({ k: t.kind, g: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(t.pts.map((p) => new THREE.Vector3(...p))), 48, t.r, 14) })) ?? [], [r]);
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame(({ clock }, dt) => { mat.u.uB.value = breath ? breath(clock.elapsedTime) : 0; if (ref.current && spin) ref.current.rotation.y += dt * spin; });
  if (!r) return null;
  return <group ref={ref}><mesh geometry={r.geo} material={mat} />{tubes.map((t, i) => <mesh key={i} geometry={t.g}><meshPhysicalMaterial color={t.k === "a" ? "#4668c8" : "#cc3a40"} roughness={0.32} clearcoat={0.8} clearcoatRoughness={0.2} /></mesh>)}</group>;
}
