import { useEffect, useReducer, useRef, type ReactNode } from 'react';
import { gelombangNapas, klem } from '../three/inti';
import type { JenisGrafik } from '../naskah/fisiologi';
import type { TokoAdegan } from '../three/keadaan';

/** Ikuti nilai yang sedang tampil di panggung, paling cepat 30 kali per detik. */
function useNyata(toko: TokoAdegan) {
  const [, tik] = useReducer((x: number) => x + 1, 0);
  useEffect(() => { let lalu = 0, tunda = 0; const f = () => { const k = performance.now(); clearTimeout(tunda); if (k - lalu > 32) { lalu = k; tik(); } else tunda = window.setTimeout(() => { lalu = performance.now(); tik(); }, 40); }; toko.dengar.add(f); return () => { toko.dengar.delete(f); clearTimeout(tunda); }; }, [toko]);
  return toko.nyata;
}
const O2 = '#2f6fb8', CO2 = '#c25a12', M = '#7d1a2e', G = '#c9b3a2', T = '#33161b', R = '#6b4a4c';
const Tk = ({ x, y, c = R, a = 'start', b, s = 14, children }: { x: number; y: number; c?: string; a?: 'start' | 'middle' | 'end'; b?: boolean; s?: number; children: ReactNode }) => <text x={x} y={y} fill={c} textAnchor={a} fontSize={s} fontWeight={b ? 600 : 400}>{children}</text>;
const Bingkai = ({ judul, h, ket, children, w = 360 }: { judul: string; h: number; w?: number; ket: string; children: ReactNode }) => <figure className="grafik"><figcaption>{judul}</figcaption><svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={ket}>{children}</svg></figure>;
const garis = (n: number, f: (i: number) => [number, number]) => Array.from({ length: n + 1 }, (_, i) => { const [x, y] = f(i / n); return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`; }).join('');

/** Percabangan saluran napas: 23 kali, 16 pertama hanya mengantar udara. */
function Cabang({ toko }: { toko: TokoAdegan }) {
  const q = useNyata(toko), r0 = toko.getState().garis.ruas[0], n = q.set === 'dada' && r0.dur < 60 ? Math.min(23, Math.max(1, Math.ceil(((q.t - r0.t0) / (r0.dur * 0.86)) * 23))) : q.set === 'dada' ? 16 : 23, w = 14.2;
  return <Bingkai judul="Percabangan saluran napas" h={104} ket={`Saluran napas bercabang sekitar 23 kali. Sekarang di cabang ke-${n}.`}>
    {Array.from({ length: 23 }, (_, i) => <rect key={i} x={4 + i * 15.3} y={34} width={w - 1} height={26} rx={3} fill={i < 16 ? G : M} opacity={i < n ? 1 : 0.24} />)}
    <path d={`M${4 + (n - 1) * 15.3 + w / 2 - 6} 24h12l-6 7z`} fill={T} /><Tk x={klem(4 + (n - 1) * 15.3 + w / 2, 46, 308)} y={18} a="middle" b c={T}>{`cabang ke-${n}`}</Tk>
    <Tk x={4} y={80}>±16 cabang pertama:</Tk><Tk x={4} y={97} c={T}>zona konduksi</Tk><Tk x={356} y={80} a="end">bronkiolus respiratorius:</Tk><Tk x={356} y={97} a="end" c={T}>zona respirasi</Tk>
  </Bingkai>;
}

/** Tekanan alveolus dan volume paru dalam satu napas, bergerak bersama model. */
const tekananDi = (x: number) => (x < 0.42 ? -Math.sin((Math.PI * x) / 0.42) : Math.sin((Math.PI * (x - 0.42)) / 0.58));
function Tekanan({ toko }: { toko: TokoAdegan }) {
  const q = useNyata(toko), x = Math.min(0.9999, ((q.fase % 1) + 1) % 1 || ('fase' in toko.getState().ubah && q.fase >= 1 ? 0.9999 : 0)), X = (v: number) => 52 + v * 300, el = useRef<HTMLDivElement>(null), p = tekananDi(x), v = gelombangNapas(x), bisa = 'fase' in toko.getState().ubah;
  const seret = (e: React.PointerEvent<HTMLDivElement>) => { if (!bisa || (e.type === 'pointermove' && !e.buttons)) return; const b = e.currentTarget.getBoundingClientRect(); toko.aksi.ubah({ fase: klem(((e.clientX - b.left) / b.width) * 360 - 52, 0, 300) / 300 }); };
  const kata = Math.abs(p) < 0.12 ? 'Tekanan sama dengan atmosfer: aliran berhenti' : p < 0 ? 'Di bawah atmosfer: udara masuk' : 'Di atas atmosfer: udara keluar';
  return <div ref={el} onPointerDown={seret} onPointerMove={seret} style={bisa ? { touchAction: 'pan-y', cursor: 'ew-resize' } : undefined}>
    <Bingkai judul="Tekanan alveolus (mmHg, dibanding atmosfer)" h={112} ket={`Tekanan alveolus sepanjang satu napas, dari kira-kira minus 1 sampai plus 1 mmHg. Sekarang: ${kata}`}>
      <rect x={X(0)} y={6} width={X(0.42) - X(0)} height={98} fill="#7d1a2e" opacity={0.07} />{[-1, 0, 1].map((k) => <g key={k}><line x1={X(0)} x2={X(1)} y1={55 - k * 38} y2={55 - k * 38} stroke={G} strokeWidth={k ? 0.6 : 1.2} /><Tk x={44} y={60 - k * 38} a="end">{k > 0 ? '+1' : k < 0 ? '−1' : '0'}</Tk></g>)}
      <path d={garis(80, (i) => [X(i), 55 - tekananDi(i) * 38])} fill="none" stroke={M} strokeWidth={2} /><line x1={X(x)} x2={X(x)} y1={4} y2={106} stroke={T} strokeWidth={1} strokeDasharray="3 3" /><circle cx={X(x)} cy={55 - p * 38} r={6} fill={M} stroke="#fffdf9" strokeWidth={2} />
    </Bingkai>
    <Bingkai judul="Volume paru (mL)" h={116} ket="Volume paru sepanjang satu napas, naik 500 mL saat inspirasi lalu turun lagi saat ekspirasi">
      <rect x={X(0)} y={4} width={X(0.42) - X(0)} height={84} fill="#7d1a2e" opacity={0.07} />{[0, 1].map((k) => <g key={k}><line x1={X(0)} x2={X(1)} y1={82 - k * 66} y2={82 - k * 66} stroke={G} strokeWidth={0.8} /><Tk x={44} y={87 - k * 66} a="end">{k ? '+500' : '0'}</Tk></g>)}
      <path d={garis(80, (i) => [X(i), 82 - gelombangNapas(i) * 66])} fill="none" stroke={M} strokeWidth={2} /><line x1={X(x)} x2={X(x)} y1={2} y2={88} stroke={T} strokeWidth={1} strokeDasharray="3 3" /><circle cx={X(x)} cy={82 - v * 66} r={6} fill={M} stroke="#fffdf9" strokeWidth={2} /><Tk x={X(0.21)} y={108} a="middle">inspirasi</Tk><Tk x={X(0.71)} y={108} a="middle">ekspirasi</Tk>
    </Bingkai><p className="grafik-kata" aria-live="off">{kata}</p></div>;
}

function Pleura({ toko }: { toko: TokoAdegan }) {
  const q = useNyata(toko), X = (v: number) => 236 + v * 20;
  if (q.set !== 'dada') { const s = klem(q.p.surfaktan ?? 0); return <Bingkai judul="Tegangan permukaan di dalam alveolus" h={96} ket={`Surfaktan ${s > 0.5 ? 'ada, tegangan permukaan turun' : 'kurang, tegangan permukaan tinggi dan alveolus mudah kolaps'}`}>
    <Tk x={4} y={20} c={T} b>{s > 0.5 ? 'Ada surfaktan: tegangan turun' : 'Tanpa surfaktan: tegangan tinggi'}</Tk><rect x={4} y={34} width={352} height={14} rx={4} fill={G} opacity={0.4} /><rect x={4} y={34} width={30 + 322 * (1 - s * 0.86)} height={14} rx={4} fill={M} /><Tk x={4} y={70}>Hukum Laplace: P = 2T/r</Tk><Tk x={4} y={89}>Panjang batang ilustrasi, bukan hasil ukur</Tk></Bingkai>; }
  const b = klem(q.p.bocor ?? 0), pl = -4 * (1 - b), baris: [string, number, string][] = [['Atmosfer', 0, '0'], ['Intra-alveolus', 0, '0'], ['Intrapleura', pl, b > 0.5 ? 'isapan hilang' : '−4']];
  return <Bingkai judul="Tekanan (mmHg, dibanding atmosfer)" h={146} ket={b > 0.5 ? 'Pleura bocor, tekanan negatif di rongga pleura hilang' : 'Atmosfer 0, intra-alveolus 0, intrapleura minus 4, transpulmonal plus 4'}>
    <line x1={X(0)} x2={X(0)} y1={6} y2={98} stroke={G} strokeWidth={1.2} />{baris.map(([n, v, l], i) => <g key={n}><Tk x={4} y={26 + i * 32} c={T}>{n}</Tk><line x1={X(0)} x2={X(v)} y1={21 + i * 32} y2={21 + i * 32} stroke={M} strokeWidth={2} /><circle cx={X(v)} cy={21 + i * 32} r={6} fill={i === 2 ? M : '#8c6a62'} stroke="#fffdf9" strokeWidth={2} /><Tk x={v < -0.5 ? X(v) - 12 : X(0) + 14} y={26 + i * 32} a={v < -0.5 ? 'end' : 'start'} b c={T}>{l}</Tk></g>)}
    <Tk x={4} y={120}>{b > 0.5 ? 'Isapannya hilang,' : 'Selisihnya: transpulmonal +4,'}</Tk><Tk x={4} y={139}>{b > 0.5 ? 'paru langsung mengempis' : 'menahan paru tetap mengembang'}</Tk></Bingkai>;
}

const VOL = [['Residu', 0, 1200], ['Cadangan ekspirasi', 1200, 2400], ['Volume tidal', 2400, 2900], ['Cadangan inspirasi', 2900, 6000]] as const;
export const volumeDi = (p: Record<string, number>, fase: number) => { const k = p.kembang ?? 0, a = klem(k / 1.1), b = klem(-k / 0.45); return Math.max(1200, 2400 + gelombangNapas(fase) * (p.napas / 0.8) * 500 * (1 - a) * (1 - b) + 3600 * a - 1200 * b); };
function Spirogram({ toko }: { toko: TokoAdegan }) {
  const q = useNyata(toko), jejak = useRef<[number, number][]>([]), J = jejak.current, dada = q.set === 'dada', v = dada ? volumeDi(q.p, q.fase) : NaN, W = 13, Y = (m: number) => 186 - (m / 6000) * 176, X = (t: number) => 344 - ((q.t - t) / W) * 296;
  if (J.length && (q.t < J[J.length - 1][0] - 0.01 || q.t > J[J.length - 1][0] + 1.5)) J.length = 0; if (dada && (!J.length || q.t > J[J.length - 1][0] + 0.02)) J.push([q.t, v]); while (J.length && J[0][0] < q.t - W) J.shift();
  return <Bingkai judul="Spirogram (mL)" h={196} ket={`Spirogram: residu 1.200, cadangan ekspirasi 1.200, volume tidal 500, cadangan inspirasi 3.100, kapasitas total 6.000 mL. ${dada ? `Volume sekarang kira-kira ${Math.round(v / 100) * 100} mL` : ''}`}>
    {VOL.map(([n, a, b], i) => <g key={n}><rect x={48} y={Y(b) + 1} width={296} height={Y(a) - Y(b) - 2} fill={i === 2 ? M : G} opacity={i === 2 ? 0.2 : i % 2 ? 0.2 : 0.42} /><Tk x={54} y={i === 2 ? Y(2650) + 5 : Y((a + b) / 2) + 5}>{n}</Tk></g>)}
    {[0, 1200, 2400, 6000].map((m) => <Tk key={m} x={43} y={Y(m) + (m === 6000 ? 9 : 4)} a="end">{m.toLocaleString('id-ID')}</Tk>)}
    {J.length > 1 && <path d={J.map(([t, m], i) => `${i ? 'L' : 'M'}${X(t).toFixed(1)} ${Y(m).toFixed(1)}`).join('')} fill="none" stroke={M} strokeWidth={2} strokeLinejoin="round" />}{dada && <circle cx={344} cy={Y(v)} r={6} fill={M} stroke="#fffdf9" strokeWidth={2} />}
  </Bingkai>;
}

function Gas({ toko }: { toko: TokoAdegan }) {
  const q = useNyata(toko);
  if (q.set === 'alveolus') { const isi = klem((q.p.isi ?? 0) * (q.p.luas > 0.6 ? 1 : 0)), em = klem(q.p.embol ?? 0), nama = isi > 0.5 ? 'Shunt: ada darah tanpa udara' : em > 0.5 ? 'Ruang rugi: ada udara tanpa darah' : 'Udara dan darah bertemu, V/Q sekitar 0,8'; return <Bingkai judul={nama} h={78} ket={nama}>
    {([['Udara (V)', 1 - isi, O2], ['Darah (Q)', 1 - em, M]] as const).map(([n, v, c], i) => <g key={n}><Tk x={4} y={24 + i * 32} c={T}>{n}</Tk><rect x={96} y={11 + i * 32} width={260} height={16} rx={4} fill={G} opacity={0.35} /><rect x={96} y={11 + i * 32} width={Math.max(3, 260 * v)} height={16} rx={4} fill={c} /></g>)}</Bingkai>; }
  const X = (v: number) => 48 + (v / 110) * 300, baris: [string, number, number, string, string][] = [['O₂', 104, 40, O2, 'masuk ke darah'], ['CO₂', 40, 45, CO2, 'keluar ke alveolus']];
  return <Bingkai judul="Tekanan parsial (mmHg)" h={166} ket="O₂: alveolus 104, darah datang 40, masuk ke darah. CO₂: alveolus 40, darah datang 45, keluar ke alveolus">
    {[0, 50, 100].map((v) => <g key={v}><line x1={X(v)} x2={X(v)} y1={4} y2={128} stroke={G} strokeWidth={0.7} /><Tk x={X(v)} y={144} a="middle">{v}</Tk></g>)}
    {baris.map(([n, a, d, c, ke], i) => { const y = 36 + i * 62, k = Math.sign(d - a), g = (q.t * 0.5) % 1; return <g key={n}><Tk x={4} y={y + 5} b c={T}>{n}</Tk><line x1={X(a)} x2={X(d)} y1={y} y2={y} stroke={c} strokeWidth={2} /><circle cx={X(a)} cy={y} r={7} fill={c} stroke="#fffdf9" strokeWidth={2} /><circle cx={X(d)} cy={y} r={7} fill="#fffdf9" stroke={c} strokeWidth={2.5} />{i === 0 && <circle cx={X(a + (d - a) * g)} cy={y} r={3.5} fill={c} />}<Tk x={i ? X(a) - 8 : 358} y={y - 14} a="end" c={T}>{`alveolus ${a}`}</Tk><Tk x={X(d) + (i ? 8 : 0)} y={y - 14} a={i ? 'start' : 'middle'} c={T}>{`darah ${d}`}</Tk><Tk x={i ? X(48) + 10 : (X(a) + X(d)) / 2} y={i ? y + 5 : y + 20} a={i ? 'start' : 'middle'}>{ke}</Tk>{k === 0 && null}</g>; })}
    <Tk x={4} y={162}>Titik penuh: alveolus. Titik kosong: darah yang datang.</Tk></Bingkai>;
}

const hill = (po: number, p50: number) => (100 * po ** 2.7) / (po ** 2.7 + p50 ** 2.7);
function KurvaHb({ toko }: { toko: TokoAdegan }) {
  const q = useNyata(toko), u = toko.getState().ubah, bebas = 'geser' in u, s = bebas ? u.geser : klem(((q.p.asam ?? 0) + (q.p.co2 ?? 0) + (q.p.panas ?? 0) + (q.p.bpg ?? 0)) / 4), p50 = 26.8 * (1 + 0.42 * s), X = (v: number) => 46 + (v / 104) * 300, Y = (v: number) => 170 - (v / 100) * 150, diam = Math.abs(s) < 0.04;
  return <Bingkai judul="Kurva disosiasi Hb: saturasi (%) menurut PO₂ (mmHg)" h={204} ket={diam ? 'Kurva berbentuk huruf S. PO₂ 60: saturasi sekitar 90%. PO₂ 40: sekitar 75%.' : s > 0 ? 'Kurva bergeser ke kanan: Hb lebih gampang melepas O₂' : 'Kurva bergeser ke kiri: Hb memegang O₂ lebih kuat'}>
    {[75, 90].map((v) => <g key={v}><line x1={X(0)} x2={X(v === 75 ? 40 : 60)} y1={Y(v)} y2={Y(v)} stroke={G} strokeWidth={1} strokeDasharray="4 3" /><Tk x={40} y={Y(v) + (v === 90 ? 1 : 7)} a="end">{v}</Tk></g>)}{[40, 60, 100].map((v) => <g key={v}><line x1={X(v)} x2={X(v)} y1={Y(hill(v, 26.8))} y2={Y(0)} stroke={G} strokeWidth={1} strokeDasharray="4 3" /><Tk x={X(v)} y={186} a="middle">{v}</Tk></g>)}<line x1={X(0)} x2={X(104)} y1={Y(0)} y2={Y(0)} stroke={G} strokeWidth={1.2} />
    {!diam && <path d={garis(70, (i) => [X(i * 104), Y(hill(i * 104, 26.8))])} fill="none" stroke="#8c6a62" strokeWidth={2} strokeDasharray="5 4" />}<path d={garis(70, (i) => [X(i * 104), Y(hill(i * 104, p50))])} fill="none" stroke={M} strokeWidth={2.4} />
    <circle cx={X(40)} cy={Y(hill(40, p50))} r={6} fill={M} stroke="#fffdf9" strokeWidth={2} /><Tk x={X(40) + 12} y={Y(hill(40, p50)) + 16} c={T}>jaringan</Tk>
    <Tk x={346} y={150} a="end" b c={T}>{diam ? 'Normal' : s > 0 ? 'Geser kanan: gampang lepas' : 'Geser kiri: pegangan lebih kuat'}</Tk></Bingkai>;
}

function AngkutCO2({ toko }: { toko: TokoAdegan }) {
  const q = useNyata(toko), paru = (q.p.paru ?? 0) > 0.5 || q.set === 'membran', b = [['HCO₃⁻', '±70%', 70, M], ['Terikat Hb', '±20%', 20, CO2], ['Larut plasma', '7–10%', 10, '#8c6a62']] as const; let x = 4;
  return <><Bingkai judul="Bentuk CO₂ yang diangkut darah" h={92} ket="Sebagai bikarbonat sekitar 70 persen, terikat Hb sekitar 20 persen, larut dalam plasma 7 sampai 10 persen">{b.map(([n, l, v, c], i) => { const w = v * 3.52, x0 = x; x += w; return <g key={n}><rect x={x0} y={8} width={w - 2} height={24} rx={4} fill={c} /><Tk x={i === 2 ? 356 : x0} y={i === 2 ? 87 : 52} a={i === 2 ? 'end' : 'start'} c={T}>{`${n} ${l}`}</Tk>{i === 2 && <line x1={x0 + w / 2} x2={x0 + w / 2} y1={36} y2={72} stroke="#8c6a62" />}</g>; })}</Bingkai>
    <p className="grafik-reaksi"><span className={paru ? 'keluar' : ''}>CO₂ + H₂O</span><b aria-label={paru ? 'reaksi ke kiri' : 'reaksi ke kanan'}>{paru ? '←' : '→'}</b><span>H₂CO₃</span><b aria-hidden="true">{paru ? '←' : '→'}</b><span>H⁺ + HCO₃⁻</span></p><p className="grafik-kata">{paru ? 'Di paru reaksi berbalik ke kiri' : 'Di jaringan reaksi berjalan ke kanan'}</p></>;
}

const PUTARAN = ['CO₂ naik', 'H⁺ naik', 'Kemoreseptor sentral terangsang', 'Napas lebih cepat dan dalam', 'CO₂ terbuang', 'pH kembali normal'];
function Kendali({ toko }: { toko: TokoAdegan }) {
  const q = useNyata(toko), u = toko.getState().ubah, r = toko.getState().ruas, bebas = 'co2' in u; const naik = bebas ? u.co2 > 0.25 : r >= 2 && r <= 4, aktif = bebas ? (u.co2 > 0.25 ? [0, 1, 2, 3, 4] : [5]) : [[], [], [0], [1, 2], [3, 4], [5], [], []][r] ?? [];
  return <figure className="grafik"><figcaption>Putaran umpan balik</figcaption><ol className="putaran">{PUTARAN.map((n, i) => <li key={n} aria-current={aktif.includes(i) ? 'step' : undefined}>{n}</li>)}</ol><p className="grafik-kata">{naik ? 'Selama CO₂ tinggi, rangsangnya terus berjalan' : 'Setelah normal, rangsangnya berhenti'}{q.t < 0 ? '' : ''}</p></figure>;
}
const PETA: Record<JenisGrafik, (p: { toko: TokoAdegan }) => ReactNode> = { cabang: Cabang, tekanan: Tekanan, pleura: Pleura, spirogram: Spirogram, gas: Gas, hb: KurvaHb, co2: AngkutCO2, kendali: Kendali };
export function Grafik({ jenis, toko }: { jenis: JenisGrafik; toko: TokoAdegan }) { const K = PETA[jenis]; return <K toko={toko} />; }
