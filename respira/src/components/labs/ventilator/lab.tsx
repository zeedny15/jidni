"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, Check, CircleAlert, CircleCheck, Pause, Play, RotateCcw, Target } from "lucide-react";
import { Plot } from "@/components/charts/plot";
import { Scope, type ScopePoint } from "@/components/charts/scope";
import { Rich } from "@/components/lesson/rich";
import { Rig } from "@/components/three/rig";
import { Stage } from "@/components/three/stage";
import { Thorax } from "@/components/three/thorax";
import { Button } from "@/components/ui/button";
import { Segmented, Select, Slider } from "@/components/ui/controls";
import { Notice, Panel } from "@/components/ui/misc";
import { CASES, DEFAULT_SET, MODES, Ventilator, run, type Mode, type Patient, type Setting, type Summary } from "@/lib/engine/ventilator";
import { useFrameLoop } from "@/lib/hooks";
import { useStore } from "@/lib/store";
import { clamp, cn, fmt } from "@/lib/utils";

const GOALS: Record<string, { t: string; ok: (s: Summary, q: Setting) => boolean }> = {
  normal: { t: "Atur frekuensi atau volume sampai PaCO₂ 35–45 mmHg dengan volume tidal 6–8 mL/kg PBW.", ok: (s) => s.paco2 >= 35 && s.paco2 <= 45 && s.vtkg >= 5.9 && s.vtkg <= 8.1 },
  obstruktif: { t: "Turunkan auto-PEEP di bawah 1 cmH₂O dan jaga plateau di bawah 30.", ok: (s) => s.autoPeep < 1 && s.pplat < 30 },
  restriktif: { t: "Dapatkan driving pressure 15 cmH₂O atau kurang dengan plateau di bawah 30.", ok: (s) => s.dp <= 15.05 && s.pplat < 30 },
  ards: { t: "Volume tidal 6–6,5 mL/kg PBW atau kurang, plateau di bawah 30, driving pressure 15 atau kurang, dan SaO₂ minimal 88%.", ok: (s) => s.vtkg <= 6.55 && s.pplat < 30 && s.dp <= 15.05 && s.sao2 >= 0.88 },
  ppok: { t: "Hilangkan usaha napas yang gagal memicu ventilator.", ok: (s) => s.ineff < 1 },
  resistensi: { t: "Pindah ke Pressure Control dan amati volume tidal yang diterima pasien.", ok: (_, q) => q.mode === "PC" },
  compliance: { t: "Kembalikan volume tidal minimal 6 mL/kg PBW dengan plateau di bawah 30.", ok: (s) => s.vtkg >= 6 && s.pplat < 30 },
};
function advice(s: Summary | null, q: Setting, pt: Patient): { tone: "bad" | "warn" | "good"; t: string }[] {
  const o: { tone: "bad" | "warn" | "good"; t: string }[] = [];
  if (!s) return [{ tone: "bad", t: `Tidak ada napas yang terkirim. Pada **${q.mode}**, pasien harus memicu sendiri. Beri usaha napas atau ganti mode.` }];
  const gap = s.pip - s.pplat;
  if (s.pplat >= 30) o.push({ tone: "bad", t: `Plateau ${fmt(s.pplat)} cmH₂O. Di atas 30 risiko cedera paru akibat ventilator bertambah. Kurangi volume tidal atau tekanan inspirasi.` });
  if (s.dp > 15.05) o.push({ tone: "warn", t: `*Driving pressure* ${fmt(s.dp)} cmH₂O. Nilai di atas 15 berkaitan dengan mortalitas ARDS yang lebih tinggi pada data observasional.` });
  if (s.vtkg > 8.1) o.push({ tone: "warn", t: `Volume tidal ${fmt(s.vtkg, 1)} mL/kg PBW melebihi rentang protektif 4–8.` });
  if (s.autoPeep >= 1) o.push({ tone: "warn", t: `Auto-PEEP ${fmt(s.autoPeep, 1)} cmH₂O. Aliran ekspirasi belum nol ketika napas berikutnya mulai. Perpanjang waktu ekspirasi.` });
  if (s.ineff >= 1) o.push({ tone: "warn", t: `Sekitar ${fmt(s.ineff)} usaha napas per menit gagal memicu ventilator.` });
  if (gap > 12) o.push({ tone: "warn", t: `Selisih puncak dan plateau ${fmt(gap)} cmH₂O: beban utamanya **resistensi** (bronkospasme, sekret, slang tertekuk).` });
  if (gap <= 12 && pt.c < 35) o.push({ tone: "warn", t: "Puncak dan plateau tinggi bersama: beban utamanya **compliance** rendah." });
  if (s.sao2 < 0.88) o.push({ tone: "bad", t: `SaO₂ ${fmt(s.sao2 * 100)}%. ${pt.shunt > 0.25 ? "Pintas besar, jadi PEEP lebih menolong daripada FiO₂." : "Naikkan FiO₂ atau PEEP."}` });
  if (s.paco2 > 60) o.push({ tone: "warn", t: `PaCO₂ ${fmt(s.paco2)} mmHg. Ventilasi alveolar kurang. Hiperkapnia dapat diterima pada strategi protektif selama pH masih aman.` });
  if (s.paco2 < 32) o.push({ tone: "warn", t: `PaCO₂ ${fmt(s.paco2)} mmHg. Ventilasi berlebihan.` });
  return o.length ? o : [{ tone: "good", t: "Tekanan, volume, dan gas darah model berada dalam rentang aman." }];
}
export function VentLab() {
  const sp = useSearchParams(), c0 = CASES.find((c) => c.id === sp.get("k")) ?? CASES[0];
  const [cid, setCid] = useState(c0.id), [set, setSet] = useState<Setting>({ ...DEFAULT_SET, ...c0.set }), [pt, setPt] = useState<Patient>(c0.pt), [on, setOn] = useState(true), [tab, setTab] = useState("pv"), [side, setSide] = useState("atur");
  const [E] = useState(() => new Ventilator({ ...DEFAULT_SET, ...c0.set }, c0.pt)), [B] = useState(() => ({ p: [] as ScopePoint[], f: [] as ScopePoint[], v: [] as ScopePoint[], acc: 0, n: 0 })), [phase, setPhase] = useState("Ekspirasi"), tk = useRef(0);
  const C = CASES.find((c) => c.id === cid)!, M = MODES.find((m) => m.id === set.mode)!, logSim = useStore((s) => s.logSim), complete = useStore((s) => s.complete), won = useStore((s) => !!s.done[`vent:${cid}`]), touched = useRef(false);
  useEffect(() => { E.set = set; E.pt = pt; }, [E, set, pt]);
  useFrameLoop(on, (dt) => {
    B.acc += dt; while (B.acc > 0.005) { B.acc -= 0.005; const q = E.step(); if (B.n++ % 3 === 0) { B.p.push({ t: q.t, y: q.p }); B.f.push({ t: q.t, y: q.f }); B.v.push({ t: q.t, y: q.v }); } }
    for (const k of ["p", "f", "v"] as const) if (B[k].length > 1500) B[k].splice(0, 400);
    if ((tk.current += dt) > 0.1) { tk.current = 0; setPhase(E.phase === "I" ? "Inspirasi" : E.phase === "P" ? "Jeda inspirasi" : "Ekspirasi"); }
  });
  const R = useMemo(() => run(set, pt, 40), [set, pt]), s = R.v.breaths.length > 2 ? R.sum : null;
  const loop = useMemo(() => { if (!s) return []; const T = 60 / s.rate, end = R.pts[R.pts.length - 1].t, st = R.pts.filter((q, i) => i && q.phase === "I" && R.pts[i - 1].phase === "E" && q.t > end - 4 * T).map((q) => q.t); if (st.length < 2) return []; return R.pts.filter((q) => q.t >= st[st.length - 2] && q.t <= st[st.length - 1]); }, [R, s]);
  const goal = GOALS[cid], ok = !!s && goal.ok(s, set), notes = advice(s, set, pt);
  useEffect(() => { if (ok && touched.current) complete(`vent:${cid}`, `Ventilator: ${C.name}`, `/ventilator?k=${cid}`); }, [ok, cid, C.name, complete]);
  useEffect(() => { if (!touched.current || !s) return; const id = setTimeout(() => logSim({ lab: "Ventilator", label: `${C.name}, ${set.mode}`, detail: `VT ${fmt(s.vt)} mL, RR ${fmt(s.rate)}, PEEP ${set.peep}, plateau ${fmt(s.pplat)} cmH₂O`, href: `/ventilator?k=${cid}` }), 1500); return () => clearTimeout(id); }, [s, set, C.name, cid, logSim]);
  const upd = (q: Partial<Setting>) => { touched.current = true; setSet((x) => { const n = { ...x, ...q }, cyc = 60 / n.rr; n.ti = clamp(n.ti, 0.3, Math.min(3, cyc * 0.8)); n.pause = Math.min(n.pause, n.ti - 0.25 > 0 ? n.ti - 0.25 : 0); return n; }); }, updP = (q: Partial<Patient>) => { touched.current = true; setPt((x) => ({ ...x, ...q })); };
  const choose = (id: string) => { const c = CASES.find((x) => x.id === id)!, q = { ...DEFAULT_SET, ...c.set }; touched.current = false; setCid(id); setSet(q); setPt(c.pt); E.set = q; E.pt = c.pt; E.v = q.peep * c.pt.c; E.breaths = []; };
  const gp = useCallback(() => B.p, [B]), gf = useCallback(() => B.f, [B]), gv = useCallback(() => B.v, [B]), now = useCallback(() => E.t, [E]), inflate = useCallback(() => 0.05 + E.v / 2600, [E]), flow = useCallback(() => E.flow / 1000, [E]);
  const cyc = 60 / set.rr, te = cyc - set.ti, vol = ["VC", "SIMV"].includes(set.mode), press = ["PC", "BiPAP"].includes(set.mode), ps = ["PSV", "SIMV"].includes(set.mode), rate = !["CPAP", "PSV"].includes(set.mode), spont = ["PSV", "CPAP"].includes(set.mode);
  const pMax = Math.max(30, Math.ceil(((s?.pip ?? 20) + 6) / 10) * 10), fMax = Math.max(60, Math.ceil(Math.max(...loop.map((q) => Math.abs(q.f)), 40) / 20) * 20), vMax = Math.max(400, Math.ceil(((s?.vt ?? 400) + (s?.autoPeep ?? 0) * pt.c + 80) / 200) * 200);
  const nums: [string, string, string, "bad" | "warn" | ""][] = s ? [["Tekanan puncak", fmt(s.pip), "cmH₂O", ""], ["Plateau", fmt(s.pplat), "cmH₂O", s.pplat >= 30 ? "bad" : ""], ["Driving pressure", fmt(s.dp), "cmH₂O", s.dp > 15.05 ? "warn" : ""], ["Auto-PEEP", fmt(s.autoPeep, 1), "cmH₂O", s.autoPeep >= 1 ? "warn" : ""], ["VT ekspirasi", fmt(s.vt), "mL", ""], ["VT per PBW", fmt(s.vtkg, 1), "mL/kg", s.vtkg > 8.1 ? "warn" : ""], ["Frekuensi total", fmt(s.rate), "/menit", ""], ["Ventilasi semenit", fmt(s.ve, 1), "L/menit", ""], ["I:E", `1:${fmt(s.ie, 1)}`, "", ""], ["PaCO₂ model", fmt(s.paco2), "mmHg", s.paco2 > 60 ? "warn" : ""], ["SaO₂ model", fmt(s.sao2 * 100), "%", s.sao2 < 0.88 ? "bad" : ""], ["PaO₂/FiO₂", fmt(s.pf), "", ""]] : [];
  return (
    <div className="px-3 pb-12 sm:px-5">
      <div className="mb-4 grid gap-3 lg:grid-cols-[280px_1fr]">
        <Select label="Kasus" value={cid} onChange={choose} options={CASES.map((c) => ({ value: c.id, label: c.name }))} />
        <Segmented wrap label="Mode ventilator" value={set.mode} onChange={(v) => { const m = v as Mode; upd({ mode: m, ...(m === "BiPAP" ? { pinsp: Math.min(set.pinsp, 12) } : {}) }); if ((m === "CPAP" || m === "PSV") && !pt.effort) updP({ effort: 7, rate: 16 }); }} options={MODES.map((m) => ({ value: m.id, label: m.short, aria: m.name }))} />
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_330px]">
        <div className="min-w-0 space-y-4">
          <div className="overflow-hidden rounded-panel border border-line bg-bg">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-panel px-4 py-2.5"><span className="font-display text-lg font-semibold">{M.name}</span><span className={cn("flex items-center gap-2 text-sm", phase === "Ekspirasi" ? "text-ink-2" : "text-accent")}><span className={cn("size-2.5 rounded-full", phase === "Ekspirasi" ? "bg-ink-3" : "bg-accent")} />{phase}</span><span className="ml-auto flex gap-1.5"><Button size="sm" onClick={() => setOn(!on)}>{on ? <Pause /> : <Play />}{on ? "Bekukan" : "Lanjutkan"}</Button><Button size="sm" onClick={() => choose(cid)}><RotateCcw />Atur ulang</Button></span></div>
            <div className="grid md:grid-cols-[minmax(0,1fr)_260px]">
              <div className="min-w-0 space-y-1 p-3">
                <Scope title="Tekanan jalan napas" unit="cmH₂O" color="--c2" range={[0, pMax]} getData={gp} now={now} h={150} extra={(x, _X, Y, W) => { if (pMax < 30) return; const st = getComputedStyle(document.documentElement); x.setLineDash([5, 4]); x.strokeStyle = st.getPropertyValue("--bad"); x.globalAlpha = 0.6; x.beginPath(); x.moveTo(40, Y(30)); x.lineTo(W - 6, Y(30)); x.stroke(); x.setLineDash([]); x.globalAlpha = 1; x.fillStyle = st.getPropertyValue("--ink-3"); x.fillText("batas plateau 30", W - 10, Y(30) + 12); }} />
                <Scope title="Aliran" unit="L/menit" color="--c4" range={[-fMax, fMax]} getData={gf} now={now} h={150} />
                <Scope title="Volume" unit="mL" color="--c1" range={[0, vMax]} getData={gv} now={now} h={130} />
              </div>
              <div className="relative min-h-64 border-t border-line md:border-l md:border-t-0"><Stage label="Paru yang diventilasi" loadingText="Menyiapkan paru…" camera={{ position: [-1, 0.2, 9] }}><Thorax inflate={inflate} flow={flow} lung={0.8} ribs={0.12} gain={1.2} /><Rig view={{ az: -10, el: 3, dist: 8.8, at: [0, -0.35, 0] }} max={16} /></Stage></div>
            </div>
            <div className="grid grid-cols-2 gap-px border-t border-line bg-line sm:grid-cols-4 lg:grid-cols-6" aria-live="off">{s ? nums.map(([l, v, u, t]) => <div key={l} className="bg-panel px-3 py-2.5"><p className="truncate text-xs text-ink-3">{l}</p><p className={cn("num text-xl font-medium", t === "bad" ? "text-bad" : t === "warn" ? "text-warn" : "text-ink")}>{v}<span className="ml-1 text-[11px] text-ink-3">{u}</span></p></div>) : <p className="col-span-full bg-panel p-4 text-sm text-bad">Tidak ada ventilasi. Pasien tidak bernapas dan mode ini tidak memberi napas wajib.</p>}</div>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Panel className="p-4"><h2 className="text-base">Yang terjadi sekarang</h2><ul className="mt-3 space-y-2.5" aria-live="polite">{notes.map((n) => <li key={n.t} className="flex gap-2.5 text-sm text-ink-2">{n.tone === "good" ? <CircleCheck className="mt-0.5 size-4 shrink-0 text-good" /> : <CircleAlert className={cn("mt-0.5 size-4 shrink-0", n.tone === "bad" ? "text-bad" : "text-warn")} />}<span><Rich>{n.t}</Rich></span></li>)}</ul></Panel>
            <Panel className="p-4"><h2 className="text-base">{C.name}</h2><p className="mt-1.5 text-sm text-ink-2">{C.story}</p><div className={cn("mt-3 flex gap-2.5 rounded-xl border px-3 py-2.5 text-sm", ok ? "border-good/50 bg-good/8" : "border-line-2")}>{ok ? <Check className="mt-0.5 size-4 shrink-0 text-good" /> : <Target className="mt-0.5 size-4 shrink-0 text-accent" />}<p><strong className="text-ink">{ok ? "Sasaran tercapai." : "Sasaran."}</strong> <span className="text-ink-2">{goal.t}</span></p></div>{won && !ok && <p className="mt-1 text-xs text-ink-3">Sasaran ini pernah Anda capai.</p>}<ul className="mt-3 space-y-1.5 text-sm text-ink-2">{C.learn.map((l) => <li key={l} className="flex gap-2"><span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" /><span><Rich>{l}</Rich></span></li>)}</ul>{C.href && <Link href={C.href} className="mt-3 inline-flex items-center gap-1 text-sm text-accent hover:underline">Pelajari penyakitnya<ArrowUpRight className="size-3.5" /></Link>}</Panel>
          </div>
          <Panel className="p-4 sm:p-5"><Segmented wrap label="Loop dan hubungan" value={tab} onChange={setTab} options={[{ value: "pv", label: "Loop tekanan-volume" }, { value: "fv", label: "Loop aliran-volume" }, { value: "hub", label: "Hubungan pengaturan" }, { value: "eq", label: "Persamaan gerak" }]} /><div className="mt-5">
            {tab === "pv" && <><Plot title="Loop tekanan-volume satu napas" h={290} x={[0, pMax]} y={[0, vMax]} xl="Tekanan jalan napas (cmH₂O)" yl="Volume (mL)" xd={0} yd={0} hover="near" series={[{ id: "pv", label: "Napas terakhir", color: "var(--c1)", data: loop.map((q) => ({ x: q.p, y: q.v })) }]} refs={[{ x: set.peep, label: `PEEP ${set.peep}` }]} /><p className="mt-3 max-w-[75ch] text-sm text-ink-2">Kemiringan loop menunjukkan compliance dinamis. Loop yang rebah berarti paru kaku. Loop yang menggembung ke kanan berarti resistensi inspirasi tinggi.</p></>}
            {tab === "fv" && <><Plot title="Loop aliran-volume satu napas" h={290} x={[0, vMax]} y={[-fMax, fMax]} xl="Volume (mL)" yl="Aliran (L/menit)" xd={0} yd={0} hover="near" series={[{ id: "fv", label: "Napas terakhir", color: "var(--c1)", data: loop.map((q) => ({ x: q.v, y: q.f })) }]} /><p className="mt-3 max-w-[75ch] text-sm text-ink-2">Inspirasi di atas garis nol, ekspirasi di bawahnya. Bila lengan ekspirasi berhenti sebelum menyentuh nol, ada udara yang terjebak.</p></>}
            {tab === "hub" && <Links s={s} set={set} />}
            {tab === "eq" && <Equation set={set} pt={pt} c={R.v.c} s={s} />}</div></Panel>
          <Notice>Simulasi edukasi satu kompartemen, bukan perangkat lunak kendali ventilator. Jangan dipakai untuk mengatur alat pada pasien dan jangan dihubungkan ke perangkat medis. Ventilator nyata memiliki pengukuran, alarm, dan pengaman yang tidak ditiru di sini. Gas darah dihitung dari model sederhana.</Notice>
        </div>
        <aside className="space-y-4">
          <Panel className="p-4"><Segmented size="sm" label="Panel" value={side} onChange={setSide} options={[{ value: "atur", label: "Pengaturan" }, { value: "pasien", label: "Mekanika pasien" }]} />
            {side === "atur" ? <div className="mt-4 space-y-3">
              {vol && <Slider label="Volume tidal" value={set.vt} min={150} max={800} step={10} unit="mL" hint={`${fmt(set.vt / pt.pbw, 1)} mL/kg berat badan prediksi (${pt.pbw} kg)`} onChange={(v) => upd({ vt: v })} />}
              {press && <Slider label={set.mode === "BiPAP" ? "IPAP di atas EPAP" : "Tekanan inspirasi di atas PEEP"} value={set.pinsp} min={3} max={35} step={1} unit="cmH₂O" onChange={(v) => upd({ pinsp: v })} />}
              {ps && <Slider label="Pressure support" value={set.ps} min={0} max={25} step={1} unit="cmH₂O" onChange={(v) => upd({ ps: v })} />}
              {rate && <Slider label={set.mode === "BiPAP" ? "Frekuensi cadangan" : "Frekuensi napas"} value={set.rr} min={4} max={40} step={1} unit="/menit" onChange={(v) => upd({ rr: v })} />}
              <Slider label="FiO₂" value={set.fio2 * 100} min={21} max={100} step={1} unit="%" onChange={(v) => upd({ fio2: v / 100 })} />
              <Slider label={set.mode === "BiPAP" ? "EPAP" : set.mode === "CPAP" ? "Tekanan CPAP" : "PEEP"} value={set.peep} min={0} max={24} step={1} unit="cmH₂O" onChange={(v) => upd({ peep: v })} />
              {rate && <><Slider label="Waktu inspirasi" value={set.ti} min={0.4} max={Math.min(3, cyc * 0.8)} step={0.05} unit="detik" digits={2} onChange={(v) => upd({ ti: v })} /><Slider label="Waktu ekspirasi" value={te} min={0.4} max={12} step={0.05} unit="detik" digits={2} hint="Turunan. Menggesernya mengubah frekuensi napas." onChange={(v) => upd({ rr: clamp(60 / (set.ti + v), 4, 40) })} /><Slider label="Rasio I:E" value={te / set.ti} min={0.5} max={8} step={0.1} format={(v) => `1:${fmt(v, 1)}`} hint="Menggesernya mengubah waktu inspirasi pada frekuensi yang sama." onChange={(v) => upd({ ti: cyc / (1 + v) })} /></>}
              {vol && <Slider label="Jeda inspirasi" value={set.pause} min={0} max={Math.max(0.1, Math.min(0.6, set.ti - 0.25))} step={0.05} unit="detik" digits={2} hint="Aliran nol di akhir inspirasi, saat tekanan plateau terbaca." onChange={(v) => upd({ pause: v })} />}
              <Slider label="Sensitivitas pemicu" value={set.trigger} min={0.5} max={8} step={0.5} unit="cmH₂O" digits={1} hint="Penurunan tekanan yang harus dibuat pasien. Makin kecil makin peka." onChange={(v) => upd({ trigger: v })} />
              {spont && !pt.effort && <p className="text-sm text-bad">Mode ini membutuhkan usaha napas pasien.</p>}
            </div> : <div className="mt-4 space-y-3">
              <Slider label="Compliance sistem respirasi" value={pt.c} min={10} max={110} step={1} unit="mL/cmH₂O" mark={C.pt.c} onChange={(v) => updP({ c: v })} /><Slider label="Resistensi jalan napas" value={pt.r} min={4} max={50} step={1} unit="cmH₂O/(L/dtk)" mark={C.pt.r} hint="Termasuk pipa endotrakeal." onChange={(v) => updP({ r: v })} /><Slider label="Usaha napas (Pmus)" value={pt.effort} min={0} max={20} step={0.5} unit="cmH₂O" digits={1} mark={C.pt.effort} onChange={(v) => updP({ effort: v, rate: v && !pt.rate ? 16 : pt.rate })} /><Slider label="Frekuensi usaha pasien" value={pt.rate} min={0} max={45} step={1} unit="/menit" mark={C.pt.rate} onChange={(v) => updP({ rate: v })} /><Slider label="Fraksi pintas" value={pt.shunt * 100} min={0} max={55} step={1} unit="%" mark={C.pt.shunt * 100} onChange={(v) => updP({ shunt: v / 100 })} /><Slider label="Paru dapat direkrut" value={pt.recruit * 100} min={0} max={100} step={5} unit="%" mark={C.pt.recruit * 100} hint="Seberapa banyak PEEP membuka kembali alveolus yang kolaps." onChange={(v) => updP({ recruit: v / 100 })} /></div>}</Panel>
          <Panel className="space-y-2 p-4 text-sm text-ink-2"><h2 className="text-base text-ink">{M.name}</h2><p>{M.desc}</p><p><Rich>{M.how}</Rich></p><p><strong className="text-ink">Pantau.</strong> {M.watch.replace(/^Pantau /, "").replace(/^./, (x) => x.toUpperCase())}</p></Panel>
        </aside>
      </div>
    </div>
  );
}
function Links({ s, set }: { s: Summary | null; set: Setting }) {
  const rows: [string, string, string, string][] = [["Volume tidal naik", "Puncak dan plateau naik", "PaCO₂ turun", "Risiko volutrauma"], ["Frekuensi naik", "Auto-PEEP bila Te terlalu pendek", "PaCO₂ turun sampai udara mulai terjebak", "Kerja energi per menit naik"], ["PEEP naik", "Plateau naik, *driving pressure* turun bila paru terbuka", "PaO₂ naik bila ada rekrutmen", "Aliran balik vena dapat turun"], ["FiO₂ naik", "Tidak berubah", "PaO₂ naik, sedikit saja pada pintas besar", "Toksisitas oksigen dan atelektasis absorpsi"], ["Waktu inspirasi memanjang", "Tekanan rata-rata naik", "PaO₂ dapat naik", "Waktu ekspirasi memendek"], ["Resistensi naik", "VC: puncak naik. PC: volume turun", "PaCO₂ naik pada PC", "Periksa slang, sekret, bronkospasme"], ["Compliance turun", "VC: puncak dan plateau naik. PC: volume turun", "PaCO₂ naik pada PC", "Pikirkan pneumotoraks, edema, atelektasis"]];
  return <div className="space-y-3"><div className="overflow-x-auto"><table className="w-full min-w-[620px] text-sm"><thead><tr className="border-b border-line-2 text-left text-xs text-ink-3">{["Perubahan", "Mekanika", "Gas darah", "Perhatikan"].map((h) => <th key={h} className="py-2 pr-3 font-medium">{h}</th>)}</tr></thead><tbody>{rows.map((r) => <tr key={r[0]} className="border-b border-line align-top last:border-0">{r.map((c, i) => <td key={i} className={cn("py-2.5 pr-3", i ? "text-ink-2" : "font-medium")}><Rich>{c}</Rich></td>)}</tr>)}</tbody></table></div>{s && <p className="text-sm text-ink-2">Daya mekanik model saat ini <span className="num text-ink">{fmt(s.power, 1)} J/menit</span> pada mode {set.mode}.</p>}</div>;
}
function Equation({ set, pt, c, s }: { set: Setting; pt: Patient; c: number; s: Summary | null }) {
  const vt = s?.vt ?? 0, el = vt / c, q = s ? Math.max(0, s.pip - s.pplat) : 0, parts: [string, number, string][] = [["Elastik (V/C)", el, "var(--c1)"], ["Resistif (R × V̇)", q, "var(--c2)"], ["PEEP total", set.peep + (s?.autoPeep ?? 0), "var(--c3)"]], sum = parts.reduce((a, b) => a + b[1], 0) || 1;
  return <div className="space-y-4"><div className="rounded-2xl border border-line bg-bg/40 p-4"><p className="num text-lg font-semibold">Paw + Pmus = V/C + R × V̇ + PEEP</p><p className="mt-1 text-sm text-ink-2">Tekanan dari ventilator dan otot pasien harus mengalahkan beban elastik dan beban resistif, di atas tekanan dasar.</p></div>
    <figure><figcaption className="mb-2 text-sm">Komponen tekanan puncak, {fmt(s?.pip ?? 0)} cmH₂O</figcaption><div className="flex h-7 gap-0.5">{parts.map(([n, v, col]) => <div key={n} title={`${n}: ${fmt(v, 1)}`} className="min-w-1 rounded-[4px] transition-[flex-grow] duration-300" style={{ flexGrow: v / sum, flexBasis: 0, background: col }} />)}</div><ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-2">{parts.map(([n, v, col]) => <li key={n} className="flex items-center gap-2"><span className="size-2.5 rounded-sm" style={{ background: col }} />{n} <span className="num text-ink">{fmt(v, 1)}</span></li>)}</ul></figure>
    <p className="max-w-[75ch] text-sm text-ink-2">Konstanta waktu ekspirasi = R × C = <span className="num text-ink">{fmt((pt.r * pt.rexp * c) / 1000, 2)} detik</span>. Dibutuhkan sekitar tiga konstanta waktu untuk mengeluarkan 95% volume, yaitu {fmt((3 * pt.r * pt.rexp * c) / 1000, 1)} detik.</p></div>;
}
