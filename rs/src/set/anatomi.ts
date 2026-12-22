import * as THREE from 'three';
import { SetAdegan, type JenisModel, type Param, type Waktu } from '../three/inti';
import { WARNA, type OpsiBahan } from '../three/bahan';
import { Butir } from '../three/bentuk';
import { kembalikanGeo, pinjamGeo, type Geo } from '../three/pemuat';

/** Dasar set yang bentuk organnya diambil dari model anatomi. */
export abstract class SetAnatomi extends SetAdegan {
  latar = 'terang' as const; jenis: JenisModel = 'Model anatomi + ilustrasi'; private pinjaman: string[] = [];
  protected async ambil(n: string, lod: number): Promise<Geo> { this.pinjaman.push(`${n}|${lod}`); const g = await pinjamGeo(n, lod); Object.values(g).forEach((b) => { b.userData.pinjam = true; }); return g; }
  protected jaring(g: THREE.BufferGeometry, o: OpsiBahan) { const m = new THREE.Mesh(g, this.bahan(o)); m.frustumCulled = false; return m; }
  protected butir(id: string, nama: string, geo: THREE.BufferGeometry, o: OpsiBahan, n: number) { const b = new Butir(geo, this.bahan({ tanpaPotong: true, ...o }), n), l = this.bagian.find((x) => x.id === id); if (l) { this.akar.add(b); l.objek.push(b); l.bahan.push(b.material as never); } else this.tambah(id, nama, b); return b; }
  tanda(id: string, teks: string, di: (o: THREE.Vector3, p: Param, w: Waktu) => void | boolean) { this.jangkar[id] = { teks, di }; }
  titik(id: string, teks: string, x: number, y: number, z: number, syarat?: (p: Param) => boolean) { this.tanda(id, teks, (o, p) => { o.set(x, y, z); return syarat ? syarat(p) : true; }); }
  buang() { super.buang(); this.pinjaman.forEach((k) => { const [n, l] = k.split('|'); kembalikanGeo(n, Number(l)); }); this.pinjaman = []; }
}
export const MUKOSA: OpsiBahan = { warna: WARNA.mukosa, warna2: WARNA.mukosa2, kasar: 0.4, basah: 0.55, detail: 'd_mukosa', skala: 6, kuat: 0.25, sss: '#e0574a', kuatSss: 0.25, dalam: '#b9545a' };
export const TULANG: OpsiBahan = { warna: WARNA.tulang, warna2: WARNA.tulang2, kasar: 0.62, basah: 0.12, detail: 'd_tulang', skala: 4, kuat: 0.35, sss: '#c98a5a', kuatSss: 0.12, dalam: '#c79c7c' };
export const RAWAN: OpsiBahan = { warna: WARNA.rawan, warna2: WARNA.rawan2, kasar: 0.36, basah: 0.5, detail: 'd_tulang', skala: 5, kuat: 0.16, sss: '#9fd0e6', kuatSss: 0.3, dalam: '#a9c6d2' };
export const OTOT: OpsiBahan = { warna: WARNA.otot, warna2: WARNA.otot2, kasar: 0.5, basah: 0.35, detail: 'd_otot', skala: 5, kuat: 0.5, sss: '#d8453c', kuatSss: 0.18, dalam: '#7d2a2c' };
