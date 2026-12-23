import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useStore } from 'zustand';
import { NAMA_FASE, ruasDi, type Garis } from '../three/inti';
import { Panggung, type OpsiPanggung } from '../three/Panggung';
import { webglAda } from '../three/kualitas';
import { hitung, type TokoAdegan } from '../three/keadaan';
import { useLebar } from '../lib/ukuran';
import { jenisGambar, srcGambar } from '../lib/gambar';
import { Ikon } from './Ikon';
import { Asal, Kaya } from './Kaya';

/** Lebar tiap fase di jalur: fase pendek tetap cukup lebar untuk disentuh. */
function peta(g: Garis) {
  const ada = g.batas.map(([a, b]) => Math.max(0, b - a)), n = ada.filter((x) => x > 0).length, min = n > 1 ? 0.24 : 1, tot = ada.reduce((a, b) => a + b, 0) || 1; let w = ada.map((x) => (x > 0 ? Math.max(min, x / tot) : 0)); const j = w.reduce((a, b) => a + b, 0); w = w.map((x) => x / j); const m = [0, w[0], w[0] + w[1]];
  return { w, keX: (t: number) => { for (let i = 2; i >= 0; i--) if (w[i] && t >= g.batas[i][0] - 1e-6) return m[i] + (w[i] * Math.min(1, (t - g.batas[i][0]) / (ada[i] || 1))); return 0; }, keT: (x: number) => { for (let i = 2; i >= 0; i--) if (w[i] && x >= m[i] - 1e-9) return g.batas[i][0] + ((x - m[i]) / w[i]) * ada[i]; return 0; } };
}
export interface PropPemutar { toko: TokoAdegan; deskripsi: string; namaFase?: readonly string[]; opsi?: OpsiPanggung; /** lapisan tambahan di atas panggung (grafik, penggeser) */ lapis?: ReactNode; /** gambar diam bila WebGL tidak ada */ gambar?: string | ((fase: number) => string); kepala?: ReactNode; sembunyikanTeks?: boolean; pintas?: boolean; /** isi tambahan di bawah kendali (dipakai di HP) */ bawah?: ReactNode; tanpaJalur?: boolean; /** kendali disembunyikan (soal kuis belum dijawab) */ tanpaDok?: boolean }

