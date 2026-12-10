/**
 * Model 3D hero PATHOPOLY — dibangun secara prosedural dari primitif three.js
 * (tanpa file model eksternal) sehingga ringan, orisinal, dan dapat diwarnai per hero.
 * Gaya chibi: kepala besar, tubuh kecil, jas dokter/scrub, dan "hologram" alat medis.
 */
import * as THREE from 'three';
import type { HeroDef } from '../lib/heroes';

const { MeshPhysicalMaterial: Phys, MeshStandardMaterial: Std } = THREE;

export interface HeroRig {
  def: HeroDef;
  root: THREE.Group;
  /** Perbarui animasi; look = arah pandang (−1..1) */
  update(t: number, dt: number, look: { x: number; y: number }): void;
  wave(): void;
  cheer(): void;
  enter(): void;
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

function heartShape() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.5);
  s.bezierCurveTo(-0.1, -0.38, -0.55, -0.15, -0.55, 0.12);
  s.bezierCurveTo(-0.55, 0.4, -0.3, 0.52, -0.15, 0.52);
  s.bezierCurveTo(-0.05, 0.52, 0, 0.45, 0, 0.36);
  s.bezierCurveTo(0, 0.45, 0.05, 0.52, 0.15, 0.52);
  s.bezierCurveTo(0.3, 0.52, 0.55, 0.4, 0.55, 0.12);
  s.bezierCurveTo(0.55, -0.15, 0.1, -0.38, 0, -0.5);
  return s;
}

function crossShape() {
  const s = new THREE.Shape();
  const a = 0.17;
  const b = 0.5;
  s.moveTo(-a, b);
  s.lineTo(a, b);
  s.lineTo(a, a);
  s.lineTo(b, a);
  s.lineTo(b, -a);
  s.lineTo(a, -a);
  s.lineTo(a, -b);
  s.lineTo(-a, -b);
  s.lineTo(-a, -a);
  s.lineTo(-b, -a);
  s.lineTo(-b, a);
  s.lineTo(-a, a);
  s.closePath();
  return s;
}

const glow = (color: string, intensity = 2.4) => new Std({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.35, metalness: 0.1 });

