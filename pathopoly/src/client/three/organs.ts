/**
 * Model 3D prosedural untuk setiap petak papan PATHOPOLY: 22 organ/penyakit, laboratorium,
 * fasilitas, kartu, biaya, dan keempat sudut. Semua dibuat dari primitif three.js
 * (tanpa aset eksternal), bergaya mainan mengilap, menghadap ke kamera, dengan alas di y = 0.
 */
import * as THREE from 'three';
import type { Square } from '../../engine/board';
import { brainGeometry } from './hero';
import { bakeGroup } from './util';

type V3 = [number, number, number];

export interface ModelAnim {
  kind: 'beat' | 'spin' | 'bob' | 'flap' | 'blink' | 'float';
  obj: THREE.Object3D;
  base?: number;
  mats?: THREE.MeshStandardMaterial[];
}

export class Palette {
  private cache = new Map<string, THREE.Material>();
  constructor(private lite: boolean) {}
  get(color: string, o: { rough?: number; metal?: number; coat?: number; emissive?: string; ei?: number; opacity?: number; side?: THREE.Side } = {}) {
    const key = JSON.stringify([color, o]);
    let m = this.cache.get(key);
    if (!m) {
      const base = {
        color,
        roughness: o.rough ?? 0.38,
        metalness: o.metal ?? 0,
        emissive: o.emissive ?? '#000000',
        emissiveIntensity: o.ei ?? 1,
        transparent: o.opacity !== undefined,
        opacity: o.opacity ?? 1,
        depthWrite: o.opacity === undefined || o.opacity > 0.6,
        side: o.side ?? THREE.FrontSide,
      };
      m = this.lite || o.coat === 0 ? new THREE.MeshStandardMaterial(base) : new THREE.MeshPhysicalMaterial({ ...base, clearcoat: o.coat ?? 0.7, clearcoatRoughness: 0.25 });
      this.cache.set(key, m);
    }
    return m;
  }
  dispose() {
    this.cache.forEach((m) => m.dispose());
    this.cache.clear();
  }
}

/* ---------------- Pembantu geometri ---------------- */
function add(g: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, p: V3 = [0, 0, 0], s: V3 = [1, 1, 1], r: V3 = [0, 0, 0]) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...p);
  m.scale.set(...s);
  m.rotation.set(...r);
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
}
const sph = (r: number, w = 20, h = 14) => new THREE.SphereGeometry(r, w, h);
const lathe = (pts: number[][], seg = 28) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
const curve = (pts: V3[]) => new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
const tube = (pts: V3[], r: number, seg = 32, radial = 10) => new THREE.TubeGeometry(curve(pts), seg, r, radial, false);

/** Tabung dengan jari-jari bervariasi sepanjang lintasan (lambung, pankreas) */
function taperTube(pts: V3[], radius: (u: number) => number, seg = 48, radial = 16) {
  const c = curve(pts);
  const geo = new THREE.TubeGeometry(c, seg, 1, radial, false);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    const u = i / seg;
    const center = c.getPointAt(u);
    const r = radius(u);
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      v.fromBufferAttribute(pos, k).sub(center).multiplyScalar(r).add(center);
      pos.setXYZ(k, v.x, v.y, v.z);
    }
  }
  geo.computeVertexNormals();
  // tutup ujung dengan bola kecil agar tidak berlubang
  return { geo, start: c.getPointAt(0), end: c.getPointAt(1), r0: radius(0), r1: radius(1) };
}

function extrude(shape: THREE.Shape, depth: number, bevel: number, seg = 5) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.9, bevelSegments: seg, curveSegments: 18 });
  g.center();
  return g;
}

function spikyVirus(g: THREE.Object3D, P: Palette, at: V3, r: number, core: string, tip: string) {
  const v = new THREE.Group();
  v.position.set(...at);
  add(v, new THREE.IcosahedronGeometry(r, 2), P.get(core, { emissive: core, ei: 0.25 }));
  const ico = new THREE.IcosahedronGeometry(1, 0);
  const pos = ico.getAttribute('position');
  const seen = new Set<string>();
  const tipM = P.get(tip, { emissive: tip, ei: 0.6 });
  for (let i = 0; i < pos.count; i++) {
    const d = new THREE.Vector3().fromBufferAttribute(pos, i).normalize();
    const k = d.toArray().map((x) => x.toFixed(2)).join();
    if (seen.has(k)) continue;
    seen.add(k);
    const b = add(v, sph(r * 0.28, 8, 6), tipM);
    b.position.copy(d.multiplyScalar(r * 1.32));
  }
  ico.dispose();
  g.add(v);
  return v;
}

/* ---------------- Organ ---------------- */
function heart(P: Palette, variant: 'ima' | 'hf') {
  const g = new THREE.Group();
  const red = P.get(variant === 'hf' ? '#c9505d' : '#d42a3c', { rough: 0.34 });
  const deep = P.get('#9e1d2e', { rough: 0.4 });
  const blue = P.get('#5b74d6', { rough: 0.38 });
  const yellow = P.get('#f2d27a', { rough: 0.5 });
  const body = add(g, lathe([[0, 0], [0.06, 0.03], [0.13, 0.09], [0.19, 0.17], [0.23, 0.26], [0.245, 0.34], [0.235, 0.42], [0.2, 0.48], [0.12, 0.52], [0, 0.535]]), red, [0.02, 0.04, 0], variant === 'hf' ? [1.32, 1.04, 1.05] : [1.1, 1, 0.85], [0, 0, 0.35]);
  void body;
  add(g, sph(0.13), red, [0.13, 0.42, 0.02]);
  add(g, sph(0.12), red, [-0.1, 0.45, -0.02]);
  add(g, tube([[0.02, 0.44, 0], [0.03, 0.62, 0.01], [-0.04, 0.73, -0.02], [-0.14, 0.7, -0.05], [-0.18, 0.56, -0.07]], 0.055), red);
  for (const [x, z] of [[-0.02, 0], [-0.08, -0.02], [-0.13, -0.04]] as const) add(g, new THREE.CylinderGeometry(0.02, 0.022, 0.1, 10), red, [x, 0.79, z]);
  add(g, tube([[-0.04, 0.42, 0.14], [-0.1, 0.55, 0.12], [-0.13, 0.66, 0.06]], 0.05), blue);
  add(g, new THREE.CylinderGeometry(0.045, 0.045, 0.24, 14), blue, [0.2, 0.6, -0.04]);
  // arteri koroner di permukaan depan
  add(g, tube([[0.02, 0.44, 0.2], [0.0, 0.32, 0.23], [-0.06, 0.2, 0.2], [-0.1, 0.1, 0.12]], 0.014, 24, 6), deep);
  add(g, tube([[0.08, 0.42, 0.19], [0.16, 0.32, 0.17], [0.18, 0.2, 0.12]], 0.012, 20, 6), deep);
  if (variant === 'ima') {
    // nekrosis & sumbatan trombus pada arteri koroner
    add(g, sph(0.1), P.get('#3b0d1c', { rough: 0.6, coat: 0 }), [-0.07, 0.16, 0.14], [1, 0.8, 0.45], [0, -0.3, 0]);
    add(g, sph(0.03, 10, 8), yellow, [-0.04, 0.27, 0.215]);
  } else {
    // cairan/edema pada gagal jantung
    const water = P.get('#7dd3fc', { rough: 0.05, opacity: 0.75, emissive: '#38bdf8', ei: 0.25 });
    for (const [x, z, s] of [[0.3, 0.12, 1], [-0.3, 0.08, 0.8], [0.22, -0.2, 0.7]] as const) {
      add(g, sph(0.05, 14, 10), water, [x, 0.05 * s, z], [s, s, s]);
      add(g, new THREE.ConeGeometry(0.05 * s, 0.08 * s, 14), water, [x, 0.05 * s + 0.06 * s, z]);
    }
  }
  return g;
}

