"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowRight, Check, CircleCheck, CircleX, Ear, FlaskConical, RotateCcw, Stethoscope } from "lucide-react";
import { Rich } from "@/components/lesson/rich";
import { Button } from "@/components/ui/button";
import { Segmented, Select, Slider } from "@/components/ui/controls";
import { Badge, Notice, Panel } from "@/components/ui/misc";
import { QUIZ, SITES, SOUNDS, soundOf, type Sound } from "@/data/sounds";
import { useStore } from "@/lib/store";
import { HIDE_NC, cn } from "@/lib/utils";
import { Player } from "./player";
import { Torso } from "./torso";

const LIB = SOUNDS.filter((s) => !(HIDE_NC && s.nc));
export function Origin({ s }: { s: Sound }) {
  return s.synth
    ? <div className="flex items-start gap-2.5 rounded-xl border border-warn/40 bg-warn/8 px-3 py-2.5 text-[13px]"><FlaskConical className="mt-0.5 size-4 shrink-0 text-warn" /><p><strong className="block text-ink">Rekonstruksi akustik, bukan rekaman klinis</strong><span className="text-ink-2">{s.rec} Pakai untuk mengenal pola, bukan sebagai contoh pasien.</span></p></div>
    : <div className="flex items-start gap-2.5 rounded-xl border border-line px-3 py-2.5 text-[13px]"><Check className="mt-0.5 size-4 shrink-0 text-good" /><p><strong className="block text-ink">Rekaman klinis asli{s.nc ? " (lisensi nonkomersial)" : ""}</strong><span className="text-ink-2">{s.rec} Sumber: {s.source}.</span></p></div>;
}
function Detail({ s }: { s: Sound }) {
  const [alt, setAlt] = useState(false), complete = useStore((x) => x.complete), id = alt && s.alt ? s.alt.id : s.id;
  const rows: [string, string][] = [["Ciri akustik", s.acoustic], ["Fase napas", s.phase], ["Asal suara", s.origin], ["Pembeda penting", s.ddx]];
  return (
    <article className="space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-xl">{s.name}</h2><p className="text-sm italic text-ink-3">{s.en}</p></div>{s.alt && <Segmented size="sm" label="Contoh rekaman" value={alt ? "b" : "a"} onChange={(v) => setAlt(v === "b")} options={[{ value: "a", label: "Contoh utama" }, { value: "b", label: s.alt.label }]} />}</header>
      <p className="text-ink-2">{s.short}</p>
      <Player key={id} id={id} title={s.name} onHeard={() => complete(`suara:${s.id}`, `Mendengarkan ${s.name}`, `/suara-paru?i=${s.id}`)} />
      <Origin s={s} />
      <dl className="divide-y divide-line border-y border-line">{rows.map(([k, v]) => <div key={k} className="grid gap-1 py-3 sm:grid-cols-[130px_1fr] sm:gap-4"><dt className="text-sm font-semibold">{k}</dt><dd className="text-sm leading-relaxed text-ink-2"><Rich>{v}</Rich></dd></div>)}
        <div className="grid gap-1 py-3 sm:grid-cols-[130px_1fr] sm:gap-4"><dt className="text-sm font-semibold">Kondisi terkait</dt><dd className="flex flex-wrap gap-1.5">{s.conditions.map((c) => c.href ? <Link key={c.label} href={c.href} className="rounded-full border border-line-2 px-3 py-1 text-[13px] text-accent transition-colors hover:border-accent">{c.label}</Link> : <span key={c.label} className="rounded-full border border-line px-3 py-1 text-[13px] text-ink-2">{c.label}</span>)}</dd></div></dl>
      <p className="flex gap-2 text-sm text-ink-2"><Ear className="mt-0.5 size-4 shrink-0 text-accent" />{s.tip}</p>
    </article>
  );
}
function Compare() {
  const [a, setA] = useState("vesikular"), [b, setB] = useState("bronkial"), opt = LIB.map((s) => ({ value: s.id, label: s.name, group: s.group }));
  const pairs: [string, string, string][] = [["vesikular", "bronkial", "Vesikular dan bronkial"], ["wheeze", "ronki", "Mengi dan ronki"], ["krepitasi-halus", "krepitasi-kasar", "Basah halus dan kasar"], ["wheeze", "stridor", "Mengi dan stridor"], ["krepitasi-kasar", "gesekan-pleura", "Basah kasar dan gesekan pleura"]];
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">{pairs.map(([x, y, l]) => <Button key={l} size="sm" active={a === x && b === y} onClick={() => { setA(x); setB(y); }}>{l}</Button>)}</div>
      <div className="grid gap-5 2xl:grid-cols-2">{([[a, setA, "Suara pertama"], [b, setB, "Suara kedua"]] as const).map(([v, set, l]) => { const s = soundOf(v)!; return <div key={l} className="space-y-3"><Select label={l} value={v} onChange={set} options={opt} /><Player key={v} compact id={v} title={s.name} />{s.synth && <Badge tone="warn" icon={FlaskConical}>Rekonstruksi akustik</Badge>}</div>; })}</div>
      <div className="overflow-x-auto"><table className="w-full min-w-[420px] text-sm"><thead><tr className="border-b border-line-2 text-left"><th className="w-28 py-2 pr-3 text-xs font-medium text-ink-3">Aspek</th>{[a, b].map((v, i) => <th key={i} className="py-2 pr-3 font-semibold">{soundOf(v)!.name}</th>)}</tr></thead><tbody>{([["Akustik", "acoustic"], ["Fase", "phase"], ["Asal", "origin"]] as const).map(([l, k]) => <tr key={k} className="border-b border-line align-top last:border-0"><td className="py-2.5 pr-3 text-ink-3">{l}</td>{[a, b].map((v, i) => <td key={i} className="py-2.5 pr-3 text-ink-2"><Rich>{soundOf(v)![k]}</Rich></td>)}</tr>)}</tbody></table></div>
    </div>
  );
}
const shuffle = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const POOL = [...new Set(QUIZ.map((q) => q.answer))];
const deal = () => shuffle(QUIZ).slice(0, 6).map((q) => ({ ...q, opts: shuffle([q.answer, ...shuffle(POOL.filter((x) => x !== q.answer)).slice(0, 3)]) }));
function Practice({ onOpen }: { onOpen: (id: string) => void }) {
  const [qs, setQs] = useState<ReturnType<typeof deal> | null>(null), [i, setI] = useState(0), [pick, setPick] = useState<string | null>(null), [ok, setOk] = useState(0), add = useStore((s) => s.addPractice), past = useStore((s) => s.practice);
  const start = () => { setQs(deal()); setI(0); setPick(null); setOk(0); };
  if (!qs) return (
    <div className="space-y-4"><h2 className="text-xl">Latihan mengenali suara</h2><p className="max-w-[60ch] text-ink-2">Enam rekaman klinis asli diputar tanpa label. Tebak jenisnya, lalu baca alasannya. Suara rekonstruksi tidak dipakai di sini.</p><Button variant="primary" onClick={start}><Ear />Mulai latihan</Button>
      {!!past.length && <p className="text-sm text-ink-3">Latihan terakhir: {past[0].correct} benar dari {past[0].total}.</p>}</div>
  );
  if (i >= qs.length) return (
    <div className="space-y-4"><h2 className="text-xl">{ok} dari {qs.length} benar</h2><p className="max-w-[60ch] text-ink-2">Ini hasil satu putaran pendek, bukan ukuran penguasaan. Ulangi beberapa hari lagi agar pola suaranya menetap.</p><div className="flex gap-2"><Button variant="primary" onClick={start}><RotateCcw />Ulangi dengan urutan baru</Button><Button onClick={() => setQs(null)}>Selesai</Button></div></div>
  );
  const q = qs[i], s = soundOf(q.answer)!;
  const next = () => { if (i + 1 === qs.length) add({ correct: ok, total: qs.length }); setI(i + 1); setPick(null); };
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between"><h2 className="text-lg">Suara {i + 1} dari {qs.length}</h2><span className="text-sm text-ink-3">{ok} benar</span></div>
      <Player key={`${i}-${q.clip}`} id={q.clip} title={`soal ${i + 1}`} hideEvents={!pick} compact />
      <div className="grid gap-2 sm:grid-cols-2" role="group" aria-label="Pilihan jawaban">{q.opts.map((o) => { const right = pick && o === q.answer, wrong = pick === o && o !== q.answer; return <button key={o} type="button" disabled={!!pick} onClick={() => { setPick(o); if (o === q.answer) setOk(ok + 1); }} className={cn("flex min-h-12 items-center justify-between rounded-xl border px-4 py-2.5 text-left text-sm font-medium transition-colors", right ? "border-good bg-good/12" : wrong ? "border-bad bg-bad/10" : "border-line-2 bg-panel-2 enabled:hover:border-accent", pick && !right && !wrong && "opacity-50")}>{soundOf(o)!.name}{right && <CircleCheck className="size-4 text-good" />}{wrong && <CircleX className="size-4 text-bad" />}</button>; })}</div>
      <div aria-live="polite">{pick && <div className="space-y-3 rounded-xl border border-line bg-bg/40 p-4 text-sm"><p className="font-semibold">{pick === q.answer ? "Benar." : `Jawabannya ${s.name.toLowerCase()}.`}</p><p className="text-ink-2"><Rich>{`${s.acoustic} ${s.phase}`}</Rich></p><p className="text-ink-2"><Rich>{s.ddx}</Rich></p><div className="flex flex-wrap gap-2"><Button variant="primary" size="sm" onClick={next}>{i + 1 === qs.length ? "Lihat hasil" : "Suara berikutnya"}<ArrowRight /></Button><Button size="sm" onClick={() => onOpen(s.id)}>Buka penjelasan lengkap</Button></div></div>}</div>
    </div>
  );
}
export function SoundLab() {
  const sp = useSearchParams(), router = useRouter(), cur = soundOf(sp.get("i") ?? "") ?? LIB[0];
  const [mode, setMode] = useState("pustaka"), [site, setSite] = useState<string | null>(null), [view, setView] = useState(cur.sites[0] ? (SITES.find((s) => s.id === cur.sites[0])!.view === "belakang" ? "belakang" : "depan") : "depan"), [skin, setSkin] = useState(0.34);
  const open = (id: string) => { setMode("pustaka"); router.replace(`/suara-paru?i=${id}`, { scroll: false }); };
  const S = SITES.find((s) => s.id === site), here = useMemo(() => (site ? LIB.filter((s) => s.sites.includes(site)) : []), [site]);
  const pickSite = (id: string) => { setSite(id); const q = SITES.find((s) => s.id === id)!; if (!LIB.find((s) => s.id === cur.id)?.sites.includes(id)) open(LIB.some((s) => s.id === q.normal) ? q.normal : "vesikular"); };
  return (
    <div className="grid gap-4 px-3 pb-12 sm:px-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="space-y-4 xl:sticky xl:top-20 xl:self-start">
        <div className="relative h-[min(62dvh,620px)] min-h-[400px] overflow-hidden rounded-panel border border-line">
          <Torso site={site} hot={mode === "pustaka" ? cur.sites : []} onSite={pickSite} view={view} skin={skin} />
          <div className="glass absolute left-3 top-3 rounded-2xl p-1"><Segmented size="sm" label="Sisi dada" value={view} onChange={setView} options={[{ value: "depan", label: "Depan" }, { value: "belakang", label: "Belakang" }, { value: "kanan", label: "Kanan" }, { value: "kiri", label: "Kiri" }]} /></div>
          <div className="glass absolute bottom-3 left-3 right-3 rounded-2xl px-4 py-2.5 sm:right-auto sm:w-64"><Slider label="Ketebalan kulit" value={skin * 100} min={0} max={100} step={1} unit="%" onChange={(v) => setSkin(v / 100)} /></div>
        </div>
        <Panel className="p-4">
          {S ? <><div className="flex items-start gap-3"><Stethoscope className="mt-0.5 size-5 shrink-0 text-accent" /><div><h2 className="text-base">{S.name}</h2><p className="mt-1 text-sm text-ink-2">Di bawahnya: {S.under}. Normal: suara {soundOf(S.normal)?.name.toLowerCase()}.</p><p className="mt-1 text-sm text-ink-2">{S.note}</p></div></div><p className="mb-2 mt-4 text-xs text-ink-3">Suara yang dapat ditemukan di titik ini</p><div className="flex flex-wrap gap-2">{here.map((s) => <Button key={s.id} size="sm" active={s.id === cur.id && mode === "pustaka"} onClick={() => open(s.id)}>{s.name}</Button>)}</div></>
            : <p className="flex items-start gap-3 text-sm text-ink-2"><Stethoscope className="mt-0.5 size-5 shrink-0 text-accent" /><span>Pilih titik pada dada untuk melihat struktur di bawahnya. Titik jingga adalah lokasi khas suara yang sedang dibuka.</span></p>}
        </Panel>
        <p className="text-xs text-ink-3">Permukaan tubuh, iga, dan paru: BodyParts3D © DBCLS, CC BY-SA 2.1 Jepang.</p>
      </div>
      <div className="min-w-0 space-y-4">
        <Segmented label="Mode" value={mode} onChange={setMode} options={[{ value: "pustaka", label: "Pustaka suara" }, { value: "banding", label: "Bandingkan" }, { value: "latihan", label: "Latihan" }]} />
        {mode === "pustaka" && <nav aria-label="Daftar suara" className="space-y-2">{(["Suara napas dasar", "Suara tambahan"] as const).map((g) => <div key={g} className="flex flex-wrap items-center gap-1.5"><span className="w-full text-xs text-ink-3 sm:w-32">{g}</span>{LIB.filter((s) => s.group === g).map((s) => <button key={s.id} type="button" aria-current={s.id === cur.id} onClick={() => open(s.id)} className={cn("inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition-colors", s.id === cur.id ? "border-accent bg-accent/15 text-ink" : "border-line-2 text-ink-2 hover:text-ink")}>{s.name}{s.synth && <FlaskConical aria-label="rekonstruksi" className="size-3 text-warn" />}</button>)}</div>)}</nav>}
        <Panel className="p-4 sm:p-6">{mode === "pustaka" ? <Detail key={cur.id} s={cur} /> : mode === "banding" ? <Compare /> : <Practice onOpen={open} />}</Panel>
        <Notice>Rekaman dipakai untuk belajar mengenali pola. Lebar pita rekaman terbatas (4–8 kHz), sehingga suara di telinga dapat berbeda dari stetoskop akustik.</Notice>
      </div>
    </div>
  );
}
