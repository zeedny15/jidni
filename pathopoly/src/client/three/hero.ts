/**
 * Model 3D hero PATHOPOLY — dibangun secara prosedural dari primitif three.js
 * (tanpa file model eksternal) sehingga ringan, orisinal, dan dapat diwarnai per hero.
 * Gaya chibi: kepala besar, tubuh kecil, pakaian sesuai gelar (scrub bedah, jas dokter,
 * kemeja maba), aksesori, dan "hologram" alat medis yang melayang.
 *
 * Mode `lite` (untuk pion di papan): material standar yang lebih ringan, tanpa hologram,
 * dan mesh digabung per bagian beranimasi sehingga draw call turun drastis.
 */
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { FaceDef, HeroDef } from '../lib/heroes';
import { bakeGroup, canvasTexture, roundRect, toStandardMaterials } from './util';

const { MeshPhysicalMaterial: Phys, MeshStandardMaterial: Std } = THREE;

export interface HeroRig {
  def: HeroDef;
  root: THREE.Group;
  /** Perbarui animasi; look = arah pandang (−1..1) */
  update(t: number, dt: number, look: { x: number; y: number }): void;
  wave(): void;
  cheer(): void;
  enter(): void;
  /**
   * Mulai dansa bergaya funk Brasil (koreografi orisinal) sepanjang `beats` ketukan.
   * `beatClock` (opsional) memberi posisi ketukan saat ini agar gerakan pas dengan irama audio.
   */
  dance(bpm: number, beats: number, beatClock?: () => number): void;
  /** Hentikan dansa dengan transisi halus ke pose santai */
  stopDance(): void;
  dancing(): boolean;
  setPropVisible(v: boolean): void;
  dispose(): void;
}

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, p?: [number, number, number], r?: [number, number, number], s?: [number, number, number]) {
  const m = new THREE.Mesh(geo, mat);
  if (p) m.position.set(...p);
  if (r) m.rotation.set(...r);
  if (s) m.scale.set(...s);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

const shade = (hex: string, k: number) => new THREE.Color(hex).multiplyScalar(k);

const glow = (color: string, intensity = 2.4) => new Std({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.35, metalness: 0.1 });

/** Otak bergaya: belahan dengan lekukan girus (dipakai hologram & organ papan) */
export function brainGeometry(r = 0.2, seg = 40) {
  const g = new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75));
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = v.clone().normalize();
    const f = Math.sin(n.x * 9 + n.y * 4) * Math.sin(n.z * 11 - n.y * 6) + Math.sin(n.y * 13 + n.z * 5) * 0.6;
    v.multiplyScalar(1 + f * 0.045);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

/** Hologram alat yang melayang di sisi hero */
function buildProp(def: HeroDef): { obj: THREE.Group; beat: boolean; bubbles?: THREE.Mesh[] } {
  const g = new THREE.Group();
  const beat = false;
  switch (def.prop) {
    case 'brain': {
      const m = glow('#ff9fb8', 1.15);
      for (const side of [-1, 1]) {
        const h = mesh(brainGeometry(0.15), m, [side * 0.075, 0, 0], [0, 0, 0], [0.62, 0.85, 1.05]);
        g.add(h);
      }
      g.add(mesh(new THREE.SphereGeometry(0.06, 16, 12), glow('#ff7fa3', 1), [0, -0.1, -0.1], [0, 0, 0], [1.4, 0.8, 1]));
      g.add(mesh(new THREE.CylinderGeometry(0.03, 0.022, 0.14, 12), glow('#ff7fa3', 1), [0, -0.17, -0.03], [0.3, 0, 0]));
      g.add(mesh(new THREE.TorusGeometry(0.27, 0.008, 8, 64), glow('#7ff7e6', 2.2), [0, 0, 0], [Math.PI / 2.4, 0, 0]));
      break;
    }
    case 'bone': {
      const m = glow('#fff3d6', 1.05);
      const b = new THREE.Group();
      b.add(mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.42, 16), m));
      for (const y of [-1, 1]) for (const x of [-1, 1]) b.add(mesh(new THREE.SphereGeometry(0.068, 16, 12), m, [x * 0.045, y * 0.23, 0]));
      b.rotation.z = 0.8;
      g.add(b);
      g.add(mesh(new THREE.TorusGeometry(0.28, 0.008, 8, 64), glow('#fdba74', 2.2), [0, 0, 0], [Math.PI / 2.3, 0, 0]));
      break;
    }
    case 'chart': {
      const a = glow('#c4b5fd', 1.5);
      const b = glow('#5eead4', 1.8);
      g.add(mesh(new THREE.BoxGeometry(0.42, 0.015, 0.14), glow('#ede9fe', 0.9), [0, -0.16, 0]));
      [0.12, 0.22, 0.3].forEach((h, i) => g.add(mesh(new THREE.BoxGeometry(0.08, h, 0.08), i === 2 ? b : a, [-0.13 + i * 0.13, -0.15 + h / 2, 0])));
      const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.18, -0.02, 0.06), new THREE.Vector3(-0.05, 0.05, 0.06), new THREE.Vector3(0.05, 0.03, 0.06), new THREE.Vector3(0.2, 0.2, 0.06)]);
      g.add(mesh(new THREE.TubeGeometry(curve, 24, 0.012, 8), glow('#fde047', 2.2)));
      g.add(mesh(new THREE.ConeGeometry(0.03, 0.06, 12), glow('#fde047', 2.2), [0.21, 0.22, 0.06], [0, 0, -0.75]));
      break;
    }
    case 'book': {
      const cover = glow('#60a5fa', 1.1);
      const page = glow('#f8fafc', 0.8);
      for (const side of [-1, 1]) {
        const half = new THREE.Group();
        half.add(mesh(new THREE.BoxGeometry(0.2, 0.01, 0.28), cover, [side * 0.1, 0, 0]));
        half.add(mesh(new THREE.BoxGeometry(0.185, 0.025, 0.26), page, [side * 0.1, 0.016, 0]));
        half.rotation.z = side * -0.32;
        g.add(half);
      }
      g.rotation.x = 1.1;
      break;
    }
    case 'pencil': {
      const body = new THREE.Group();
      body.add(mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.36, 6), glow('#facc15', 1.1)));
      body.add(mesh(new THREE.ConeGeometry(0.045, 0.1, 6), glow('#f5d0a0', 0.9), [0, -0.23, 0], [Math.PI, 0, 0]));
      body.add(mesh(new THREE.ConeGeometry(0.016, 0.035, 8), glow('#334155', 0.6), [0, -0.27, 0], [Math.PI, 0, 0]));
      body.add(mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.05, 12), glow('#cbd5e1', 1), [0, 0.2, 0]));
      body.add(mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.05, 12), glow('#f9a8d4', 1.1), [0, 0.25, 0]));
      body.rotation.z = -0.7;
      g.add(body);
      g.add(mesh(new THREE.TorusGeometry(0.27, 0.008, 8, 64), glow('#fde68a', 2.2), [0, 0, 0], [Math.PI / 2.3, 0, 0]));
      break;
    }
    case 'virus': {
      const core = glow('#ff8a8a', 1.2);
      const tip = glow('#5cf2b0', 2.2);
      g.add(mesh(new THREE.IcosahedronGeometry(0.17, 3), core));
      const ico = new THREE.IcosahedronGeometry(1, 0);
      const pos = ico.getAttribute('position');
      const seen = new Set<string>();
      for (let i = 0; i < pos.count; i++) {
        const v = new THREE.Vector3().fromBufferAttribute(pos, i).normalize();
        const k = v.toArray().map((x) => x.toFixed(2)).join();
        if (seen.has(k)) continue;
        seen.add(k);
        const stalk = mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.12, 8), core);
        stalk.position.copy(v.clone().multiplyScalar(0.22));
        stalk.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v);
        g.add(stalk);
        const ball = mesh(new THREE.SphereGeometry(0.035, 12, 8), tip);
        ball.position.copy(v.clone().multiplyScalar(0.29));
        g.add(ball);
      }
      ico.dispose();
      break;
    }
  }
  return { obj: g, beat };
}

/**
 * Kepala lonjong: separuh bawah dipanjangkan sedikit dan menyempit ke dagu (rahang
 * bentuk V lembut), dagu sedikit maju. Mata/hidung hampir tidak bergeser.
 */