function lungs(P: Palette, variant: 'asma' | 'ppok' | 'pneu' | 'tb') {
  const g = new THREE.Group();
  const col = variant === 'ppok' ? '#c79aa2' : variant === 'tb' ? '#e59aa6' : '#f08da0';
  const pink = P.get(col, { rough: 0.42 });
  const pale = P.get('#f6d5db', { rough: 0.5 });
  const scale = variant === 'tb' ? 0.82 : 1;
  const lobe = lathe([[0, 0], [0.1, 0.005], [0.16, 0.03], [0.19, 0.1], [0.19, 0.22], [0.17, 0.33], [0.12, 0.43], [0.06, 0.49], [0, 0.51]]);
  const infl = variant === 'ppok' ? 1.12 : 1;
  add(g, lobe, pink, [-0.15 * scale, 0.02, 0], [0.82 * scale * infl, 1 * scale, 0.72 * scale * infl]);
  add(g, lobe, pink, [0.16 * scale, 0.02, 0], [0.92 * scale * infl, 1 * scale, 0.72 * scale * infl]);
  const top = 0.53 * scale;
  add(g, new THREE.CylinderGeometry(0.04, 0.04, 0.22, 14), pale, [0, top + 0.1, -0.02]);
  for (let i = 0; i < 4; i++) add(g, new THREE.TorusGeometry(0.042, 0.009, 6, 16), pale, [0, top + 0.02 + i * 0.05, -0.02], [1, 1, 1], [Math.PI / 2, 0, 0]);
  const br = variant === 'asma' ? 0.018 : 0.028;
  for (const side of [-1, 1]) add(g, tube([[0, top, -0.02], [side * 0.06, top - 0.06, 0.0], [side * 0.12, top - 0.14, 0.02]], br, 12, 8), pale);
  if (variant === 'asma') {
    // inhaler
    const inh = new THREE.Group();
    inh.position.set(0.34, 0.0, 0.18);
    inh.rotation.set(0, -0.5, 0.15);
    const blue = P.get('#3b82f6', { rough: 0.3 });
    add(inh, new THREE.BoxGeometry(0.1, 0.26, 0.08), blue, [0, 0.13, 0]);
    add(inh, new THREE.BoxGeometry(0.1, 0.07, 0.13), blue, [0, 0.035, 0.08]);
    add(inh, new THREE.CylinderGeometry(0.036, 0.036, 0.2, 16), P.get('#cbd5e1', { metal: 0.8, rough: 0.25 }), [0, 0.3, 0]);
    g.add(inh);
  } else if (variant === 'ppok') {
    const dark = P.get('#3f3a3f', { rough: 0.7, coat: 0 });
    for (const [x, y, z] of [[-0.18, 0.3, 0.12], [-0.1, 0.18, 0.13], [0.18, 0.34, 0.12], [0.22, 0.18, 0.12], [0.12, 0.26, 0.13], [-0.2, 0.12, 0.1]] as const) add(g, sph(0.026, 10, 8), dark, [x, y, z], [1, 1, 0.5]);
  } else if (variant === 'pneu') {
    add(g, sph(0.12), P.get('#ffffff', { rough: 0.8, opacity: 0.85, coat: 0 }), [0.17, 0.14, 0.09], [1.1, 0.9, 0.7]);
    const green = P.get('#4ade80', { emissive: '#22c55e', ei: 0.3 });
    for (const [x, y, z, r] of [[0.36, 0.2, 0.12, 0.5], [0.3, 0.32, 0.18, -0.4], [-0.34, 0.24, 0.14, 0.9]] as const) add(g, new THREE.CapsuleGeometry(0.022, 0.05, 4, 8), green, [x, y, z], [1, 1, 1], [0, 0, r]);
  } else if (variant === 'tb') {
    add(g, sph(0.06), P.get('#4a2a30', { rough: 0.7, coat: 0 }), [-0.13, 0.33, 0.08], [1, 1, 0.6]);
    const rod = P.get('#e11d74', { emissive: '#be185d', ei: 0.35 });
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9;
      add(g, new THREE.CapsuleGeometry(0.018, 0.08, 4, 8), rod, [Math.cos(a) * 0.32, 0.1 + (i % 3) * 0.12, Math.sin(a) * 0.22 + 0.05], [1, 1, 1], [a, 0.4 * i, 1.2 + i]);
    }
  }
  return g;
}

function kidneyShape() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.22);
  s.bezierCurveTo(0.17, -0.22, 0.2, -0.06, 0.18, 0.04);
  s.bezierCurveTo(0.16, 0.2, 0.06, 0.24, 0, 0.22);
  s.bezierCurveTo(-0.1, 0.21, -0.15, 0.12, -0.08, 0.04);
  s.bezierCurveTo(-0.05, 0.0, -0.05, -0.02, -0.08, -0.05);
  s.bezierCurveTo(-0.15, -0.12, -0.12, -0.22, 0, -0.22);
  return s;
}

