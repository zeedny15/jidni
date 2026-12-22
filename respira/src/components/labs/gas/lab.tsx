"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Maximize, Minimize, Pause, Play, RotateCcw, Tags } from "lucide-react";
import { Plot, Stat, type Series } from "@/components/charts/plot";
import { Rich } from "@/components/lesson/rich";
import { Alveolus } from "@/components/three/micro/alveolus";
import { Membrane } from "@/components/three/micro/membrane";
import { Rig, Tag } from "@/components/three/rig";
import { Stage } from "@/components/three/stage";
import { Button } from "@/components/ui/button";
import { Segmented, Slider } from "@/components/ui/controls";
import { Notice, Panel } from "@/components/ui/misc";
import { Tip } from "@/components/ui/overlay";
import { MICRO } from "@/data/micro";
import { alveolarPO2, bloodPH, capillaryTransit, co2Content, o2Content, p50, pao2FromShunt, relativeDiffusion, satO2, vqUnit } from "@/lib/engine/gas";
import { useFullscreen } from "@/lib/hooks";
import { useStore } from "@/lib/store";
import { clamp, cn, fmt } from "@/lib/utils";

const STEPS = [
  { t: "Udara segar masuk alveolus", s: "alveolus", d: "Saat inspirasi, aliran massa membawa udara sampai bronkiolus terminalis. Setelah itu kecepatannya hampir nol dan oksigen berpindah lewat difusi di dalam gas. PO₂ turun dari sekitar 150 mmHg di jalan napas menjadi sekitar 100 mmHg di alveolus karena oksigen terus diambil dan CO₂ terus ditambahkan." },
  { t: "O₂ menembus membran", s: "membran", d: "PO₂ alveolus sekitar 100 mmHg, darah vena campuran sekitar 40 mmHg. Selisih 60 mmHg ini mendorong O₂ melewati surfaktan, pneumosit tipe I, membran basalis, dan endotel. Tidak ada energi yang dipakai." },
  { t: "O₂ berikatan dengan hemoglobin", s: "membran", d: "O₂ terlarut masuk eritrosit dan menempati empat gugus heme. Ikatan pertama memudahkan ikatan berikutnya (kooperativitas), sehingga kurvanya berbentuk S. O₂ yang terikat tidak ikut menyumbang tekanan parsial, jadi gradien difusi tetap terjaga." },
  { t: "CO₂ berpindah ke alveolus", s: "membran", d: "Gradien CO₂ hanya sekitar 5 mmHg (45 ke 40), tetapi kelarutannya kira-kira 24 kali O₂ sehingga difusinya tetap sekitar 20 kali lebih mudah. Oksigenasi hemoglobin ikut melepas CO₂ dan H⁺ (efek Haldane)." },
  { t: "CO₂ keluar saat ekspirasi", s: "alveolus", d: "Rekoil elastik mendorong gas alveolus keluar. Bagian pertama udara ekspirasi berasal dari ruang rugi dan hampir tidak mengandung CO₂. Bagian terakhir mencerminkan gas alveolus, dan inilah yang dibaca kapnografi sebagai *end-tidal* CO₂." },
] as const;
interface Cond { id: string; name: string; vq: number; vent: number; perf: number; fluid: number; t: string; ex: string; o2: string }
const CONDS: Cond[] = [
  { id: "normal", name: "Normal", vq: 0.85, vent: 1, perf: 1, fluid: 0, t: "Ventilasi dan perfusi seimbang. Rata-rata paru sekitar 0,8.", ex: "Bagian tengah paru orang sehat saat berdiri.", o2: "" },
  { id: "rendah", name: "V/Q rendah", vq: 0.2, vent: 0.28, perf: 1, fluid: 0, t: "Udara kurang untuk darah yang lewat. PO₂ alveolus turun dan darah keluar tidak jenuh penuh.", ex: "Asma, PPOK, sumbatan mukus.", o2: "Membaik dengan sedikit tambahan oksigen, karena udara kaya O₂ tetap dapat masuk perlahan." },
  { id: "tinggi", name: "V/Q tinggi", vq: 6, vent: 1, perf: 0.22, fluid: 0, t: "Udara berlebih untuk darah yang sedikit. Gas alveolus mendekati udara inspirasi.", ex: "Apeks saat berdiri, emfisema, emboli paru parsial.", o2: "Darahnya jenuh, tetapi alirannya sedikit sehingga tidak dapat menutup kekurangan unit lain." },
  { id: "pintas", name: "Pintas (shunt)", vq: 0, vent: 0, perf: 1, fluid: 0.72, t: "Ada aliran darah tanpa ventilasi. Darah lewat tanpa berubah.", ex: "ARDS, konsolidasi pneumonia, atelektasis, edema alveolar, pintas anatomis kanan ke kiri.", o2: "Hampir tidak membaik dengan oksigen 100%, karena gas tidak pernah bertemu darah pintas." },
  { id: "rugi", name: "Ruang rugi", vq: 1000, vent: 1, perf: 0, fluid: 0, t: "Ada ventilasi tanpa aliran darah. Tidak ada pertukaran gas.", ex: "Emboli paru yang menutup cabang arteri, PEEP berlebihan.", o2: "Masalah utamanya pembuangan CO₂. Ventilasi semenit harus naik untuk mempertahankan PaCO₂." },
];
const M = (id: string) => MICRO.find((m) => m.id === id)!;

