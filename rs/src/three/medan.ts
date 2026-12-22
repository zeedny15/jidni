import type { Vector3 } from 'three';

/**
 * Satu medan gerak untuk seluruh dada (desimeter, pusat y = 0,5 m).
 * Iga, paru, diafragma, jantung, dan saluran napas memakai medan yang sama,
 * jadi saat bernapas organ bergerak bersama dan tidak saling menembus.
 * Versi GLSL dan versi JS di bawah harus sama persis (JS dipakai untuk label dan partikel).
 */
export const JENIS = { dinding: 0, diafragma: 1, paru: 2, saluran: 3, tengah: 4, tetap: 5 } as const;
export const HILUS_KA = [-0.36, 0.22, -0.12], HILUS_KI = [0.4, 0.2, -0.12];

export const GLSL_MEDAN = /* glsl */ `
uniform vec4 uNapas;  // x inspirasi, y hiperinflasi, z geser mediastinum, w udara terjebak di paru kanan
uniform vec4 uKolaps; // x kolaps kanan, y kolaps kiri, z tekanan cairan kanan, w tekanan cairan kiri
vec3 medanDada(vec3 p, float jenis){
  if(jenis > 4.5) return p;
  float ki = smoothstep(-.12,.12,p.x);
  if(jenis > 1.5 && jenis < 3.5){
    vec3 h = mix(vec3(${HILUS_KA.join(',')}), vec3(${HILUS_KI.join(',')}), ki);
    float kol = mix(uKolaps.x,uKolaps.y,ki), cai = mix(uKolaps.z,uKolaps.w,ki);
    float w = jenis < 2.5 ? 1. : smoothstep(.22,.6,abs(p.x));
    float k = 1. - w*(.58*kol + .5*cai*(1.-smoothstep(-.5,1.1,p.y)));
    p = h + (p-h)*k; p.y += w*cai*.3*(1.-smoothstep(-.3,.9,p.y));
  }
  float s = mix(max(uNapas.x, uNapas.w*1.3), uNapas.x, ki) + uNapas.y*1.5;
  float bawah = (1.-smoothstep(-.6,.7,p.y));
  float rr = length(vec2(p.x/1.3,(p.z+.05)/.95));
  float tgh = 1. - smoothstep(.5,1.,rr);
  float sisi = smoothstep(.1,.95,abs(p.x)), dpn = smoothstep(-.75,.75,p.z);
  float iga = (1.-smoothstep(.2,1.35,p.y))*smoothstep(-2.1,-.7,p.y);
  vec3 q = p;
  q.y -= s*.27*bawah*(.12+.88*tgh)*(jenis < .5 ? 0. : 1.);
  q.x += s*.052*sign(p.x)*sisi*iga;
  q.z += s*.075*dpn*iga;
  q.y += s*.05*dpn*(1.-tgh)*iga;
  if(jenis > 1.5) q.x += uNapas.z*.42*exp(-p.x*p.x*1.4)*(1.-smoothstep(.7,1.75,p.y))*smoothstep(-1.2,-.3,p.y);
  return q;
}`;

export interface UniformMedan { uNapas: { value: { x: number; y: number; z: number; w: number } }; uKolaps: { value: { x: number; y: number; z: number; w: number } } }
const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function medanDada(v: Vector3, jenis: number, u: UniformMedan): Vector3 {
  if (jenis > 4.5) return v;
  const N = u.uNapas.value, K = u.uKolaps.value; let { x, y, z } = v;
  const ki = ss(-0.12, 0.12, x);
  if (jenis > 1.5 && jenis < 3.5) {
    const hx = HILUS_KA[0] + (HILUS_KI[0] - HILUS_KA[0]) * ki, hy = HILUS_KA[1] + (HILUS_KI[1] - HILUS_KA[1]) * ki, hz = HILUS_KA[2] + (HILUS_KI[2] - HILUS_KA[2]) * ki;
    const kol = K.x + (K.y - K.x) * ki, cai = K.z + (K.w - K.z) * ki, w = jenis < 2.5 ? 1 : ss(0.22, 0.6, Math.abs(x));
    const k = 1 - w * (0.58 * kol + 0.5 * cai * ss(1.1, -0.5, y));
    x = hx + (x - hx) * k; y = hy + (y - hy) * k; z = hz + (z - hz) * k; y += w * cai * 0.3 * ss(0.9, -0.3, y);
  }
  const s = Math.max(N.x, N.w * 1.3) * (1 - ki) + N.x * ki + N.y * 1.5, bawah = ss(0.7, -0.6, y), rr = Math.hypot(x / 1.3, (z + 0.05) / 0.95), tgh = 1 - ss(0.5, 1, rr);
  const sisi = ss(0.1, 0.95, Math.abs(x)), dpn = ss(-0.75, 0.75, z), iga = ss(1.35, 0.2, y) * ss(-2.1, -0.7, y);
  let qx = x, qy = y, qz = z;
  if (jenis >= 0.5) qy -= s * 0.27 * bawah * (0.12 + 0.88 * tgh);
  qx += s * 0.052 * Math.sign(x) * sisi * iga; qz += s * 0.075 * dpn * iga; qy += s * 0.05 * dpn * (1 - tgh) * iga;
  if (jenis > 1.5) qx += N.z * 0.42 * Math.exp(-x * x * 1.4) * ss(1.75, 0.7, y) * ss(-1.2, -0.3, y);
  return v.set(qx, qy, qz);
}