function kidney(P: Palette, variant: 'pgk' | 'nef' | 'bsk' | 'cushing') {
  const g = new THREE.Group();
  const shrink = variant === 'pgk' ? 0.82 : 1;
  const col = variant === 'pgk' ? '#8e5a5c' : '#a8323d';
  const k = add(g, extrude(kidneyShape(), 0.1, 0.075, 6), P.get(col, { rough: 0.33 }), [0, 0.33 * shrink, 0], [shrink, shrink, shrink]);
  void k;
  const ureter = P.get('#f1e2c2', { rough: 0.5 });
  add(g, tube([[-0.07 * shrink, 0.32 * shrink, 0.02], [-0.14, 0.2, 0.04], [-0.15, 0.06, 0.06], [-0.12, 0.0, 0.08]], 0.025, 20, 8), ureter);
  add(g, tube([[-0.07 * shrink, 0.35 * shrink, 0.0], [-0.2, 0.4, -0.02], [-0.3, 0.42, -0.02]], 0.028, 14, 8), P.get('#d62b3b', { rough: 0.35 }));
  add(g, tube([[-0.07 * shrink, 0.3 * shrink, -0.02], [-0.2, 0.3, -0.05], [-0.3, 0.3, -0.06]], 0.03, 14, 8), P.get('#5b74d6', { rough: 0.38 }));
  if (variant === 'pgk') {
    const scar = P.get('#5d3436', { rough: 0.7, coat: 0 });
    for (const [x, y, r] of [[0.06, 0.4, 0.4], [0.1, 0.24, -0.5], [0.02, 0.16, 0.9]] as const) add(g, new THREE.CapsuleGeometry(0.008, 0.07, 4, 6), scar, [x, y * shrink + 0.02, 0.135 * shrink], [1, 1, 1], [0, 0, r]);
  } else if (variant === 'nef') {
    const foam = P.get('#ffffff', { rough: 0.15, opacity: 0.7, emissive: '#e0f2fe', ei: 0.2 });
    for (let i = 0; i < 9; i++) add(g, sph(0.03 + (i % 3) * 0.015, 12, 10), foam, [0.2 + Math.cos(i * 1.7) * 0.1, 0.04 + (i % 4) * 0.03, 0.12 + Math.sin(i * 1.7) * 0.1]);
  } else if (variant === 'bsk') {
    const stone = P.get('#e6be4c', { rough: 0.55, emissive: '#a16207', ei: 0.15 });
    add(g, new THREE.DodecahedronGeometry(0.045, 0), stone, [-0.13, 0.15, 0.07]);
    add(g, new THREE.IcosahedronGeometry(0.03, 0), stone, [-0.04, 0.3, 0.11]);
    add(g, new THREE.DodecahedronGeometry(0.07, 0), stone, [0.24, 0.07, 0.14], [1, 0.8, 1], [0.4, 0.6, 0.1]);
  } else if (variant === 'cushing') {
    // kelenjar adrenal di kutub atas ginjal, berpendar (hormon berlebih)
    const adr = P.get('#f5b733', { rough: 0.4, emissive: '#f59e0b', ei: 0.45 });
    add(g, new THREE.ConeGeometry(0.11, 0.13, 3), adr, [0.03, 0.6, 0.0], [1, 1, 0.55], [0, 0, -0.2]);
    const ring = P.get('#fcd34d', { emissive: '#fbbf24', ei: 1.4, coat: 0 });
    add(g, new THREE.TorusGeometry(0.16, 0.007, 6, 40), ring, [0.03, 0.62, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
  }
  return g;
}

function liverShape() {
  const s = new THREE.Shape();
  s.moveTo(-0.32, 0.02);
  s.bezierCurveTo(-0.38, 0.14, -0.3, 0.27, -0.12, 0.3);
  s.bezierCurveTo(0.05, 0.32, 0.25, 0.27, 0.37, 0.18);
  s.bezierCurveTo(0.3, 0.14, 0.2, 0.08, 0.1, 0.06);
  s.bezierCurveTo(-0.02, 0.0, -0.18, -0.04, -0.32, 0.02);
  return s;
}

function liver(P: Palette, variant: 'hepb' | 'sirosis') {
  const g = new THREE.Group();
  const sir = variant === 'sirosis';
  const col = sir ? '#b47a3c' : '#8f3427';
  const s = sir ? 0.88 : 1;
  add(g, extrude(liverShape(), 0.16, 0.07, 6), P.get(col, { rough: 0.36 }), [0, 0.2 * s + 0.02, 0], [s, s, s]);
  add(g, sph(0.06, 16, 12), P.get('#4d9b4a', { rough: 0.3 }), [-0.05, 0.08, 0.11], [0.8, 1.3, 0.8], [0, 0, 0.5]);
  if (sir) {
    const nod = P.get('#c98f4a', { rough: 0.45 });
    for (let i = 0; i < 22; i++) {
      const x = -0.28 + ((i * 0.137) % 0.58);
      const y = 0.08 + ((i * 0.071) % 0.22);
      add(g, sph(0.035, 10, 8), nod, [x * s, y * s + 0.03, 0.13 * s], [1, 1, 0.55]);
    }
  } else {
    spikyVirus(g, P, [0.27, 0.46, 0.08], 0.055, '#facc15', '#f97316');
    spikyVirus(g, P, [-0.26, 0.5, 0.02], 0.045, '#facc15', '#f97316');
  }
  return g;
}

function stomach(P: Palette) {
  const g = new THREE.Group();
  const { geo, start, end, r0, r1 } = taperTube(
    [
      [-0.05, 0.62, -0.02],
      [-0.08, 0.47, 0],
      [-0.15, 0.33, 0.02],
      [-0.03, 0.15, 0.03],
      [0.16, 0.17, 0.02],
      [0.26, 0.29, 0],
      [0.25, 0.38, -0.02],
    ],
    (u) => {
      const pts = [0.045, 0.11, 0.165, 0.15, 0.11, 0.065, 0.05];
      const x = u * (pts.length - 1);
      const i = Math.min(pts.length - 2, Math.floor(x));
      const f = x - i;
      return pts[i] + (pts[i + 1] - pts[i]) * (f * f * (3 - 2 * f));
    },
  );
  const pink = P.get('#ef9aa6', { rough: 0.36 });
  add(g, geo, pink);
  add(g, sph(r0, 12, 10), pink, start.toArray() as V3);
  add(g, sph(r1, 12, 10), pink, end.toArray() as V3);
  // ulkus pada kurvatura minor
  add(g, new THREE.TorusGeometry(0.038, 0.016, 8, 20), P.get('#b3122a', { rough: 0.5 }), [0.03, 0.27, 0.15], [1, 1, 1], [-0.3, 0.3, 0]);
  add(g, sph(0.03, 12, 10), P.get('#5a0612', { rough: 0.7, coat: 0 }), [0.03, 0.27, 0.142], [1, 1, 0.4]);
  return g;
}

function pancreas(P: Palette) {
  const g = new THREE.Group();
  const { geo, start, end, r0, r1 } = taperTube(
    [
      [-0.3, 0.2, 0],
      [-0.14, 0.23, 0.02],
      [0.04, 0.2, 0.02],
      [0.2, 0.25, 0],
      [0.3, 0.3, -0.02],
    ],
    (u) => 0.12 - u * 0.065,
  );
  const tan = P.get('#f1bd75', { rough: 0.5 });
  add(g, geo, tan);
  add(g, sph(r0, 12, 10), tan, start.toArray() as V3);
  add(g, sph(r1, 12, 10), tan, end.toArray() as V3);
  const bump = P.get('#e8a95c', { rough: 0.55 });
  for (let i = 0; i < 9; i++) add(g, sph(0.035, 10, 8), bump, [-0.27 + i * 0.065, 0.24 + Math.sin(i) * 0.03, 0.07], [1, 1, 0.6]);
  const sugar = P.get('#ffffff', { rough: 0.85, coat: 0 });
  add(g, new THREE.BoxGeometry(0.11, 0.11, 0.11), sugar, [0.2, 0.055, 0.2], [1, 1, 1], [0, 0.4, 0]);
  add(g, new THREE.BoxGeometry(0.1, 0.1, 0.1), sugar, [0.08, 0.05, 0.24], [1, 1, 1], [0, -0.3, 0]);
  add(g, new THREE.BoxGeometry(0.09, 0.09, 0.09), sugar, [0.15, 0.15, 0.22], [1, 1, 1], [0.2, 0.8, 0.1]);
  return g;
}

function thyroid(P: Palette) {
  const g = new THREE.Group();
  const red = P.get('#d24d66', { rough: 0.34, emissive: '#ff3355', ei: 0.18 });
  add(g, new THREE.CylinderGeometry(0.075, 0.075, 0.62, 18), P.get('#efd9dd', { rough: 0.55 }), [0, 0.31, -0.08]);
  for (let i = 0; i < 6; i++) add(g, new THREE.TorusGeometry(0.077, 0.012, 6, 18), P.get('#e5c3c9', { rough: 0.55 }), [0, 0.07 + i * 0.09, -0.08], [1, 1, 1], [Math.PI / 2, 0, 0]);
  for (const side of [-1, 1]) add(g, sph(0.13), red, [side * 0.13, 0.33, 0.0], [0.78, 1.35, 0.62], [0, 0, side * -0.18]);
  add(g, new THREE.CapsuleGeometry(0.055, 0.14, 6, 12), red, [0, 0.24, 0.03], [1, 1, 0.7], [0, 0, Math.PI / 2]);
  // gelombang panas (hipermetabolisme)
  const heat = P.get('#fb923c', { emissive: '#f97316', ei: 1.6, coat: 0 });
  for (let i = 0; i < 3; i++) add(g, new THREE.TorusGeometry(0.06 + i * 0.03, 0.008, 6, 24, Math.PI), heat, [0, 0.58 + i * 0.05, 0.02]);
  return g;
}

function brain(P: Palette, variant: 'stroke' | 'epi' | 'men') {
  const g = new THREE.Group();
  const pink = P.get('#f2a3b5', { rough: 0.4 });
  const geo = brainGeometry(0.2, 36);
  for (const side of [-1, 1]) add(g, geo, pink, [side * 0.11, 0.36, 0], [0.62, 0.82, 1.08]);
  add(g, sph(0.1), P.get('#e98ea3', { rough: 0.45 }), [0, 0.2, -0.13], [1.3, 0.62, 0.9]);
  add(g, new THREE.CylinderGeometry(0.045, 0.035, 0.2, 12), P.get('#e98ea3', { rough: 0.45 }), [0, 0.12, -0.04], [1, 1, 1], [0.25, 0, 0]);
  if (variant === 'stroke') {
    add(g, tube([[0.21, 0.25, 0.1], [0.24, 0.36, 0.07], [0.22, 0.47, 0.0], [0.16, 0.54, -0.08]], 0.016, 24, 6), P.get('#d62b3b'));
    add(g, sph(0.03, 10, 8), P.get('#2a0a10', { rough: 0.7, coat: 0 }), [0.24, 0.37, 0.065]);
    add(g, sph(0.09), P.get('#6b2a47', { rough: 0.7, coat: 0, opacity: 0.85 }), [0.17, 0.42, 0.06], [0.6, 0.9, 0.9]);
  } else if (variant === 'epi') {
    const s = new THREE.Shape();
    s.moveTo(0.02, 0.16);
    s.lineTo(-0.07, 0.0);
    s.lineTo(-0.005, 0.0);
    s.lineTo(-0.04, -0.15);
    s.lineTo(0.08, 0.03);
    s.lineTo(0.015, 0.03);
    s.lineTo(0.06, 0.16);
    s.closePath();
    const bolt = P.get('#fde047', { emissive: '#facc15', ei: 1.6, coat: 0 });
    add(g, extrude(s, 0.03, 0.01, 2), bolt, [0.0, 0.74, 0.04]);
    for (const [x, y, z] of [[-0.24, 0.6, 0.1], [0.25, 0.62, 0.05], [0.18, 0.7, 0.14]] as const) add(g, new THREE.OctahedronGeometry(0.025, 0), bolt, [x, y, z]);
  } else {
    add(g, sph(0.29, 28, 20), P.get('#86efac', { rough: 0.1, opacity: 0.22, emissive: '#22c55e', ei: 0.15, coat: 0 }), [0, 0.34, -0.01], [1.05, 0.95, 1.12]);
    const coc = P.get('#a855f7', { emissive: '#7e22ce', ei: 0.3 });
    for (let i = 0; i < 4; i++) {
      const a = i * 1.6 + 0.4;
      const c = new THREE.Vector3(Math.cos(a) * 0.36, 0.2 + (i % 2) * 0.28, Math.sin(a) * 0.26 + 0.04);
      add(g, sph(0.025, 10, 8), coc, [c.x - 0.018, c.y, c.z], [1, 1, 0.8]);
      add(g, sph(0.025, 10, 8), coc, [c.x + 0.018, c.y, c.z], [1, 1, 0.8]);
    }
  }
  return g;
}

function rbc(P: Palette) {
  const g = new THREE.Group();
  const prof = [[0.0, 0.022], [0.05, 0.026], [0.1, 0.042], [0.13, 0.05], [0.152, 0.034], [0.158, 0.0], [0.152, -0.034], [0.13, -0.05], [0.1, -0.042], [0.05, -0.026], [0.0, -0.022]];
  const disc = lathe(prof, 36);
  const normal = P.get('#d8283b', { rough: 0.32 });
  const pale = P.get('#f2a4a9', { rough: 0.34 });
  add(g, disc, pale, [-0.14, 0.16, 0.04], [1, 1, 1], [Math.PI / 2 - 0.25, 0, 0.3]);
  add(g, disc, pale, [0.12, 0.17, -0.06], [0.85, 0.85, 0.85], [Math.PI / 2 - 0.1, 0.5, -0.4]);
  add(g, disc, normal, [0.04, 0.052, 0.18], [0.9, 0.9, 0.9], [0.05, 0, 0]);
  // batang besi (Fe) yang menipis
  add(g, new THREE.BoxGeometry(0.16, 0.05, 0.07), P.get('#8b97a8', { metal: 0.85, rough: 0.28 }), [0.24, 0.025, 0.16], [1, 1, 1], [0, 0.5, 0]);
  return g;
}

function mosquito(P: Palette, anims: ModelAnim[]) {
  const g = new THREE.Group();
  const fly = new THREE.Group();
  fly.position.set(0, 0.42, 0);
  fly.rotation.y = -0.4;
  const black = P.get('#1b1d24', { rough: 0.35 });
  const white = P.get('#f8fafc', { rough: 0.4 });
  add(fly, sph(0.075, 16, 12), black, [0, 0, 0], [1, 0.9, 1.1]);
  add(fly, sph(0.045, 14, 10), black, [0, 0.01, 0.1]);
  add(fly, new THREE.CylinderGeometry(0.006, 0.004, 0.16, 6), black, [0, -0.05, 0.17], [1, 1, 1], [1.0, 0, 0]);
  const abd = new THREE.Group();
  abd.position.set(0, -0.02, -0.08);
  abd.rotation.x = -0.45;
  add(abd, new THREE.CapsuleGeometry(0.05, 0.2, 6, 12), black, [0, 0, -0.12], [1, 1, 1], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 4; i++) add(abd, new THREE.TorusGeometry(0.05, 0.008, 6, 16), white, [0, 0, -0.04 - i * 0.055], [1, 1, 1]);
  fly.add(abd);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const z = 0.03 - i * 0.04;
      add(fly, tube([[side * 0.04, -0.03, z], [side * 0.16, 0.02, z + 0.02], [side * 0.22, -0.2, z + 0.03 * (i - 1)], [side * 0.24, -0.4, z + 0.05 * (i - 1)]], 0.006, 16, 5), i % 2 ? white : black);
    }
  }
  // sayap terpisah agar dapat dikepakkan
  const wingMat = P.get('#cfeaff', { rough: 0.1, opacity: 0.45, coat: 0, side: THREE.DoubleSide });
  for (const side of [-1, 1]) {
    const w = new THREE.Group();
    w.position.set(side * 0.03, 0.05, -0.02);
    const m = add(w, new THREE.CircleGeometry(0.1, 20), wingMat, [side * 0.1, 0, -0.04], [1, 0.38, 1], [-Math.PI / 2, 0, side * 0.3]);
    m.castShadow = false;
    m.userData.noBake = true;
    w.userData.side = side;
    fly.add(w);
    anims.push({ kind: 'flap', obj: w });
  }
  g.add(fly);
  anims.push({ kind: 'bob', obj: fly, base: 0.42 });
  // tetes darah
  const drop = P.get('#dc2626', { rough: 0.15, emissive: '#991b1b', ei: 0.2 });
  add(g, sph(0.06, 16, 12), drop, [0.18, 0.06, 0.18]);
  add(g, new THREE.ConeGeometry(0.06, 0.1, 16), drop, [0.18, 0.13, 0.18]);
  return { g, keep: fly };
}

