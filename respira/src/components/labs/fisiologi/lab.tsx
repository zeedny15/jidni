"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, Pause, Play, RotateCcw, Wind } from "lucide-react";
import { Plot, Stat, type Series } from "@/components/charts/plot";
import { Scope } from "@/components/charts/scope";
import { Rich } from "@/components/lesson/rich";
import { Rig } from "@/components/three/rig";
import { Stage } from "@/components/three/stage";
import { Thorax } from "@/components/three/thorax";
import { Button } from "@/components/ui/button";
import { Segmented, Select, Slider, Switch } from "@/components/ui/controls";
import { Notice, Panel } from "@/components/ui/misc";
import { useFrameLoop } from "@/lib/hooks";
import { LiveLung, type LiveState } from "@/lib/engine/live";
import { NORMAL, PRESETS, crs, forced, gases, minuteVent, presetOf, tidalCycle, volumes, type Lung } from "@/lib/engine/respiratory";
import { useStore } from "@/lib/store";
import { clamp, cn, fmt } from "@/lib/utils";

const inflation = (l: Lung, v: number, k: number) => clamp((volumes(l).frc - 2400) / 3500 + (v / 3500) * k, -0.45, 1.15);
const VOLS: [keyof Pick<Lung, "irv" | "vt" | "erv" | "rv">, string, string][] = [["irv", "IRV", "var(--c3)"], ["vt", "TV", "var(--c1)"], ["erv", "ERV", "var(--c4)"], ["rv", "RV", "var(--c2)"]];

function VolumeBars({ rows }: { rows: { name: string; l: Lung }[] }) {
  const max = Math.max(...rows.map((r) => volumes(r.l).tlc), 6000);
  return (
    <figure>
      <figcaption className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-2">{[...VOLS].reverse().map(([k, n, c]) => <span key={k} className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: c }} />{n}</span>)}</figcaption>
      <div className="space-y-3">{rows.map((r) => <div key={r.name}><div className="mb-1 flex justify-between text-[13px]"><span className="text-ink-2">{r.name}</span><span className="num text-ink">TLC {fmt(volumes(r.l).tlc / 1000, 2)} L</span></div>
        <div className="flex h-6 gap-0.5" style={{ width: `${(volumes(r.l).tlc / max) * 100}%` }}>{[...VOLS].reverse().map(([k, n, c]) => <div key={k} title={`${n} ${fmt(r.l[k])} mL`} className="grid min-w-1 place-items-center overflow-hidden rounded-[4px] transition-[flex-grow] duration-300" style={{ flexGrow: r.l[k], flexBasis: 0, background: c }}><span className="num text-[10px] font-semibold text-[#07111f]">{r.l[k] / max > 0.09 ? fmt(r.l[k]) : ""}</span></div>)}</div></div>)}</div>
      <p className="mt-2 text-xs text-ink-3">Angka di dalam batang dalam mL. RV tidak dapat diukur dengan spirometri biasa.</p>
    </figure>
  );
}

