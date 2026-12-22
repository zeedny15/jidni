"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { ArrowUpRight, Check, Columns2, ExternalLink, Info } from "lucide-react";
import { RefList } from "@/components/lesson/lesson";
import { Rich } from "@/components/lesson/rich";
import { Button } from "@/components/ui/button";
import { Segmented, Select } from "@/components/ui/controls";
import { Badge, Panel } from "@/components/ui/misc";
import { Dialog } from "@/components/ui/overlay";
import { FIT, Viewer, type VView } from "@/components/viewer/viewer";
import { HH, HMETA, HW, SLIDES, type Slide } from "@/data/histo";
import { useStore } from "@/lib/store";
import { asset, cn, fmt } from "@/lib/utils";

const GROUPS = [...new Set(SLIDES.map((s) => s.group))], of = (id: string | null) => SLIDES.find((s) => s.id === id) ?? SLIDES[1];
const thumb = (s: Slide) => asset(`/histology/${s.art ? s.id : `${s.id}-ov`}.webp`);
export function SlideCredit({ s }: { s: Slide }) {
  if (s.art) return <p className="text-xs text-ink-3">Ilustrasi RESPIRA, bukan spesimen nyata.</p>;
  if (s.foto) return <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-ink-3"><a href={s.foto.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-accent">Foto {s.foto.by}, H&E, Wikimedia Commons<ExternalLink className="size-3" /></a><a href={s.foto.licUrl} target="_blank" rel="noreferrer" className="hover:text-accent">{s.foto.lic}, diperkecil</a></p>;
  const m = HMETA[s.id], tcga = m.slide.startsWith("TCGA");
  return <a href={tcga ? "https://portal.gdc.cancer.gov/" : "https://doi.org/10.5281/zenodo.11099099"} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-ink-3 hover:text-accent">Preparat {m.slide}, H&E, {tcga ? "TCGA, CC BY 3.0" : "GTEx melalui NCI Imaging Data Commons, CC BY 4.0"}<ExternalLink className="size-3" /></a>;
}
function Micro({ s, active, onActive, view, onView, className }: { s: Slide; active: number | null; onActive?: (i: number | null) => void; view?: VView; onView?: (v: VView) => void; className?: string }) {
  const m = HMETA[s.id];
  return <div className="space-y-1.5"><div className="relative"><Viewer id={s.id} w={s.foto?.w ?? HW} h={s.foto?.h ?? HH} alt={`${s.art ? "Ilustrasi" : "Mikrofotograf"} ${s.title}`} labels={s.labels} active={active} onActive={onActive} view={view} onView={onView} unit={m && { per: m.umPerPx, name: "µm" }} max={8} className={className} corner={s.art ? undefined : <p>H&E</p>}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={asset(`/histology/${s.id}.webp`)} alt="" draggable={false} decoding="async" /></Viewer>{s.art && <span className="pointer-events-none absolute left-3 top-3 rounded-lg bg-[#07111f]/90 px-2.5 py-1 text-xs font-semibold text-[#ffd166]">Ilustrasi, bukan spesimen</span>}</div><SlideCredit s={s} /></div>;
}
export function HistoLab() {
  const sp = useSearchParams(), router = useRouter(), s = of(sp.get("i"));
  return <Atlas key={s.id} s={s} go={(id) => router.replace(`/histopatologi?i=${id}`, { scroll: false })} />;
}
function Atlas({ s, go }: { s: Slide; go: (id: string) => void }) {
  const [active, setActive] = useState<number | null>(null), [cmp, setCmp] = useState(false), [other, setOther] = useState(s.pair ?? "emfisema"), [tab, setTab] = useState("struktur"), [seen, setSeen] = useState<number[]>([]);
  const complete = useStore((q) => q.complete), done = useStore((q) => !!q.done[`histo:${s.id}`]), m = HMETA[s.id], O = of(other);
  const pick = (i: number | null) => { setActive(i); if (i !== null && !seen.includes(i)) { const n = [...seen, i]; setSeen(n); if (n.length === s.labels.length) complete(`histo:${s.id}`, `Mengenali struktur ${s.title}`, `/histopatologi?i=${s.id}`); } };
  const facts: [string, string][] = [["Diagnosis histologis", s.dx], ["Identifikasi jaringan", s.tissue], ["Morfologi mikroskopik", s.morph], ["Perubahan sel", s.cells], [s.group === "Jaringan normal" ? "Hubungan struktur dan fungsi" : "Patofisiologi", s.patho], ["Relevansi klinis", s.clinic]];
  return (
    <div className="grid gap-4 px-3 pb-12 sm:px-5 xl:grid-cols-[212px_minmax(0,1fr)_360px]">
      <nav aria-label="Daftar preparat" className="xl:sticky xl:top-20 xl:max-h-[calc(100dvh-6rem)] xl:self-start xl:overflow-y-auto thin-scroll">
        <Select className="xl:hidden" label="Pilih preparat" value={s.id} onChange={go} options={SLIDES.map((q) => ({ value: q.id, label: q.title + (q.art ? " (ilustrasi)" : ""), group: q.group }))} />
        <div className="hidden space-y-4 xl:block">{GROUPS.map((g) => <div key={g}><p className="mb-1 px-2 text-xs text-ink-3">{g}</p>{SLIDES.filter((q) => q.group === g).map((q) => <Item key={q.id} s={q} on={q.id === s.id} onClick={() => go(q.id)} />)}</div>)}</div>
      </nav>
      <div className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center gap-2"><h2 className="text-xl">{s.title}</h2><Badge className="mr-auto">{s.group}</Badge><Button size="sm" active={cmp} aria-pressed={cmp} onClick={() => setCmp(!cmp)}><Columns2 />{s.pair ? "Bandingkan dengan normal" : "Bandingkan"}</Button></div>
        <div className={cn("grid gap-3", cmp && "md:grid-cols-2")}><Micro s={s} active={active} onActive={pick} className={cmp ? "h-[min(60dvh,560px)] min-h-[380px]" : "h-[min(68dvh,740px)] min-h-[420px]"} />{cmp && <CompareSide key={other} s={O} />}</div>
        {cmp && <Panel className="space-y-3 p-3"><Select label="Preparat pembanding" value={other} onChange={setOther} options={SLIDES.filter((q) => q.id !== s.id).map((q) => ({ value: q.id, label: q.title + (q.art ? " (ilustrasi)" : ""), group: q.group }))} /><div className="grid gap-3 text-sm sm:grid-cols-2">{[s, O].map((q) => <div key={q.id}><p className="font-medium">{q.title}</p><ul className="mt-1 space-y-1 text-ink-2">{q.feat.map((f) => <li key={f} className="flex gap-2"><span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" />{f}</li>)}</ul></div>)}</div>{m && HMETA[O.id] && <p className="text-xs text-ink-3">Lebar bidang {fmt(m.um)} µm dan {fmt(HMETA[O.id].um)} µm. Bandingkan ukuran memakai batang skala, bukan ukuran di layar.</p>}</Panel>}
        <p className="flex gap-2 text-sm text-ink-2"><Info className="mt-0.5 size-4 shrink-0 text-accent" /><span>{s.art || s.foto ? "" : "Catatan patolog pada sumber: "}{s.note}</span></p>
      </div>
      <aside className="min-w-0 space-y-4">
        <Segmented wrap size="sm" label="Bagian penjelasan" value={tab} onChange={setTab} options={[{ value: "struktur", label: "Struktur" }, { value: "uraian", label: "Uraian" }, { value: "banding", label: "Banding" }]} />
        {tab === "struktur" && <Panel className="p-4"><p className="text-sm text-ink-2">Pilih nomor untuk memperbesar struktur.</p><ol className="mt-2 space-y-1">{s.labels.map((l, i) => <li key={i}><button type="button" aria-pressed={active === i} onClick={() => pick(active === i ? null : i)} className={cn("flex w-full items-start gap-3 rounded-xl px-2.5 py-2 text-left text-sm transition-colors", active === i ? "bg-accent/15 text-ink" : "text-ink-2 hover:bg-panel-2")}><span className={cn("num grid size-6 shrink-0 place-items-center rounded-full border text-[11px] font-semibold", seen.includes(i) || done ? "border-accent text-accent" : "border-line-2")}>{i + 1}</span><span className="pt-0.5">{l.t}</span></button></li>)}</ol>{done && <p className="mt-3 flex items-center gap-2 text-sm text-good"><Check className="size-4" />Semua struktur sudah dikenali.</p>}
          {m && <figure className="mt-4 border-t border-line pt-4"><div className="relative w-full overflow-hidden rounded-xl bg-[#f4f2f5]" style={{ aspectRatio: `${m.ov[0]}/${m.ov[1]}` }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={thumb(s)} alt={`Seluruh preparat ${m.slide}`} className="h-full w-full" /><span aria-hidden className="absolute rounded-[3px] border-2 border-[#d4204a]" style={{ left: `${m.roi[0] * 100}%`, top: `${m.roi[1] * 100}%`, width: `${m.roi[2] * 100}%`, height: `${m.roi[3] * 100}%`, minWidth: 10, minHeight: 10 }} /></div><figcaption className="mt-1.5 text-xs text-ink-3">Letak bidang yang diperbesar pada seluruh kaca preparat.</figcaption></figure>}</Panel>}
        {tab === "uraian" && <Panel className="space-y-3 p-4 text-sm">{facts.map(([a, t], i) => <div key={a} className={i ? "border-t border-line pt-3" : ""}><h2 className="text-sm">{a}</h2><p className="mt-1 text-ink-2"><Rich>{t}</Rich></p></div>)}</Panel>}
        {tab === "banding" && <Panel className="space-y-4 p-4 text-sm"><div><h2 className="text-sm">Ciri pembeda</h2><ul className="mt-1.5 space-y-1.5 text-ink-2">{s.feat.map((f) => <li key={f} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-accent" />{f}</li>)}</ul></div><div className="border-t border-line pt-3"><h2 className="text-sm">Diagnosis banding</h2><dl className="mt-1.5 space-y-2">{s.ddx.map(([a, t]) => <div key={a}><dt className="font-medium"><Rich>{a}</Rich></dt><dd className="text-ink-2">{t}</dd></div>)}</dl></div></Panel>}
        <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">{s.href && <Link href={s.href} className="inline-flex items-center gap-1 text-accent hover:underline">Halaman penyakit<ArrowUpRight className="size-3.5" /></Link>}{s.sit && <Link href={`/anatomi?s=${s.sit}`} className="inline-flex items-center gap-1 text-accent hover:underline">Lihat di model 3D<ArrowUpRight className="size-3.5" /></Link>}<Dialog title="Rujukan preparat" trigger={<button type="button" className="text-ink-2 underline-offset-4 hover:text-ink hover:underline">Rujukan</button>}><RefList ids={s.refs} /></Dialog></div>
      </aside>
    </div>
  );
}
function CompareSide({ s }: { s: Slide }) {
  const [a, setA] = useState<number | null>(null), [v, setV] = useState(FIT);
  return <Micro s={s} active={a} onActive={setA} view={v} onView={setV} className="h-[min(60dvh,560px)] min-h-[380px]" />;
}
function Item({ s, on, onClick }: { s: Slide; on: boolean; onClick: () => void }) {
  const done = useStore((q) => !!q.done[`histo:${s.id}`]);
  // eslint-disable-next-line @next/next/no-img-element
  return <button type="button" aria-current={on} onClick={onClick} className={cn("flex w-full items-center gap-2.5 rounded-xl p-1.5 text-left text-[13px] leading-snug transition-colors", on ? "bg-accent/15 font-medium text-ink" : "text-ink-2 hover:bg-panel hover:text-ink")}><img alt="" loading="lazy" src={asset(`/histology/${s.id}${s.art ? "" : "-ov"}.webp`)} className="size-10 shrink-0 rounded-lg bg-[#f4f2f5] object-cover" /><span className="min-w-0">{s.title}{s.art && <span className="block text-[11px] font-normal text-ink-3">ilustrasi</span>}</span>{done && <Check aria-label="selesai" className="ml-auto size-3.5 shrink-0 text-good" />}</button>;
}