function bones(P: Palette, variant: 'ar' | 'osteo') {
  const g = new THREE.Group();
  const bone = P.get('#efe3c8', { rough: 0.5 });
  const seg = (a: V3, b: V3, r: number) => {
    const A = new THREE.Vector3(...a);
    const B = new THREE.Vector3(...b);
    const len = A.distanceTo(B);
    const m = add(g, new THREE.CylinderGeometry(r, r, len, 16), bone);
    m.position.copy(A).add(B).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    return m;
  };
  if (variant === 'ar') {
    seg([-0.26, 0.08, 0], [-0.02, 0.32, 0], 0.05);
    seg([0.02, 0.32, 0], [0.24, 0.12, 0.05], 0.045);
    for (const [x, y, z, r] of [[-0.27, 0.07, 0, 0.065], [0.25, 0.11, 0.05, 0.058]] as const) add(g, sph(r), bone, [x, y, z]);
    add(g, sph(0.075), bone, [-0.03, 0.33, 0], [1.1, 0.9, 1]);
    add(g, sph(0.07), bone, [0.04, 0.33, 0.0], [1, 0.9, 1]);
    // sendi bengkak & meradang
    add(g, sph(0.15, 24, 18), P.get('#ff4d5e', { rough: 0.2, opacity: 0.5, emissive: '#ef4444', ei: 0.55, coat: 0 }), [0.0, 0.33, 0]);
  } else {
    const shaft = seg([-0.2, 0.1, 0], [0.2, 0.42, 0], 0.055);
    void shaft;
    for (const [x, y] of [[-0.22, 0.08], [0.22, 0.44]] as const) {
      add(g, sph(0.075), bone, [x - 0.03, y + 0.03, 0.0]);
      add(g, sph(0.07), bone, [x + 0.04, y - 0.03, 0.0]);
    }
    const pore = P.get('#9c8a68', { rough: 0.85, coat: 0 });
    for (let i = 0; i < 14; i++) {
      const t = (i + 0.5) / 14;
      add(g, sph(0.012 + (i % 3) * 0.004, 8, 6), pore, [-0.2 + t * 0.4 + ((i % 2) - 0.5) * 0.03, 0.1 + t * 0.32 + ((i % 3) - 1) * 0.02, 0.05], [1, 1, 0.5]);
    }
    // retak
    add(g, new THREE.BoxGeometry(0.012, 0.09, 0.012), P.get('#4b3b22', { coat: 0 }), [0.02, 0.27, 0.052], [1, 1, 1], [0, 0, 0.9]);
    add(g, new THREE.BoxGeometry(0.012, 0.06, 0.012), P.get('#4b3b22', { coat: 0 }), [0.05, 0.25, 0.052], [1, 1, 1], [0, 0, -0.3]);
  }
  return g;
}

