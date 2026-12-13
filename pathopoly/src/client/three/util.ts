/**
 * Utilitas three.js bersama: penggabungan mesh (mengurangi draw call), konversi material
 * ringan untuk perangkat seluler, tekstur kanvas, dan pembersihan memori GPU.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const KEEP = new Set(['position', 'normal', 'uv', 'color']);

/** Siapkan geometri agar dapat digabung: non-indeks, atribut seragam, transformasi diterapkan */
function prep(src: THREE.BufferGeometry, m: THREE.Matrix4) {
  let g = src.index ? src.toNonIndexed() : src.clone();
  for (const k of Object.keys(g.attributes)) if (!KEEP.has(k)) g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  g.morphAttributes = {};
  g.clearGroups();
  g.applyMatrix4(m);
  if (m.determinant() < 0) {
    // cermin: balik urutan segitiga agar sisi depan tetap benar
    const pos = g.attributes.position.array as Float32Array;
    const nor = g.attributes.normal.array as Float32Array;
    const uv = g.attributes.uv.array as Float32Array;
    for (let i = 0; i < pos.length; i += 9) {
      for (let k = 0; k < 3; k++) {
        const a = pos[i + 3 + k];
        pos[i + 3 + k] = pos[i + 6 + k];
        pos[i + 6 + k] = a;
        const b = nor[i + 3 + k];
        nor[i + 3 + k] = nor[i + 6 + k];
        nor[i + 6 + k] = b;
      }
      const j = (i / 9) * 6;
      for (let k = 0; k < 2; k++) {
        const c = uv[j + 2 + k];
        uv[j + 2 + k] = uv[j + 4 + k];
        uv[j + 4 + k] = c;
      }
    }
  }
  if (g !== src && src.index) {
    /* toNonIndexed sudah membuat salinan */
  }
  return g;
}

/**
 * Gabungkan semua mesh di dalam `root` (kecuali subpohon yang ditandai `isBoundary`)
 * menjadi satu mesh per material. Hierarki animasi tetap utuh karena subpohon batas
 * tidak disentuh dan transformasi `root` sendiri dipertahankan.
 */
export function bakeGroup(root: THREE.Object3D, isBoundary: (o: THREE.Object3D) => boolean = () => false, opts: { castShadow?: boolean; receiveShadow?: boolean } = {}) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const meta = new Map<THREE.Material, { cast: boolean; recv: boolean; order: number }>();
  const victims: THREE.Mesh[] = [];
  const tmp = new THREE.Matrix4();
  const visit = (o: THREE.Object3D) => {
    for (const c of o.children) {
      if (isBoundary(c)) continue;
      const m = c as THREE.Mesh;
      if (m.isMesh && !Array.isArray(m.material) && !(m as unknown as THREE.InstancedMesh).isInstancedMesh && !m.userData.noBake) {
        tmp.multiplyMatrices(inv, m.matrixWorld);
        const g = prep(m.geometry, tmp);
        const mat = m.material as THREE.Material;
        if (!buckets.has(mat)) buckets.set(mat, []);
        buckets.get(mat)!.push(g);
        const prev = meta.get(mat);
        meta.set(mat, { cast: (prev?.cast ?? false) || m.castShadow, recv: (prev?.recv ?? false) || m.receiveShadow, order: Math.max(prev?.order ?? 0, m.renderOrder) });
        victims.push(m);
      }
      visit(c);
    }
  };
  visit(root);
  for (const v of victims) {
    v.parent?.remove(v);
    v.geometry.dispose();
  }
  const out: THREE.Mesh[] = [];
  for (const [mat, list] of buckets) {
    const merged = list.length === 1 ? list[0] : mergeGeometries(list, false);
    if (list.length > 1) list.forEach((g) => g.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, mat);
    const md = meta.get(mat)!;
    mesh.castShadow = opts.castShadow ?? md.cast;
    mesh.receiveShadow = opts.receiveShadow ?? md.recv;
    mesh.renderOrder = md.order;
    root.add(mesh);
    out.push(mesh);
  }
  return out;
}

/** Ganti MeshPhysicalMaterial menjadi MeshStandardMaterial (shader lebih ringan) */
export function toStandardMaterials(root: THREE.Object3D, cache = new Map<THREE.Material, THREE.Material>()) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const src = m.material as THREE.Material;
    if (Array.isArray(src)) return;
    const p = src as THREE.MeshPhysicalMaterial;
    if (!p.isMeshPhysicalMaterial) return;
    let r = cache.get(src);
    if (!r) {
      r = new THREE.MeshStandardMaterial({
        color: p.color,
        roughness: Math.min(1, p.roughness + (p.clearcoat ? -0.08 : 0.05)),
        metalness: p.metalness,
        emissive: p.emissive,
        emissiveIntensity: p.emissiveIntensity,
        transparent: p.transparent,
        opacity: p.opacity,
        side: p.side,
        depthWrite: p.depthWrite,
        vertexColors: p.vertexColors,
        map: p.map,
      });
      cache.set(src, r);
    }
    m.material = r;
  });
  return cache;
}

export function disposeObject(root: THREE.Object3D) {
  const mats = new Set<THREE.Material>();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh || (o as THREE.Points).isPoints) {
      m.geometry?.dispose();
      (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x && mats.add(x));
    }
  });
  mats.forEach((m) => {
    const anyM = m as THREE.Material & { map?: THREE.Texture | null };
    anyM.map?.dispose();
    m.dispose();
  });
}

export function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D, c: HTMLCanvasElement) => void, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!, c);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/** Tekstur bintik bercahaya bundar untuk partikel/sprite */
export function glowTexture(size = 64) {
  return canvasTexture(size, size, (g) => {
    const h = size / 2;
    const r = g.createRadialGradient(h, h, 0, h, h, h);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.25, 'rgba(255,255,255,0.65)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, size, size);
  });
}

/** Pemuatan font untuk teks pada tekstur kanvas (diam bila gagal) */
export async function ensureFonts(specs: string[]) {
  try {
    await Promise.race([Promise.all(specs.map((s) => document.fonts.load(s))), new Promise((r) => setTimeout(r, 2500))]);
  } catch {
    /* gunakan font cadangan */
  }
}

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const easeOutCubic = (x: number) => 1 - (1 - clamp01(x)) ** 3;
export const easeInOutSine = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(x));
export const easeInOut = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};
export const easeOutBack = (x: number) => {
  const t = clamp01(x);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
};
