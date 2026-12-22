"use client";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useQuality } from "../stage";
import { phys, type Mat, type U } from "./mats";

export type AirwayKind = "bronkus" | "bronkiolus";
interface Layer { id: string; a: number; b: number; t: number; rough: number }
/** Lapisan dinding dari lumen (0) ke luar (1). */
export const LAYERS: Record<AirwayKind, Layer[]> = {
  bronkus: [{ id: "epitel", a: 0, b: 0.13, t: 0, rough: 0.35 }, { id: "lamina", a: 0.13, b: 0.24, t: 1, rough: 0.6 }, { id: "otot", a: 0.24, b: 0.38, t: 2, rough: 0.5 }, { id: "submukosa", a: 0.38, b: 0.6, t: 3, rough: 0.6 }, { id: "rawan", a: 0.6, b: 0.83, t: 4, rough: 0.35 }, { id: "adventisia", a: 0.83, b: 1, t: 5, rough: 0.7 }],
  bronkiolus: [{ id: "epitel", a: 0, b: 0.2, t: 0, rough: 0.35 }, { id: "lamina", a: 0.2, b: 0.32, t: 1, rough: 0.6 }, { id: "otot", a: 0.32, b: 0.66, t: 2, rough: 0.5 }, { id: "adventisia", a: 0.66, b: 1, t: 5, rough: 0.7 }],
};
const VHEAD = /* glsl */ `
attribute vec3 aQ; attribute float aF; varying vec3 vQ; varying float vF;
uniform float uCon,uInf,uR0,uRo,uFold,uN,uTime,uMuc,uPeel;
float rl0(){return uR0*(1.-.62*uCon)-uInf*.09;}
float fold(float t,float z){float a=uFold*(.45+1.5*uCon+.5*uInf);return a*(.55*sin(t*uN+.5*sin(z*2.3))+.3*sin(t*(uN*2.-1.)+1.3+z*1.1)+.18*sin(t*(uN-3.)+4.+z*.7));}
float rad(float t,float s,float z){float rl=rl0(),ro=uRo*(1.-.05*uCon);float r=mix(rl,ro,max(s,0.));float k=1.-smoothstep(0.,.5,s);r+=rl*fold(t,z)*k;if(s<0.){float n=.55+.45*sin(t*2.+z*2.1+1.)*sin(z*1.3+t)+.25*sin(t*5.-z*3.);r=rl*(1.+fold(t,z))*(1.-clamp(uMuc*n*1.15,.0,.985)*(-s));}return max(r,.012);}
vec3 pos(vec3 q){float r=rad(q.x,q.y,q.z);return vec3(cos(q.x)*r,sin(q.x)*r,q.z);}
`;
const VN = /* glsl */ `vQ=aQ;vF=aF;vec3 p0=pos(aQ);
if(aF<.5){float e=.012;vec3 a=pos(aQ+vec3(e,0,0))-p0,b=pos(aQ+vec3(0,0,e))-p0;objectNormal=normalize(cross(a,b));if(aQ.y<.02)objectNormal=-objectNormal;}
else if(aF<1.5)objectNormal=vec3(0,0,1);else{float sg=aF<2.5?1.:-1.;objectNormal=sg*vec3(sin(aQ.x),-cos(aQ.x),0.);}`;
const FRAG = /* glsl */ `
float th=vQ.x,s=vQ.y,z=vQ.z,cut=step(.5,vF);float d=clamp((s-uA)/(uB2-uA),0.,1.);
float rr=length(vP.xy);float a=vF<1.5?th*mix(uR0,uRo,uA):z*1.1;float cells=13.;
vec3 nuc=vec3(.33,.2,.5);
if(uT<.5){
  if(cut>.5){float x=a*cells;float ci=floor(x),cf=fract(x);float gob=step(.82,h21(vec2(ci,3.)))*uGob;gob=max(gob,step(1.-uInf*.35,h21(vec2(ci,9.))));
    col=mix(vec3(.93,.66,.66),vec3(.86,.52,.58),d);col*=.9+.14*fbm(vec3(a*22.,d*8.,1.));
    float row=mix(.42,.74,step(.5,h21(vec2(ci,7.))));vec2 e=vec2((cf-.5)*1.15,(d-row)*4.6);float n=smoothstep(.42,.3,length(e));
    col=mix(col,vec3(.96,.93,.98),gob*smoothstep(.55,.35,abs(d-.3)*1.7));col=mix(col,nuc,n*(1.-gob*.0));
    col=mix(col,vec3(.62,.3,.4),smoothstep(.42,.5,abs(cf-.5))*.5);
    float ci2=step(.5,fract(a*120.));col=mix(col,vec3(1.,.9,.86)*(.75+.25*ci2),smoothstep(.1,.05,d)*uCil*(1.-gob));col=mix(col,vec3(.55,.2,.35),smoothstep(.03,.0,abs(d-.12))*.6*uCil);
    H=n*.4;}
  else{vec2 g=vec2(th*uR0*9.,z*9.);vec3 v=vor2(g);float gob=step(.8,v.z)*uGob;float w=.5+.5*sin(z*16.+th*3.-uTime*5.);
    float c=fbm(vec3(g*7.,uTime*.4));col=mix(vec3(.93,.6,.58),vec3(1.,.78,.72),c);col*=mix(.9,1.08,w*uCil);col=mix(col,vec3(.97,.9,.72),gob*smoothstep(.42,.2,v.x));col*=mix(.86,1.,smoothstep(.0,.08,v.y-v.x));
    H=c*1.1*uCil+gob*smoothstep(.4,.1,v.x)*1.2+smoothstep(0.,.1,v.y-v.x)*.4;rough=.28;}
  col=mix(col,vec3(.85,.25,.25),uInf*.28);
}else if(uT<1.5){float f=fbm(vec3(a*9.,d*20.+sin(a*14.),z*8.));col=mix(vec3(.96,.8,.8),vec3(.86,.55,.6),f);vec3 v=vor2(vec2(a*10.,d*3.+z*10.*(1.-cut)));col=mix(col,vec3(.75,.12,.15),smoothstep(.16,.12,v.x)*step(.62,v.z));
  vec3 w=vor2(vec2(a*34.,d*9.+z*30.*(1.-cut)));float cell=smoothstep(.3,.22,w.x)*step(1.-uInf*.85-.08,w.z);col=mix(col,mix(nuc,vec3(.75,.25,.4),step(.5,fract(w.z*37.))),cell);col=mix(col,vec3(.62,.35,.6),uInf*.0);H=f*.6+cell*.6;
  if(cut>.5)col=mix(col,vec3(.95,.55,.72),smoothstep(.12+uInf*.16,.0,d));
}else if(uT<2.5){float b=cut>.5?sin(d*22.+fbm(vec3(a*5.,d*3.,z*5.))*7.):sin(z*34.+th*5.+fbm(vec3(th*3.,z*4.,1.))*4.);col=mix(vec3(.62,.24,.27),vec3(.86,.42,.42),.5+.5*b);col*=.85+.3*fbm(vec3(a*8.,z*8.,d*5.));
  vec2 q=cut>.5?vec2(a*8.,d*7.):vec2(th*uRo*4.,z*24.);vec3 v=vor2(q);float n=smoothstep(.2,.13,length((fract(q)-.5)*vec2(.45,1.4)))*step(.45,h21(floor(q)+5.));col=mix(col,nuc,n*.85);H=b*.5;emi=vec3(.9,.18,.12)*uGlow*(.25+.2*b);
}else if(uT<3.5){float f=fbm(vec3(a*7.,d*9.,z*7.));col=mix(vec3(.97,.86,.8),vec3(.9,.68,.66),f);vec2 q=vec2(a*3.1,d*1.7+z*3.*(1.-cut));vec3 v=vor2(q);float gl=smoothstep(.0,.05,.47-v.x)*step(.45-uInf*.3,v.z);vec3 ac=vor2(q*5.2);float lum=smoothstep(.2,.14,ac.x),wall=smoothstep(.02,.12,ac.y-ac.x);
  vec3 gc=mix(vec3(.82,.72,.9),vec3(.62,.48,.78),smoothstep(.25,.5,ac.x));gc=mix(vec3(.96,.9,.95),gc,wall);gc=mix(gc,vec3(.98),lum*.8);col=mix(col,gc,gl);H=f*.4+gl*(wall*.6-lum*.5);
}else if(uT<4.5){float pl=fbm(vec3(cos(th)*1.5,sin(th)*1.5,z*1.1+4.));float m=smoothstep(.40,.43,pl+.05*(1.-abs(d-.5)*2.));if(vF<.5&&d>.5&&m<.5)discard;
  vec2 q=cut>.5?vec2(a*11.,d*5.):vec2(th*uRo*10.,z*10.);vec3 v=vor2(q);float lac=smoothstep(.3,.24,v.x),n=smoothstep(.13,.08,v.x);vec3 cc=mix(vec3(.74,.83,.92),vec3(.62,.72,.88),fbm(vec3(q*.6,1.)));cc=mix(cc,vec3(.93,.96,1.),lac*.75);cc=mix(cc,nuc,n);float edge=smoothstep(.5,.4,abs(d-.5));cc=mix(vec3(.86,.55,.62),cc,edge);
  float f=fbm(vec3(a*7.,d*9.,z*7.));vec3 ct=mix(vec3(.96,.85,.78),vec3(.88,.68,.62),f);col=mix(ct,cc,m);H=mix(f*.4,-lac*.4,m);rough=mix(.6,.3,m);
}else{float f=fbm(vec3(a*8.+sin(d*9.),d*14.,z*8.));col=mix(vec3(.96,.82,.72),vec3(.85,.6,.55),f);vec2 q=vec2(a*9.,d*4.+z*9.*(1.-cut));vec3 v=vor2(q);float fat=smoothstep(0.,.1,v.y-v.x)*smoothstep(.45,.6,fbm(vec3(a*1.6,d*1.2,z*1.5+9.)));col=mix(col,vec3(1.,.95,.8),fat*.8);float ve=smoothstep(.3,.24,v.x)*step(v.z,.12);col=mix(col,vec3(.72,.1,.14),ve);H=f*.5+fat*.5;}
`;
const DIS = (n: number, a: number, b: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
/** Permukaan satu lapisan: dinding luar (dan dalam), muka depan, serta dua bidang irisan. */
function layerGeo(sa: number, sb: number, inner: boolean, z0: number, L: number, wedge: [number, number], q: number) {
  const Q: number[] = [], F: number[] = [], I: number[] = [];
  const sheet = (us: number[], vs: number[], f: (u: number, v: number) => [number, number, number], face: number) => { const o = Q.length / 3; for (const v of vs) for (const u of us) { Q.push(...f(u, v)); F.push(face); } const w = us.length; for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < w - 1; i++) { const a = o + j * w + i; I.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); } };
  const T = DIS(Math.round(220 * q), wedge[0], wedge[1]), Z = DIS(Math.round(46 * q), z0 - L, z0), S = DIS(sb - sa > 0.2 ? 8 : 5, sa, sb);
  sheet(T, Z, (t, z) => [t, sb, z], 0);
  if (inner) sheet(T, Z, (t, z) => [t, sa, z], 0);
  sheet(T, S, (t, s) => [t, s, z0], 1);
  sheet(Z, S, (z, s) => [wedge[0], s, z], 2); sheet(Z, S, (z, s) => [wedge[1], s, z], 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(Q.length), 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(new Float32Array(Q.length), 3));
  g.setAttribute("aQ", new THREE.Float32BufferAttribute(Q, 3)); g.setAttribute("aF", new THREE.Float32BufferAttribute(F, 1)); g.setIndex(I);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, z0 - L / 2), L + 1.5);
  return g;
}
export interface AirwayProps { kind?: AirwayKind; /** penyempitan otot 0..1 */ con?: number | (() => number); /** mukus 0..1 */ mucus?: number; /** peradangan 0..1 */ inflam?: number; peel?: number; glow?: number; length?: number; open?: boolean; hide?: string[]; focus?: string | null }
/** Potongan saluran napas dengan lapisan histologis, dibentuk ulang di GPU menurut tonus otot, mukus, dan edema. */
export function Airway({ kind = "bronkus", con = 0, mucus = 0, inflam = 0, peel = 0.6, glow = 0, length = 3, open = true, focus = null }: AirwayProps) {
  const q = useQuality(), qq = q === "low" ? 0.55 : 1, L = LAYERS[kind], br = kind === "bronkus";
  const parts = useMemo(() => {
    const shared: U = { uCon: { value: 0 }, uInf: { value: 0 }, uMuc: { value: 0 }, uPeel: { value: 0 }, uTime: { value: 0 }, uGlow: { value: 0 }, uR0: { value: br ? 0.92 : 0.86 }, uRo: { value: 1.6 }, uFold: { value: br ? 0.045 : 0.075 }, uN: { value: br ? 12 : 9 }, uGob: { value: br ? 1 : 0.15 }, uCil: { value: br ? 1 : 0.6 } };
    const wedge: [number, number] = open ? [Math.PI * 0.5, Math.PI * 2.02] : [0, Math.PI * 2], step = 0.26 * peel;
    const list = L.map((l, i) => ({
      id: l.id, geo: layerGeo(l.a, l.b, i === 0, (L.length - 1 - i) * step, length + (L.length - 1 - i) * step, wedge, qq),
      mat: phys(`airway`, { roughness: l.rough, clearcoat: l.t === 0 ? 0.8 : 0.15, clearcoatRoughness: 0.25, side: THREE.DoubleSide }, { ...shared, uA: { value: l.a }, uB2: { value: l.b }, uT: { value: l.t } }, { vhead: VHEAD, vnormal: VN, vert: "transformed=p0;", fhead: "varying vec3 vQ;varying float vF;uniform float uA,uB2,uT,uCon,uInf,uGob,uCil,uTime,uGlow,uR0,uRo;", frag: FRAG, bump: 0.012 }),
    }));
    const muc = { geo: layerGeo(-1, 0, true, (L.length - 1) * step - 0.02, length + (L.length - 1) * step - 0.1, wedge, qq), mat: phys("mucus", { color: "#dfe08e", roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, opacity: 0.82, side: THREE.DoubleSide }, shared, { vhead: VHEAD, vnormal: VN, vert: "transformed=p0;", frag: "float n=fbm(vP*4.);col=mix(vec3(.93,.93,.72),vec3(.78,.8,.45),n);H=n*1.2;", bump: 0.02 }) };
    return { list, muc, shared };
  }, [L, br, open, peel, length, qq]);
  useEffect(() => () => { parts.list.forEach((l) => { l.geo.dispose(); l.mat.dispose(); }); parts.muc.geo.dispose(); parts.muc.mat.dispose(); }, [parts]);
  const mm = useRef<THREE.Mesh>(null);
  useFrame(({ clock }, dt) => {
    const u = parts.shared as Record<string, { value: number }>, a = 1 - Math.exp(-Math.min(dt, 0.1) * 5), c = typeof con === "function" ? con() : con;
    u.uCon.value += (c - u.uCon.value) * (typeof con === "function" ? 1 : a); u.uInf.value += (inflam - u.uInf.value) * a; u.uMuc.value += (mucus - u.uMuc.value) * a; u.uGlow.value += (glow - u.uGlow.value) * a; u.uTime.value = clock.elapsedTime;
    if (mm.current) mm.current.visible = u.uMuc.value > 0.02;
    parts.list.forEach((l) => { const t = !focus || focus === l.id ? 1 : 0.28; const m = l.mat; m.opacity += (t - m.opacity) * a; const tr = m.opacity < 0.985; if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } });
  });
  return <group>{parts.list.map((l) => <mesh key={l.id} geometry={l.geo} material={l.mat as Mat} frustumCulled={false} />)}<mesh ref={mm} geometry={parts.muc.geo} material={parts.muc.mat} renderOrder={2} frustumCulled={false} /></group>;
}