/* ---------------- Petak non-penyakit ---------------- */
function glassMat(P: Palette) {
  return P.get('#e0f7ff', { rough: 0.04, opacity: 0.32, coat: 0, side: THREE.DoubleSide });
}
function labModel(P: Palette, n: number) {
  const g = new THREE.Group();
  const glass = glassMat(P);
  if (n === 0) {
    // Hematologi: rak tabung darah
    add(g, new THREE.BoxGeometry(0.5, 0.06, 0.16), P.get('#e2e8f0', { rough: 0.5 }), [0, 0.03, 0]);
    add(g, new THREE.BoxGeometry(0.5, 0.03, 0.16), P.get('#94a3b8', { rough: 0.4 }), [0, 0.2, 0]);
    [-0.15, 0, 0.15].forEach((x, i) => {
      add(g, new THREE.CylinderGeometry(0.045, 0.045, 0.34, 16, 1, true), glass, [x, 0.2, 0]);
      add(g, new THREE.CylinderGeometry(0.04, 0.04, 0.2 - i * 0.03, 16), P.get('#b91c1c', { rough: 0.2, emissive: '#7f1d1d', ei: 0.3 }), [x, 0.13 - i * 0.015, 0]);
      add(g, new THREE.CylinderGeometry(0.05, 0.05, 0.05, 16), P.get(['#7c3aed', '#facc15', '#16a34a'][i], { rough: 0.35 }), [x, 0.39, 0]);
    });
  } else if (n === 1) {
    // Kimia klinik: labu Erlenmeyer
    add(g, lathe([[0, 0], [0.17, 0], [0.18, 0.02], [0.07, 0.3], [0.055, 0.34], [0.055, 0.44], [0.065, 0.45]], 28), glass);
    add(g, lathe([[0, 0.005], [0.165, 0.005], [0.172, 0.02], [0.115, 0.17], [0, 0.17]], 28), P.get('#34d399', { rough: 0.1, emissive: '#10b981', ei: 0.45, opacity: 0.85 }));
    for (let i = 0; i < 4; i++) add(g, sph(0.018 + (i % 2) * 0.01, 10, 8), P.get('#d1fae5', { emissive: '#a7f3d0', ei: 0.8, coat: 0 }), [Math.cos(i * 2) * 0.03, 0.22 + i * 0.07, Math.sin(i * 2) * 0.03]);
  } else if (n === 2) {
    // Mikrobiologi: cawan petri dengan koloni
    for (const [y, s] of [[0.0, 1], [0.08, 0.9]] as const) {
      add(g, new THREE.CylinderGeometry(0.22 * s, 0.22 * s, 0.06, 32, 1, true), glass, [0, y + 0.03, 0]);
      add(g, new THREE.CylinderGeometry(0.21 * s, 0.21 * s, 0.025, 32), P.get('#f3c46b', { rough: 0.3, opacity: 0.9 }), [0, y + 0.016, 0]);
    }
    const cols = ['#a855f7', '#ef4444', '#22c55e', '#f8fafc'];
    for (let i = 0; i < 12; i++) add(g, sph(0.018 + (i % 3) * 0.006, 10, 6), P.get(cols[i % 4], { rough: 0.4 }), [Math.cos(i * 2.1) * 0.12 * (0.4 + (i % 3) * 0.3), 0.115, Math.sin(i * 2.1) * 0.1 * (0.4 + (i % 3) * 0.3)], [1, 0.5, 1]);
  } else {
    // Patologi anatomi: mikroskop
    const body = P.get('#e2e8f0', { rough: 0.3, metal: 0.2 });
    const dark = P.get('#1e293b', { rough: 0.35 });
    add(g, new THREE.BoxGeometry(0.3, 0.05, 0.24), dark, [0, 0.025, 0]);
    add(g, tube([[0.0, 0.05, -0.08], [0.0, 0.25, -0.1], [0.0, 0.42, -0.02]], 0.035, 16, 10), body);
    add(g, new THREE.BoxGeometry(0.2, 0.02, 0.16), dark, [0, 0.2, 0.03]);
    add(g, new THREE.CylinderGeometry(0.04, 0.045, 0.2, 16), body, [0.0, 0.42, 0.05], [1, 1, 1], [0.45, 0, 0]);
    add(g, new THREE.CylinderGeometry(0.03, 0.03, 0.08, 14), dark, [0.0, 0.53, -0.01], [1, 1, 1], [0.45, 0, 0]);
    add(g, new THREE.CylinderGeometry(0.02, 0.025, 0.08, 12), body, [0.0, 0.29, 0.1]);
    add(g, new THREE.BoxGeometry(0.06, 0.006, 0.03), P.get('#f472b6', { emissive: '#ec4899', ei: 0.6 }), [0, 0.215, 0.04]);
  }
  return g;
}