/** Hologram alat medis yang melayang di sisi hero */
function buildProp(def: HeroDef): { obj: THREE.Group; beat: boolean; bubbles?: THREE.Mesh[] } {
  const g = new THREE.Group();
  let beat = false;
  let bubbles: THREE.Mesh[] | undefined;
  switch (def.prop) {
    case 'heart': {
      const geo = new THREE.ExtrudeGeometry(heartShape(), { depth: 0.22, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 6, curveSegments: 24 });
      geo.center();
      g.add(mesh(geo, glow('#ff4d5e', 1.6), [0, 0, 0], [0, 0, 0], [0.42, 0.42, 0.42]));
      beat = true;
      break;
    }
    case 'stethoscope': {
      const geo = new THREE.ExtrudeGeometry(crossShape(), { depth: 0.16, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 4 });
      geo.center();
      g.add(mesh(geo, glow('#2ee6cf', 1.5), [0, 0, 0], [0, 0, 0], [0.5, 0.5, 0.5]));
      const ring = mesh(new THREE.TorusGeometry(0.36, 0.014, 8, 64), glow('#7ff7e6', 2.2));
      g.add(ring);
      break;
    }
    case 'capsule': {
      const L = 0.34;
      const r = 0.11;
      const a = new Phys({ color: def.color, roughness: 0.18, clearcoat: 1, emissive: def.color, emissiveIntensity: 0.55 });
      const b = new Phys({ color: '#ffffff', roughness: 0.15, clearcoat: 1, emissive: '#bfeeff', emissiveIntensity: 0.35 });
      g.add(mesh(new THREE.CylinderGeometry(r, r, L / 2, 32), a, [0, L / 4, 0]));
      g.add(mesh(new THREE.CylinderGeometry(r, r, L / 2, 32), b, [0, -L / 4, 0]));
      g.add(mesh(new THREE.SphereGeometry(r, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), a, [0, L / 2, 0]));
      g.add(mesh(new THREE.SphereGeometry(r, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), b, [0, -L / 2, 0]));
      g.rotation.z = 0.9;
      break;
    }
    case 'virus': {
      const core = glow('#a77bff', 1.3);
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
    case 'syringe': {
      const glass = new Phys({ color: '#dff6ff', roughness: 0.05, transparent: true, opacity: 0.35, clearcoat: 1 });
      const steel = new Std({ color: '#d7dde6', metalness: 0.9, roughness: 0.2 });
      const white = new Std({ color: '#f4f8fc', roughness: 0.4 });
      g.add(mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.42, 32, 1, true), glass));
      g.add(mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.26, 24), glow('#38bdf8', 1.6), [0, -0.07, 0]));
      g.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 24), white, [0, 0.07, 0]));
      g.add(mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.22, 12), white, [0, 0.3, 0]));
      g.add(mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.025, 24), white, [0, 0.41, 0]));
      g.add(mesh(new THREE.BoxGeometry(0.24, 0.02, 0.06), white, [0, 0.2, 0]));
      g.add(mesh(new THREE.CylinderGeometry(0.03, 0.065, 0.05, 24), glass, [0, -0.235, 0]));
      g.add(mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.22, 8), steel, [0, -0.37, 0]));
      g.rotation.z = -0.75;
      g.scale.setScalar(0.95);
      break;
    }
    case 'testtube': {
      const glass = new Phys({ color: '#e9fbff', roughness: 0.04, transparent: true, opacity: 0.32, clearcoat: 1, side: THREE.DoubleSide });
      const liquid = glow('#facc15', 1.5);
      g.add(mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.42, 32, 1, true), glass));
      g.add(mesh(new THREE.SphereGeometry(0.075, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), glass, [0, -0.21, 0]));
      g.add(mesh(new THREE.TorusGeometry(0.078, 0.012, 8, 32), glass, [0, 0.21, 0], [Math.PI / 2, 0, 0]));
      g.add(mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.24, 32), liquid, [0, -0.09, 0]));
      g.add(mesh(new THREE.SphereGeometry(0.064, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), liquid, [0, -0.21, 0]));
      bubbles = [0, 1, 2, 3].map((i) => {
        const b = mesh(new THREE.SphereGeometry(0.014 + (i % 2) * 0.006, 10, 8), new Std({ color: '#fff7c2', emissive: '#fff3a0', emissiveIntensity: 2 }));
        b.position.set((i - 1.5) * 0.022, -0.2 + i * 0.06, 0.01);
        g.add(b);
        return b;
      });
      g.rotation.z = -0.35;
      break;
    }
  }
  return { obj: g, beat, bubbles };
}