export function Pemutar({ toko, deskripsi, namaFase = NAMA_FASE, opsi, lapis, gambar, kepala, sembunyikanTeks, pintas = true, bawah, tanpaJalur, tanpaDok }: PropPemutar) {
  const garis = useStore(toko, (s) => s.garis), ruas = useStore(toko, (s) => s.ruas), jenis = useStore(toko, (s) => s.jenis), r = garis.ruas[Math.min(ruas, garis.ruas.length - 1)], lebar = useLebar(), tiga = useMemo(webglAda, []), diam = typeof gambar === 'function' ? gambar(r.fase) : gambar;
  const dok = useRef<HTMLDivElement>(null), [tinggi, aturTinggi] = useState(0), melayang = lebar > 820;
  useEffect(() => { if (import.meta.env.DEV) (window as unknown as { __toko: TokoAdegan }).__toko = toko; }, [toko]);
  useEffect(() => { if (!dok.current) return; const o = new ResizeObserver(([e]) => aturTinggi(e.target.getBoundingClientRect().height)); o.observe(dok.current); return () => { o.disconnect(); aturTinggi(0); }; }, [tanpaDok]);
  useEffect(() => {
    if (!pintas) return; const f = (e: KeyboardEvent) => { const a = e.target as HTMLElement; if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName) || document.querySelector('dialog[open]')) return; const tombol = a.closest('button,a,[role=tab]'); const A = toko.aksi;
      if (e.key === ' ' && !tombol) { e.preventDefault(); A.putar(); } else if (e.key === 'ArrowRight' && a.getAttribute('role') !== 'tab') { e.preventDefault(); A.geser(1); } else if (e.key === 'ArrowLeft' && a.getAttribute('role') !== 'tab') { e.preventDefault(); A.geser(-1); } else if (e.key === 'l') toko.setState({ label: !toko.getState().label }); else if (e.key === 't') toko.setState({ tembus: !toko.getState().tembus }); else if (e.key === 'r') A.kamera(); };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  }, [toko, pintas]);
  // tanpa WebGL waktu dijalankan di sini supaya teks tetap berganti
  useEffect(() => { if (tiga) return; const j = setInterval(() => { const q = toko.getState(); if (!q.main) { hitung(toko, ruasDi(q.garis, q.t), q.t, 0); return; } const t = q.t + 0.1 * q.laju; hitung(toko, ruasDi(q.garis, t), t, 0.1 * q.laju); if (q.henti !== null && t >= q.henti) toko.aksi.ke(q.henti, { main: false }); else if (t >= q.garis.total) toko.aksi.ke(q.garis.total - 0.01, { main: false }); else toko.aksi.ke(t); }, 100); return () => clearInterval(j); }, [tiga, toko]);
  const o = useMemo<OpsiPanggung>(() => ({ ...opsi, ruang: { kiri: opsi?.ruang?.kiri ?? 0, kanan: opsi?.ruang?.kanan ?? 0, bawah: melayang ? tinggi + 22 : 0 } }), [opsi, melayang, tinggi]);
  return (
    <section className="pemutar" aria-label="Animasi 3D">
      <div className="pmt-panggung">
        {tiga ? <Panggung toko={toko} opsi={o} deskripsi={deskripsi} /> : <div className="tanpa3d">{diam && <img src={srcGambar(diam)} alt={deskripsi} />}<p>Peramban ini tidak mendukung 3D (WebGL). Gambar diam dan teksnya tetap bisa dibaca.</p></div>}
        {(tiga ? jenis : diam && jenisGambar(diam)) && <span className="lencana pmt-jenis">{tiga ? jenis : jenisGambar(diam!)}</span>}{kepala}
        {lapis}
      </div>
      {!tanpaDok && <div className="dok kaca" ref={dok}>
        {!sembunyikanTeks && <div className="dok-teks" aria-live="polite" key={ruas + garis.ruas[0].teks.judul}><p className="dok-atas"><span>{r.teks.atas}</span><b>{r.i + 1}/{garis.ruas.length}</b></p><h3>{r.teks.judul}</h3><p className="dok-isi"><Kaya t={r.teks.teks} /> <Asal s={r.teks.src} /></p></div>}
        {!tanpaJalur && <Jalur toko={toko} garis={garis} nama={namaFase} />}
        <Kendali toko={toko} />
      </div>}{bawah}
    </section>
  );
}