function facilityModel(P: Palette, n: number) {
  const g = new THREE.Group();
  if (n === 0) {
    // Radiologi: pemindai CT
    const white = P.get('#f1f5f9', { rough: 0.3 });
    const ring = add(g, new THREE.TorusGeometry(0.22, 0.07, 16, 40), white, [0, 0.3, -0.05]);
    void ring;
    add(g, new THREE.TorusGeometry(0.16, 0.012, 8, 40), P.get('#38bdf8', { emissive: '#0ea5e9', ei: 1.4, coat: 0 }), [0, 0.3, 0.02]);
    add(g, new THREE.BoxGeometry(0.16, 0.24, 0.16), white, [0, 0.12, -0.05]);
    add(g, new THREE.BoxGeometry(0.14, 0.05, 0.5), P.get('#94a3b8', { rough: 0.35 }), [0, 0.18, 0.15]);
    add(g, new THREE.BoxGeometry(0.12, 0.03, 0.42), P.get('#0ea5e9', { rough: 0.4 }), [0, 0.215, 0.16]);
  } else {
    // Apotek: botol obat & kapsul
    add(g, new THREE.CylinderGeometry(0.11, 0.11, 0.3, 24), P.get('#f59e0b', { rough: 0.1, opacity: 0.8, emissive: '#b45309', ei: 0.2 }), [-0.05, 0.15, -0.02]);
    add(g, new THREE.CylinderGeometry(0.12, 0.12, 0.07, 24), P.get('#f8fafc', { rough: 0.4 }), [-0.05, 0.335, -0.02]);
    add(g, new THREE.CylinderGeometry(0.112, 0.112, 0.12, 24, 1, true), P.get('#ffffff', { rough: 0.6, coat: 0 }), [-0.05, 0.15, -0.02]);
    for (const [x, z, r, c] of [[0.17, 0.12, 0.6, '#ef4444'], [0.1, 0.22, -0.4, '#3b82f6']] as const) {
      const cap = new THREE.Group();
      cap.position.set(x, 0.04, z);
      cap.rotation.set(Math.PI / 2, 0, r);
      add(cap, new THREE.CapsuleGeometry(0.035, 0.05, 6, 12), P.get(c, { rough: 0.2 }), [0, 0.025, 0]);
      add(cap, new THREE.CapsuleGeometry(0.035, 0.05, 6, 12), P.get('#f8fafc', { rough: 0.2 }), [0, -0.025, 0]);
      g.add(cap);
    }
  }
  return g;
}

function clipboard(P: Palette) {
  const g = new THREE.Group();
  const b = new THREE.Group();
  b.rotation.x = -0.55;
  b.position.set(0, 0.2, 0);
  add(b, new THREE.BoxGeometry(0.34, 0.44, 0.02), P.get('#a16207', { rough: 0.45 }));
  add(b, new THREE.BoxGeometry(0.3, 0.38, 0.006), P.get('#ffffff', { rough: 0.8, coat: 0 }), [0, -0.02, 0.013]);
  add(b, new THREE.BoxGeometry(0.14, 0.05, 0.03), P.get('#cbd5e1', { metal: 0.85, rough: 0.25 }), [0, 0.21, 0.015]);
  const red = P.get('#ef4444', { emissive: '#dc2626', ei: 0.3 });
  add(b, new THREE.BoxGeometry(0.1, 0.03, 0.008), red, [0, 0.07, 0.018]);
  add(b, new THREE.BoxGeometry(0.03, 0.1, 0.008), red, [0, 0.07, 0.018]);
  for (let i = 0; i < 3; i++) add(b, new THREE.BoxGeometry(0.2 - i * 0.04, 0.012, 0.007), P.get('#94a3b8', { coat: 0 }), [0, -0.04 - i * 0.05, 0.017]);
  g.add(b);
  add(g, new THREE.BoxGeometry(0.34, 0.05, 0.08), P.get('#a16207', { rough: 0.45 }), [0, 0.025, -0.14]);
  return g;
}

