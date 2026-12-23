import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Bloom, EffectComposer, N8AO, SMAA, ToneMapping } from '@react-three/postprocessing';
import { SMAAPreset, ToneMappingMode } from 'postprocessing';
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import * as THREE from 'three';
import { useStore } from 'zustand';
import type { OrbitControls as Kendali3 } from 'three-stdlib';
import { buatSet } from '../set/daftar';
import { halus, ruasDi, type Kam, type SetAdegan } from './inti';
import { hitung, type TokoAdegan } from './keadaan';
import { dengarProgres, siapkanTekstur, studio } from './pemuat';
import { PAKSA, useMutu } from './kualitas';
import { LapisLabel, type PelukisLabel } from './Label';

/** Balikan ACES supaya warna latar di layar tepat seperti yang diminta. */
function sebelumAces(hex: string) {
  const t = new THREE.Color(hex), a = new THREE.Matrix3().set(0.59719, 0.35458, 0.04823, 0.076, 0.90834, 0.01566, 0.0284, 0.13383, 0.83777), b = new THREE.Matrix3().set(1.60475, -0.53108, -0.07367, -0.10208, 1.10813, -0.00605, -0.00327, -0.07276, 1.07602);
  const maju = (c: THREE.Vector3) => { const v = c.clone().divideScalar(0.6).applyMatrix3(a); const f = (x: number) => (x * (x + 0.0245786) - 0.000090537) / (x * (0.983729 * x + 0.432951) + 0.238081); return new THREE.Vector3(f(v.x), f(v.y), f(v.z)).applyMatrix3(b); };
  const x = new THREE.Vector3(t.r, t.g, t.b); for (let i = 0; i < 80; i++) { const y = maju(x); x.set(Math.min(12, x.x * (t.r / Math.max(1e-4, y.x)) ** 0.7), Math.min(12, x.y * (t.g / Math.max(1e-4, y.y)) ** 0.7), Math.min(12, x.z * (t.b / Math.max(1e-4, y.z)) ** 0.7)); } return x;
}
const LATAR = { terang: ['#faeddd', '#e4c4a5'], gelap: ['#54182a', '#1c070e'] } as const;
const latarSiap = { terang: LATAR.terang.map(sebelumAces), gelap: LATAR.gelap.map(sebelumAces) };

interface Hidup { nama: string; set: SetAdegan; siap: boolean; dipakai: number }
export interface OpsiPanggung { /** ruang tepi (px) yang tertutup panel: label dan titik pusat menghindarinya */ ruang?: { kiri: number; kanan: number; bawah: number }; /** panggil tiap frame */ tiap?: (s: SetAdegan, kamera: THREE.Camera, gl: THREE.WebGLRenderer) => void; kunciKamera?: RefObject<{ p: THREE.Vector3; k: THREE.Vector3; oleh: string } | null>; nama?: string; zoom?: boolean; /** klik pada organ: id bagian dan titik kena */ saatKlik?: (id: string, titik: THREE.Vector3) => void; /** label menjadi tombol */ saatLabel?: (id: string) => void }

