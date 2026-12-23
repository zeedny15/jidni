// Bentuk luka ledakan di gedung. Rumus tepinya sama di JS dan GLSL, jadi rongga di belakang dinding pas dengan lubang yang dipotong shader.
import * as THREE from 'three';

export const N_LUKA = 24;
const { sin, abs, floor } = Math, segi3 = (x) => abs(x - floor(x) - .5) * 4 - 1;
/** Jari-jari tepi lubang pada sudut a (1 = rata-rata); s = benih 0..6.3. */
export const bentuk = (a, s) => 1 + .15 * sin(2 * a + s) + .10 * sin(3 * a + s * 2.3) + .09 * segi3(a * .795775 + s * .7) + .06 * segi3(a * 1.432394 + s * 1.9) + .035 * segi3(a * 2.705634 + s * 3.1);
/** Sumbu mendatar dan tegak bidang luka dengan arah hadap n. */
export function sumbu(n) { const t = new THREE.Vector3(); if (abs(n.y) > .7) t.set(1, 0, 0).addScaledVector(n, -n.x).normalize(); else t.set(n.z, 0, -n.x).normalize(); return { t, b: new THREE.Vector3().crossVectors(n, t) }; }

export const seragamLuka = () => ({ uLubang: { value: Array.from({ length: N_LUKA }, () => new THREE.Vector4()) }, uLubangB: { value: Array.from({ length: N_LUKA }, () => new THREE.Vector4(0, 0, 1, 0)) }, uLubangN: { value: 0 } });
/** Kemasan w: tanda minus = luka dangkal (tidak tembus), bulat = benih x 10, pecahan = panas. */
export const kemas = (l, panas) => (floor(l.s * 10) + 1 + Math.min(.98, Math.max(0, panas))) * (l.dangkal ? -1 : 1);
export const benih = () => floor(Math.random() * 62) / 10;

// luka(): x = jarak ke tepi lubang (1 = tepi), y = jelaga, z = panas, w = 1 bila dangkal. lkP = letak di bidang luka terdekat, lkS = benihnya.
export const GLSL_LUKA = `uniform vec4 uLubang[${N_LUKA}]; uniform vec4 uLubangB[${N_LUKA}]; uniform int uLubangN; vec2 lkP=vec2(1.,0.); float lkS=0.;
float segi3(float x){ return abs(fract(x)-.5)*4.-1.; }
float bentukLuka(float a,float s){ return 1.+.15*sin(2.*a+s)+.10*sin(3.*a+s*2.3)+.09*segi3(a*.795775+s*.7)+.06*segi3(a*1.432394+s*1.9)+.035*segi3(a*2.705634+s*3.1); }
vec4 luka(vec3 w){ vec4 o=vec4(9.,0.,0.,0.); for(int i=0;i<${N_LUKA};i++){ if(i>=uLubangN) break; vec4 L=uLubang[i]; vec3 d=w-L.xyz; float r=max(L.w,.05); if(dot(d,d)>r*r*22.) continue; vec4 B=uLubangB[i]; vec3 n=B.xyz; float dn=dot(d,n);
  vec3 t=abs(n.y)>.7?normalize(vec3(1.,0.,0.)-n*n.x):normalize(vec3(n.z,0.,-n.x)); vec2 p=vec2(dot(d,t),dot(d,cross(n,t)))/r; float k=abs(B.w),s=(floor(k)-1.)*.1; float j=max(length(p)/bentukLuka(atan(p.y,p.x+1e-5),s),dn<0.?-dn/1.3:dn/2.7);
  if(j<o.x){ o.x=j; o.w=B.w<0.?1.:0.; lkP=p; lkS=s; } if(abs(dn)<3.4){ float q=1.-smoothstep(.30,1.,length(vec2(p.x/(1.55+max(p.y,0.)*.20),p.y>0.?p.y/3.7:p.y/1.7))); o.y=max(o.y,q); o.z=max(o.z,fract(k)*(1.-smoothstep(1.,2.2,j))); } } return o; }`;
