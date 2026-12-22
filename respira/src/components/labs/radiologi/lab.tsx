"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { ArrowUpRight, Check, Columns2, Eye, ExternalLink, Info } from "lucide-react";
import { Rich } from "@/components/lesson/rich";
import { RefList } from "@/components/lesson/lesson";
import { Button } from "@/components/ui/button";
import { Segmented, Select } from "@/components/ui/controls";
import { Notice, Panel } from "@/components/ui/misc";
import { Dialog } from "@/components/ui/overlay";
import { FIT, Viewer, type VView } from "@/components/viewer/viewer";
import { ABCDE, CASES_R, CT, XRAY, isNC, type RCase, type RImg } from "@/data/cases";
import { useStore } from "@/lib/store";
import { HIDE_NC, asset, cn } from "@/lib/utils";
import { CtViewer } from "./ct";

const LIST = CASES_R.map((c) => ({ ...c, imgs: c.imgs.filter((i) => !(HIDE_NC && isNC(i.id))) })).filter((c) => c.imgs.length), HID = CASES_R.length - LIST.length;
const GROUPS = [...new Set(LIST.map((c) => c.group))];
const who = (i: RImg) => { if (i.ct) return `NLST ${CT[i.id].pid}`; const m = XRAY[i.id]; return [m.sex === "F" ? "Perempuan" : m.sex === "M" ? "Laki-laki" : "", m.age ? `${m.age} tahun` : ""].filter(Boolean).join(", "); };
export function Credit({ i }: { i: RImg }) {
  const u = i.ct ? "https://doi.org/10.7937/TCIA.HMQ8-J677" : XRAY[i.id].url, l = i.ct ? "National Lung Screening Trial (NCI), CC BY 4.0" : `${u.includes("radiopaedia") ? "Radiopaedia" : u.includes("eurorad") ? "Eurorad" : u.includes("cureus") ? "Cureus" : u.includes("wikipedia") ? "Wikipedia" : "COVID-19 Image Repository"}, ${XRAY[i.id].license}`;
  return <a href={u} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-ink-3 hover:text-accent">Citra asli: {l}<ExternalLink className="size-3" /></a>;
}
function Picture({ img, active, onActive, view, onView, className, sync, onSync }: { img: RImg; active: number | null; onActive: (i: number | null) => void; view?: VView; onView?: (v: VView) => void; className?: string; sync?: number; onSync?: (n: number) => void }) {
  if (img.ct) return <CtViewer key={img.id} img={img} active={active} onActive={onActive} view={view} onView={onView} className={className} sync={sync} onSync={onSync} />;
  const m = XRAY[img.id];
  // eslint-disable-next-line @next/next/no-img-element
  return <Viewer id={img.id} w={m.w} h={m.h} alt={`Foto toraks ${img.label}`} labels={img.labels} active={active} onActive={onActive} view={view} onView={onView} className={className} corner={<><p>{m.view === "L" ? "Lateral" : m.view.replace("Supine", "terlentang")}</p><p>{who(img)}</p></>}><img src={asset(`/radiology/${img.id}.webp`)} alt="" draggable={false} decoding="async" /></Viewer>;
}
export function RadiologyLab() {
  const sp = useSearchParams(), router = useRouter(), c = LIST.find((x) => x.id === sp.get("k")) ?? LIST[0], img = c.imgs.find((i) => i.id === sp.get("g")) ?? c.imgs[0];
  const go = (k: string, g?: string) => router.replace(`/radiologi?k=${k}${g ? `&g=${g}` : ""}`, { scroll: false });
  return <Case key={`${c.id}`} c={c} img={img} go={go} />;
}
function Case({ c, img, go }: { c: RCase; img: RImg; go: (k: string, g?: string) => void }) {
  const [active, setActive] = useState<number | null>(null), [cmp, setCmp] = useState(false), [other, setOtherId] = useState("normal|normal-pa"), [act2, setAct2] = useState<number | null>(null), [tab, setTab] = useState("baca"), [link, setLink] = useState(true), [v, setV] = useState<VView>(FIT), [sl, setSl] = useState<number | undefined>(undefined), [seen, setSeen] = useState<Record<string, boolean>>({});
  const complete = useStore((s) => s.complete), done = useStore((s) => !!s.done[`radiologi:${c.id}`]);
  const setOther = (o: string) => { setOtherId(o); setAct2(null); };
  const all = LIST.flatMap((x) => x.imgs.map((i) => ({ value: `${x.id}|${i.id}`, label: `${x.title}: ${i.label}`, group: x.group }))), O = LIST.find((x) => x.id === other.split("|")[0])?.imgs.find((i) => i.id === other.split("|")[1]) ?? LIST[0].imgs[0], both = !!O.ct && !!img.ct;
  const reveal = (k: string) => { const n = { ...seen, [k]: true }; setSeen(n); if (ABCDE.every((a) => n[a.k])) complete(`radiologi:${c.id}`, `Membaca kasus ${c.title}`, `/radiologi?k=${c.id}`); };
  const shared = cmp && link ? { view: v, onView: setV } : {};
  const open = (k: string, g?: string) => { setActive(null); setV(FIT); setSl(undefined); go(k, g); };
  const startCmp = () => { if (!cmp) { const p = c.id === "ards" && c.imgs.length > 2 ? (img.id === "ards-sesudah" ? "ards|ards-sebelum" : "ards|ards-sesudah") : img.ct ? (img.id === "ct-normal" ? "emfisema|ct-emfisema" : "normal|ct-normal") : c.id === "normal" ? "pneumonia|pneumonia-rul-pa" : "normal|normal-pa"; setOther(all.some((a) => a.value === p) ? p : all[0].value); } setCmp(!cmp); setV(FIT); };
  return (
    <div className="grid gap-4 px-3 pb-12 sm:px-5 xl:grid-cols-[236px_minmax(0,1fr)_372px]">
      <nav aria-label="Daftar kasus" className="xl:sticky xl:top-20 xl:max-h-[calc(100dvh-6rem)] xl:self-start xl:overflow-y-auto thin-scroll">
        <Select className="xl:hidden" label="Pilih kasus" value={c.id} onChange={(k) => open(k)} options={LIST.map((x) => ({ value: x.id, label: x.title, group: x.group }))} />
        <div className="hidden space-y-4 xl:block">{GROUPS.map((g) => <div key={g}><p className="mb-1 px-2 text-xs text-ink-3">{g}</p>{LIST.filter((x) => x.group === g).map((x) => <CaseBtn key={x.id} x={x} on={x.id === c.id} onClick={() => open(x.id)} />)}</div>)}{!!HID && <p className="px-2 text-xs text-ink-3">{HID} kasus berlisensi nonkomersial disembunyikan pada pemasangan ini.</p>}</div>
      </nav>
      <div className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center gap-2"><h2 className="mr-auto text-xl">{c.title}</h2><Button size="sm" active={cmp} aria-pressed={cmp} onClick={startCmp}><Columns2 />Bandingkan</Button></div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Pilih gambar">{c.imgs.map((i) => <button key={i.id} type="button" aria-pressed={i.id === img.id} onClick={() => open(c.id, i.id)} className={cn("flex items-center gap-2 rounded-xl border p-1 pr-3 text-left text-[13px] font-medium transition-colors", i.id === img.id ? "border-accent bg-accent/12" : "border-line-2 text-ink-2 hover:text-ink")}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="" loading="lazy" src={asset(i.ct ? `/radiology/${i.id}/a${String(i.start ?? 20).padStart(2, "0")}.webp` : `/radiology/${i.id}.webp`)} className="size-9 rounded-lg bg-black object-cover" />{i.label}</button>)}</div>
        <div className={cn("grid gap-3", cmp && "md:grid-cols-2")}>
          <div className="min-w-0 space-y-1.5"><Picture key={img.id} img={img} active={active} onActive={setActive} className={cmp ? "h-[min(62dvh,600px)] min-h-[380px]" : "h-[min(66dvh,740px)] min-h-[420px]"} {...shared} sync={cmp && link && both ? sl : undefined} onSync={setSl} /><Credit i={img} /></div>
          {cmp && <div className="min-w-0 space-y-1.5"><Picture key={other} img={O} active={act2} onActive={setAct2} className="h-[min(62dvh,600px)] min-h-[380px]" {...shared} sync={link && both ? sl : undefined} onSync={setSl} /><Credit i={O} />{act2 !== null && O.labels[act2] && <p aria-live="polite" className="text-sm text-ink-2"><span className="font-medium text-ink">{O.labels[act2].t}.</span> {O.labels[act2].d && <Rich>{O.labels[act2].d!}</Rich>}</p>}</div>}
        </div>
        {cmp && <Panel className="flex flex-wrap items-end gap-3 p-3"><Select className="min-w-56 flex-1" label="Gambar pembanding" value={other} onChange={setOther} options={all} /><Button size="sm" active={link} aria-pressed={link} onClick={() => setLink(!link)}>{link ? "Gerak disatukan" : "Gerak terpisah"}</Button></Panel>}
        <p className="flex gap-2 text-sm text-ink-2"><Info className="mt-0.5 size-4 shrink-0 text-accent" /><span><Rich>{img.note}</Rich></span></p>
        <Notice>Bahan belajar, bukan perangkat diagnostik. Citra sudah diperkecil dan dikompresi. Penanda angka ditempatkan Respi Jidni berdasarkan keterangan sumber, dan jarak pada foto polos hanya relatif karena tidak ada kalibrasi.</Notice>
      </div>
      <aside className="min-w-0 space-y-4">
        <Segmented wrap size="sm" label="Bagian kasus" value={tab} onChange={setTab} options={[{ value: "baca", label: "Baca ABCDE" }, { value: "temuan", label: "Temuan" }, { value: "bahas", label: "Pembahasan" }]} />
        {tab === "baca" && <><p className="text-sm text-ink-2">Amati gambar per huruf dulu. Buka jawabannya setelah Anda punya dugaan.</p><ol className="space-y-2">{ABCDE.map((a, i) => <li key={a.k}><Panel className="p-4"><div className="flex items-baseline gap-3"><span className="font-display text-2xl font-semibold text-accent">{a.k}</span><div><h2 className="text-[15px]">{a.id}</h2><p className="text-xs italic text-ink-3">{a.en}</p></div>{seen[a.k] && <Check className="ml-auto size-4 text-good" />}</div><ul className="mt-2 space-y-0.5 text-[13px] text-ink-3">{a.look.map((l) => <li key={l}>{l}</li>)}</ul>{seen[a.k] ? <p className="rise mt-3 border-t border-line pt-3 text-sm text-ink-2"><Rich>{c.abcde[i]}</Rich></p> : <Button size="sm" className="mt-3" onClick={() => reveal(a.k)}><Eye />Buka interpretasi</Button>}</Panel></li>)}</ol>{done && <p className="flex items-center gap-2 text-sm text-good"><Check className="size-4" />Kasus ini sudah dibaca lengkap.</p>}</>}
        {tab === "temuan" && <Panel className="space-y-4 p-4">
          {img.labels.length ? <ol className="space-y-1">{img.labels.map((l, i) => { const nth = img.ct ? img.labels.filter((q, k) => q.s === l.s && k <= i).length : i + 1; return <li key={i}><button type="button" aria-pressed={active === i} onClick={() => setActive(active === i ? null : i)} className={cn("flex w-full items-start gap-3 rounded-xl px-2.5 py-2 text-left text-sm transition-colors", active === i ? "bg-accent/15 text-ink" : "text-ink-2 hover:bg-panel-2")}><span className="num grid size-6 shrink-0 place-items-center rounded-full border border-line-2 text-[11px] font-semibold">{nth}</span><span>{l.t}{img.ct && <span className="ml-1 text-xs text-ink-3">irisan {l.s! + 1}</span>}</span></button></li>; })}</ol> : <p className="text-sm text-ink-2">Tidak ada penanda pada gambar ini. Coba tandai sendiri dengan alat panah atau lingkaran.</p>}
          <div className="border-t border-line pt-3"><h2 className="text-sm">Laporan sumber</h2><p className="mt-1 text-sm text-ink-2">{c.reported}</p></div>
          <div className="border-t border-line pt-3"><h2 className="text-sm">Kelainan penting</h2><ul className="mt-1.5 space-y-1.5 text-sm text-ink-2">{c.key.map((k) => <li key={k} className="flex gap-2"><span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" /><span><Rich>{k}</Rich></span></li>)}</ul></div>
        </Panel>}
        {tab === "bahas" && <Panel className="space-y-4 p-4 text-sm">
          <div><h2 className="text-sm">Penjelasan anatomi</h2><p className="mt-1 text-ink-2"><Rich>{c.anat}</Rich></p></div>
          <div className="border-t border-line pt-3"><h2 className="text-sm">Patologi</h2><p className="mt-1 text-ink-2"><Rich>{c.path}</Rich></p></div>
          <div className="border-t border-line pt-3"><h2 className="text-sm">Diagnosis banding</h2><dl className="mt-1.5 space-y-2">{c.ddx.map(([a, b]) => <div key={a}><dt className="font-medium"><Rich>{a}</Rich></dt><dd className="text-ink-2"><Rich>{b}</Rich></dd></div>)}</dl></div>
          <div className="border-t border-line pt-3"><h2 className="text-sm">Poin belajar</h2><ul className="mt-1.5 space-y-1.5 text-ink-2">{c.points.map((k) => <li key={k} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-accent" /><span><Rich>{k}</Rich></span></li>)}</ul></div>
          {c.href && <Link href={c.href} className="inline-flex items-center gap-1 text-accent hover:underline">Buka halaman penyakit<ArrowUpRight className="size-3.5" /></Link>}
          <Dialog title="Rujukan kasus" trigger={<Button size="sm">Lihat rujukan</Button>}><RefList ids={c.refs} /></Dialog>
        </Panel>}
      </aside>
    </div>
  );
}
function CaseBtn({ x, on, onClick }: { x: RCase; on: boolean; onClick: () => void }) {
  const done = useStore((s) => !!s.done[`radiologi:${x.id}`]);
  return <button type="button" aria-current={on} onClick={onClick} className={cn("flex min-h-9 w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm transition-colors", on ? "bg-accent/15 font-medium text-ink" : "text-ink-2 hover:bg-panel hover:text-ink")}>{x.title}{done && <Check aria-label="selesai" className="ml-auto size-3.5 text-good" />}</button>;
}