export function Jalur({ toko, garis, nama }: { toko: TokoAdegan; garis: Garis; nama: readonly string[] }) {
  const t = useStore(toko, (s) => s.t), p = useMemo(() => peta(garis), [garis]), x = p.keX(t), fase = garis.ruas.find((r) => t < r.t1)?.fase ?? garis.ruas[garis.ruas.length - 1].fase, dipakai = [0, 1, 2].filter((i) => p.w[i] > 0) as (0 | 1 | 2)[];
  return (
    <div className="jalur">
      {dipakai.length > 1 && <div className="jalur-fase" style={{ gridTemplateColumns: dipakai.map((i) => `${p.w[i]}fr`).join(' ') }}>{dipakai.map((i) => <button key={i} aria-pressed={fase === i} onClick={() => toko.aksi.fase(i)}>{nama[i]}</button>)}</div>}
      <div className="jalur-rel"><span className="rel" /><span className="rel-isi" style={{ width: `${x * 100}%` }} />{garis.ruas.slice(1).map((r) => <i key={r.i} className={r.fase !== garis.ruas[r.i - 1].fase ? 'tanda besar' : 'tanda'} style={{ left: `${p.keX(r.t0) * 100}%` }} />)}
        <input type="range" min={0} max={1000} step={1} value={Math.round(x * 1000)} aria-label="Posisi animasi" aria-valuetext={`${nama[fase]}, langkah ${toko.getState().ruas + 1} dari ${garis.ruas.length}`} onPointerDown={() => toko.aksi.jeda()} onChange={(e) => { toko.aksi.jeda(); toko.aksi.ke(Math.min(garis.total - 0.01, p.keT(+e.target.value / 1000))); }} /></div>
    </div>
  );
}
const LAJU = [0.5, 1, 2];
export function Kendali({ toko }: { toko: TokoAdegan }) {
  const s = useStore(toko), A = toko.aksi, [buka, aturBuka] = useState<'' | 'potong' | 'bagian'>(''), el = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!buka) return; const f = (e: PointerEvent) => { if (!el.current?.contains(e.target as Node)) aturBuka(''); }, k = (e: KeyboardEvent) => { if (e.key === 'Escape') aturBuka(''); }; addEventListener('pointerdown', f); addEventListener('keydown', k); return () => { removeEventListener('pointerdown', f); removeEventListener('keydown', k); }; }, [buka]);
  const bagian = s.bagian.filter((b, i, a) => b.nama && a.findIndex((x) => x.id === b.id) === i);
  return (
    <div className="kendali" ref={el}>
      <div className="knd-putar">
        <button className="ikon" onClick={() => A.ulangi()} aria-label="Ulangi dari awal" title="Ulangi"><Ikon n="ulang" /></button>
        <button className="ikon" onClick={() => A.geser(-1)} disabled={s.ruas === 0} aria-label="Langkah sebelumnya" title="Langkah sebelumnya"><Ikon n="mundur" /></button>
        <button className="ikon besar" onClick={() => A.putar()} aria-label={s.main ? 'Jeda' : 'Putar'} title={s.main ? 'Jeda (spasi)' : 'Putar (spasi)'}><Ikon n={s.main ? 'jeda' : 'putar'} u={24} /></button>
        <button className="ikon" onClick={() => A.geser(1)} disabled={s.ruas >= s.garis.ruas.length - 1} aria-label="Langkah berikutnya" title="Langkah berikutnya"><Ikon n="maju" /></button>
        <button className="ikon laju" onClick={() => toko.setState({ laju: LAJU[(LAJU.indexOf(s.laju) + 1) % 3] })} aria-label={`Kecepatan ${String(s.laju).replace('.', ',')} kali`} title="Kecepatan">{String(s.laju).replace('.', ',')}×</button>
      </div>
      <div className="knd-alat">
        <button className="ikon" aria-pressed={s.label} onClick={() => toko.setState({ label: !s.label })} aria-label="Label" title="Label (L)"><Ikon n="label" /></button>
        <button className="ikon" aria-pressed={s.tembus} onClick={() => toko.setState({ tembus: !s.tembus })} aria-label="Tembus pandang" title="Tembus pandang (T)"><Ikon n="tembus" /></button>
        <button className="ikon" aria-pressed={s.potong.nyala} aria-expanded={buka === 'potong'} onClick={() => aturBuka(buka === 'potong' ? '' : 'potong')} aria-label="Potongan melintang" title="Potongan melintang"><Ikon n="potong" /></button>
        <button className="ikon" aria-pressed={s.sembunyi.size > 0} aria-expanded={buka === 'bagian'} onClick={() => aturBuka(buka === 'bagian' ? '' : 'bagian')} aria-label="Pilih bagian" title="Pilih bagian"><Ikon n="bagian" /></button>
        <button className="ikon" onClick={() => A.kamera()} aria-label="Kembalikan kamera" title="Kembalikan kamera (R)"><Ikon n="kamera" /></button>
      </div>
      {buka === 'potong' && <div className="laci kaca" role="group" aria-label="Potongan melintang"><label className="saklar"><input type="checkbox" checked={s.potong.nyala} onChange={(e) => toko.setState({ potong: { ...s.potong, nyala: e.target.checked } })} />Potong sendiri</label>
        <div className="pilihan">{(['Kiri–kanan', 'Atas–bawah', 'Depan–belakang'] as const).map((n, i) => <button key={n} aria-pressed={s.potong.nyala && s.potong.sumbu === i} onClick={() => toko.setState({ potong: { ...s.potong, nyala: true, sumbu: i as 0 | 1 | 2 } })}>{n}</button>)}</div>
        <input type="range" className="geser" min={0} max={1} step={0.005} value={s.potong.nilai} aria-label="Letak potongan" onChange={(e) => toko.setState({ potong: { ...s.potong, nyala: true, nilai: +e.target.value } })} /></div>}
      {buka === 'bagian' && <div className="laci kaca" role="group" aria-label="Pilih bagian"><div className="laci-kepala"><b>Tampilkan bagian</b><button className="tbl kecil" onClick={() => A.semua()}>Semua</button></div>
        <ul className="bagian-daftar">{bagian.map((b) => <li key={b.id}><label><input type="checkbox" checked={!s.sembunyi.has(b.id)} onChange={() => A.sembunyikan(b.id)} />{b.nama}</label><button onClick={() => A.hanya(b.id)} aria-label={`Tampilkan ${b.nama} saja`}>Ini saja</button></li>)}</ul></div>}
    </div>
  );
}