function questionMark(P: Palette, anims: ModelAnim[]) {
  const g = new THREE.Group();
  const q = new THREE.Group();
  q.position.y = 0.36;
  const m = P.get('#60a5fa', { emissive: '#3b82f6', ei: 0.7, rough: 0.25 });
  const pts: V3[] = [];
  for (let i = 0; i <= 14; i++) {
    const a = Math.PI * 1.05 - (i / 14) * Math.PI * 1.45;
    pts.push([Math.cos(a) * 0.1, 0.12 + Math.sin(a) * 0.1, 0]);
  }
  pts.push([0.0, -0.02, 0], [0.0, -0.08, 0]);
  add(q, tube(pts, 0.035, 40, 12), m);
  add(q, sph(0.04, 14, 10), m, [0, -0.16, 0]);
  g.add(q);
  add(g, new THREE.CylinderGeometry(0.16, 0.2, 0.05, 28), P.get('#1e3a8a', { rough: 0.35 }), [0, 0.025, 0]);
  add(g, new THREE.TorusGeometry(0.18, 0.01, 6, 36), P.get('#93c5fd', { emissive: '#60a5fa', ei: 1.5, coat: 0 }), [0, 0.055, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
  anims.push({ kind: 'spin', obj: q });
  anims.push({ kind: 'bob', obj: q, base: 0.36 });
  return { g, keep: q };
}

function coins(P: Palette, n: number) {
  const g = new THREE.Group();
  const gold = P.get('#f6c445', { metal: 0.7, rough: 0.25, emissive: '#7c4a03', ei: 0.15 });
  const stacks: [number, number, number][] = n === 0 ? [[-0.1, 0, 4], [0.1, 0.06, 3]] : [[-0.12, 0, 6], [0.08, 0.05, 4], [0.0, -0.14, 2]];
  for (const [x, z, c] of stacks) for (let i = 0; i < c; i++) add(g, new THREE.CylinderGeometry(0.085, 0.085, 0.035, 22), gold, [x + ((i * 7) % 3) * 0.004, 0.0175 + i * 0.037, z]);
  // panah turun merah (biaya)
  const red = P.get('#ef4444', { emissive: '#dc2626', ei: 0.6 });
  add(g, new THREE.ConeGeometry(0.06, 0.09, 4), red, [0.18, 0.18, -0.08], [1, 1, 1], [Math.PI, Math.PI / 4, 0]);
  add(g, new THREE.BoxGeometry(0.04, 0.08, 0.04), red, [0.18, 0.27, -0.08], [1, 1, 1], [0, Math.PI / 4, 0]);
  return g;
}

/* ---------------- Sudut ---------------- */
function startGate(P: Palette) {
  const g = new THREE.Group();
  const teal = P.get('#14b8a6', { rough: 0.3 });
  const glowM = P.get('#99f6e4', { emissive: '#2dd4bf', ei: 1.8, coat: 0 });
  for (const side of [-1, 1]) {
    add(g, new THREE.BoxGeometry(0.12, 0.62, 0.12), teal, [side * 0.42, 0.31, 0]);
    add(g, new THREE.BoxGeometry(0.16, 0.05, 0.16), P.get('#0f766e'), [side * 0.42, 0.025, 0]);
  }
  add(g, new THREE.BoxGeometry(1.0, 0.2, 0.1), teal, [0, 0.7, 0]);
  add(g, new THREE.BoxGeometry(0.92, 0.03, 0.11), glowM, [0, 0.63, 0]);
  add(g, new THREE.BoxGeometry(0.92, 0.03, 0.11), glowM, [0, 0.77, 0]);
  return g;
}

function isolationBooth(P: Palette, anims: ModelAnim[]) {
  const g = new THREE.Group();
  const frame = P.get('#facc15', { rough: 0.4 });
  const dark = P.get('#111827', { rough: 0.4 });
  const glass = P.get('#bae6fd', { rough: 0.05, opacity: 0.22, coat: 0, side: THREE.DoubleSide });
  const W = 0.84;
  const Hh = 0.98;
  for (const x of [-W / 2, W / 2]) for (const z of [-W / 2, W / 2]) add(g, new THREE.BoxGeometry(0.06, Hh, 0.06), (x + z) % 0.5 ? frame : dark, [x, Hh / 2, z]);
  for (const [x, z, ry] of [[0, -W / 2, 0], [0, W / 2, 0], [-W / 2, 0, Math.PI / 2], [W / 2, 0, Math.PI / 2]] as const) {
    const pane = add(g, new THREE.PlaneGeometry(W, Hh), glass, [x, Hh / 2, z], [1, 1, 1], [0, ry, 0]);
    pane.castShadow = false;
    pane.userData.noBake = true;
  }
  // pita garis bahaya di atas pintu & bingkai atap (atap terbuka agar penghuni terlihat)
  for (let i = 0; i < 8; i++) add(g, new THREE.BoxGeometry(W / 8, 0.06, 0.065), i % 2 ? frame : dark, [-W / 2 + W / 16 + (i * W) / 8, Hh, W / 2]);
  for (const [x, z, sx, sz] of [[0, -W / 2, W + 0.06, 0.06], [-W / 2, 0, 0.06, W + 0.06], [W / 2, 0, 0.06, W + 0.06]] as const) add(g, new THREE.BoxGeometry(sx, 0.05, sz), dark, [x, Hh + 0.025, z]);
  const roof = add(g, new THREE.PlaneGeometry(W, W), glass, [0, Hh + 0.02, 0], [1, 1, 1], [-Math.PI / 2, 0, 0]);
  roof.castShadow = false;
  roof.userData.noBake = true;
  add(g, new THREE.BoxGeometry(0.16, 0.05, 0.16), dark, [0, Hh + 0.045, -W / 2 + 0.08]);
  const light = new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#ef4444', emissiveIntensity: 1.2 });
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), light);
  lamp.position.set(0, Hh + 0.07, -W / 2 + 0.08);
  lamp.userData.noBake = true;
  g.add(lamp);
  anims.push({ kind: 'blink', obj: lamp, mats: [light] });
  return g;
}