function shapedHead(r: number, face: FaceDef, w: number, h: number) {
  const g = new THREE.SphereGeometry(r, w, h);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const ny = v.y / r;
    if (ny < 0) {
      const t = -ny;
      const front = Math.max(0, v.z / r);
      v.x *= 1 - face.jaw * 0.3 * t ** 1.7;
      v.y *= 1 + face.long * 0.13 * t ** 1.4;
      v.z += face.long * 0.025 * front * t * t;
    } else if (ny < 0.35) {
      // tulang pipi/pelipis sedikit tegas
      const k = 1 - Math.abs(ny - 0.12) / 0.23;
      if (k > 0) v.x *= 1 + 0.02 * k;
    }
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

/**
 * Tekstur rambut bergelombang: permukaan digeser sepanjang normal dengan pola gelombang
 * searah aliran rambut sehingga tampak bertekstur (bukan bola licin).
 */
function wavyGeometry(src: THREE.BufferGeometry, amp: number, freq: number, seed: number) {
  src.deleteAttribute('uv');
  src.deleteAttribute('normal');
  const g = mergeVertices(src);
  src.dispose();
  g.computeVertexNormals();
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  const n = g.getAttribute('normal') as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  const nv = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    nv.fromBufferAttribute(n, i);
    const f =
      0.6 * Math.sin(v.x * freq + v.z * freq * 0.35 + seed) +
      0.4 * Math.sin(v.y * freq * 1.4 - v.x * freq * 0.6 + seed * 1.7) * Math.sin(v.z * freq * 0.9 + seed * 0.6) +
      0.22 * Math.sin(v.x * freq * 2.6 - v.z * freq * 1.1 + seed * 2.3) * Math.sin(v.y * freq * 2.2 + seed); // tekstur halus
    v.addScaledVector(nv, f * amp);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

/**
 * Kulit bola parsial dengan batas atas/bawah yang berubah mengikuti sudut keliling (phi):
 * dipakai untuk rambut pendek samping/belakang yang garis bawahnya melengkung
 * (tinggi di atas telinga, turun di tengkuk). Konvensi sudut sama dengan SphereGeometry.
 */
function shellGeometry(r: number, ph0: number, ph1: number, t0: (phi: number) => number, t1: (phi: number) => number, ws: number, hs: number, grad?: [THREE.Color, THREE.Color]) {
  const pos: number[] = [];
  const col: number[] = [];
  const c = new THREE.Color();
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let iy = 0; iy <= hs; iy++) {
    for (let ix = 0; ix <= ws; ix++) {
      const phi = ph0 + (ix / ws) * (ph1 - ph0);
      const a = t0(phi);
      const th = a + (iy / hs) * (t1(phi) - a);
      const x = -Math.cos(phi) * Math.sin(th);
      const y = Math.cos(th);
      const z = Math.sin(phi) * Math.sin(th);
      pos.push(x * r, y * r, z * r);
      nor.push(x, y, z);
      uv.push(ix / ws, 1 - iy / hs);
      if (grad) {
        c.copy(grad[0]).lerp(grad[1], (iy / hs) ** 0.8);
        col.push(c.r, c.g, c.b);
      }
    }
  }
  const row = ws + 1;
  for (let iy = 0; iy < hs; iy++) {
    for (let ix = 0; ix < ws; ix++) {
      const a = iy * row + ix + 1;
      const b = iy * row + ix;
      const c = (iy + 1) * row + ix;
      const d = (iy + 1) * row + ix + 1;
      idx.push(a, b, d, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (grad) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

/** Senyum lebar memperlihatkan gigi atas, bibir penuh (digambar sebagai stiker melengkung) */
function smileTexture(lips: string) {
  return canvasTexture(256, 128, (g) => {
    g.clearRect(0, 0, 256, 128);
    const lipPath = () => {
      g.beginPath();
      g.moveTo(18, 46);
      g.bezierCurveTo(60, 30, 104, 22, 128, 32); // bibir atas, busur cupid
      g.bezierCurveTo(152, 22, 196, 30, 238, 46);
      g.bezierCurveTo(212, 104, 170, 120, 128, 120); // bibir bawah penuh
      g.bezierCurveTo(86, 120, 44, 104, 18, 46);
      g.closePath();
    };
    g.fillStyle = lips;
    lipPath();
    g.fill();
    // rongga mulut
    g.beginPath();
    g.moveTo(30, 50);
    g.bezierCurveTo(80, 42, 176, 42, 226, 50);
    g.bezierCurveTo(196, 96, 160, 104, 128, 104);
    g.bezierCurveTo(96, 104, 60, 96, 30, 50);
    g.closePath();
    g.fillStyle = '#3d151b';
    g.fill();
    g.save();
    g.clip();
    // gigi atas
    g.fillStyle = '#f6f1e8';
    g.beginPath();
    g.moveTo(26, 46);
    g.bezierCurveTo(80, 40, 176, 40, 230, 46);
    g.bezierCurveTo(200, 78, 160, 80, 128, 80);
    g.bezierCurveTo(96, 80, 56, 78, 26, 46);
    g.fill();
    g.strokeStyle = 'rgba(150,140,130,0.55)';
    g.lineWidth = 2;
    for (const x of [100, 128, 156]) {
      g.beginPath();
      g.moveTo(x, 44);
      g.lineTo(x + (x - 128) * 0.06, 76);
      g.stroke();
    }
    // lidah samar
    g.fillStyle = '#a2434c';
    g.beginPath();
    g.ellipse(128, 104, 46, 12, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
    // kilau bibir bawah
    g.fillStyle = 'rgba(255,255,255,0.18)';
    g.beginPath();
    g.ellipse(128, 112, 34, 4, 0, 0, Math.PI * 2);
    g.fill();
  });
}

/** Papan nama kardus khas ospek */
function ospekTexture(name: string) {
  return canvasTexture(256, 192, (g) => {
    g.fillStyle = '#c9a36b';
    g.fillRect(0, 0, 256, 192);
    g.globalAlpha = 0.18;
    for (let i = 0; i < 16; i++) {
      g.fillStyle = i % 2 ? '#8a6a3a' : '#e6c48e';
      g.fillRect(0, i * 12, 256, 6);
    }
    g.globalAlpha = 1;
    g.strokeStyle = '#3a2a18';
    g.lineWidth = 5;
    roundRect(g, 10, 10, 236, 172, 10);
    g.stroke();
    g.fillStyle = '#1d1a16';
    g.textAlign = 'center';
    g.font = '900 54px "Comic Sans MS", "Chalkboard SE", "Exo 2", sans-serif';
    g.fillText(name.toUpperCase(), 128, 92);
    g.font = '700 28px "Comic Sans MS", "Chalkboard SE", "Exo 2", sans-serif';
    g.fillStyle = '#b91c1c';
    g.fillText('MABA FK', 128, 140);
    g.fillStyle = '#1d1a16';
    g.beginPath();
    g.arc(214, 42, 10, 0, Math.PI * 2);
    g.fill();
  });
}

export function createHero(def: HeroDef, opts: { lite?: boolean } = {}): HeroRig {
  const lite = !!opts.lite;
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(x: T) => (disposables.push(x), x);
  const seg = (n: number) => (lite ? Math.max(8, Math.round(n * 0.6)) : n);

  // ---------- Material ----------
  const skin = track(new Phys({ color: def.skin, roughness: 0.55, sheen: 0.6, sheenColor: new THREE.Color('#ffd7c4'), sheenRoughness: 0.5 }));
  const coat = track(new Phys({ color: '#d9e1ea', roughness: 0.72, sheen: 0.22, sheenColor: new THREE.Color('#ffffff'), sheenRoughness: 0.7, side: THREE.DoubleSide }));
  const scrub = track(new Phys({ color: def.scrub, roughness: 0.62, sheen: 0.5, sheenColor: shade(def.scrub, 1.3), sheenRoughness: 0.6 }));
  const pantsColor = def.pants ?? (def.outfit === 'coat' ? '#25324a' : def.scrub);
  const pants = track(new Phys({ color: pantsColor, roughness: 0.66, sheen: 0.35, sheenColor: new THREE.Color('#8aa0c8') }));
  const shoe = track(new Phys({ color: def.outfit === 'shirt' ? '#16181d' : '#dfe5ee', roughness: def.outfit === 'shirt' ? 0.3 : 0.45, clearcoat: def.outfit === 'shirt' ? 0.9 : 0.4 }));
  const sole = track(new Std({ color: def.outfit === 'shirt' ? '#3a3f4a' : def.color, roughness: 0.45 }));
  const hair = track(new Phys({ color: def.hair, roughness: def.hairStyle === 'wavy' ? 0.5 : 0.4, clearcoat: def.hairStyle === 'sidepart' || def.hairStyle === 'slick' ? 0.8 : def.hairStyle === 'wavy' ? 0.15 : 0.35, clearcoatRoughness: 0.4, sheen: def.hairStyle === 'wavy' ? 0.25 : 0.4, sheenColor: shade(def.hair, 2.4) }));
  const eyeMat = track(new Phys({ color: '#10131f', roughness: 0.08, clearcoat: 1 }));
  const irisMat = track(new Std({ color: shade(def.color, 0.75), roughness: 0.2, emissive: def.color, emissiveIntensity: 0.25 }));
  const white = track(new Std({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.9 }));
  const mouth = track(new Std({ color: '#7a2c33', roughness: 0.5 }));
  const blush = track(new THREE.MeshBasicMaterial({ color: '#ff8fa0', transparent: true, opacity: 0.34, depthWrite: false }));
  const accent = track(new Std({ color: def.color, roughness: 0.4, emissive: def.color, emissiveIntensity: 0.25 }));
  const metal = track(new Std({ color: '#cfd6e2', metalness: 0.95, roughness: 0.22 }));
  const darkMetal = track(new Std({ color: '#1f2532', metalness: 0.6, roughness: 0.32 }));

  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const S = (r: number, w = 24, h = 16) => track(new THREE.SphereGeometry(r, seg(w), seg(h)));

  // ---------- Kaki ----------
  // Kaki berporos di pinggul (y = HIP) agar bisa melangkah & menekuk saat berdansa
  const HIP = 0.45;
  const legs: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(side * 0.12, HIP, 0);
    leg.add(mesh(track(new THREE.CapsuleGeometry(0.105, 0.24, 6, seg(16))), pants, [0, 0.3 - HIP, 0]));
    leg.add(mesh(S(0.12), shoe, [0, 0.085 - HIP, 0.04], [0, 0, 0], [1, 0.64, 1.42]));
    leg.add(mesh(track(new THREE.CylinderGeometry(0.12, 0.125, 0.03, seg(24))), sole, [0, 0.02 - HIP, 0.04], [0, 0, 0], [1, 1, 1.42]));
    legs.push(leg);
    body.add(leg);
  }
  body.add(mesh(track(new THREE.CylinderGeometry(0.255, 0.25, 0.16, seg(32))), pants, [0, 0.48, 0]));

  // ---------- Tubuh ----------
  const torso = new THREE.Group();
  body.add(torso);
  const top = def.outfit === 'shirt' ? track(new Phys({ color: def.scrub, roughness: 0.55, sheen: 0.3, sheenColor: new THREE.Color('#ffffff') })) : scrub;
  torso.add(mesh(track(new THREE.CapsuleGeometry(0.27, 0.3, 10, seg(32))), top, [0, 0.8, 0], [0, 0, 0], [1, 1, 0.82]));
  const onBody = (theta: number, y: number, r: number) => [Math.sin(theta) * r, y, Math.cos(theta) * r * 0.82] as [number, number, number];

  if (def.outfit === 'shirt' || def.tie) {
    // Kerah kemeja
    const collarMat = def.outfit === 'shirt' ? top : track(new Std({ color: def.scrub, roughness: 0.55 }));
    for (const side of [-1, 1]) {
      torso.add(mesh(track(new THREE.BoxGeometry(0.11, 0.05, 0.02)), collarMat, [side * 0.07, 1.17, 0.19], [-0.6, side * 0.5, side * -0.5]));
    }
  } else {
    // Kerah V scrub
    torso.add(mesh(track(new THREE.CylinderGeometry(0.0, 0.085, 0.16, 3)), skin, [0, 1.13, 0.205], [-0.25, Math.PI / 3, Math.PI], [1, 1, 0.35]));
  }
  if (def.outfit === 'shirt') {
    // Kancing, saku, dan sabuk (kemeja dimasukkan ke celana)
    const btn = track(new Std({ color: '#cbd5e1', roughness: 0.3 }));
    for (let i = 0; i < 4; i++) torso.add(mesh(S(0.012, 8, 6), btn, [0, 1.06 - i * 0.13, 0.226 - Math.abs(0.85 - (1.06 - i * 0.13)) * 0.05]));
    torso.add(mesh(track(new THREE.BoxGeometry(0.1, 0.09, 0.012)), top, onBody(0.45, 0.94, 0.272), [0, 0.45, 0]));
    if (def.belt) {
      const leather = track(new Phys({ color: '#14110f', roughness: 0.35, clearcoat: 0.6 }));
      torso.add(mesh(track(new THREE.CylinderGeometry(0.262, 0.262, 0.055, seg(32))), leather, [0, 0.55, 0], [0, 0, 0], [1, 1, 0.86]));
      torso.add(mesh(track(new THREE.BoxGeometry(0.075, 0.055, 0.02)), metal, [0, 0.55, 0.226]));
      torso.add(mesh(track(new THREE.BoxGeometry(0.045, 0.03, 0.022)), leather, [0, 0.55, 0.228]));
    }
  }
  if (def.tie) {
    const tieMat = track(new Phys({ color: def.tie, roughness: 0.4, clearcoat: 0.5 }));
    torso.add(mesh(track(new THREE.BoxGeometry(0.055, 0.045, 0.03)), tieMat, [0, 1.15, 0.205], [-0.25, 0, 0]));
    const blade = mesh(track(new THREE.CylinderGeometry(0.045, 0.02, 0.3, 4)), tieMat, [0, 0.98, 0.226], [-0.05, Math.PI / 4, Math.PI], [1, 1, 0.3]);
    torso.add(blade);
  }

  if (def.outfit === 'coat') {
    const prof = [
      [0.36, 0.4],
      [0.385, 0.46],
      [0.37, 0.62],
      [0.345, 0.82],
      [0.325, 0.98],
      [0.29, 1.1],
      [0.2, 1.19],
      [0.13, 1.23],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    const gap = def.tie ? 0.78 : 0.62;
    const lathe = mesh(track(new THREE.LatheGeometry(prof, seg(48), gap / 2, Math.PI * 2 - gap)), coat, [0, 0, 0], [0, 0, 0], [1, 1, 0.86]);
    torso.add(lathe);
    for (const side of [-1, 1]) {
      torso.add(mesh(track(new THREE.BoxGeometry(0.085, 0.24, 0.025)), coat, [side * 0.11, 1.07, 0.27], [-0.32, side * 0.25, side * 0.42]));
    }
    const onCoat = (theta: number, y: number, r: number) => [Math.sin(theta) * r, y, Math.cos(theta) * r * 0.86] as [number, number, number];
    for (const side of [-1, 1]) {
      const p = mesh(track(new THREE.BoxGeometry(0.13, 0.1, 0.014)), coat, onCoat(side * 0.62, 0.58, 0.385));
      p.rotation.y = side * 0.62;
      torso.add(p);
    }
    const badge = new THREE.Group();
    badge.add(mesh(track(new THREE.BoxGeometry(0.085, 0.11, 0.012)), white));
    badge.add(mesh(track(new THREE.BoxGeometry(0.085, 0.03, 0.014)), accent, [0, 0.04, 0.001]));
    badge.position.set(...onCoat(0.62, 0.96, 0.33));
    badge.rotation.y = 0.55;
    torso.add(badge);
    torso.add(mesh(track(new THREE.CylinderGeometry(0.009, 0.009, 0.09, 8)), accent, onCoat(-0.6, 0.94, 0.335), [0, -0.6, 0]));
  } else if (def.outfit === 'scrubs') {
    torso.add(mesh(track(new THREE.BoxGeometry(0.12, 0.1, 0.015)), track(new Std({ color: shade(def.scrub, 0.85), roughness: 0.6 })), [0.13, 0.93, 0.215], [0, 0.35, 0]));
  }

  // ---------- Stetoskop ----------
  if (def.stethoscope) {
    const tubeMat = track(new Phys({ color: '#20293a', roughness: 0.35, clearcoat: 0.6 }));
    const curve = new THREE.CatmullRomCurve3(
      [
        [-0.07, 0.86, 0.29],
        [-0.15, 1.0, 0.27],
        [-0.17, 1.16, 0.12],
        [-0.08, 1.24, -0.1],
        [0.08, 1.24, -0.1],
        [0.17, 1.16, 0.12],
        [0.15, 1.02, 0.27],
        [0.11, 0.93, 0.29],
      ].map((p) => new THREE.Vector3(...p)),
    );
    torso.add(mesh(track(new THREE.TubeGeometry(curve, seg(64), 0.017, 8)), tubeMat));
    const tail = new THREE.CatmullRomCurve3([[-0.07, 0.86, 0.29], [-0.02, 0.76, 0.32], [0.03, 0.7, 0.33]].map((p) => new THREE.Vector3(...p)));
    torso.add(mesh(track(new THREE.TubeGeometry(tail, 16, 0.017, 8)), tubeMat));
    torso.add(mesh(track(new THREE.CylinderGeometry(0.05, 0.05, 0.03, seg(24))), metal, [0.04, 0.67, 0.335], [Math.PI / 2, 0, 0]));
    torso.add(mesh(S(0.022, 12, 8), metal, [0.11, 0.92, 0.3]));
  }

  // ---------- Masker bedah tergantung di leher ----------
  if (def.mask) {
    const maskMat = track(new Phys({ color: '#9fd8ee', roughness: 0.8, sheen: 0.5, sheenColor: new THREE.Color('#ffffff'), side: THREE.DoubleSide }));
    torso.add(mesh(track(new THREE.CylinderGeometry(0.2, 0.19, 0.13, seg(24), 1, true, -0.75, 1.5)), maskMat, [0, 1.15, 0.02], [0.18, 0, 0], [1, 1, 1.05]));
    for (let i = 0; i < 3; i++) torso.add(mesh(track(new THREE.TorusGeometry(0.196, 0.003, 4, seg(24), 1.3)), track(new Std({ color: '#7cc3df' })), [0, 1.11 + i * 0.035, 0.03], [Math.PI / 2 + 0.18, 0, Math.PI / 2 - 0.65]));
  }

  // ---------- Papan nama ospek ----------
  if (def.ospek) {
    const card = track(new Std({ color: '#b48a52', roughness: 0.9 }));
    const tex = track(ospekTexture(def.short));
    const face = track(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
    const tag = new THREE.Group();
    tag.add(mesh(track(new THREE.BoxGeometry(0.34, 0.255, 0.012)), card));
    const plane = mesh(track(new THREE.PlaneGeometry(0.33, 0.245)), face, [0, 0, 0.0065]);
    plane.castShadow = false;
    tag.add(plane);
    tag.position.set(0, 0.86, 0.265);
    tag.rotation.x = -0.1;
    torso.add(tag);
    const rope = track(new Phys({ color: '#e7dcc4', roughness: 0.9 }));
    const string = new THREE.CatmullRomCurve3(
      [
        [-0.14, 0.97, 0.27],
        [-0.19, 1.12, 0.14],
        [-0.12, 1.24, -0.08],
        [0.12, 1.24, -0.08],
        [0.19, 1.12, 0.14],
        [0.14, 0.97, 0.27],
      ].map((p) => new THREE.Vector3(...p)),
    );
    torso.add(mesh(track(new THREE.TubeGeometry(string, seg(40), 0.007, 6)), rope));
  }

  // ---------- Ransel ----------
  if (def.backpack) {
    const bag = track(new Phys({ color: def.backpack, roughness: 0.55, sheen: 0.5, sheenColor: shade(def.backpack, 1.3) }));
    const bagDark = track(new Std({ color: shade(def.backpack, 0.72), roughness: 0.6 }));
    torso.add(mesh(track(new THREE.CapsuleGeometry(0.2, 0.2, 8, seg(20))), bag, [0, 0.84, -0.33], [0, 0, 0], [1.15, 1, 0.62]));
    torso.add(mesh(track(new THREE.CapsuleGeometry(0.11, 0.06, 6, seg(16))), bagDark, [0, 0.72, -0.45], [0, 0, 0], [1.2, 1, 0.5]));
    torso.add(mesh(track(new THREE.TorusGeometry(0.06, 0.012, 6, 16, Math.PI)), bagDark, [0, 1.12, -0.32], [0, 0, 0]));
    for (const side of [-1, 1]) {
      const strap = new THREE.CatmullRomCurve3(
        [
          [side * 0.15, 0.68, -0.18],
          [side * 0.2, 0.7, 0.12],
          [side * 0.19, 0.92, 0.24],
          [side * 0.17, 1.12, 0.17],
          [side * 0.15, 1.2, -0.05],
          [side * 0.14, 1.12, -0.22],
        ].map((p) => new THREE.Vector3(...p)),
      );
      torso.add(mesh(track(new THREE.TubeGeometry(strap, seg(32), 0.028, 6)), bagDark, [0, 0, 0], [0, 0, 0], [1, 1, 1]));
    }
  }

  // ---------- Lengan ----------
  // Lengan berporos di bahu dengan sendi siku (ELBOW di bawah bahu)
  const ELBOW = -0.21;
  const arms: THREE.Group[] = [];
  const elbows: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.33, 1.13, 0);
    const elbow = new THREE.Group();
    elbow.position.y = ELBOW;
    if (def.outfit === 'coat' || def.outfit === 'shirt') {
      const sleeve = def.outfit === 'coat' ? coat : top;
      pivot.add(mesh(track(new THREE.CapsuleGeometry(0.088, 0.13, 6, seg(16))), sleeve, [0, -0.12, 0]));
      elbow.add(mesh(track(new THREE.CapsuleGeometry(0.086, 0.12, 6, seg(16))), sleeve, [0, -0.07, 0]));
      elbow.add(mesh(track(new THREE.CylinderGeometry(0.094, 0.094, 0.05, seg(20))), sleeve, [0, -0.35 - ELBOW, 0]));
    } else {
      pivot.add(mesh(track(new THREE.CapsuleGeometry(0.094, 0.08, 6, seg(16))), scrub, [0, -0.08, 0]));
      pivot.add(mesh(track(new THREE.CapsuleGeometry(0.07, 0.08, 6, seg(16))), skin, [0, -0.17, 0]));
      elbow.add(mesh(track(new THREE.CapsuleGeometry(0.07, 0.12, 6, seg(16))), skin, [0, -0.06, 0]));
    }
    elbow.add(mesh(S(0.078, 20, 14), skin, [0, -0.43 - ELBOW, 0.01], [0, 0, 0], [1, 1.12, 0.9]));
    pivot.add(elbow);
    pivot.rotation.z = side * 0.16;
    arms.push(pivot);
    elbows.push(elbow);
    body.add(pivot);
  }
  const [armL, armR] = arms;
  const [elbowL, elbowR] = elbows;

  // ---------- Kepala ----------
  body.add(mesh(track(new THREE.CylinderGeometry(0.075, 0.085, 0.12, seg(16))), skin, [0, 1.25, 0]));
  const head = new THREE.Group();
  head.position.set(0, 1.3, 0);
  body.add(head);
  const H = (x: number, y: number, z: number) => [x, y + 0.3, z] as [number, number, number];
  const face = def.face;
  head.add(mesh(face ? track(shapedHead(0.4, face, seg(48), seg(32))) : S(0.4, 48, 32), skin, H(0, 0, 0), [0, 0, 0], [1, 0.95, 0.94]));
  const earK = face?.ear ?? 1;
  for (const side of [-1, 1]) head.add(mesh(S(0.075, 16, 12), skin, H(side * (0.39 + (earK - 1) * 0.05), -0.035, -0.01), [0, 0, side * -0.08], [0.55 * (face ? 1.1 : 1), earK, 0.8 * earK]));

  const eyes: THREE.Group[] = [];
  if (!face) {
    for (const side of [-1, 1]) {
      const e = new THREE.Group();
      e.position.set(...H(side * 0.145, -0.035, 0.333));
      e.rotation.y = side * 0.38;
      e.add(mesh(S(0.064, 24, 16), eyeMat, [0, 0, 0], [0, 0, 0], [0.84, 1.18, 0.55]));
      e.add(mesh(S(0.04, 20, 12), irisMat, [0, -0.018, 0.016], [0, 0, 0], [0.9, 1, 0.5]));
      e.add(mesh(S(0.019, 12, 8), white, [0.018 * -side + 0.006, 0.03, 0.032]));
      e.add(mesh(S(0.009, 8, 6), white, [-0.014, -0.028, 0.034]));
      eyes.push(e);
      head.add(e);
      const browColor = def.hairStyle === 'gray' ? hair : def.surgicalCap ? track(new Std({ color: '#1b1620', roughness: 0.6 })) : hair;
      head.add(mesh(track(new THREE.CapsuleGeometry(0.012, 0.075, 4, 8)), browColor, H(side * 0.15, 0.085, 0.345), [0, side * 0.35, Math.PI / 2 + side * 0.12]));
      const cheek = mesh(track(new THREE.CircleGeometry(0.055, 24)), blush, H(side * 0.235, -0.135, 0.29));
      cheek.rotation.y = side * 0.62;
      cheek.castShadow = false;
      head.add(cheek);
    }
    head.add(mesh(S(0.024, 12, 8), skin, H(0, -0.09, 0.372)));
    head.add(mesh(track(new THREE.TorusGeometry(0.046, 0.011, 8, 20, Math.PI)), mouth, H(0, -0.175, 0.352), [-0.3, 0, Math.PI]));
  } else {
    // ---- Wajah khusus: mata almond agak sayu, alis tebal, hidung bulat, senyum lebar ----
    const sclera = track(new Std({ color: '#f2ede6', roughness: 0.3 }));
    const irisF = track(new Phys({ color: face.iris, roughness: 0.15, clearcoat: 1 }));
    const lashMat = track(new Std({ color: '#120d10', roughness: 0.6 }));
    const skinDark = track(new Phys({ color: shade(def.skin, 0.78), roughness: 0.6 }));
    const lidGeo = track(new THREE.SphereGeometry(0.066, seg(24), seg(12), 0, Math.PI * 2, 0, 1.2));
    for (const side of [-1, 1]) {
      const e = new THREE.Group();
      e.position.set(...H(side * 0.142, -0.04, 0.334));
      e.rotation.set(0, side * 0.38, side * 0.07);
      e.scale.setScalar(1.1);
      e.add(mesh(S(0.062, 24, 16), sclera, [0, 0, 0], [0, 0, 0], [1.08, 0.74, 0.5]));
      e.add(mesh(S(0.038, 20, 14), irisF, [0, -0.004, 0.018], [0, 0, 0], [0.92, 0.95, 0.45]));
      e.add(mesh(S(0.019, 12, 8), eyeMat, [0, -0.004, 0.026], [0, 0, 0], [1, 1, 0.4]));
      e.add(mesh(S(0.011, 10, 6), white, [0.012 * -side + 0.004, 0.011, 0.034]));
      e.add(mesh(S(0.005, 8, 6), white, [-0.01 * -side, -0.016, 0.034]));
      // kelopak atas (agak sayu) + garis bulu mata
      e.add(mesh(lidGeo, skin, [0, 0.003, 0.004], [0.18, 0, 0], [1.1, 0.78, 0.6]));
      e.add(mesh(track(new THREE.TorusGeometry(0.062, 0.0065, 6, seg(24), Math.PI)), lashMat, [0, -0.006, 0.02], [0, 0, 0], [1.1, 0.42, 1]));
      // lipatan kelopak
      e.add(mesh(track(new THREE.TorusGeometry(0.064, 0.0035, 5, seg(20), Math.PI * 0.8)), skinDark, [0.003 * side, 0.014, 0.022], [0, 0, Math.PI * 0.1], [1.05, 0.42, 1]));
      eyes.push(e);
      head.add(e);
      // alis tebal, hampir lurus, ekor sedikit turun
      head.add(mesh(track(new THREE.CapsuleGeometry(0.017, 0.07, 4, 10)), hair, H(side * 0.135, 0.068, 0.35), [0, side * 0.32, Math.PI / 2 + side * 0.06], [1, 1, 0.55]));
      head.add(mesh(track(new THREE.CapsuleGeometry(0.012, 0.045, 4, 8)), hair, H(side * 0.205, 0.062, 0.318), [0, side * 0.62, Math.PI / 2 - side * 0.28], [1, 1, 0.55]));
      const cheek = mesh(track(new THREE.CircleGeometry(0.05, 24)), blush, H(side * 0.235, -0.14, 0.29));
      cheek.rotation.y = side * 0.62;
      cheek.scale.setScalar(0.9);
      cheek.castShadow = false;
      cheek.material = track(new THREE.MeshBasicMaterial({ color: '#e07a72', transparent: true, opacity: 0.16, depthWrite: false }));
      head.add(cheek);
      // cuping hidung
      head.add(mesh(S(0.02, 12, 8), skin, H(side * 0.031, -0.112, 0.356), [0, 0, 0], [1, 0.85, 0.9]));
      head.add(mesh(S(0.0075, 8, 6), track(new Std({ color: '#4a2219', roughness: 0.8 })), H(side * 0.017, -0.124, 0.382), [0, 0, 0], [1.4, 0.6, 1]));
      // tulang rahang & dagu (bayangan halus)
    }
    // batang & ujung hidung bulat
    head.add(mesh(track(new THREE.CapsuleGeometry(0.012, 0.05, 4, 8)), skin, H(0, -0.05, 0.372), [-0.12, 0, 0]));
    head.add(mesh(S(0.03, 16, 12), skin, H(0, -0.1, 0.374), [0, 0, 0], [1.22, 0.95, 0.95]));
    // senyum: stiker melengkung mengikuti permukaan wajah bagian bawah
    const R = 0.34;
    const arc = 0.52;
    const smile = new THREE.Group();
    smile.position.set(...H(0, -0.19, 0.326 + face.long * 0.012));
    smile.rotation.x = 0.5;
    const smileMat = track(new THREE.MeshStandardMaterial({ map: track(smileTexture(face.lips)), transparent: true, roughness: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    const sm = mesh(track(new THREE.CylinderGeometry(R, R, 0.088, seg(20), 1, true, -arc / 2, arc)), smileMat, [0, 0, -R + 0.006]);
    sm.castShadow = false;
    smile.add(sm);
    head.add(smile);
  }
  if (def.mustache) {
    for (const side of [-1, 1]) head.add(mesh(S(0.05, 14, 10), hair, H(side * 0.045, -0.13, 0.365), [0, 0, side * -0.35], [1.1, 0.42, 0.55]));
  }

  // ---------- Rambut ----------
  const cap = (thetaLen: number, tilt = -0.5, scl: [number, number, number] = [1.02, 0.97, 0.97]) => head.add(mesh(track(new THREE.SphereGeometry(0.425, seg(48), seg(24), 0, Math.PI * 2, 0, thetaLen)), hair, H(0, 0.01, -0.005), [tilt, 0, 0], scl));
  const lock = (x: number, y: number, z: number, sx: number, rz: number, sz = 0.7, sy = 0.55, rx = -0.35) => head.add(mesh(S(0.13, 20, 14), hair, H(x, y, z), [rx, 0, rz], [sx, sy, sz]));
  if (!def.surgicalCap) {
    switch (def.hairStyle) {
      case 'short':
        cap(Math.PI * 0.5);
        lock(-0.13, 0.2, 0.3, 1.25, 0.35);
        lock(0.06, 0.24, 0.31, 1.35, -0.25);
        lock(0.22, 0.17, 0.26, 0.9, -0.5);
        break;
      case 'spiky': {
        cap(Math.PI * 0.5);
        lock(-0.12, 0.22, 0.29, 1.1, 0.5);
        lock(0.1, 0.23, 0.3, 1.2, -0.4);
        const cone = track(new THREE.ConeGeometry(0.1, 0.24, seg(16)));
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const dir = new THREE.Vector3(Math.sin(a) * 0.55, 0.85, Math.cos(a) * 0.55 - 0.2).normalize();
          const c = mesh(cone, hair);
          c.position.set(...H(dir.x * 0.38, dir.y * 0.36, dir.z * 0.38));
          c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
          head.add(c);
        }
        break;
      }
      case 'slick':
        cap(Math.PI * 0.5);
        head.add(mesh(S(0.16), hair, H(0.02, 0.33, 0.18), [-0.5, 0, -0.2], [1.6, 0.55, 1.1]));
        lock(-0.2, 0.18, 0.27, 0.9, 0.6);
        break;
      case 'sidepart': {
        // Disisir rapi ke sisi kanan (dilihat dari depan): belahan di kiri, poni menyapu ke kanan
        cap(Math.PI * 0.5, -0.58, [1.03, 0.98, 0.99]);
        head.add(mesh(S(0.2), hair, H(0.07, 0.25, 0.21), [-0.5, 0.1, -0.3], [1.85, 0.5, 0.95]));
        head.add(mesh(S(0.14), hair, H(0.27, 0.13, 0.2), [-0.3, 0.2, -0.75], [1.1, 0.55, 0.8]));
        head.add(mesh(S(0.13), hair, H(0.36, 0.0, 0.02), [0, 0, -0.15], [0.42, 1.0, 1.15]));
        head.add(mesh(S(0.12), hair, H(-0.36, 0.02, -0.03), [0, 0, 0.12], [0.36, 0.85, 1.05]));
        head.add(mesh(S(0.11), hair, H(-0.2, 0.27, 0.19), [-0.5, 0, 0.5], [0.9, 0.38, 0.7]));
        break;
      }
      case 'curly': {
        cap(Math.PI * 0.5);
        const n = 34;
        for (let i = 0; i < n; i++) {
          const y = 1 - (i / (n - 1)) * 0.95;
          const r = Math.sqrt(1 - y * y);
          const a = i * 2.39996;
          const v = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
          if (v.z > 0.45 && v.y < 0.55) continue; // jangan menutupi wajah
          if (v.y < 0.05) continue;
          head.add(mesh(S(0.085 + (i % 3) * 0.01, 12, 10), hair, H(v.x * 0.41, v.y * 0.39 + 0.03, v.z * 0.4 - 0.01)));
        }
        break;
      }
      case 'wavy': {
        // Atas tebal bergelombang disapu ke atas dengan belahan tengah; samping & belakang
        // dipotong tipis bergradasi (low fade) dengan cambang pendek di depan telinga.
        const mix = (k: number) => new THREE.Color(def.hair).lerp(new THREE.Color(def.skin), k);
        const fadeGrad = track(new Phys({ color: '#ffffff', vertexColors: true, roughness: 0.85 }));
        const fadeDark = track(new Phys({ color: mix(0.04), roughness: 0.85 }));
        // Rambut pendek samping & belakang (bagian depan terbuka untuk dahi). Garis bawahnya
        // melengkung: setinggi atas telinga di samping, turun ke tengkuk di belakang;
        // di bawahnya pita tipis yang lebih terang sebagai gradasi ke kulit (fade).
        const open = 1.05; // sudut bukaan depan dari tengah (garis rambut pelipis)
        const ph0 = Math.PI / 2 + open;
        const ph1 = Math.PI / 2 - open + Math.PI * 2;
        const sm = (a: number, b: number, x: number) => {
          const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
          return t * t * (3 - 2 * t);
        };
        const lowAt = (phi: number) => {
          // jarak sudut dari depan wajah (0 = depan, π = belakang)
          const af = Math.abs(((((phi - Math.PI / 2) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
          const back = Math.max(0, -Math.cos(af));
          let t = 0.485 + 0.13 * back ** 1.5; // atas telinga -> tengkuk
          t -= 0.09 * (1 - sm(open, open + 0.2, af)); // pelipis: naik ke sudut dahi
          t += 0.05 * sm(open + 0.12, open + 0.25, af) * (1 - sm(1.45, 1.53, af)); // cambang
          return Math.PI * t;
        };
        const shellMesh = (r: number, t0: (phi: number) => number, t1: (phi: number) => number, mat: THREE.Material, grad?: [THREE.Color, THREE.Color]) =>
          head.add(mesh(track(shellGeometry(r, ph0, ph1, t0, t1, seg(56), seg(18), grad)), mat, H(0, 0.01, -0.005), [0, 0, 0], [1.02, 0.97, 0.97]));
        shellMesh(0.411, () => 0, lowAt, fadeDark);
        // gradasi: gelap rambut -> warna kulit (keduanya warna linear, sama seperti material kulit)
        shellMesh(0.4075, (phi) => lowAt(phi) - 0.03 * Math.PI, (phi) => lowAt(phi) + 0.07 * Math.PI, fadeGrad, [mix(0.04), new THREE.Color(def.skin)]);
        const clump = (r: number, p: [number, number, number], rot: [number, number, number], scl: [number, number, number], seed: number, amp = 0.012, freq = 40) =>
          head.add(mesh(track(wavyGeometry(new THREE.SphereGeometry(r, seg(30), seg(22)), amp, freq, seed)), hair, H(...p), rot, scl));
        // massa utama (volume ke atas & ke depan)
        clump(0.3, [0, 0.29, 0.0], [-0.25, 0, 0], [1.34, 0.8, 1.28], 1, 0.011, 34);
        for (const side of [-1, 1]) {
          // sayap depan dari belahan tengah, menyapu ke atas lalu ke samping
          clump(0.18, [side * 0.13, 0.32, 0.2], [-0.95, side * 0.3, side * -0.38], [1.12, 0.62, 1.05], 2 + side, 0.013, 44);
          // sapuan pelipis
          clump(0.14, [side * 0.31, 0.25, 0.1], [-0.4, side * 0.45, side * -1.1], [1.0, 0.55, 1.0], 4 + side, 0.012, 46);
          // volume di atas samping yang tipis
          clump(0.14, [side * 0.33, 0.22, -0.08], [0, 0, side * -0.75], [0.8, 0.52, 1.2], 6 + side, 0.012, 42);
          // ombak di puncak kepala
          clump(0.13, [side * 0.08, 0.45, 0.06 - side * 0.04], [-0.35, 0, side * -0.45], [1.1, 0.58, 1.2], 8 + side, 0.013, 48);
          clump(0.13, [side * 0.21, 0.36, -0.12], [0.2, 0, side * -0.7], [1.0, 0.55, 1.15], 10 + side, 0.012, 44);
          // ujung sapuan yang melengkung naik di atas belahan tengah
          clump(0.08, [side * 0.06, 0.37, 0.31], [-1.1, side * 0.2, side * -0.3], [0.9, 0.55, 0.8], 14 + side, 0.01, 52);
        }
        clump(0.14, [0, 0.38, -0.17], [0.35, 0, 0], [1.3, 0.55, 1.0], 12, 0.012, 42);
        break;
      }
      case 'gray': {
        // Rambut uban di sisi & belakang (dahi lebar khas profesor)
        const g = 1.0;
        head.add(mesh(track(new THREE.SphereGeometry(0.432, seg(48), seg(16), Math.PI / 2 + g, Math.PI * 2 - 2 * g, Math.PI * 0.27, Math.PI * 0.4)), hair, H(0, 0.0, -0.01), [0, 0, 0], [1.03, 1.0, 1]));
        for (const side of [-1, 1]) {
          head.add(mesh(S(0.11), hair, H(side * 0.37, 0.1, 0.02), [0, 0, side * 0.3], [0.55, 0.85, 1.1]));
          head.add(mesh(S(0.09), hair, H(side * 0.3, 0.24, -0.12), [0, 0, side * 0.6], [0.8, 0.6, 1]));
        }
        break;
      }
    }
  } else {
    // Topi bedah + cambang
    const capMat = track(new Phys({ color: def.surgicalCap, roughness: 0.75, sheen: 0.6, sheenColor: shade(def.surgicalCap, 1.6) }));
    head.add(mesh(track(new THREE.SphereGeometry(0.44, seg(48), seg(24), 0, Math.PI * 2, 0, Math.PI * 0.47)), capMat, H(0, 0.02, -0.01), [-0.42, 0, 0], [1.02, 0.98, 0.98]));
    head.add(mesh(track(new THREE.TorusGeometry(0.4, 0.028, 8, seg(48))), capMat, H(0, 0.12, -0.06), [Math.PI / 2 - 0.42, 0, 0], [1.02, 1.0, 0.95]));
    for (const side of [-1, 1]) {
      head.add(mesh(track(new THREE.CapsuleGeometry(0.02, 0.12, 4, 8)), capMat, H(side * 0.05, 0.02, -0.43), [0.4, 0, side * 0.5]));
      head.add(mesh(S(0.07, 12, 10), hair, H(side * 0.37, -0.02, 0.06), [0, 0, 0], [0.4, 1, 0.8]));
    }
    // motif titik pada topi bedah
    const dot = track(new Std({ color: '#5eead4', emissive: '#5eead4', emissiveIntensity: 0.25 }));
    for (let i = 0; i < 9; i++) {
      const a = -1.2 + (i % 5) * 0.6;
      const b = 0.35 + Math.floor(i / 5) * 0.35;
      const v = new THREE.Vector3(Math.sin(a) * Math.sin(b), Math.cos(b), Math.cos(a) * Math.sin(b)).applyAxisAngle(new THREE.Vector3(1, 0, 0), -0.42);
      head.add(mesh(S(0.018, 8, 6), dot, H(v.x * 0.448, v.y * 0.43 + 0.02, v.z * 0.43 - 0.01)));
    }
  }
  if (def.headlamp) {
    const strap = track(new Std({ color: '#1e293b', roughness: 0.5 }));
    head.add(mesh(track(new THREE.TorusGeometry(0.43, 0.02, 6, seg(48))), strap, H(0, 0.16, -0.02), [Math.PI / 2 - 0.3, 0, 0], [1.0, 1.0, 0.96]));
    const lamp = new THREE.Group();
    lamp.add(mesh(track(new THREE.CylinderGeometry(0.065, 0.075, 0.07, seg(20))), darkMetal, [0, 0, 0], [Math.PI / 2, 0, 0]));
    lamp.add(mesh(track(new THREE.CircleGeometry(0.055, seg(20))), track(new Std({ color: '#ffffff', emissive: '#e0fbff', emissiveIntensity: 3 })), [0, 0, 0.036]));
    lamp.position.set(...H(0, 0.24, 0.39));
    lamp.rotation.x = -0.35;
    head.add(lamp);
  }
  if (def.glasses) {
    const big = def.glasses === 'big';
    const r = big ? 0.1 : 0.078;
    const tube = big ? 0.017 : 0.011;
    const frameMat = big ? track(new Phys({ color: '#0d0f14', roughness: 0.25, clearcoat: 1 })) : darkMetal;
    for (const side of [-1, 1]) {
      const ring = def.glasses === 'square' ? new THREE.TorusGeometry(r * 1.12, tube, 6, 4) : new THREE.TorusGeometry(r, tube, 8, seg(32));
      const fr = mesh(track(ring), frameMat, H(side * 0.148, -0.035, big ? 0.374 : 0.368), [0, side * 0.35, def.glasses === 'square' ? Math.PI / 4 : 0], def.glasses === 'square' ? [1.15, 0.85, 1] : [1, 1, 1]);
      head.add(fr);
      const lens = mesh(track(new THREE.CircleGeometry(r * 0.95, seg(24))), track(new Phys({ color: '#bfe8ff', transparent: true, opacity: big ? 0.26 : 0.18, roughness: 0.05 })), H(side * 0.148, -0.035, big ? 0.372 : 0.366), [0, side * 0.35, 0]);
      lens.castShadow = false;
      head.add(lens);
      // gagang ke telinga (menyusuri sisi kepala)
      head.add(mesh(track(new THREE.BoxGeometry(0.012, 0.012, 0.36)), frameMat, H(side * 0.335, -0.02, 0.18), [0, -side * 0.4, 0]));
    }
    head.add(mesh(track(new THREE.CylinderGeometry(big ? 0.012 : 0.008, big ? 0.012 : 0.008, 0.07, 8)), frameMat, H(0, -0.03, big ? 0.392 : 0.385), [0, 0, Math.PI / 2]));
  }

  // ---------- Hologram alat ----------
  const prop = lite ? null : buildProp(def);
  const propBase = new THREE.Vector3(0.78, 1.28, 0.15);
  if (prop) {
    prop.obj.position.copy(propBase);
    prop.obj.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = false;
    });
    root.add(prop.obj);
  }

  // ---------- Versi ringan: material standar + penggabungan mesh ----------
  if (lite) {
    const cache = toStandardMaterials(root);
    cache.forEach((m) => disposables.push(m));
    eyes.forEach((e) => bakeGroup(e, () => false, { castShadow: false }));
    bakeGroup(head, (o) => eyes.includes(o as THREE.Group));
    arms.forEach((a) => bakeGroup(a));
    bakeGroup(torso);
    bakeGroup(body, (o) => o === torso || o === head || arms.includes(o as THREE.Group));
  }

  // ---------- Animasi ----------
  let nextBlink = 1.5 + Math.random() * 2;
  let blinkT = -1;
  let action: { kind: 'wave' | 'cheer' | 'enter'; t0: number; dur: number } | null = null;
  let dance: { beats: number; pos: () => number } | null = null;
  const lookS = { x: 0, y: 0 };
  const ease = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x));
  const phase = Math.random() * 10;


  // ---------- Dansa: koreografi orisinal bergaya funk Brasil (4 bagian, 28 ketukan) ----------
  //  0–8   memantul di setiap ketukan sambil memompa lengan bergantian
  //  8–16  langkah ke samping + goyang pinggul, lengan berayun berlawanan
  //  16–24 "passinho": tubuh memutar tiap ketukan, kaki menendang kecil, lengan bergulir
  //  24–28 lompat lalu pose akhir menunjuk ke atas
  type Pose = {
    bx: number; by: number; bry: number; brz: number;
    hx: number; hy: number; hz: number;
    aLx: number; aLz: number; aRx: number; aRz: number; eL: number; eR: number;
    lLx: number; lLz: number; lRx: number; lRz: number; liftL: number; liftR: number; footYaw: number;
  };
  const basePose = (): Pose => ({ bx: 0, by: 0, bry: 0, brz: 0, hx: 0, hy: 0, hz: 0, aLx: 0, aLz: -0.16, aRx: 0, aRz: 0.16, eL: 0, eR: 0, lLx: 0, lLz: 0, lRx: 0, lRz: 0, liftL: 0, liftR: 0, footYaw: 0 });
  const TAU = Math.PI * 2;
  /** 1 tepat di ketukan, turun ke 0 di antara ketukan */
  const pulse = (b: number) => (0.5 + 0.5 * Math.cos(TAU * (((b % 1) + 1) % 1))) ** 2;
  const section = (i: number, b: number): Pose => {
    const p = basePose();
    const dip = pulse(b);
    if (i === 0) {
      // Ketukan 0–8: memantul di lutut sambil meninju ke atas bergantian
      const sgn = Math.sin(Math.PI * b);
      const R = Math.max(0, sgn);
      const Lf = Math.max(0, -sgn);
      p.by = -0.11 * dip;
      p.bry = 0.22 * sgn;
      p.brz = 0.06 * sgn;
      p.hx = 0.18 * dip - 0.05;
      p.hz = -0.09 * sgn;
      p.aRz = 0.55 + 1.85 * R;
      p.aRx = -0.4 * (1 - R);
      p.eR = -1.55 + 1.3 * R;
      p.aLz = -0.55 - 1.85 * Lf;
      p.aLx = -0.4 * (1 - Lf);
      p.eL = -1.55 + 1.3 * Lf;
      p.lLz = -0.14;
      p.lRz = 0.14;
    } else if (i === 1) {
      // Ketukan 8–16: langkah ke samping, kedua lengan menyapu lebar searah pinggul
      const u = b - 8;
      const sw = Math.sin(Math.PI * u);
      const lift = Math.sin(Math.PI * (((u % 1) + 1) % 1)) ** 2;
      p.bx = 0.13 * sw;
      p.by = -0.07 * dip;
      p.brz = -0.14 * sw;
      p.bry = -0.22 * sw;
      p.hx = 0.1 * dip;
      p.hy = 0.28 * sw;
      p.hz = 0.12 * sw;
      p.aLz = -0.25 - 1.25 * sw;
      p.aRz = 0.25 - 1.25 * sw;
      p.aLx = p.aRx = -0.35;
      p.eL = p.eR = -0.45;
      const odd = Math.floor(u) % 2 === 1;
      p.liftL = odd ? lift : 0;
      p.liftR = odd ? 0 : lift;
      p.lLz = -0.08;
      p.lRz = 0.08;
    } else if (i === 2) {
      // Ketukan 16–24: satu tangan mengayun di atas kepala, tangan lain di pinggang,
      // kaki menendang ke samping bergantian (ganti tangan tiap 4 ketukan)
      const u = b - 16;
      const sway = Math.sin(Math.PI * u);
      const kick = Math.max(0, Math.sin(TAU * u)) ** 0.7;
      // bobot tangan kanan di atas: 1 pada ketukan 16–20, berpindah mulus ke tangan kiri
      const w = u < 4 ? 1 : 1 - ease(Math.min(1, (u - 4) / 0.4));
      const upR = 2.3 + 0.4 * sway;
      const upL = -2.3 + 0.4 * sway;
      p.aRz = 0.6 + (upR - 0.6) * w;
      p.aRx = 0.3 - 0.45 * w;
      p.eR = -1.5 + 1.15 * w;
      p.aLz = -0.6 + (upL + 0.6) * (1 - w);
      p.aLx = 0.3 - 0.45 * (1 - w);
      p.eL = -1.5 + 1.15 * (1 - w);
      p.bry = 0.3 * sway;
      p.brz = 0.12 * sway;
      p.bx = 0.05 * sway;
      p.by = -0.06 * dip;
      p.hz = 0.12 * sway;
      p.hy = -0.2 * sway;
      p.footYaw = -0.25 * sway;
      if (Math.floor(u) % 2 === 0) p.lLz = -0.1 - 0.5 * kick;
      else p.lRz = 0.1 + 0.5 * kick;
      p.lLz = Math.min(p.lLz, -0.1);
      p.lRz = Math.max(p.lRz, 0.1);
    } else {
      const u = b - 24;
      // pose akhir: tangan kanan menunjuk ke atas, tangan kiri di pinggang
      p.aRz = 2.55;
      p.aRx = -0.25;
      p.eR = -0.15;
      p.aLz = -0.55;
      p.aLx = 0.3;
      p.eL = -1.5;
      p.bry = 0.18;
      p.brz = 0.07;
      p.hx = -0.12;
      p.hy = 0.1;
      p.hz = 0.14;
      p.lLz = -0.22;
      p.lRz = 0.06;
      if (u < 1) {
        const j = Math.sin(Math.PI * u);
        p.by = 0.22 * j;
        p.liftL = p.liftR = 0.55 * j;
        p.aLz += (-2.5 - p.aLz) * j;
        p.aLx *= 1 - j;
        p.eL *= 1 - j;
      } else if (u < 1.5) p.by = -0.07 * Math.sin((Math.PI * (u - 1)) / 0.5);
    }
    return p;
  };
  const mixPose = (a: Pose, b: Pose, k: number) => {
    const o = { ...a };
    for (const key of Object.keys(o) as (keyof Pose)[]) o[key] = a[key] + (b[key] - a[key]) * k;
    return o;
  };
  const dancePose = (b: number) => {
    const i = Math.min(3, Math.floor(b / 8));
    const p = section(i, b);
    const since = b - i * 8;
    return i > 0 && since < 0.4 ? mixPose(section(i - 1, b), p, ease(since / 0.4)) : p;
  };
  const applyDance = (p: Pose, k: number) => {
    const L = (from: number, to: number) => from + (to - from) * k;
    body.position.x = L(body.position.x, p.bx);
    body.position.y = L(body.position.y, p.by);
    body.rotation.y = L(body.rotation.y, p.bry);
    body.rotation.z = L(body.rotation.z, p.brz);
    head.rotation.x = L(head.rotation.x, p.hx);
    head.rotation.y = L(head.rotation.y, p.hy);
    head.rotation.z = L(head.rotation.z, p.hz);
    armL.rotation.x = L(armL.rotation.x, p.aLx);
    armL.rotation.z = L(armL.rotation.z, p.aLz);
    armR.rotation.x = L(armR.rotation.x, p.aRx);
    armR.rotation.z = L(armR.rotation.z, p.aRz);
    elbowL.rotation.x = L(0, p.eL);
    elbowR.rotation.x = L(0, p.eR);
    // Kaki: memendek saat tubuh turun agar telapak tetap di lantai (kesan lutut menekuk),
    // memendek lebih jauh saat diangkat, dan condong menahan geseran pinggul.
    const down = Math.min(0, p.by) * k;
    const lean = -Math.atan2(p.bx * 0.6, HIP) * k;
    legs.forEach((leg, i) => {
      const lift = (i === 0 ? p.liftL : p.liftR) * k;
      leg.scale.y = (HIP + down) / HIP - 0.24 * lift;
      leg.rotation.x = L(0, i === 0 ? p.lLx : p.lRx) - 0.35 * lift;
      leg.rotation.z = L(0, i === 0 ? p.lLz : p.lRz) + lean;
      leg.rotation.y = L(0, p.footYaw - p.bry);
    });
  };
  let clockNow = 0;

  const rig: HeroRig = {
    def,
    root,
    update(t, dt, look) {
      clockNow = t;
      const tt = t + phase;
      lookS.x += (look.x - lookS.x) * Math.min(1, dt * 4);
      lookS.y += (look.y - lookS.y) * Math.min(1, dt * 4);
      const br = Math.sin(tt * 2.2);
      torso.scale.set(1 + br * 0.008, 1 + br * 0.014, 1 + br * 0.008);
      head.position.y = 1.3 + br * 0.008;
      body.rotation.y = Math.sin(tt * 0.6) * 0.07 + lookS.x * 0.22;
      head.rotation.y = lookS.x * 0.42;
      head.rotation.x = -lookS.y * 0.18 + Math.sin(tt * 1.1) * 0.025;
      head.rotation.z = Math.sin(tt * 0.9) * 0.04;
      armL.rotation.set(Math.sin(tt * 1.1) * 0.05, 0, -0.16 - br * 0.025);
      armR.rotation.set(Math.sin(tt * 1.1 + 1) * 0.05, 0, 0.16 + br * 0.025);
      elbowL.rotation.set(0, 0, 0);
      elbowR.rotation.set(0, 0, 0);
      legs.forEach((l) => {
        l.rotation.set(0, 0, 0);
        l.scale.set(1, 1, 1);
      });
      body.scale.setScalar(1);
      body.position.set(0, 0, 0);
      body.rotation.x = 0;
      body.rotation.z = 0;

      if (t > nextBlink && blinkT < 0) blinkT = t;
      if (blinkT >= 0) {
        const p = (t - blinkT) / 0.14;
        const s = p < 0.5 ? 1 - p * 1.8 : 0.1 + (p - 0.5) * 1.8;
        eyes.forEach((e) => (e.scale.y = e.scale.x * Math.max(0.1, Math.min(1, s))));
        if (p >= 1) {
          blinkT = -1;
          eyes.forEach((e) => (e.scale.y = e.scale.x));
          nextBlink = t + 2 + Math.random() * 3.5;
        }
      }

      if (action) {
        // Aksi dimulai pada pembaruan pertama setelah dipicu (jam hero yang baru
        // muncul bisa tertinggal, jadi jangan memakai waktu lama)
        if (action.t0 < 0) action.t0 = t;
        const p = (t - action.t0) / action.dur;
        if (p >= 1) action = null;
        else if (action.kind === 'wave') {
          const k = Math.sin(Math.min(1, p * 1.3) * Math.PI) ** 0.6;
          armR.rotation.z = 0.16 + k * (2.35 + Math.sin(p * Math.PI * 7) * 0.32);
          armR.rotation.x = -k * 0.25;
          head.rotation.z += k * 0.12;
          body.rotation.y += k * 0.15;
        } else if (action.kind === 'cheer') {
          const k = Math.sin(p * Math.PI);
          body.position.y = Math.max(0, Math.sin(p * Math.PI * 2) * 0.22) * (p < 0.5 ? 1 : 0.5);
          armL.rotation.z = -0.16 - k * 2.5;
          armR.rotation.z = 0.16 + k * 2.5;
          head.rotation.x -= k * 0.2;
        } else if (action.kind === 'enter') {
          // Pose "siap" singkat setelah muncul: tangan terbuka lalu kembali santai
          const k = Math.sin(ease(p) * Math.PI);
          armL.rotation.z = -0.16 - k * 0.75;
          armR.rotation.z = 0.16 + k * 0.75;
          head.rotation.x -= k * 0.12;
          body.position.y = k * 0.05;
        }
      }

      if (dance) {
        const b = dance.pos();
        if (b >= dance.beats) dance = null;
        else if (b > 0) {
          const k = Math.min(ease(b / 0.6), ease((dance.beats - b) / 1.2));
          applyDance(dancePose(b), k);
        }
      }

      if (prop) {
        prop.obj.position.y = propBase.y + Math.sin(tt * 1.7) * 0.06;
        prop.obj.rotation.y += dt * 0.9;
      }
    },
    wave() {
      if (!dance) action = { kind: 'wave', t0: -1, dur: 1.7 };
    },
    cheer() {
      if (!dance) action = { kind: 'cheer', t0: -1, dur: 0.9 };
    },
    enter() {
      if (!dance) action = { kind: 'enter', t0: -1, dur: 0.9 };
    },
    dance(bpm, beats, beatClock) {
      action = null;
      if (beatClock) dance = { beats, pos: beatClock };
      else {
        let t0 = -1;
        dance = {
          beats,
          pos: () => {
            if (t0 < 0) t0 = clockNow;
            return (clockNow - t0) * (bpm / 60);
          },
        };
      }
    },
    stopDance() {
      if (!dance) return;
      const b = dance.pos();
      if (b <= 0) {
        dance = null;
        return;
      }
      // selesaikan dengan transisi 1,2 ketukan dari posisi sekarang
      dance.beats = Math.min(dance.beats, b + 1.2);
    },
    dancing: () => !!dance,
    setPropVisible(v) {
      if (prop) prop.obj.visible = v;
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) m.geometry.dispose();
      });
      prop?.obj.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x.dispose());
      });
    },
  };
  return rig;
}
