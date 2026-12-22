"use client";
import Link from "next/link";
import { useDeferredValue, useState } from "react";
import { Check, ChevronRight, Clock, Search } from "lucide-react";
import { Segmented } from "@/components/ui/controls";
import { Tip } from "@/components/ui/overlay";
import { EmptyState } from "@/components/ui/misc";
import { DISEASES, STAGES } from "@/data/diseases";
import { LESSONS } from "@/data/lessons";
import { navOf } from "@/data/nav";
import { useHydrated, useStore } from "@/lib/store";

const GROUPS = ["Semua", ...new Set(DISEASES.map((d) => d.group))];
export function Library() {
  const [q, setQ] = useState(""), [g, setG] = useState("Semua"), dq = useDeferredValue(q.trim().toLowerCase()), hyd = useHydrated(), done = useStore((s) => s.done);
  const list = DISEASES.filter((d) => (g === "Semua" || d.group === g) && (!dq || `${d.name} ${d.en} ${d.sum} ${d.ddx.flat().join(" ")} ${JSON.stringify(d.s)}`.toLowerCase().includes(dq)));
  return (
    <div className="mx-auto max-w-[1180px] px-4 pb-16 pt-8 sm:px-6">
      <h1 className="text-4xl">Pustaka belajar</h1>
      <p className="mt-3 max-w-[62ch] text-ink-2">Setiap penyakit dibaca dalam urutan yang sama, dari anatomi sampai prinsip terapi. Tiap tahap terhubung ke laboratorium yang memperlihatkannya.</p>
      <ol className="mt-6 flex flex-wrap items-center gap-y-2 text-[13px] text-ink-2">{STAGES.map(([id, t], i) => <li key={id} className="flex items-center"><span className="num mr-1.5 text-accent">{i + 1}</span>{t}{i < STAGES.length - 1 && <ChevronRight aria-hidden className="mx-1.5 size-3.5 text-ink-3" />}</li>)}</ol>
      <section aria-labelledby="h-dz" className="mt-10">
        <div className="flex flex-wrap items-center gap-3"><h2 id="h-dz" className="mr-auto text-2xl">Penyakit</h2>
          <label className="flex h-10 w-full items-center gap-2 rounded-xl border border-line bg-panel px-3 focus-within:border-accent/60 sm:w-64"><Search className="size-4 text-ink-3" /><input value={q} onChange={(e) => setQ(e.target.value)} type="search" aria-label="Saring penyakit" placeholder="Gejala, tanda, atau obat" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-ink-3" /></label></div>
        <Segmented wrap size="sm" className="mt-3" label="Kelompok penyakit" value={g} onChange={setG} options={GROUPS.map((x) => ({ value: x, label: x }))} />
        <p aria-live="polite" className="sr-only">{list.length} penyakit ditampilkan</p>
        {list.length ? <ul className="mt-4 divide-y divide-line border-y border-line">{list.map((d) => <li key={d.id} className="grid gap-x-8 gap-y-3 py-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
          <Link href={`/pustaka/${d.id}`} className="group min-w-0"><span className="flex flex-wrap items-baseline gap-x-2"><span className="font-display text-lg font-bold group-hover:text-accent">{d.name}</span><span className="text-sm italic text-ink-3">{d.en}</span>{hyd && done[`pustaka:${d.id}`] && <Check aria-label="sudah dibaca" className="size-4 self-center text-good" />}</span><span className="mt-1 block max-w-[62ch] text-sm text-ink-2">{d.sum}</span></Link>
          <ol className="flex gap-1" aria-label={`Tahap ${d.name}`}>{STAGES.map(([id, t], i) => <li key={id}><Tip text={t}><Link href={`/pustaka/${d.id}#${id}`} aria-label={`${d.name}, ${t}`} className="num grid size-8 place-items-center rounded-lg border border-line text-xs text-ink-2 transition-colors hover:border-accent hover:bg-wash hover:text-accent">{i + 1}</Link></Tip></li>)}</ol></li>)}</ul>
          : <div className="mt-5"><EmptyState title="Tidak ada penyakit yang cocok" text="Coba kata lain, misalnya sesak, apeks, atau steroid." /></div>}
      </section>
      <section aria-labelledby="h-mt" className="mt-14"><h2 id="h-mt" className="text-2xl">Materi modul</h2><p className="mt-2 max-w-[62ch] text-sm text-ink-2">Delapan bacaan dasar, lengkap dengan tujuan, tabel, rumus, dan rujukan.</p>
        <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{LESSONS.map((l) => { const N = navOf(l.module); return <li key={l.id}><Link href={`/${l.module}?tab=materi&m=${l.id}`} className="group flex h-full flex-col rounded-panel border border-line bg-panel p-4 transition-colors hover:border-accent/50"><N.icon className="size-5 text-accent" /><span className="mt-3 font-display font-semibold leading-snug">{l.title}</span><span className="mt-auto flex items-center gap-1.5 pt-3 text-xs text-ink-3"><Clock className="size-3.5" />{l.minutes} menit{hyd && done[`materi:${l.id}`] && <Check aria-label="sudah dibaca" className="ml-auto size-4 text-good" />}</span></Link></li>; })}</ul>
      </section>
    </div>
  );
}