function Mesin({ toko, label, tirai, opsi }: { toko: TokoAdegan; label: RefObject<PelukisLabel | null>; tirai: RefObject<HTMLDivElement | null>; opsi: OpsiPanggung }) {
  const { gl, scene, camera, invalidate, size, controls } = useThree(); const kendali = controls as unknown as Kendali3 | null;
  const kumpulan = useRef(new Map<string, Hidup>()), aktif = useRef<Hidup | null>(null), hidup = useRef(true), kamA = useRef({ p: new THREE.Vector3(), k: new THREE.Vector3(), f: 30, ada: false }), pantau = useRef({ n: 0, j: 0, tunda: 2.5, lancar: 0, berat: 0 }), luncur = useRef(0), ruangKini = useRef({ kiri: 0, kanan: 0, bawah: 0, awal: true });
  const bahanLatar = useMemo(() => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { a: { value: latarSiap.terang[0].clone() }, b: { value: latarSiap.terang[1].clone() } }, vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = vec4(position.xy,1.,1.); }', fragmentShader: 'varying vec2 v; uniform vec3 a,b; void main(){ float d = smoothstep(.1,1.45,length(v*vec2(.95,1.)-vec2(0.,.12))); d += (fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)*.012; gl_FragColor = vec4(mix(a,b,d),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }' }), []);

  const ambil = (nama: string): Hidup => {
    let h = kumpulan.current.get(nama);
    if (!h) {
      h = { nama, set: null as unknown as SetAdegan, siap: false, dipakai: performance.now() }; const hh = h; kumpulan.current.set(nama, h);
      buatSet(nama).then(async (s) => {
        hh.set = s; await s.muat(useMutu.getState().rinci); if (!hidup.current) { s.buang(); return; }
        s.akar.visible = false; scene.add(s.akar); hh.siap = true; invalidate();
      }).catch((e: unknown) => { console.error(e); kumpulan.current.delete(nama); if (hidup.current) toko.setState({ galat: 'Adegan gagal dimuat. Periksa sambungan internet, lalu coba lagi.', main: false }); });
    }
    h.dipakai = performance.now(); return h;
  };
  const pasang = (h: Hidup) => {
    if (aktif.current && aktif.current !== h) aktif.current.set.akar.visible = false; const ganti = aktif.current !== h; aktif.current = h; h.set.akar.visible = true;
    if (ganti) { scene.environmentIntensity = h.set.latar === 'gelap' ? 0.34 : 0.6; const l = latarSiap[h.set.latar]; bahanLatar.uniforms.a.value.copy(l[0]); bahanLatar.uniforms.b.value.copy(l[1]); toko.setState({ bagian: h.set.bagian.map(({ id, nama }) => ({ id, nama })), jenis: h.set.jenis, latar: h.set.latar, sembunyi: new Set(), bebas: false }); label.current?.ganti(h.set); }
    // simpan paling banyak 3 set di memori
    if (kumpulan.current.size > 3) { const tua = [...kumpulan.current.values()].filter((x) => x !== h && x.siap).sort((a, b) => a.dipakai - b.dipakai)[0]; if (tua) { scene.remove(tua.set.akar); tua.set.buang(); kumpulan.current.delete(tua.nama); } }
  };
  useEffect(() => {
    hidup.current = true; toko.segarkan = () => invalidate(); siapkanTekstur(gl); const pm = new THREE.PMREMGenerator(gl); let rt: THREE.WebGLRenderTarget | null = null;
    studio().then((t) => { if (!hidup.current) return; rt = pm.fromEquirectangular(t); scene.environment = rt.texture; invalidate(3); }).catch(() => {});
    const a = toko.subscribe((s, l) => { if (s.t !== l.t && !s.main) invalidate(); else if (s.main !== l.main || s.label !== l.label || s.tembus !== l.tembus || s.potong !== l.potong || s.sembunyi !== l.sembunyi || s.bebas !== l.bebas || s.ubah !== l.ubah || s.garis !== l.garis || s.resetKe !== l.resetKe) { if (s.resetKe !== l.resetKe) luncur.current = 1; invalidate(2); } });
    const b = dengarProgres(() => invalidate(3)); const daftar = kumpulan.current;
    return () => { hidup.current = false; toko.segarkan = undefined; a(); b(); rt?.dispose(); pm.dispose(); scene.environment = null; daftar.forEach((h) => { if (h.siap) { scene.remove(h.set.akar); h.set.buang(); } }); daftar.clear(); aktif.current = null; bahanLatar.dispose(); };
  }, [gl, scene, toko, invalidate, bahanLatar]);

  const klik = opsi.saatKlik;
  useEffect(() => {
    if (!klik) return; const el = gl.domElement, rc = new THREE.Raycaster(), m = new THREE.Vector2(); let x0 = 0, y0 = 0;
    const a = (e: PointerEvent) => { x0 = e.clientX; y0 = e.clientY; }, b = (e: PointerEvent) => {
      const s = aktif.current?.set; if (!s || Math.hypot(e.clientX - x0, e.clientY - y0) > 6) return; const q = el.getBoundingClientRect(); m.set(((e.clientX - q.left) / q.width) * 2 - 1, -((e.clientY - q.top) / q.height) * 2 + 1); rc.setFromCamera(m, camera);
      let dekat = Infinity, id = '', titik = new THREE.Vector3(); for (const g of s.bagian) { if (!g.objek[0]?.visible || g.opas < 0.5) continue; const h = rc.intersectObjects(g.objek, true)[0]; if (h && h.distance < dekat) { dekat = h.distance; id = g.id; titik = h.point; } } if (id) klik(id, titik);
    };
    el.addEventListener('pointerdown', a); el.addEventListener('pointerup', b); return () => { el.removeEventListener('pointerdown', a); el.removeEventListener('pointerup', b); };
  }, [klik, gl, camera]);
  const tA = useMemo(() => ({ p: new THREE.Vector3(), k: new THREE.Vector3() }), []), tB = useMemo(() => ({ p: new THREE.Vector3(), k: new THREE.Vector3() }), []);
  const kam = (s: SetAdegan, k: string | Kam, o: typeof tA) => { const c = typeof k === 'string' ? s.kamera[k] ?? Object.values(s.kamera)[0] : k; o.k.set(...c.k); o.p.set(...c.p); const as = size.width / size.height, f = as < 1.25 ? Math.min(1.7, Math.pow(1.25 / as, 0.85)) : 1; o.p.sub(o.k).multiplyScalar(f).add(o.k); return c.f ?? 30; };

  useFrame((_, dt0) => {
    const st = toko.getState(), dt = Math.min(dt0, 0.1) * st.laju; let t = st.t; const r0 = ruasDi(st.garis, t), h = ambil(r0.set);
    if (!h.siap) { if (st.siap) toko.setState({ siap: false }); if (tirai.current) tirai.current.style.opacity = '1'; return; }
    let d = 0;
    if (st.main && st.siap) { d = dt; t += dt; if (st.henti !== null && t >= st.henti) { t = st.henti; toko.setState({ main: false }); } else if (t >= st.garis.total) { if (st.ulang) t = 0; else { t = st.garis.total - 1e-3; toko.setState({ main: false }); } } }
    const r = ruasDi(st.garis, t); if (r.set !== r0.set) { const h2 = ambil(r.set); if (!h2.siap) { toko.setState({ t, ruas: r.i, siap: false }); return; } }
    const hh = ambil(r.set), s = hh.set; if (aktif.current !== hh) { pasang(hh); kamA.current.ada = false; pantau.current = { n: 0, j: 0, tunda: 2, lancar: 0, berat: 0 }; }
    if (!st.siap || t !== st.t || r.i !== st.ruas) toko.setState({ t, ruas: r.i, siap: true });
    const { p, w } = hitung(toko, r, t, d);
    s.perbarui(p, w); s.tampilkan(st.tembus, st.sembunyi); if (import.meta.env.DEV) (window as unknown as { __set: SetAdegan }).__set = s;
    // bidang potong
    const pt = s.u.uPotong.value; if (st.potong.nyala) { const a = st.potong.sumbu, b = s.batasPotong; pt.set(a === 0 ? 1 : 0, a === 1 ? 1 : 0, a === 2 ? 1 : 0, b[a][0] + (b[a][1] - b[a][0]) * st.potong.nilai); } else pt.set(s.potongBawaan.x, s.potongBawaan.y, s.potongBawaan.z, s.potongBawaan.w);
    // kamera mengikuti naskah kecuali pengguna sedang mengatur sendiri
    const cam = camera as THREE.PerspectiveCamera;
    if (!st.bebas) {
      const fB = kam(s, r.kam, tB), sebelum = r.sambung ? st.garis.ruas[r.i - 1] : null, fA = sebelum ? kam(s, sebelum.kam, tA) : (tA.p.copy(tB.p).sub(tB.k).multiplyScalar(1.12).add(tB.k), tA.k.copy(tB.k), fB), e = halus(w.tl / (r.trans * 1.15));
      const k = tA.k.lerp(tB.k, e), a = tA.p.sub(k), b = tB.p.sub(k), ra = a.length(), rb = b.length(); a.normalize().lerp(b.normalize(), e).normalize().multiplyScalar(ra + (rb - ra) * e); a.applyAxisAngle(cam.up, Math.sin(w.t * 0.21) * 0.055); a.add(k);
      const L = luncur.current; if (L > 0) { luncur.current = Math.max(0, L - dt0 * 1.6); const q = 1 - halus(luncur.current); cam.position.lerp(a, Math.max(0.08, q)); kendali?.target.lerp(k, Math.max(0.08, q)); if (luncur.current > 0) invalidate(); } else { cam.position.copy(a); kendali?.target.copy(k); }
      const f = fA + (fB - fA) * e; if (Math.abs(cam.fov - f) > 0.01) { cam.fov = f; cam.updateProjectionMatrix(); } cam.lookAt(kendali?.target ?? k); kendali?.update();
    } else kendali?.update();
    const kk = opsi.kunciKamera?.current; if (kk && opsi.kunciKamera && kendali) { if (kk.oleh !== opsi.nama && kk.oleh) { cam.position.copy(kk.p); kendali.target.copy(kk.k); cam.lookAt(kk.k); } else { kk.p.copy(cam.position); kk.k.copy(kendali.target); } }
    const tj = opsi.ruang ?? { kiri: 0, kanan: 0, bawah: 0 }, rg = ruangKini.current; { const q = rg.awal ? 1 : Math.min(1, dt0 * 5); rg.awal = false; for (const x of ['kiri', 'kanan', 'bawah'] as const) { rg[x] += (tj[x] - rg[x]) * q; if (Math.abs(tj[x] - rg[x]) < 0.5) rg[x] = tj[x]; else invalidate(); } } const ox = (rg.kanan - rg.kiri) / 2, oy = rg.bawah / 2; if (ox || oy) cam.setViewOffset(size.width, size.height, ox, oy, size.width, size.height); else if (cam.view?.enabled) cam.clearViewOffset();
    // tirai lembut saat pindah set
    if (tirai.current) { const dekat = (x: number) => 1 - Math.min(1, Math.abs(t - x) / 0.42); let o = 0; if (!r.sambung && r.i > 0) o = Math.max(o, dekat(r.t0)); const n = st.garis.ruas[r.i + 1]; if (n && !n.sambung) o = Math.max(o, dekat(r.t1)); tirai.current.style.opacity = String(st.main || o < 0.99 ? o : 0); }
    label.current?.lukis(s, r, p, w, cam, size.width, size.height, st.label, rg); opsi.tiap?.(s, cam, gl);
    if (st.main) {
      invalidate(); const n = st.garis.ruas.slice(r.i + 1).find((x) => x.set !== r.set); if (n && !kumpulan.current.has(n.set) && w.tl > 0.8) ambil(n.set);
      // batas 24 fps: layar yang memang dikunci 30 fps (hemat daya) tidak dianggap tersendat, dan jeda sesaat tidak ikut dihitung
      const q = pantau.current; if (q.tunda > 0) q.tunda -= dt0; else if (dt0 > 0.25) { q.n = q.j = 0; if (++q.berat >= 5 && !PAKSA) { useMutu.getState().turun(true); q.berat = 0; q.tunda = 1.5; } } else { q.berat = 0; q.n++; q.j += dt0; if (q.n >= 60) { const fps = q.n / q.j, M = useMutu.getState(); q.n = q.j = 0; if (!PAKSA) { if (fps < 24 || (fps < 40 && M.tingkat === 2)) { M.turun(fps < 24); q.tunda = 2.5; q.lancar = 0; } else if (fps > 50 && ++q.lancar >= 8) { M.naik(); q.tunda = 2; q.lancar = 0; } } } }
    }
  });
  return <mesh renderOrder={-1000} frustumCulled={false} material={bahanLatar} raycast={() => null}><planeGeometry args={[2, 2]} /></mesh>;
}

function Efek({ tingkat }: { tingkat: number }) {
  if (tingkat === 0) return <EffectComposer multisampling={0}><ToneMapping mode={ToneMappingMode.ACES_FILMIC} /><SMAA preset={SMAAPreset.HIGH} /></EffectComposer>;
  return tingkat === 2
    ? <EffectComposer multisampling={0}><N8AO aoRadius={0.55} distanceFalloff={0.6} intensity={2.6} quality="medium" halfRes color="#3a0d18" /><Bloom mipmapBlur luminanceThreshold={1.6} luminanceSmoothing={0.3} intensity={0.5} /><ToneMapping mode={ToneMappingMode.ACES_FILMIC} /><SMAA preset={SMAAPreset.ULTRA} /></EffectComposer>
    : <EffectComposer multisampling={0}><N8AO aoRadius={0.55} distanceFalloff={0.6} intensity={2.2} quality="performance" halfRes color="#3a0d18" /><ToneMapping mode={ToneMappingMode.ACES_FILMIC} /><SMAA preset={SMAAPreset.HIGH} /></EffectComposer>;
}

export function Panggung({ toko, opsi = {}, deskripsi }: { toko: TokoAdegan; opsi?: OpsiPanggung; deskripsi: string }) {
  const { tingkat, penuh, skala } = useMutu(), main = useStore(toko, (s) => s.main), /* saat dijeda selalu resolusi penuh */ dpr = main ? penuh * skala : penuh, label = useRef<PelukisLabel | null>(null), tirai = useRef<HTMLDivElement | null>(null), wadah = useRef<HTMLDivElement | null>(null), siap = useStore(toko, (s) => s.siap), galat = useStore(toko, (s) => s.galat), latar = useStore(toko, (s) => s.latar);
  const [prog, aturProg] = useState<[number, number]>([0, 1]), [tampak, aturTampak] = useState(true);
  useEffect(() => dengarProgres((m, t) => queueMicrotask(() => aturProg([m, t]))), []);
  useEffect(() => { const o = new IntersectionObserver(([e]) => aturTampak(e.isIntersecting), { rootMargin: '80px' }); if (wadah.current) o.observe(wadah.current); return () => o.disconnect(); }, []);
  const persen = prog[1] ? Math.round((prog[0] / prog[1]) * 100) : 0;
  return (
    <div className={`panggung ${latar}`} ref={wadah}>
      <Canvas frameloop={tampak ? 'demand' : 'never'} shadows={tingkat === 2 ? 'percentage' : false} dpr={dpr} gl={{ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }} camera={{ fov: 30, near: 0.05, far: 80, position: [0, 0, 8] }}
        onCreated={({ gl }) => { gl.toneMapping = THREE.ACESFilmicToneMapping; }}
        aria-label={deskripsi} role="img" tabIndex={-1}>
        <directionalLight position={[3.5, 5, 5.5]} intensity={latar === 'gelap' ? 1.45 : 1.8} color="#fff1e2" castShadow={tingkat === 2} shadow-mapSize={[2048, 2048]} shadow-bias={-0.0006} shadow-normalBias={0.02}><orthographicCamera attach="shadow-camera" args={[-2.6, 2.6, 2.9, -2.6, 0.5, 14]} /></directionalLight>
        <directionalLight position={[-5, 2.5, -3.5]} intensity={1.5} color="#ffd9c4" /><directionalLight position={[-3, -1, 5]} intensity={0.45} color="#dfeaff" />
        <Mesin toko={toko} label={label} tirai={tirai} opsi={opsi} />
        <OrbitControls makeDefault enableDamping dampingFactor={0.12} enablePan={false} enableZoom={opsi.zoom !== false} minDistance={0.6} maxDistance={16} rotateSpeed={0.75} onStart={() => { toko.setState({ bebas: true }); if (opsi.kunciKamera?.current) opsi.kunciKamera.current.oleh = opsi.nama ?? ''; }} />
        <Efek tingkat={tingkat} />
      </Canvas>
      <div className="tirai" ref={tirai} aria-hidden />
      <LapisLabel ref={label} saatPilih={opsi.saatLabel} />
      {!siap && !galat && <div className="memuat" role="status"><span className="memuat-bilah"><i style={{ width: `${persen}%` }} /></span><span>Memuat model {persen}%</span></div>}
      {galat && <div className="memuat" role="alert"><span>{galat}</span><button className="tbl" onClick={() => toko.setState({ galat: null, resetKe: toko.getState().resetKe + 1 })}>Coba lagi</button></div>}
    </div>
  );
}