export function createHero(def: HeroDef): HeroRig {
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(x: T) => (disposables.push(x), x);

  // ---------- Material ----------
  const skin = track(new Phys({ color: def.skin, roughness: 0.55, sheen: 0.6, sheenColor: new THREE.Color('#ffd7c4'), sheenRoughness: 0.5 }));
  const coat = track(new Phys({ color: '#d6dee8', roughness: 0.7, sheen: 0.22, sheenColor: new THREE.Color('#ffffff'), sheenRoughness: 0.7, side: THREE.DoubleSide }));
  const scrub = track(new Phys({ color: def.scrub, roughness: 0.6, sheen: 0.6, sheenColor: shade(def.scrub, 1.4), sheenRoughness: 0.6 }));
  const pants = track(new Phys({ color: def.coat ? '#25324a' : def.scrub, roughness: 0.65, sheen: 0.4, sheenColor: new THREE.Color('#8aa0c8') }));
  const shoe = track(new Phys({ color: '#dfe5ee', roughness: 0.45, clearcoat: 0.4 }));
  const sole = track(new Std({ color: def.color, roughness: 0.4 }));
  const hair = track(new Phys({ color: def.hair, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.5, sheen: 0.4, sheenColor: shade(def.hair, 2.4) }));
  const eyeMat = track(new Phys({ color: '#10131f', roughness: 0.08, clearcoat: 1 }));
  const irisMat = track(new Std({ color: shade(def.color, 0.75), roughness: 0.2, emissive: def.color, emissiveIntensity: 0.25 }));
  const white = track(new Std({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.9 }));
  const mouth = track(new Std({ color: '#7a2c33', roughness: 0.5 }));
  const blush = track(new THREE.MeshBasicMaterial({ color: '#ff8fa0', transparent: true, opacity: 0.38, depthWrite: false }));
  const accent = track(new Std({ color: def.color, roughness: 0.4, emissive: def.color, emissiveIntensity: 0.25 }));
  const metal = track(new Std({ color: '#cfd6e2', metalness: 0.95, roughness: 0.22 }));
  const darkMetal = track(new Std({ color: '#2a3140', metalness: 0.7, roughness: 0.3 }));

  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // ---------- Kaki ----------
  for (const side of [-1, 1]) {
    body.add(mesh(track(new THREE.CapsuleGeometry(0.105, 0.24, 8, 16)), pants, [side * 0.12, 0.3, 0]));
    body.add(mesh(track(new THREE.SphereGeometry(0.12, 24, 16)), shoe, [side * 0.12, 0.085, 0.04], [0, 0, 0], [1, 0.64, 1.42]));
    body.add(mesh(track(new THREE.CylinderGeometry(0.12, 0.125, 0.03, 24)), sole, [side * 0.12, 0.02, 0.04], [0, 0, 0], [1, 1, 1.42]));
  }
  body.add(mesh(track(new THREE.CylinderGeometry(0.255, 0.25, 0.16, 32)), pants, [0, 0.48, 0]));

  // ---------- Tubuh ----------
  const torso = new THREE.Group();
  body.add(torso);
  torso.add(mesh(track(new THREE.CapsuleGeometry(0.27, 0.3, 12, 32)), scrub, [0, 0.8, 0], [0, 0, 0], [1, 1, 0.82]));
  // Kerah V
  torso.add(mesh(track(new THREE.CylinderGeometry(0.0, 0.085, 0.16, 3)), skin, [0, 1.13, 0.205], [-0.25, Math.PI / 3, Math.PI], [1, 1, 0.35]));
  if (def.coat) {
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
    const gap = 0.62;
    const lathe = mesh(track(new THREE.LatheGeometry(prof, 48, gap / 2, Math.PI * 2 - gap)), coat, [0, 0, 0], [0, 0, 0], [1, 1, 0.86]);
    torso.add(lathe);
    for (const side of [-1, 1]) {
      torso.add(mesh(track(new THREE.BoxGeometry(0.085, 0.24, 0.025)), coat, [side * 0.1, 1.07, 0.27], [-0.32, side * 0.25, side * 0.42]));
    }
    // Saku & kartu identitas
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
    const pen = mesh(track(new THREE.CylinderGeometry(0.009, 0.009, 0.09, 8)), accent, onCoat(-0.6, 0.94, 0.335), [0, -0.6, 0]);
    torso.add(pen);
  } else {
    // Scrub: saku dada & garis lengan
    torso.add(mesh(track(new THREE.BoxGeometry(0.12, 0.1, 0.015)), track(new Std({ color: shade(def.scrub, 0.85), roughness: 0.6 })), [0.13, 0.93, 0.215], [0, 0.35, 0]));
  }

  // ---------- Stetoskop (dr. Sena) ----------
  if (def.prop === 'stethoscope') {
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
    torso.add(mesh(track(new THREE.TubeGeometry(curve, 64, 0.017, 8)), tubeMat));
    const tail = new THREE.CatmullRomCurve3([[-0.07, 0.86, 0.29], [-0.02, 0.76, 0.32], [0.03, 0.7, 0.33]].map((p) => new THREE.Vector3(...p)));
    torso.add(mesh(track(new THREE.TubeGeometry(tail, 16, 0.017, 8)), tubeMat));
    torso.add(mesh(track(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 24)), metal, [0.04, 0.67, 0.335], [Math.PI / 2, 0, 0]));
    torso.add(mesh(track(new THREE.SphereGeometry(0.022, 12, 8)), metal, [0.11, 0.92, 0.3]));
  }

  // ---------- Lengan ----------
  const arms: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.33, 1.13, 0);
    if (def.coat) {
      pivot.add(mesh(track(new THREE.CapsuleGeometry(0.088, 0.25, 8, 16)), coat, [0, -0.19, 0]));
      pivot.add(mesh(track(new THREE.CylinderGeometry(0.094, 0.094, 0.05, 20)), coat, [0, -0.35, 0]));
    } else {
      pivot.add(mesh(track(new THREE.CapsuleGeometry(0.094, 0.08, 8, 16)), scrub, [0, -0.08, 0]));
      pivot.add(mesh(track(new THREE.CapsuleGeometry(0.07, 0.2, 8, 16)), skin, [0, -0.25, 0]));
    }
    pivot.add(mesh(track(new THREE.SphereGeometry(0.078, 20, 14)), skin, [0, -0.43, 0.01], [0, 0, 0], [1, 1.12, 0.9]));
    pivot.rotation.z = side * 0.16;
    arms.push(pivot);
    body.add(pivot);
  }
  const [armL, armR] = arms; // armL di sisi -x (tangan kanan karakter), armR di sisi +x

  // ---------- Kepala ----------
  body.add(mesh(track(new THREE.CylinderGeometry(0.075, 0.085, 0.12, 16)), skin, [0, 1.25, 0]));
  const head = new THREE.Group();
  head.position.set(0, 1.3, 0);
  body.add(head);
  const H = (x: number, y: number, z: number) => [x, y + 0.3, z] as [number, number, number];
  head.add(mesh(track(new THREE.SphereGeometry(0.4, 48, 32)), skin, H(0, 0, 0), [0, 0, 0], [1, 0.95, 0.94]));
  for (const side of [-1, 1]) head.add(mesh(track(new THREE.SphereGeometry(0.075, 16, 12)), skin, H(side * 0.39, -0.03, -0.01), [0, 0, 0], [0.55, 1, 0.8]));

  const eyes: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const e = new THREE.Group();
    e.position.set(...H(side * 0.145, -0.035, 0.333));
    e.rotation.y = side * 0.38;
    e.add(mesh(track(new THREE.SphereGeometry(0.064, 24, 16)), eyeMat, [0, 0, 0], [0, 0, 0], [0.84, 1.18, 0.55]));
    e.add(mesh(track(new THREE.SphereGeometry(0.04, 20, 12)), irisMat, [0, -0.018, 0.016], [0, 0, 0], [0.9, 1, 0.5]));
    e.add(mesh(track(new THREE.SphereGeometry(0.019, 12, 8)), white, [0.018 * -side + 0.006, 0.03, 0.032]));
    e.add(mesh(track(new THREE.SphereGeometry(0.009, 8, 6)), white, [-0.014, -0.028, 0.034]));
    eyes.push(e);
    head.add(e);
    const brow = mesh(track(new THREE.CapsuleGeometry(0.012, 0.075, 4, 8)), hair, H(side * 0.15, 0.085, 0.345), [0, side * 0.35, Math.PI / 2 + side * 0.12]);
    head.add(brow);
    const cheek = mesh(track(new THREE.CircleGeometry(0.055, 24)), blush, H(side * 0.235, -0.135, 0.29));
    cheek.rotation.y = side * 0.62;
    head.add(cheek);
  }
  head.add(mesh(track(new THREE.SphereGeometry(0.024, 12, 8)), skin, H(0, -0.09, 0.372)));
  const smile = mesh(track(new THREE.TorusGeometry(0.046, 0.011, 8, 20, Math.PI)), mouth, H(0, -0.175, 0.352), [-0.3, 0, Math.PI]);
  head.add(smile);

  // ---------- Rambut ----------
  const cap = mesh(track(new THREE.SphereGeometry(0.425, 48, 24, 0, Math.PI * 2, 0, Math.PI * (def.hairStyle === 'bob' ? 0.54 : 0.5))), hair, H(0, 0.01, -0.005), [-0.5, 0, 0], [1.02, 0.97, 0.97]);
  head.add(cap);
  const bangs = (pts: [number, number, number, number, number, number?][]) => {
    for (const [x, y, z, sx, rz, sz = 0.7] of pts) head.add(mesh(track(new THREE.SphereGeometry(0.13, 20, 14)), hair, H(x, y, z), [-0.35, 0, rz], [sx, 0.55, sz]));
  };
  switch (def.hairStyle) {
    case 'short':
      bangs([
        [-0.13, 0.2, 0.3, 1.25, 0.35],
        [0.06, 0.24, 0.31, 1.35, -0.25],
        [0.22, 0.17, 0.26, 0.9, -0.5],
      ]);
      break;
    case 'bob': {
      const g = 1.0;
      head.add(mesh(track(new THREE.SphereGeometry(0.44, 48, 20, Math.PI / 2 + g, Math.PI * 2 - 2 * g, Math.PI * 0.3, Math.PI * 0.36)), hair, H(0, 0.0, -0.01), [0, 0, 0], [1.03, 1.02, 1]));
      bangs([
        [-0.16, 0.19, 0.3, 1.1, 0.12],
        [0.0, 0.2, 0.33, 1.25, 0],
        [0.16, 0.19, 0.3, 1.1, -0.12],
      ]);
      break;
    }
    case 'spiky': {
      bangs([
        [-0.12, 0.22, 0.29, 1.1, 0.5],
        [0.1, 0.23, 0.3, 1.2, -0.4],
      ]);
      const cone = track(new THREE.ConeGeometry(0.1, 0.24, 16));
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const dir = new THREE.Vector3(Math.sin(a) * 0.55, 0.85, Math.cos(a) * 0.55 - 0.25).normalize();
        const c = mesh(cone, hair);
        c.position.set(...H(dir.x * 0.38, dir.y * 0.36, dir.z * 0.38));
        c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
        head.add(c);
      }
      break;
    }
    case 'bun':
      bangs([
        [-0.12, 0.2, 0.3, 1.2, 0.3],
        [0.1, 0.21, 0.31, 1.25, -0.3],
      ]);
      head.add(mesh(track(new THREE.SphereGeometry(0.15, 24, 16)), hair, H(0, 0.3, -0.3)));
      break;
    case 'slick':
      head.add(mesh(track(new THREE.SphereGeometry(0.16, 24, 16)), hair, H(0.02, 0.33, 0.18), [-0.5, 0, -0.2], [1.6, 0.55, 1.1]));
      bangs([[-0.2, 0.18, 0.27, 0.9, 0.6]]);
      break;
    case 'ponytail': {
      bangs([
        [-0.16, 0.18, 0.29, 1.2, 0.55],
        [0.06, 0.23, 0.31, 1.4, 0.25],
      ]);
      head.add(mesh(track(new THREE.TorusGeometry(0.06, 0.022, 8, 20)), accent, H(0, 0.12, -0.42), [0.3, 0, 0]));
      head.add(mesh(track(new THREE.CapsuleGeometry(0.085, 0.3, 8, 16)), hair, H(0, -0.1, -0.5), [0.45, 0, 0]));
      break;
    }
  }
  if (def.glasses) {
    for (const side of [-1, 1]) {
      head.add(mesh(track(new THREE.TorusGeometry(0.078, 0.011, 8, 32)), darkMetal, H(side * 0.145, -0.035, 0.368), [0, side * 0.35, 0]));
      const lens = mesh(track(new THREE.CircleGeometry(0.072, 24)), track(new Phys({ color: '#bfe8ff', transparent: true, opacity: 0.18, roughness: 0.05 })), H(side * 0.145, -0.035, 0.366), [0, side * 0.35, 0]);
      head.add(lens);
    }
    head.add(mesh(track(new THREE.CylinderGeometry(0.008, 0.008, 0.07, 8)), darkMetal, H(0, -0.03, 0.385), [0, 0, Math.PI / 2]));
  }
  if (def.nurseCap) {
    const capG = new THREE.Group();
    capG.position.set(...H(0, 0.36, 0.1));
    capG.rotation.x = -0.35;
    capG.add(mesh(track(new THREE.BoxGeometry(0.34, 0.11, 0.17)), coat));
    capG.add(mesh(track(new THREE.BoxGeometry(0.07, 0.022, 0.012)), track(new Std({ color: '#e5484d', emissive: '#e5484d', emissiveIntensity: 0.4 })), [0, 0, 0.088]));
    capG.add(mesh(track(new THREE.BoxGeometry(0.022, 0.07, 0.012)), track(new Std({ color: '#e5484d', emissive: '#e5484d', emissiveIntensity: 0.4 })), [0, 0, 0.088]));
    head.add(capG);
  }

  // ---------- Hologram alat ----------
  const prop = buildProp(def);
  const propBase = new THREE.Vector3(0.78, 1.28, 0.15);
  prop.obj.position.copy(propBase);
  prop.obj.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      (o as THREE.Mesh).castShadow = false;
    }
  });
  root.add(prop.obj);

  // ---------- Animasi ----------
  let nextBlink = 1.5;
  let blinkT = -1;
  let action: { kind: 'wave' | 'cheer' | 'enter'; t0: number; dur: number } | null = null;
  let now = 0;
  const lookS = { x: 0, y: 0 };
  const ease = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x));

  const rig: HeroRig = {
    def,
    root,
    update(t, dt, look) {
      now = t;
      lookS.x += (look.x - lookS.x) * Math.min(1, dt * 4);
      lookS.y += (look.y - lookS.y) * Math.min(1, dt * 4);
      const br = Math.sin(t * 2.2);
      torso.scale.set(1 + br * 0.008, 1 + br * 0.014, 1 + br * 0.008);
      body.position.y = 0;
      head.position.y = 1.3 + br * 0.008;
      root.rotation.y = Math.sin(t * 0.6) * 0.07 + lookS.x * 0.22;
      head.rotation.y = lookS.x * 0.42;
      head.rotation.x = -lookS.y * 0.18 + Math.sin(t * 1.1) * 0.025;
      head.rotation.z = Math.sin(t * 0.9) * 0.04;
      armL.rotation.set(Math.sin(t * 1.1) * 0.05, 0, -0.16 - br * 0.025);
      armR.rotation.set(Math.sin(t * 1.1 + 1) * 0.05, 0, 0.16 + br * 0.025);
      root.scale.setScalar(1);

      // Kedip
      if (t > nextBlink && blinkT < 0) blinkT = t;
      if (blinkT >= 0) {
        const p = (t - blinkT) / 0.14;
        const s = p < 0.5 ? 1 - p * 1.8 : 0.1 + (p - 0.5) * 1.8;
        eyes.forEach((e) => (e.scale.y = Math.max(0.1, Math.min(1, s))));
        if (p >= 1) {
          blinkT = -1;
          eyes.forEach((e) => (e.scale.y = 1));
          nextBlink = t + 2 + Math.random() * 3.5;
        }
      }

      // Aksi
      if (action) {
        const p = (t - action.t0) / action.dur;
        if (p >= 1) action = null;
        else if (action.kind === 'wave') {
          const k = Math.sin(Math.min(1, p * 1.3) * Math.PI) ** 0.6;
          armR.rotation.z = 0.16 + k * (2.35 + Math.sin(p * Math.PI * 7) * 0.32);
          armR.rotation.x = -k * 0.25;
          head.rotation.z += k * 0.12;
          root.rotation.y += k * 0.15;
        } else if (action.kind === 'cheer') {
          const k = Math.sin(p * Math.PI);
          root.position.y = Math.max(0, Math.sin(p * Math.PI * 2) * 0.22) * (p < 0.5 ? 1 : 0.5);
          armL.rotation.z = -0.16 - k * 2.5;
          armR.rotation.z = 0.16 + k * 2.5;
          head.rotation.x -= k * 0.2;
        } else if (action.kind === 'enter') {
          const e = ease(p * 1.15);
          root.scale.setScalar(0.55 + 0.45 * (1 + Math.sin(e * Math.PI) * 0.12));
          root.rotation.y += (1 - e) * Math.PI * 2;
          root.position.y = Math.sin(Math.min(1, p * 1.6) * Math.PI) * 0.3;
        }
      } else root.position.y = 0;

      // Hologram
      prop.obj.position.y = propBase.y + Math.sin(t * 1.7) * 0.06;
      prop.obj.rotation.y += dt * 0.9;
      if (prop.beat) {
        const c = (t * 1.2) % 1;
        const b = Math.exp(-((c - 0.1) ** 2) / 0.002) * 0.16 + Math.exp(-((c - 0.3) ** 2) / 0.003) * 0.1;
        prop.obj.scale.setScalar(1 + b);
      }
      prop.bubbles?.forEach((b, i) => {
        b.position.y = -0.2 + (((t * 0.18 + i * 0.25) % 1) * 0.36);
      });
    },
    wave() {
      action = { kind: 'wave', t0: now, dur: 1.7 };
    },
    cheer() {
      action = { kind: 'cheer', t0: now, dur: 0.9 };
    },
    enter() {
      action = { kind: 'enter', t0: now, dur: 0.75 };
    },
    setPropVisible(v) {
      prop.obj.visible = v;
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
      prop.obj.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.geometry.dispose();
          (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x.dispose());
        }
      });
    },
  };
  return rig;
}