function bed(P: Palette) {
  const g = new THREE.Group();
  const metal = P.get('#cbd5e1', { metal: 0.7, rough: 0.3 });
  add(g, new THREE.BoxGeometry(0.42, 0.05, 0.8), metal, [0, 0.16, 0]);
  for (const x of [-0.19, 0.19]) for (const z of [-0.37, 0.37]) add(g, new THREE.CylinderGeometry(0.018, 0.018, 0.16, 8), metal, [x, 0.08, z]);
  add(g, new THREE.BoxGeometry(0.44, 0.3, 0.04), metal, [0, 0.3, -0.4]);
  add(g, new THREE.BoxGeometry(0.4, 0.07, 0.76), P.get('#f8fafc', { rough: 0.7, coat: 0 }), [0, 0.22, 0]);
  add(g, new THREE.CapsuleGeometry(0.05, 0.2, 6, 12), P.get('#ffffff', { rough: 0.8, coat: 0 }), [0, 0.28, -0.28], [1, 1, 0.8], [0, 0, Math.PI / 2]);
  add(g, new THREE.BoxGeometry(0.42, 0.05, 0.44), P.get('#2dd4bf', { rough: 0.7, coat: 0 }), [0, 0.27, 0.15]);
  // cangkir kopi jaga malam
  add(g, new THREE.CylinderGeometry(0.05, 0.04, 0.1, 16), P.get('#f8fafc', { rough: 0.3 }), [0.33, 0.05, 0.3]);
  add(g, new THREE.CylinderGeometry(0.045, 0.045, 0.01, 16), P.get('#5b3a1e', { rough: 0.2 }), [0.33, 0.096, 0.3]);
  return g;
}

function ambulance(P: Palette, anims: ModelAnim[]) {
  const g = new THREE.Group();
  const white = P.get('#f8fafc', { rough: 0.3 });
  const red = P.get('#ef4444', { rough: 0.35 });
  const dark = P.get('#111827', { rough: 0.5 });
  const glass = P.get('#7dd3fc', { rough: 0.1, emissive: '#0ea5e9', ei: 0.15 });
  add(g, new THREE.BoxGeometry(0.4, 0.34, 0.5), white, [0, 0.25, -0.1]);
  add(g, new THREE.BoxGeometry(0.4, 0.24, 0.24), white, [0, 0.2, 0.27]);
  add(g, new THREE.BoxGeometry(0.36, 0.1, 0.02), glass, [0, 0.27, 0.39], [1, 1, 1], [-0.35, 0, 0]);
  add(g, new THREE.BoxGeometry(0.405, 0.05, 0.75), red, [0, 0.2, 0.01]);
  for (const side of [-1, 1]) {
    add(g, new THREE.BoxGeometry(0.01, 0.12, 0.04), red, [side * 0.203, 0.33, -0.12]);
    add(g, new THREE.BoxGeometry(0.01, 0.04, 0.12), red, [side * 0.203, 0.33, -0.12]);
    for (const z of [-0.22, 0.24]) add(g, new THREE.CylinderGeometry(0.07, 0.07, 0.06, 18), dark, [side * 0.19, 0.07, z], [1, 1, 1], [0, 0, Math.PI / 2]);
  }
  const mR = new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#ef4444', emissiveIntensity: 1.5 });
  const mB = new THREE.MeshStandardMaterial({ color: '#3b82f6', emissive: '#3b82f6', emissiveIntensity: 1.5 });
  for (const [x, m] of [[-0.08, mR], [0.08, mB]] as const) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.08), m);
    s.position.set(x, 0.45, 0.06);
    s.userData.noBake = true;
    g.add(s);
  }
  anims.push({ kind: 'blink', obj: g, mats: [mR, mB] });
  return g;
}

/* ---------------- Fabrik ---------------- */
export interface SquareModel {
  group: THREE.Group;
  anims: ModelAnim[];
}

/** Model 3D untuk petak; menghadap +z (diputar ke arah kamera oleh pemanggil) */
export function buildSquareModel(sq: Square, P: Palette): SquareModel | null {
  const anims: ModelAnim[] = [];
  let g: THREE.Group | null = null;
  let keep: THREE.Object3D[] = [];
  switch (sq.type) {
    case 'disease':
      switch (sq.diseaseId) {
        case 'ima':
          g = heart(P, 'ima');
          anims.push({ kind: 'beat', obj: g });
          break;
        case 'gagal-jantung':
          g = heart(P, 'hf');
          anims.push({ kind: 'beat', obj: g });
          break;
        case 'asma':
          g = lungs(P, 'asma');
          break;
        case 'ppok':
          g = lungs(P, 'ppok');
          break;
        case 'pneumonia':
          g = lungs(P, 'pneu');
          break;
        case 'dm2':
          g = pancreas(P);
          break;
        case 'graves':
          g = thyroid(P);
          break;
        case 'cushing':
          g = kidney(P, 'cushing');
          break;
        case 'hepatitis-b':
          g = liver(P, 'hepb');
          break;
        case 'sirosis':
          g = liver(P, 'sirosis');
          break;
        case 'ulkus':
          g = stomach(P);
          break;
        case 'pgk':
          g = kidney(P, 'pgk');
          break;
        case 'nefrotik':
          g = kidney(P, 'nef');
          break;
        case 'bsk':
          g = kidney(P, 'bsk');
          break;
        case 'stroke':
          g = brain(P, 'stroke');
          break;
        case 'epilepsi':
          g = brain(P, 'epi');
          break;
        case 'meningitis':
          g = brain(P, 'men');
          break;
        case 'adb':
          g = rbc(P);
          break;
        case 'tb':
          g = lungs(P, 'tb');
          break;
        case 'dbd': {
          const r = mosquito(P, anims);
          g = r.g;
          keep = [r.keep];
          break;
        }
        case 'ar':
          g = bones(P, 'ar');
          break;
        case 'osteoporosis':
          g = bones(P, 'osteo');
          break;
      }
      break;
    case 'lab':
      g = labModel(P, ['Lab Hematologi', 'Lab Kimia Klinik', 'Lab Mikrobiologi', 'Lab Patologi Anatomi'].indexOf(sq.name));
      break;
    case 'facility':
      g = facilityModel(P, sq.name === 'Ruang Radiologi' ? 0 : 1);
      break;
    case 'clinical':
      g = clipboard(P);
      break;
    case 'chance': {
      const r = questionMark(P, anims);
      g = r.g;
      keep = [r.keep];
      break;
    }
    case 'fee':
      g = coins(P, sq.fee === 200 ? 1 : 0);
      break;
    case 'start':
      g = startGate(P);
      break;
    case 'isolation':
      g = isolationBooth(P, anims);
      break;
    case 'rest':
      g = bed(P);
      break;
    case 'goToIsolation':
      g = ambulance(P, anims);
      break;
  }
  if (!g) return null;
  // Gabungkan mesh statis; bagian beranimasi dibiarkan terpisah
  const animated = new Set<THREE.Object3D>(keep);
  for (const k of keep) bakeGroup(k, (o) => o.userData.side !== undefined);
  for (const a of anims) if (a.kind === 'flap') bakeGroup(a.obj);
  bakeGroup(g, (o) => animated.has(o));
  g.traverse((o) => {
    o.userData.square = sq.index;
  });
  return { group: g, anims };
}
