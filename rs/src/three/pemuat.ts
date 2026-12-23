import * as THREE from 'three';
import { hpKah } from './kualitas';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { EXRLoader } from 'three/examples/jsm/loaders/EXRLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

/** Versi satu berkas (HTML mandiri) menaruh semua aset di window.__ASET__ sebagai base64. */
declare global { interface Window { __ASET__?: Record<string, string> } }
const DASAR = import.meta.env.BASE_URL;
export const alamat = (p: string) => DASAR + p;
if (typeof window !== 'undefined' && window.__ASET__) {
  THREE.Cache.enabled = true;
  for (const [p, b64] of Object.entries(window.__ASET__)) {
    if (p.startsWith('gambar/')) continue;
    const isi = p.endsWith('.js') ? atob(b64) : Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer;
    THREE.Cache.add(`file:${alamat(p)}`, isi);
  }
}

const penghitung = { muat: 0, total: 0 }; const pendengar = new Set<(m: number, t: number) => void>();
/** Kemajuan unduhan semua aset, untuk indikator progres. */
export const dengarProgres = (f: (m: number, t: number) => void) => { pendengar.add(f); f(penghitung.muat, penghitung.total); return () => { pendengar.delete(f); }; };
function catat<T>(p: Promise<T>): Promise<T> {
  penghitung.total++; pendengar.forEach((f) => f(penghitung.muat, penghitung.total));
  return p.finally(() => { penghitung.muat++; pendengar.forEach((f) => f(penghitung.muat, penghitung.total)); });
}

const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
export type Geo = Record<string, THREE.BufferGeometry>;
const simpananGeo = new Map<string, { janji: Promise<Geo>; pakai: number }>();

/** Muat GLB terkuantisasi, lalu kembalikan geometri dalam koordinat asli (desimeter). */
export function pinjamGeo(nama: string, lod: number): Promise<Geo> {
  const k = `${nama}.${lod}`; let s = simpananGeo.get(k);
  if (!s) {
    s = { pakai: 0, janji: catat(gltf.loadAsync(alamat(`model/${k}.glb`))).then((g) => {
      const o: Geo = {}; g.scene.updateMatrixWorld(true);
      g.scene.traverse((n) => {
        const m = n as THREE.Mesh; if (!m.isMesh) return;
        const q = m.geometry, pos = q.getAttribute('position'), v = new THREE.Vector3(), f = new Float32Array(pos.count * 3);
        for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos as THREE.BufferAttribute, i).applyMatrix4(m.matrixWorld); f[i * 3] = v.x; f[i * 3 + 1] = v.y; f[i * 3 + 2] = v.z; }
        const b = new THREE.BufferGeometry(); b.setIndex(q.getIndex()); b.setAttribute('position', new THREE.BufferAttribute(f, 3));
        if (q.getAttribute('normal')) { const nn = q.getAttribute('normal'), nf = new Float32Array(nn.count * 3); for (let i = 0; i < nn.count; i++) { v.set(nn.getX(i), nn.getY(i), nn.getZ(i)).normalize(); nf[i * 3] = v.x; nf[i * 3 + 1] = v.y; nf[i * 3 + 2] = v.z; } b.setAttribute('normal', new THREE.BufferAttribute(nf, 3)); } else b.computeVertexNormals();
        const uv = q.getAttribute('uv'); if (uv) { const uf = new Float32Array(uv.count * 2); const mt = new THREE.Vector2(); for (let i = 0; i < uv.count; i++) { mt.set(uv.getX(i), uv.getY(i)); uf[i * 2] = mt.x; uf[i * 2 + 1] = mt.y; } b.setAttribute('uv', new THREE.BufferAttribute(uf, 2)); }
        b.computeBoundingBox(); b.computeBoundingSphere(); o[m.name || (n.parent?.name ?? '')] = b; q.dispose();
      });
      return o;
    }) };
    simpananGeo.set(k, s); s.janji.catch(() => simpananGeo.delete(k));
  }
  s.pakai++; return s.janji;
}
export function kembalikanGeo(nama: string, lod: number) {
  const k = `${nama}.${lod}`, s = simpananGeo.get(k); if (!s) return;
  if (--s.pakai <= 0) { simpananGeo.delete(k); s.janji.then((g) => Object.values(g).forEach((b) => b.dispose())).catch(() => {}); }
}

let ktx: KTX2Loader | null = null;
const simpananTeks = new Map<string, Promise<THREE.Texture>>();
let miring = 4;
export function siapkanTekstur(gl: THREE.WebGLRenderer) { miring = Math.min(hpKah() ? 8 : 16, gl.capabilities.getMaxAnisotropy()); if (!ktx) ktx = new KTX2Loader().setTranscoderPath(alamat('basis/')).setWorkerLimit(2).detectSupport(gl); }
export function tekstur(nama: string, ulang = true): Promise<THREE.Texture> {
  let p = simpananTeks.get(nama);
  if (!p) {
    p = catat(ktx!.loadAsync(alamat(`tekstur/${nama}.ktx2`))).then((t) => { t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = ulang ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = miring; t.needsUpdate = true; return t; });
    simpananTeks.set(nama, p); p.catch(() => simpananTeks.delete(nama));
  }
  return p;
}
/** Selesai setelah semua unduhan awal beres dan tenang sebentar. */
let tenang: Promise<void> | null = null;
const tungguTenang = () => (tenang ??= new Promise<void>((ok) => { let sepi = 0; const w = setInterval(() => { sepi = penghitung.total > 0 && penghitung.muat === penghitung.total ? sepi + 1 : 0; if (sepi >= 3) { clearInterval(w); ok(); } }, 500); }));
const HD: Record<string, string> = { d_mukosa: 'd_mukosa_hd', d_otot: 'd_otot_hd', d_paru: 'd_paru_hd', d_tulang: 'd_tulang_hd', n_paru_2k: 'n_paru_hd' };
/** Tekstur ringan dipasang dulu; versi halusnya menyusul supaya unduhan awal tetap kecil (dilewati bila pengguna menghemat data). */
export function pasangTekstur(nama: string, pakai: (t: THREE.Texture) => void, gagal: () => void) {
  tekstur(nama).then((t) => { pakai(t); if (!HD[nama] || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return; tungguTenang().then(() => tekstur(HD[nama])).then(pakai).catch(() => {}); }).catch(gagal);
}
let hdri: Promise<THREE.DataTexture> | null = null;
export const studio = () => (hdri ??= catat(new EXRLoader().loadAsync(alamat('tekstur/studio.exr'))).then((t) => { t.mapping = THREE.EquirectangularReflectionMapping; return t; }));

const simpananJson = new Map<string, Promise<unknown>>();
export function json<T>(p: string): Promise<T> {
  let j = simpananJson.get(p);
  if (!j) { const l = new THREE.FileLoader().setResponseType('text'); j = l.loadAsync(alamat(p)).then((s) => JSON.parse(typeof s === 'string' ? s : new TextDecoder().decode(s as ArrayBuffer))); simpananJson.set(p, j); }
  return j as Promise<T>;
}