export function PhysiologyLab() {
  const sp = useSearchParams(), first = presetOf(sp.get("p") ?? "normal");
  const [preset, setPreset] = useState<string>(first.id), [L, setL] = useState<Lung>(first.lung), [play, setPlay] = useState(true), [speed, setSpeed] = useState(1), [amp, setAmp] = useState(true), [grp, setGrp] = useState("pola"), [tab, setTab] = useState("spiro"), [cmp, setCmp] = useState<string>(first.id === "normal" ? "ppok" : first.id), [live, setLive] = useState<LiveState | null>(null), [busy, setBusy] = useState(false);
  const [E] = useState(() => new LiveLung(first.lung)), tick = useRef(0), ampR = useRef(2);
  const logSim = useStore((s) => s.logSim), complete = useStore((s) => s.complete), touched = useRef(false);
  useEffect(() => { E.set(L); }, [E, L]);
  useEffect(() => { ampR.current = amp ? 2 : 1; }, [amp]);
  useFrameLoop(play, (dt) => { E.step(dt * speed); if ((tick.current += dt) > 0.12) { tick.current = 0; setLive(E.s); if (busy !== E.busy) setBusy(E.busy); } });
  const P = presetOf(preset), custom = JSON.stringify(P.lung) !== JSON.stringify(L);
  useEffect(() => {
    if (!touched.current) return;
    const id = setTimeout(() => { complete(`fisio:${preset}`, `Simulasi ${P.name}`, `/fisiologi?p=${preset}`); logSim({ lab: "Fisiologi", label: `${P.name}${custom ? " (diubah)" : ""}`, detail: `RR ${fmt(L.rr)} /menit, TV ${fmt(L.vt)} mL, C ${fmt(L.cl)} mL/cmH₂O, R ${fmt(L.raw, 1)}`, href: `/fisiologi?p=${preset}` }); }, 1500);
    return () => clearTimeout(id);
  }, [L, P, custom, preset, logSim, complete]);
  const upd = (p: Partial<Lung>) => { touched.current = true; setL((s) => ({ ...s, ...p })); };
  const choose = (id: string) => { const q = presetOf(id); touched.current = true; setPreset(q.id); setL(q.lung); if (q.id !== "normal") setCmp(q.id); };

  const D = useMemo(() => ({ v: volumes(L), g: gases(L), f: forced(L), c: tidalCycle(L) }), [L]);
  const N = useMemo(() => ({ v: volumes(NORMAL), g: gases(NORMAL), f: forced(NORMAL), c: tidalCycle(NORMAL) }), []);
  const inflate = useCallback(() => inflation(E.lung, E.s.v, E.man ? 1 : ampR.current), [E]), flow = useCallback(() => E.s.flow, [E]);
  const getHist = useCallback(() => E.hist, [E]), now = useCallback(() => E.t, [E]);

  const pv = (l: Lung, c = tidalCycle(l)) => c.samples.map((s) => ({ x: -s.ppl, y: s.v }));
  const scaleVC = (vc: number) => { const k = (vc - L.vt) / Math.max(1, L.irv + L.erv); upd({ irv: Math.max(50, L.irv * k), erv: Math.max(50, L.erv * k) }); };
  const scaleTLC = (t: number) => { const k = (t - L.vt) / Math.max(1, D.v.tlc - L.vt); upd({ irv: L.irv * k, erv: L.erv * k, rv: L.rv * k }); };
  const S = (label: string, k: keyof Lung, min: number, max: number, step: number, unit: string, digits = 0, hint?: string) => <Slider label={label} value={L[k]} min={min} max={max} step={step} unit={unit} digits={digits} mark={P.lung[k]} hint={hint} onChange={(v) => upd({ [k]: v })} />;
  const groups: Record<string, React.ReactNode> = {
    pola: <>{S("Frekuensi napas (RR)", "rr", 4, 45, 1, "/menit")}{S("Volume tidal (TV)", "vt", 150, 1200, 10, "mL")}{S("Ruang rugi (VD)", "vd", 80, 400, 5, "mL", 0, "Volume tiap napas yang tidak ikut pertukaran gas: anatomis ditambah alveolar.")}
      <Slider label="Ventilasi semenit (VE)" value={minuteVent(L.rr, L.vt)} min={1.5} max={30} step={0.1} unit="L/menit" digits={1} hint="Turunan. Menggesernya mengubah frekuensi napas." onChange={(v) => upd({ rr: clamp((v * 1000) / L.vt, 4, 45) })} />
      <Slider label="Ventilasi alveolar (VA)" value={D.g.va} min={0.5} max={24} step={0.1} unit="L/menit" digits={1} hint="Turunan. Menggesernya mengubah frekuensi napas. PaCO₂ berbanding terbalik dengan nilai ini." onChange={(v) => upd({ rr: clamp((v * 1000) / Math.max(20, L.vt - L.vd), 4, 45) })} /></>,
    volume: <>{S("Cadangan inspirasi (IRV)", "irv", 300, 4000, 25, "mL")}{S("Cadangan ekspirasi (ERV)", "erv", 200, 2200, 25, "mL")}{S("Volume residu (RV)", "rv", 500, 5000, 25, "mL")}
      <Slider label="Kapasitas vital (VC)" value={D.v.vc} min={900} max={6500} step={25} unit="mL" hint="IRV + TV + ERV. Menggesernya menskalakan IRV dan ERV." onChange={scaleVC} />
      <Slider label="Kapasitas paru total (TLC)" value={D.v.tlc} min={1800} max={9500} step={25} unit="mL" hint="VC + RV. Menggesernya menskalakan IRV, ERV, dan RV." onChange={scaleTLC} /></>,
    mekanika: <>{S("Compliance paru", "cl", 20, 450, 5, "mL/cmH₂O", 0, "Perubahan volume per perubahan tekanan transpulmonal. Rendah pada fibrosis, tinggi pada emfisema.")}{S("Resistensi jalan napas", "raw", 0.8, 15, 0.1, "cmH₂O/(L/dtk)", 1)}{S("Kolaps saat ekspirasi", "rexp", 1, 4, 0.1, "×", 1, "Berapa kali resistensi bertambah saat ekspirasi. Meningkat bila daya rekoil hilang.")}</>,
    sirkulasi: <>{S("Curah jantung", "co", 2, 12, 0.1, "L/menit", 1)}
      <Slider label="Aliran kapiler paru efektif" value={L.co * (1 - L.shunt)} min={1} max={12} step={0.1} unit="L/menit" digits={1} hint="Curah jantung dikurangi aliran pintas. Menggesernya mengubah fraksi pintas." onChange={(v) => upd({ shunt: clamp(1 - v / L.co, 0, 0.6) })} />
      <Slider label="Fraksi pintas setara" value={L.shunt * 100} min={0} max={60} step={1} unit="%" hint="Mewakili pintas dan ketidakcocokan V/Q dalam satu angka." onChange={(v) => upd({ shunt: v / 100 })} />
      <Slider label="Oksigen inspirasi (FiO₂)" value={L.fio2 * 100} min={21} max={100} step={1} unit="%" onChange={(v) => upd({ fio2: v / 100 })} /></>,
  };
  const s0 = live, cmpP = presetOf(cmp);
  const two = (id: string, data: { x: number; y: number }[], norm: { x: number; y: number }[], label = "Sekarang"): Series[] => [{ id: "n" + id, label: "Normal", color: "var(--ink-3)", data: norm, dash: true }, { id, label, color: "var(--c1)", data }];
  const pvMax = Math.max(12, ...pv(L, D.c).map((q) => q.x)) + 2, fvX = Math.ceil(Math.max(5, D.f.fvc) + 0.5);
  const ph = D.c.samples.reduce((m, s) => Math.max(m, s.flow), 0);
  return (
    <div className="px-3 pb-12 sm:px-5">
      <div className="grid gap-4 xl:grid-cols-[312px_minmax(0,1fr)]">
        <div className="space-y-4">
          <Panel className="p-4">
            <Select label="Kondisi paru" value={preset} onChange={choose} options={PRESETS.map((p) => ({ value: p.id, label: p.name }))} />
            <div className="mt-3 flex items-center justify-between gap-2"><Segmented size="sm" wrap label="Kelompok parameter" value={grp} onChange={setGrp} options={[{ value: "pola", label: "Pola napas" }, { value: "volume", label: "Volume" }, { value: "mekanika", label: "Mekanika" }, { value: "sirkulasi", label: "Darah & gas" }]} /></div>
            <div className="mt-4 space-y-3">{groups[grp]}</div>
            <Button size="sm" className="mt-4 w-full" disabled={!custom} onClick={() => choose(preset)}><RotateCcw />Kembalikan nilai awal</Button>
          </Panel>
          <Panel className="p-4 text-sm">
            <h2 className="text-base">{P.name}</h2>
            <p className="mt-2 text-ink-2"><Rich>{P.mech}</Rich></p>
            <ul className="mt-3 space-y-1.5 text-ink-2">{P.changes.map((c) => <li key={c} className="flex gap-2"><span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" /><span><Rich>{c}</Rich></span></li>)}</ul>
            <p className="mt-3 text-ink-2"><Rich>{P.curve}</Rich></p>
            {P.href && <Link href={P.href} className="mt-3 inline-flex items-center gap-1 text-accent hover:underline">Pelajari penyakitnya<ArrowUpRight className="size-3.5" /></Link>}
          </Panel>
        </div>
        <div className="min-w-0 space-y-4">
          <div className="relative h-[min(58dvh,560px)] min-h-[380px] overflow-hidden rounded-panel border border-line">
            <Stage label="Toraks 3D yang bernapas sesuai parameter simulator" loadingText="Menyiapkan toraks…" camera={{ position: [-2, 0.5, 9] }}>
              <Thorax inflate={inflate} flow={flow} lung={0.72} />
              <Rig view={{ az: -16, el: 3, dist: 8.3, at: [0, -0.35, 0] }} max={16} />
            </Stage>
            <div className="glass absolute left-3 top-3 flex items-center gap-3 rounded-2xl px-4 py-2.5" role="status" aria-live="off">
              <span className={cn("size-2.5 rounded-full", s0?.phase === "Ekspirasi" ? "bg-[var(--c2)]" : "bg-accent")} /><div><p className="text-sm font-semibold">{s0?.phase ?? "Inspirasi"}</p><p className="num text-xs text-ink-2">{fmt((D.v.frc + (s0?.v ?? 0)) / 1000, 2)} L · {fmt(s0?.flow ?? 0, 2)} L/dtk</p></div>
            </div>
            <div className="glass absolute bottom-3 left-3 flex flex-wrap items-center gap-1 rounded-2xl p-1.5">
              <Button size="iconsm" variant="ghost" aria-label={play ? "Jeda" : "Putar"} onClick={() => setPlay((v) => !v)}>{play ? <Pause /> : <Play />}</Button>
              <Segmented size="sm" label="Kecepatan" value={String(speed)} onChange={(v) => setSpeed(Number(v))} options={[{ value: "0.25", label: "¼×" }, { value: "0.5", label: "½×" }, { value: "1", label: "1×" }]} />
              <Button size="sm" variant="primary" disabled={busy} onClick={() => { E.maneuver(); setPlay(true); setBusy(true); setTab("spiro"); }}><Wind />{busy ? "Manuver berjalan…" : "Manuver kapasitas vital"}</Button>
            </div>
            <div className="glass absolute right-3 top-3 hidden w-52 rounded-2xl px-3 py-1.5 sm:block"><Switch label="Gerak diperbesar 2×" checked={amp} onChange={setAmp} /></div>
            
          </div>
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-panel border border-line bg-line sm:grid-cols-4 [&>*]:bg-panel [&>*]:p-3.5">
            <Stat label="Ventilasi semenit" value={fmt(D.g.ve, 1)} unit="L/menit" note={`normal ${fmt(N.g.ve, 1)}`} /><Stat label="Ventilasi alveolar" value={fmt(D.g.va, 1)} unit="L/menit" note={`normal ${fmt(N.g.va, 1)}`} /><Stat label="PaCO₂" value={fmt(D.g.paco2)} unit="mmHg" note="acuan 35–45" /><Stat label="PaO₂" value={fmt(D.g.pao2)} unit="mmHg" note="acuan 80–100 (udara ruang)" />
            <Stat label="SaO₂" value={fmt(D.g.sao2 * 100, 1)} unit="%" note="acuan 95–100" /><Stat label="FEV₁/FVC" value={fmt(D.f.ratio, 2)} unit="" note={D.f.ratio < 0.7 ? "di bawah 0,70" : `normal ${fmt(N.f.ratio, 2)}`} /><Stat label="Konstanta waktu" value={fmt(D.c.tau, 2)} unit="detik" note={`udara terjebak ${fmt(D.c.trapped)} mL`} /><Stat label="Kerja napas" value={fmt(D.c.wobMin, 1)} unit="J/menit" note={`normal ${fmt(N.c.wobMin, 1)}`} />
          </div>
          <Panel className="p-4 sm:p-5">
            <Segmented wrap label="Grafik" value={tab} onChange={setTab} options={[{ value: "spiro", label: "Spirogram" }, { value: "pv", label: "Tekanan-volume" }, { value: "fv", label: "Aliran-volume" }, { value: "vt", label: "Volume-waktu" }, { value: "cmp", label: "Banding dengan normal" }, { value: "rumus", label: "Rumus" }]} />
            <div className="mt-5">
              {tab === "spiro" && <><Scope title="Volume paru" unit="L" color="--c1" range={[0, Math.ceil(D.v.tlc / 1000 + 0.4)]} getData={getHist} now={now} span={30} h={250} digits={1} zero={false} extra={(ctx, _x, Y, W) => { const css = getComputedStyle(document.documentElement); ([["TLC", D.v.tlc], ["FRC", D.v.frc], ["RV", L.rv]] as [string, number][]).forEach(([n, v]) => { const y = Y(v / 1000); ctx.setLineDash([5, 4]); ctx.strokeStyle = css.getPropertyValue("--line-2"); ctx.beginPath(); ctx.moveTo(40, y); ctx.lineTo(W - 6, y); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = css.getPropertyValue("--ink-2"); ctx.textAlign = "right"; ctx.fillText(`${n} ${fmt(v / 1000, 1)} L`, W - 10, y - 4); }); }} /><p className="mt-3 max-w-[75ch] text-sm text-ink-2">Rekaman volume langsung. Tekan <strong className="text-ink">Manuver kapasitas vital</strong> untuk melihat napas dalam sampai TLC lalu hembusan maksimal sampai RV. Selisih keduanya adalah kapasitas vital.</p></>}
              {tab === "pv" && <><Plot title="Loop tekanan-volume saat napas tenang" sub="Tekanan pleura (tanda dibalik) terhadap volume di atas FRC" h={300} x={[2, pvMax]} y={[0, Math.max(600, L.vt + D.c.trapped) * 1.12]} xl="Tekanan pleura (−cmH₂O)" yl="Volume di atas FRC (mL)" yd={0} hover="near" series={two("pv", pv(L, D.c), pv(NORMAL, N.c))} marks={s0 && s0.phase !== "Manuver" ? [{ x: -s0.ppl, y: s0.v, color: "var(--c1)" }] : []} /><p className="mt-3 max-w-[75ch] text-sm text-ink-2">Kemiringan loop mencerminkan <strong className="text-ink">compliance</strong>: makin landai, makin kaku. Lebar loop mencerminkan <strong className="text-ink">resistensi</strong>: makin gemuk, makin besar kerja melawan gesekan. Luas di kiri garis inspirasi adalah kerja napas.</p></>}
              {tab === "fv" && <><Plot title="Kurva aliran-volume ekspirasi dan inspirasi paksa" h={320} x={[0, fvX]} y={[-8, 12]} xl="Volume dihembuskan (L)" yl="Aliran (L/detik)" hover="near" series={two("fv", [...D.f.fv.map((q) => ({ x: q.v, y: q.f })), ...D.f.insp.map((q) => ({ x: q.v, y: q.f }))], [...N.f.fv.map((q) => ({ x: q.v, y: q.f })), ...N.f.insp.map((q) => ({ x: q.v, y: q.f }))])} /><p className="mt-3 max-w-[75ch] text-sm text-ink-2">Ekspirasi di atas garis nol, inspirasi di bawahnya. Pola <strong className="text-ink">obstruktif</strong> cekung dengan puncak rendah. Pola <strong className="text-ink">restriktif</strong> sempit tetapi bentuknya terjaga.</p></>}
              {tab === "vt" && <><Plot title="Ekspirasi paksa: volume terhadap waktu" h={300} x={[0, 6]} y={[0, Math.ceil(Math.max(5, D.f.fvc))]} xl="Waktu (detik)" yl="Volume dihembuskan (L)" series={two("vt", D.f.vt.map((q) => ({ x: q.t, y: q.v })), N.f.vt.map((q) => ({ x: q.t, y: q.v })))} refs={[{ x: 1, label: "1 detik" }]} marks={[{ x: 1, y: D.f.fev1, label: `FEV₁ ${fmt(D.f.fev1, 2)} L`, color: "var(--c1)" }]} /><div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4"><Stat label="FVC" value={fmt(D.f.fvc, 2)} unit="L" note={`normal ${fmt(N.f.fvc, 2)}`} /><Stat label="FEV₁" value={fmt(D.f.fev1, 2)} unit="L" note={`normal ${fmt(N.f.fev1, 2)}`} /><Stat label="PEF" value={fmt(D.f.pef, 1)} unit="L/detik" note={`normal ${fmt(N.f.pef, 1)}`} /><Stat label="FEF₂₅₋₇₅" value={fmt(D.f.fef2575, 1)} unit="L/detik" note={`normal ${fmt(N.f.fef2575, 1)}`} /></div></>}
              {tab === "cmp" && <Compare a={NORMAL} b={cmpP.lung} name={cmpP.name} cur={cmp} onCur={setCmp} />}
              {tab === "rumus" && <Formulas L={L} peak={ph} crsv={crs(L)} />}
            </div>
          </Panel>
          <Notice>Model edukasi satu kompartemen. Nilai simulasi menunjukkan arah dan besar perubahan yang wajar, bukan prediksi untuk pasien tertentu. Compliance dianggap linier di sekitar volume tidal, produksi CO₂ tetap 200 mL/menit, dan ketidakcocokan V/Q diringkas menjadi satu fraksi pintas.</Notice>
        </div>
      </div>
    </div>
  );
}

function Compare({ a, b, name, cur, onCur }: { a: Lung; b: Lung; name: string; cur: string; onCur: (v: string) => void }) {
  const r = useMemo(() => { const f = (l: Lung) => ({ l, v: volumes(l), g: gases(l), f: forced(l), c: tidalCycle(l) }); return [f(a), f(b)]; }, [a, b]);
  type R = (typeof r)[0];
  const rows: [string, string, (x: R) => number, number][] = [["Frekuensi napas", "/menit", (x) => x.l.rr, 0], ["Volume tidal", "mL", (x) => x.l.vt, 0], ["TLC", "L", (x) => x.v.tlc / 1000, 1], ["FRC", "L", (x) => x.v.frc / 1000, 1], ["RV", "L", (x) => x.l.rv / 1000, 1], ["Compliance paru", "mL/cmH₂O", (x) => x.l.cl, 0], ["Resistensi", "cmH₂O/(L/dtk)", (x) => x.l.raw, 1], ["FVC", "L", (x) => x.f.fvc, 2], ["FEV₁", "L", (x) => x.f.fev1, 2], ["FEV₁/FVC", "", (x) => x.f.ratio, 2], ["Kerja napas", "J/menit", (x) => x.c.wobMin, 1], ["PaO₂", "mmHg", (x) => x.g.pao2, 0], ["PaCO₂", "mmHg", (x) => x.g.paco2, 0]];
  const S = (f: (x: R) => { x: number; y: number }[]): Series[] => [{ id: "n", label: "Paru normal", color: "var(--c1)", data: f(r[0]) }, { id: "p", label: name, color: "var(--c2)", data: f(r[1]) }];
  return (
    <div className="space-y-6">
      <Select className="max-w-72" label="Bandingkan normal dengan" value={cur} onChange={onCur} options={PRESETS.filter((p) => p.id !== "normal").map((p) => ({ value: p.id, label: p.name }))} />
      <VolumeBars rows={[{ name: "Paru normal", l: a }, { name, l: b }]} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Plot title="Aliran-volume" x={[0, 5.5]} y={[-8, 12]} xl="Volume dihembuskan (L)" yl="Aliran (L/detik)" hover="near" series={S((x) => [...x.f.fv.map((q) => ({ x: q.v, y: q.f })), ...x.f.insp.map((q) => ({ x: q.v, y: q.f }))])} />
        <Plot title="Loop tekanan-volume" x={[2, 20]} y={[0, 700]} xl="Tekanan pleura (−cmH₂O)" yl="Volume di atas FRC (mL)" yd={0} hover="near" series={S((x) => x.c.samples.map((q) => ({ x: -q.ppl, y: q.v })))} />
      </div>
      <div className="overflow-x-auto"><table className="w-full min-w-[460px] text-sm"><thead><tr className="border-b border-line-2 text-left text-xs text-ink-3"><th className="py-2 pr-3 font-medium">Parameter</th><th className="py-2 pr-3 text-right font-medium">Paru normal</th><th className="py-2 pr-3 text-right font-medium">{name}</th><th className="py-2 text-right font-medium">Perubahan</th></tr></thead><tbody>{rows.map(([n, u, f, d]) => { const x = f(r[0]), y = f(r[1]), p = ((y - x) / x) * 100; return <tr key={n} className="border-b border-line last:border-0"><td className="py-2 pr-3 text-ink-2">{n} {u && <span className="text-xs text-ink-3">{u}</span>}</td><td className="num py-2 pr-3 text-right">{fmt(x, d)}</td><td className="num py-2 pr-3 text-right font-semibold">{fmt(y, d)}</td><td className="num py-2 text-right text-ink-2">{Math.abs(p) < 1 ? "tetap" : `${p > 0 ? "naik" : "turun"} ${fmt(Math.abs(p))}%`}</td></tr>; })}</tbody></table></div>
      <p className="text-xs text-ink-3">Kolom penyakit berasal dari preset simulator (hasil simulasi), bukan nilai acuan klinis.</p>
    </div>
  );
}
function Formulas({ L, peak, crsv }: { L: Lung; peak: number; crsv: number }) {
  const g = gases(L), dp = L.vt / L.cl, F = [
    { n: "Ventilasi semenit", eq: "V̇E = RR × TV", sub: `${fmt(L.rr)} × ${fmt(L.vt / 1000, 2)} L`, r: `${fmt(g.ve, 2)} L/menit`, t: "Seluruh udara yang keluar masuk paru tiap menit, termasuk yang hanya sampai ruang rugi." },
    { n: "Ventilasi alveolar", eq: "V̇A = RR × (TV − VD)", sub: `${fmt(L.rr)} × (${fmt(L.vt)} − ${fmt(L.vd)}) mL`, r: `${fmt(g.va, 2)} L/menit`, t: "Bagian yang benar-benar bertukar gas. Napas cepat dangkal menurunkan nilai ini walaupun ventilasi semenit tetap." },
    { n: "Compliance paru", eq: "C = ΔV / ΔP", sub: `${fmt(L.vt)} mL / ${fmt(dp, 1)} cmH₂O`, r: `${fmt(L.cl)} mL/cmH₂O`, t: `ΔP di sini adalah tekanan transpulmonal. Bersama dinding dada (200 mL/cmH₂O), compliance sistem respirasi menjadi ${fmt(crsv)} mL/cmH₂O.` },
    { n: "Resistensi jalan napas", eq: "R = ΔP / V̇", sub: `${fmt(L.raw * peak, 1)} cmH₂O / ${fmt(peak, 2)} L/detik`, r: `${fmt(L.raw, 1)} cmH₂O/(L/detik)`, t: "ΔP adalah selisih tekanan mulut dan alveolus pada puncak aliran inspirasi. Menurut Poiseuille, R berbanding terbalik dengan pangkat empat jari-jari." },
    { n: "Persamaan ventilasi alveolar", eq: "PaCO₂ = 0,863 × V̇CO₂ / V̇A", sub: `0,863 × 200 / ${fmt(g.va, 2)}`, r: `${fmt(g.paco2)} mmHg`, t: "Bila ventilasi alveolar menjadi setengah, PaCO₂ menjadi dua kali lipat." },
    { n: "Persamaan gas alveolus", eq: "PAO₂ = FiO₂ × (PB − 47) − PaCO₂ / 0,8", sub: `${fmt(L.fio2, 2)} × 713 − ${fmt(g.paco2)} / 0,8`, r: `${fmt(g.pAo2)} mmHg`, t: `Selisih dengan PaO₂ (gradien A-a) sekarang ${fmt(g.aa)} mmHg. Bentuk sederhana ini berlaku baik untuk FiO₂ rendah.` },
  ];
  return <div className="grid gap-px overflow-hidden rounded-2xl border border-line bg-line md:grid-cols-2">{F.map((f) => <div key={f.n} className="bg-panel p-4"><p className="text-[13px] text-ink-2">{f.n}</p><p className="num mt-1 text-lg font-semibold">{f.eq}</p><p className="num mt-2 text-sm text-ink-2">= {f.sub}</p><p className="num text-sm font-semibold text-accent">= {f.r}</p><p className="mt-2 text-[13px] leading-relaxed text-ink-2">{f.t}</p></div>)}</div>;
}