export function GasLab() {
  const sp = useSearchParams(), [mode, setMode] = useState(sp.get("k") === "vq" ? "vq" : "difusi"), [step, setStep] = useState(0), [scene, setScene] = useState("alveolus"), [play, setPlay] = useState(true), [speed, setSpeed] = useState("1"), [lab, setLab] = useState(false), [cam, setCam] = useState(0), [vq, setVq] = useState(() => CONDS.find((c) => c.id === sp.get("v"))?.vq ?? 0.85), [tab, setTab] = useState("difusi");
  const [p, setP] = useState({ fio2: 21, pb: 760, thick: 0.6, area: 70, hr: 0.75, pv: 40 }), box = useRef<HTMLDivElement>(null), [full, toggle] = useFullscreen(box), complete = useStore((s) => s.complete), logSim = useStore((s) => s.logSim), seen = useRef(new Set<string>()), touched = useRef(false);
  const cond = CONDS.find((c) => c.id === (vq < 0.01 ? "pintas" : vq > 100 ? "rugi" : vq < 0.5 ? "rendah" : vq < 2 ? "normal" : "tinggi"))!;
  const V = mode === "vq" ? { ...cond, vent: cond.id === "pintas" ? 0 : clamp(vq >= 0.85 ? 1 : 0.12 + vq * 1.03, 0, 1), perf: cond.id === "rugi" ? 0 : clamp(vq <= 0.85 ? 1 : 0.85 / vq + 0.06, 0, 1) } : CONDS[0];
  const unit = useMemo(() => vqUnit(vq), [vq]);
  const D = useMemo(() => {
    const pA = alveolarPO2(p.fio2 / 100, 40, 0.8, p.pb), rel = relativeDiffusion(p.area, p.thick, Math.max(0, pA - p.pv)), dl = 25 * (p.area / 70) * (0.6 / p.thick), tr = capillaryTransit(pA, dl, p.hr, p.pv), end = tr[tr.length - 1].po2;
    return { pA, rel, dl, tr, end, sat: satO2(end), norm: capillaryTransit(100, 25, 0.75), full: tr.find((q) => q.po2 > pA - 3)?.t };
  }, [p]);
  const cur = scene, m = M(cur), st = step ? STEPS[step - 1] : null;
  const mark = (k: string, n: number, id: string, label: string, href: string) => { seen.current.add(k); if ([...seen.current].filter((x) => x[0] === k[0]).length >= n) complete(id, label, href); };
  const goStep = (n: number) => { setMode("difusi"); setStep(n); if (n) { setScene(STEPS[n - 1].s); mark(`s${n}`, 5, "gas:langkah", "Lima langkah pertukaran gas", "/pertukaran-gas"); } };
  const goCond = (c: Cond) => { setVq(c.vq); mark(`v${c.id}`, 5, "gas:vq", "Lima kondisi V/Q", "/pertukaran-gas?k=vq"); touched.current = true; };
  const upd = (q: Partial<typeof p>) => { touched.current = true; setP((s) => ({ ...s, ...q })); };
  useEffect(() => { if (!touched.current) return; const id = setTimeout(() => logSim(mode === "vq" ? { lab: "Pertukaran gas", label: `V/Q ${vq > 100 ? "∞" : fmt(vq, 2)}`, detail: `${cond.name}: PAO₂ ${fmt(unit.po2)} mmHg, saturasi akhir kapiler ${fmt(unit.sat * 100)}%`, href: `/pertukaran-gas?k=vq&v=${cond.id}` } : { lab: "Pertukaran gas", label: "Difusi membran", detail: `FiO₂ ${p.fio2}%, tebal ${fmt(p.thick, 1)} µm, PO₂ akhir kapiler ${fmt(D.end)} mmHg`, href: "/pertukaran-gas" }), 1400); return () => clearTimeout(id); }, [mode, vq, cond, unit, p, D.end, logSim]);
  const alv = mode === "vq" || cur === "alveolus";
  return (
    <div className="px-3 pb-12 sm:px-5">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div ref={box} className="relative h-[min(70dvh,680px)] min-h-[440px] overflow-hidden rounded-panel border border-line bg-bg">
          <Stage key={alv ? "a" : "m"} label={alv ? "Alveolus 3D dengan pertukaran gas" : "Membran alveolus-kapiler 3D"} loadingText={alv ? "Menghitung permukaan alveolus…" : "Menyiapkan membran…"} camera={{ position: [1, 0.8, 7] }}>
            {alv ? <Alveolus playing={play} speed={Number(speed)} vent={V.vent} perf={V.perf} fluid={V.fluid} s0={0.75} s1={mode === "vq" ? unit.sat : D.sat} step={mode === "vq" ? 0 : step} />
              : <Membrane playing={play} speed={Number(speed)} step={step} thick={clamp(p.thick / 0.6, 0.5, 3.2)} o2={clamp((D.pA - p.pv) / 60, 0.05, 2.4)} perf={clamp(0.75 / p.hr, 0.8, 2.4)} s1={D.sat} />}
            {(alv ? M("alveolus") : m).tags.map((t) => <Tag key={t.t} at={t.at} side={t.side} on={lab}>{t.t}</Tag>)}
            <Rig view={(alv ? M("alveolus") : m).view} k={`${alv}${cam}`} min={2} max={13} />
          </Stage>
          <div className="glass absolute left-3 top-3 max-w-[calc(100%-5.5rem)] rounded-2xl p-1"><Segmented size="sm" label="Topik" value={mode} onChange={(v) => { setMode(v); if (v === "vq") setStep(0); }} options={[{ value: "difusi", label: "Lima langkah" }, { value: "vq", label: "Rasio V/Q" }]} /></div>
          {mode === "difusi" && <div className="glass absolute left-3 top-[4.2rem] rounded-2xl p-1"><Segmented size="sm" label="Skala" value={cur} onChange={(v) => { setScene(v); if (st && st.s !== v) setStep(0); }} options={[{ value: "alveolus", label: "Alveolus" }, { value: "membran", label: "Membran" }]} /></div>}
          <div className="glass absolute right-3 top-3 flex gap-0.5 rounded-2xl p-1"><Tip text="Label"><Button size="iconsm" variant="ghost" active={lab} aria-pressed={lab} aria-label="Label struktur" onClick={() => setLab(!lab)}><Tags /></Button></Tip><Tip text="Atur ulang kamera"><Button size="iconsm" variant="ghost" aria-label="Atur ulang kamera" onClick={() => setCam(cam + 1)}><RotateCcw /></Button></Tip><Tip text="Layar penuh"><Button size="iconsm" variant="ghost" aria-label="Layar penuh" onClick={toggle}>{full ? <Minimize /> : <Maximize />}</Button></Tip></div>
          <div className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-wrap items-end justify-between gap-2">
            <div className="glass pointer-events-auto flex items-center gap-1 rounded-2xl p-1.5"><Button size="iconsm" variant="ghost" aria-label={play ? "Jeda" : "Putar"} onClick={() => setPlay(!play)}>{play ? <Pause /> : <Play />}</Button><Segmented size="sm" label="Kecepatan animasi" value={speed} onChange={setSpeed} options={[{ value: "0.25", label: "¼×" }, { value: "0.5", label: "½×" }, { value: "1", label: "1×" }]} />
              {mode === "difusi" && <><span aria-hidden className="mx-1 h-5 w-px bg-line-2" /><Button size="iconsm" variant="ghost" aria-label="Langkah sebelumnya" disabled={step < 1} onClick={() => goStep(step - 1)}><ChevronLeft /></Button><span className="num min-w-14 text-center text-xs">{step ? `${step} / 5` : "semua"}</span><Button size="iconsm" variant="ghost" aria-label="Langkah berikutnya" disabled={step >= 5} onClick={() => goStep(step + 1)}><ChevronRight /></Button></>}</div>
            <div className="glass flex items-center gap-4 rounded-xl px-3 py-2 text-xs"><span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-[#5fd4ff]" />O₂</span><span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-[#ffb14a]" />CO₂</span></div>
          </div>
        </div>
        {mode === "difusi" ? (
          <Panel className="flex flex-col p-4"><h2 className="text-lg">{st ? st.t : "Perjalanan satu molekul"}</h2><p className="mt-2 text-sm leading-relaxed text-ink-2"><Rich>{st ? st.d : "Semua proses berjalan bersamaan. Pilih satu langkah untuk memisahkannya, dan kamera akan berpindah ke skala yang sesuai."}</Rich></p>
            <ol className="mt-4 space-y-1">{STEPS.map((s, i) => <li key={s.t}><button type="button" aria-current={step === i + 1 ? "step" : undefined} onClick={() => goStep(step === i + 1 ? 0 : i + 1)} className={cn("flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left text-sm transition-colors", step === i + 1 ? "bg-accent/15 font-medium text-ink" : "text-ink-2 hover:bg-panel-2")}><span className={cn("num grid size-6 shrink-0 place-items-center rounded-full border text-[11px] font-semibold", step === i + 1 ? "border-accent text-accent" : "border-line-2")}>{i + 1}</span>{s.t}</button></li>)}</ol>
            <p className="mt-auto pt-4 text-xs text-ink-3">{(alv ? M("alveolus") : m).note}</p></Panel>
        ) : (
          <Panel className="p-4"><h2 className="text-lg">{cond.name}</h2><p className="mt-2 text-sm text-ink-2">{cond.t}</p><p className="mt-2 text-sm text-ink-2"><strong className="text-ink">Contoh:</strong> {cond.ex}</p>{cond.o2 && <p className="mt-2 text-sm text-ink-2"><strong className="text-ink">Respons terhadap oksigen:</strong> {cond.o2}</p>}
            <div className="mt-4 flex flex-wrap gap-1.5">{CONDS.map((c) => <Button key={c.id} size="sm" active={c.id === cond.id} aria-pressed={c.id === cond.id} onClick={() => goCond(c)}>{c.name}</Button>)}</div>
            <div className="mt-4"><Slider label="Rasio V/Q" value={vq < 0.01 ? -2 : vq > 100 ? 2 : Math.log10(vq)} min={-2} max={2} step={0.02} format={(v) => (v <= -1.99 ? "0 (pintas)" : v >= 1.99 ? "∞ (ruang rugi)" : fmt(10 ** v, v < 0 ? 2 : 1))} hint="Skala logaritmik. Ujung kiri tanpa ventilasi, ujung kanan tanpa perfusi." onChange={(v) => { touched.current = true; setVq(v <= -1.99 ? 0 : v >= 1.99 ? 1000 : 10 ** v); }} /></div>
            <div className="mt-4 grid grid-cols-2 gap-4 border-t border-line pt-4"><Stat label="PO₂ alveolus" value={fmt(unit.po2)} unit="mmHg" note="normal 100" /><Stat label="PCO₂ alveolus" value={fmt(unit.pco2)} unit="mmHg" note="normal 40" /><Stat label="Saturasi akhir kapiler" value={cond.id === "rugi" ? "tidak ada" : fmt(unit.sat * 100, 1)} unit={cond.id === "rugi" ? "" : "%"} note={cond.id === "rugi" ? "tidak ada darah" : "normal 97–98"} /><Stat label="Kandungan O₂" value={cond.id === "rugi" ? "tidak ada" : fmt(unit.cO2, 1)} unit={cond.id === "rugi" ? "" : "mL/dL"} note="hemoglobin 15 g/dL" /></div></Panel>
        )}
      </div>
      <Panel className="mt-4 p-4 sm:p-5">
        <Segmented wrap label="Grafik dan perhitungan" value={tab} onChange={(v) => { setTab(v); mark(`g${v}`, 4, "gas:kurva", "Kurva pertukaran gas", "/pertukaran-gas"); }} options={[{ value: "difusi", label: "Difusi dan hukum Fick" }, { value: "odc", label: "Kurva disosiasi dan Bohr" }, { value: "haldane", label: "CO₂ dan Haldane" }, { value: "vq", label: "Garis V/Q" }, { value: "rugi", label: "Ruang rugi dan pintas" }]} />
        <div className="mt-5">{tab === "difusi" ? <Diff p={p} upd={upd} D={D} /> : tab === "odc" ? <Odc /> : tab === "haldane" ? <Haldane /> : tab === "vq" ? <VqLine vq={vq} set={(v) => { setMode("vq"); setVq(v); }} /> : <DeadShunt />}</div>
      </Panel>
      <Notice className="mt-4">Animasi bersifat kualitatif: jumlah, ukuran, dan kecepatan molekul tidak menurut skala. Angka dihitung dari persamaan gas alveolus, kurva Severinghaus, dan keseimbangan massa satu unit paru, dengan komposisi darah vena campuran tetap (PO₂ 40, PCO₂ 45 mmHg).</Notice>
    </div>
  );
}
type P = { fio2: number; pb: number; thick: number; area: number; hr: number; pv: number };
function Diff({ p, upd, D }: { p: P; upd: (q: Partial<P>) => void; D: { pA: number; rel: number; dl: number; end: number; sat: number; full?: number; tr: { t: number; po2: number }[]; norm: { t: number; po2: number }[] } }) {
  const lim = D.end < D.pA - 5;
  return (
    <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
      <div className="space-y-3"><Slider label="FiO₂" value={p.fio2} min={15} max={100} step={1} unit="%" mark={21} onChange={(v) => upd({ fio2: v })} /><Slider label="Tekanan barometer" value={p.pb} min={400} max={760} step={5} unit="mmHg" mark={760} hint="760 di permukaan laut, sekitar 520 pada ketinggian 3.000 m." onChange={(v) => upd({ pb: v })} /><Slider label="Tebal membran" value={p.thick} min={0.3} max={2.4} step={0.1} unit="µm" digits={1} mark={0.6} hint="Menebal pada fibrosis dan edema interstisial." onChange={(v) => upd({ thick: v })} /><Slider label="Luas permukaan" value={p.area} min={15} max={100} step={1} unit="m²" mark={70} hint="Berkurang pada emfisema." onChange={(v) => upd({ area: v })} /><Slider label="Waktu transit kapiler" value={p.hr} min={0.2} max={1} step={0.05} unit="detik" digits={2} mark={0.75} hint="Memendek saat olahraga berat." onChange={(v) => upd({ hr: v })} />
        <div className="flex flex-wrap gap-1.5 pt-1">{([["Normal", { fio2: 21, pb: 760, thick: 0.6, area: 70, hr: 0.75, pv: 40 }], ["Fibrosis, istirahat", { fio2: 21, pb: 760, thick: 1.8, area: 45, hr: 0.75, pv: 40 }], ["Fibrosis, olahraga", { fio2: 21, pb: 760, thick: 1.8, area: 45, hr: 0.3, pv: 28 }], ["Ketinggian 5.000 m", { fio2: 21, pb: 405, thick: 0.6, area: 70, hr: 0.5, pv: 27 }]] as [string, P][]).map(([n, v]) => <Button key={n} size="sm" onClick={() => upd(v)}>{n}</Button>)}</div></div>
      <div className="min-w-0 space-y-5"><Plot title="PO₂ darah sepanjang kapiler paru" h={270} x={[0, p.hr > 0.76 ? 1 : 0.75]} y={[0, Math.max(120, Math.ceil(D.pA / 20) * 20)]} xl="Waktu di dalam kapiler (detik)" yl="PO₂ (mmHg)" xd={2} yd={0} series={[{ id: "n", label: "Normal", color: "var(--ink-3)", data: D.norm.map((q) => ({ x: q.t, y: q.po2 })), dash: true }, { id: "c", label: "Sekarang", color: "var(--c1)", data: D.tr.map((q) => ({ x: q.t, y: q.po2 })) }]} refs={[{ y: D.pA, label: `PO₂ alveolus ${fmt(D.pA)}` }]} />
        <p className="max-w-[75ch] text-sm text-ink-2">{lim ? <><strong className="text-ink">Terbatas difusi.</strong> Darah meninggalkan kapiler sebelum PO₂-nya menyamai alveolus, tertinggal {fmt(D.pA - D.end)} mmHg.</> : <><strong className="text-ink">Terbatas perfusi.</strong> Keseimbangan tercapai{D.full !== undefined ? ` dalam ${fmt(D.full, 2)} detik` : ""}. Menambah oksigen yang diambil hanya mungkin dengan menambah aliran darah.</>}</p>
        <div className="rounded-2xl border border-line bg-bg/40 p-4"><p className="text-[13px] text-ink-2">Hukum Fick</p><p className="num mt-1 text-lg font-semibold">V̇gas = (A / T) × D × (P₁ − P₂)</p><p className="num mt-2 text-sm text-ink-2">({fmt(p.area)} / {fmt(p.thick, 1)}) × D × ({fmt(D.pA)} − {fmt(p.pv)}) mmHg</p><p className="num text-sm font-semibold text-accent">= {fmt(D.rel * 100)}% dari laju awal paru normal</p><p className="mt-2 text-[13px] text-ink-2">A luas permukaan, T tebal, D konstanta difusi (sebanding kelarutan, berbanding terbalik akar berat molekul).</p></div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4"><Stat label="PO₂ alveolus" value={fmt(D.pA)} unit="mmHg" /><Stat label="PO₂ akhir kapiler" value={fmt(D.end)} unit="mmHg" /><Stat label="Saturasi" value={fmt(D.sat * 100, 1)} unit="%" /><Stat label="DLO₂ model" value={fmt(D.dl)} unit="mL/mnt/mmHg" note="normal model 25" /></div></div>
    </div>
  );
}
const X = Array.from({ length: 101 }, (_, i) => i * 1.2);
function Odc() {
  const [s, set] = useState({ ph: 7.4, co2: 40, t: 37, dpg: 5, hb: 15 }), f = (x: number) => satO2(x, s.ph, s.co2, s.t, s.dpg), P = p50(s.ph, s.co2, s.t, s.dpg), d = P - p50(), un = o2Content(100, f(100), s.hb) - o2Content(40, f(40), s.hb);
  const S: Series[] = [{ id: "n", label: "Standar (pH 7,40; 37 °C)", color: "var(--ink-3)", data: X.map((x) => ({ x, y: satO2(x) * 100 })), dash: true }, { id: "c", label: "Sekarang", color: "var(--c1)", data: X.map((x) => ({ x, y: f(x) * 100 })) }];
  return (
    <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
      <div className="space-y-3"><Slider label="pH darah" value={s.ph} min={7} max={7.7} step={0.01} digits={2} mark={7.4} onChange={(v) => set({ ...s, ph: v })} /><Slider label="PCO₂" value={s.co2} min={15} max={90} step={1} unit="mmHg" mark={40} onChange={(v) => set({ ...s, co2: v })} /><Slider label="Suhu" value={s.t} min={30} max={42} step={0.1} digits={1} unit="°C" mark={37} onChange={(v) => set({ ...s, t: v })} /><Slider label="2,3-DPG" value={s.dpg} min={1} max={9} step={0.1} digits={1} unit="mmol/L" mark={5} hint="Naik pada hipoksia kronik dan anemia, turun pada darah simpan." onChange={(v) => set({ ...s, dpg: v })} /><Slider label="Hemoglobin" value={s.hb} min={5} max={20} step={0.1} digits={1} unit="g/dL" mark={15} hint="Tidak menggeser kurva saturasi, tetapi mengubah kandungan O₂." onChange={(v) => set({ ...s, hb: v })} />
        <div className="flex flex-wrap gap-1.5"><Button size="sm" onClick={() => set({ ph: 7.2, co2: 60, t: 39, dpg: 5, hb: 15 })}>Otot bekerja</Button><Button size="sm" onClick={() => set({ ph: 7.4, co2: 40, t: 37, dpg: 1.5, hb: 15 })}>Darah simpan</Button><Button size="sm" onClick={() => set({ ph: 7.4, co2: 40, t: 37, dpg: 5, hb: 15 })}><RotateCcw />Standar</Button></div></div>
      <div className="min-w-0 space-y-4"><Plot title="Kurva disosiasi oksihemoglobin" h={320} x={[0, 120]} y={[0, 100]} xl="PO₂ (mmHg)" yl="Saturasi (%)" xd={0} yd={0} series={S} refs={[{ x: 40, label: "vena campuran" }, { x: 100, label: "arteri" }]} marks={[{ x: P, y: 50, label: `P₅₀ ${fmt(P, 1)}`, color: "var(--c1)" }]} />
        <p className="max-w-[75ch] text-sm text-ink-2">{Math.abs(d) < 0.4 ? "Kurva berada pada posisi standar." : d > 0 ? <><strong className="text-ink">Bergeser ke kanan.</strong> Afinitas turun, oksigen lebih mudah dilepas ke jaringan. Pengaruh H⁺ dan CO₂ inilah <strong className="text-ink">efek Bohr</strong>.</> : <><strong className="text-ink">Bergeser ke kiri.</strong> Afinitas naik, oksigen lebih kuat ditahan hemoglobin sehingga pelepasan ke jaringan berkurang.</>}</p>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4"><Stat label="P₅₀" value={fmt(P, 1)} unit="mmHg" note={`standar ${fmt(p50(), 1)}`} /><Stat label="Saturasi arteri" value={fmt(f(100) * 100, 1)} unit="%" /><Stat label="Saturasi pada PO₂ 40" value={fmt(f(40) * 100, 1)} unit="%" /><Stat label="O₂ yang dilepas" value={fmt(un, 1)} unit="mL/dL" note="dari PO₂ 100 ke 40" /></div>
        <p className="text-sm text-ink-2">Titik hafalan: PO₂ 27 → 50%, 40 → 75%, 60 → 90%, 100 → 97,5%.</p></div>
    </div>
  );
}
function Haldane() {
  const [sv, setSv] = useState(75), xs = Array.from({ length: 41 }, (_, i) => 20 + i * 1.25), a = co2Content(40, 0.97), v = co2Content(46, sv / 100), vNo = co2Content(46, 0.97);
  return (
    <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
      <div className="space-y-4"><Slider label="Saturasi darah vena" value={sv} min={20} max={97} step={1} unit="%" mark={75} onChange={setSv} /><Stat label="CO₂ yang dibuang ke alveolus" value={fmt(v - a, 1)} unit="mL/dL" note={`tanpa efek Haldane hanya ${fmt(vNo - a, 1)} mL/dL`} /><Stat label="Sumbangan efek Haldane" value={fmt(((v - vNo) / Math.max(0.1, v - a)) * 100)} unit="%" /><Stat label="pH vena model" value={fmt(bloodPH(46, sv / 100), 2)} unit="" note={`arteri ${fmt(bloodPH(40, 0.97), 2)}`} /></div>
      <div className="min-w-0 space-y-4"><Plot title="Kurva disosiasi CO₂" h={320} x={[20, 70]} y={[30, 65]} xl="PCO₂ (mmHg)" yl="Kandungan CO₂ (mL/dL)" xd={0} yd={0} series={[{ id: "a", label: "Darah arteri (saturasi 97%)", color: "var(--c1)", data: xs.map((x) => ({ x, y: co2Content(x, 0.97) })) }, { id: "v", label: `Darah vena (saturasi ${sv}%)`, color: "var(--c2)", data: xs.map((x) => ({ x, y: co2Content(x, sv / 100) })) }]} marks={[{ x: 40, y: a, label: "arteri", color: "var(--c1)" }, { x: 46, y: v, label: "vena", color: "var(--c2)" }]} />
        <p className="max-w-[75ch] text-sm text-ink-2">Hemoglobin tanpa oksigen lebih mudah mengikat CO₂ sebagai karbamino dan lebih mudah menerima H⁺. Di paru, oksigenasi melepaskan keduanya. Inilah <strong className="text-ink">efek Haldane</strong>. Kurva CO₂ jauh lebih curam dan lurus daripada kurva O₂, sehingga hiperventilasi pada unit yang baik mampu membuang CO₂ tambahan, tetapi tidak dapat menambah banyak O₂.</p>
        <p className="text-sm text-ink-2">CO₂ diangkut sebagai bikarbonat (sekitar 70%), karbamino (sekitar 23%), dan terlarut (sekitar 7%).</p></div>
    </div>
  );
}
const VQS = [0, 0.02, 0.05, 0.1, 0.15, 0.22, 0.32, 0.45, 0.6, 0.75, 0.9, 1.1, 1.4, 1.8, 2.4, 3.2, 4.5, 7, 12, 25, 60, 200, 1000];
let line: { x: number; y: number }[] | null = null;
function VqLine({ vq, set }: { vq: number; set: (v: number) => void }) {
  const L = useMemo(() => (line ??= VQS.map((q) => { const u = vqUnit(q); return { x: u.po2, y: u.pco2 }; })), []), u = useMemo(() => vqUnit(vq), [vq]);
  const zones: [string, string, string, string, string][] = [["Apeks", "3,3", "132", "28", "PA > Pa > Pv, aliran paling sedikit"], ["Tengah", "±0,9", "±100", "±40", "Pa > PA > Pv, aliran ditentukan Pa − PA"], ["Basis", "0,63", "89", "42", "Pa > Pv > PA, aliran paling banyak"]];
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-3"><Plot title="Diagram O₂-CO₂" h={320} x={[30, 160]} y={[0, 50]} xl="PO₂ alveolus (mmHg)" yl="PCO₂ alveolus (mmHg)" xd={0} yd={0} hover="near" series={[{ id: "l", label: "Semua nilai V/Q yang mungkin", color: "var(--c1)", data: L }]} marks={[{ x: L[0].x, y: L[0].y, label: "V/Q 0", color: "var(--c2)" }, { x: L[L.length - 1].x, y: L[L.length - 1].y, label: "V/Q ∞", color: "var(--c2)" }, { x: u.po2, y: u.pco2, label: "sekarang", color: "var(--c3)" }]} /><Slider label="Geser rasio V/Q" value={vq < 0.01 ? -2 : vq > 100 ? 2 : Math.log10(vq)} min={-2} max={2} step={0.02} format={(v) => (v <= -1.99 ? "0" : v >= 1.99 ? "∞" : fmt(10 ** v, 2))} onChange={(v) => set(v <= -1.99 ? 0 : v >= 1.99 ? 1000 : 10 ** v)} /></div>
      <div className="space-y-3"><h3 className="text-base">Perbedaan regional saat berdiri</h3><p className="text-sm text-ink-2">Ventilasi dan perfusi sama-sama lebih besar di basis, tetapi perfusi menurun lebih curam ke arah apeks. Akibatnya rasio V/Q naik dari basis ke apeks.</p><div className="overflow-x-auto"><table className="w-full min-w-[440px] text-sm"><thead><tr className="border-b border-line-2 text-left text-xs text-ink-3">{["Daerah", "V/Q", "PAO₂", "PACO₂", "Zona West"].map((h) => <th key={h} className="py-2 pr-3 font-medium">{h}</th>)}</tr></thead><tbody>{zones.map((z) => <tr key={z[0]} className="border-b border-line last:border-0">{z.map((c, i) => <td key={i} className={cn("py-2 pr-3", i && i < 4 ? "num" : "", i === 4 ? "text-ink-2" : "")}>{c}</td>)}</tr>)}</tbody></table></div><p className="text-xs text-ink-3">Nilai apeks dan basis: model West untuk paru tegak normal, dalam mmHg.</p><p className="text-sm text-ink-2">PO₂ tinggi di apeks membantu menjelaskan mengapa reaktivasi <Link className="text-accent hover:underline" href="/pustaka/tuberkulosis">tuberkulosis</Link> menyukai lobus atas.</p></div>
    </div>
  );
}
function DeadShunt() {
  const [a, setA] = useState({ vt: 500, pa: 40, pe: 28, ana: 150 }), [b, setB] = useState({ q: 5, f: 21 }), vd = a.vt * ((a.pa - a.pe) / a.pa), alvD = Math.max(0, vd - a.ana), pA = alveolarPO2(b.f / 100, 40);
  const curve = (f: number) => Array.from({ length: 26 }, (_, i) => ({ x: i * 2, y: pao2FromShunt(alveolarPO2(f, 40), (i * 2) / 100) })), pao2 = pao2FromShunt(pA, b.q / 100);
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <section className="space-y-4"><h3 className="text-base">Ruang rugi (persamaan Bohr-Enghoff)</h3><Slider label="Volume tidal" value={a.vt} min={250} max={900} step={10} unit="mL" onChange={(v) => setA({ ...a, vt: v })} /><Slider label="PaCO₂" value={a.pa} min={25} max={80} step={1} unit="mmHg" onChange={(v) => setA({ ...a, pa: v, pe: Math.min(a.pe, v - 2) })} /><Slider label="PCO₂ udara ekspirasi campuran" value={a.pe} min={8} max={a.pa - 2} step={1} unit="mmHg" onChange={(v) => setA({ ...a, pe: v })} /><Slider label="Ruang rugi anatomis" value={a.ana} min={80} max={220} step={5} unit="mL" hint="Volume jalan napas konduksi, sekitar 2 mL/kg." onChange={(v) => setA({ ...a, ana: v })} />
        <div className="rounded-2xl border border-line bg-bg/40 p-4"><p className="num text-lg font-semibold">VD/VT = (PaCO₂ − PĒCO₂) / PaCO₂</p><p className="num mt-1 text-sm text-ink-2">({a.pa} − {a.pe}) / {a.pa}</p><p className="num text-sm font-semibold text-accent">= {fmt((vd / a.vt) * 100)}%, atau {fmt(vd)} mL per napas</p></div>
        <div className="grid grid-cols-2 gap-4"><Stat label="Ruang rugi fisiologis" value={fmt(vd)} unit="mL" note="anatomis + alveolar" /><Stat label="Ruang rugi alveolar" value={fmt(alvD)} unit="mL" note="hampir nol pada orang sehat" /></div></section>
      <section className="space-y-4"><h3 className="text-base">Pintas dan respons terhadap oksigen</h3><div className="grid gap-3 sm:grid-cols-2"><Slider label="Fraksi pintas" value={b.q} min={0} max={50} step={1} unit="%" onChange={(v) => setB({ ...b, q: v })} /><Slider label="FiO₂" value={b.f} min={21} max={100} step={1} unit="%" onChange={(v) => setB({ ...b, f: v })} /></div>
        <Plot title="PaO₂ menurut besar pintas" h={260} x={[0, 50]} y={[0, 700]} xl="Fraksi pintas (%)" yl="PaO₂ (mmHg)" xd={0} yd={0} series={[{ id: "1", label: "FiO₂ 21%", color: "var(--c1)", data: curve(0.21) }, { id: "2", label: "FiO₂ 60%", color: "var(--c2)", data: curve(0.6) }, { id: "3", label: "FiO₂ 100%", color: "var(--c3)", data: curve(1) }]} marks={[{ x: b.q, y: pao2, label: `${fmt(pao2)} mmHg`, color: "var(--c4)" }]} /><p className="text-sm text-ink-2">Di atas pintas sekitar 30%, menaikkan FiO₂ hampir tidak lagi menambah PaO₂. Yang dibutuhkan adalah membuka kembali alveolus, misalnya dengan PEEP. Coba di <Link href="/ventilator?k=ards" className="text-accent hover:underline">simulator ventilator</Link>.</p><p className="num text-sm text-ink-2">Qs/Qt = (Cc′O₂ − CaO₂) / (Cc′O₂ − Cv̄O₂)</p></section>
    </div>
  );
}
