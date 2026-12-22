"use client";
import Link from "next/link";
import { ArrowRight, Check, Circle, Table2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState, Panel, Skeleton } from "@/components/ui/misc";
import { Tip } from "@/components/ui/overlay";
import { ACTIVITIES, countOf, MODULES, suggest } from "@/data/activities";
import { navOf } from "@/data/nav";
import { useHydrated, useStore } from "@/lib/store";
import { cn, fmt, timeAgo } from "@/lib/utils";

const DAY = 864e5, dayStart = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
function Daily({ done }: { done: Record<string, number> }) {
  const [table, setTable] = useState(false), [today] = useState(() => dayStart(Date.now())), known = new Set(ACTIVITIES.map((a) => a.id)), days = Array.from({ length: 14 }, (_, i) => dayStart(today - (13 - i) * DAY + DAY / 2)), n = days.map((d) => Object.entries(done).filter(([k, t]) => known.has(k) && dayStart(t) === d).length), max = Math.max(4, ...n), sum = n.reduce((a, b) => a + b, 0), f = (d: number, o: Intl.DateTimeFormatOptions) => new Date(d).toLocaleDateString("id-ID", o);
  return (
    <figure>
      <figcaption className="flex items-start justify-between gap-3"><span><span className="block font-display font-semibold">Kegiatan selesai per hari</span><span className="text-xs text-ink-3">14 hari terakhir</span></span><Tip text={table ? "Tampilkan grafik" : "Tampilkan tabel"}><Button size="iconsm" variant="ghost" active={table} aria-label="Tampilan tabel" onClick={() => setTable(!table)}><Table2 /></Button></Tip></figcaption>
      {table ? <table className="mt-3 w-full text-sm"><thead><tr className="text-left text-xs text-ink-3"><th className="py-1 font-medium">Tanggal</th><th className="py-1 text-right font-medium">Kegiatan</th></tr></thead><tbody>{days.map((d, i) => <tr key={d} className="border-t border-line"><td className="py-1">{f(d, { weekday: "short", day: "numeric", month: "short" })}</td><td className="num py-1 text-right">{n[i]}</td></tr>)}</tbody></table>
        : <div className="mt-4 flex h-36 items-end gap-0.5 border-b border-line-2" role="img" aria-label={`Total ${sum} kegiatan dalam 14 hari`}>{!sum && <p className="m-auto text-sm text-ink-3">Belum ada kegiatan selesai pada rentang ini.</p>}{!!sum && days.map((d, i) => <Tip key={d} text={`${f(d, { weekday: "long", day: "numeric", month: "long" })}: ${n[i]} kegiatan`}><div className="flex h-full flex-1 items-end justify-center"><div className="w-full max-w-6 rounded-t bg-[var(--c1)]" style={{ height: `${(n[i] / max) * 100}%` }} /></div></Tip>)}</div>}
      {!table && <div aria-hidden className="mt-1.5 flex justify-between text-[11px] text-ink-3"><span>{f(days[0], { day: "numeric", month: "short" })}</span><span>Hari ini</span></div>}
    </figure>
  );
}
export function Progress() {
  const hyd = useHydrated(), done = useStore((s) => s.done), practice = useStore((s) => s.practice), structures = useStore((s) => s.structures), [open, setOpen] = useState<string | null>(null);
  const all = countOf(hyd ? done : {}), sg = suggest(hyd ? done : {}, 1)[0], tot = practice.reduce((a, p) => ({ c: a.c + p.correct, t: a.t + p.total }), { c: 0, t: 0 });
  return (
    <div className="mx-auto max-w-[1180px] px-4 pb-16 pt-8 sm:px-6">
      <h1 className="text-4xl">Progres saya</h1>
      <p className="mt-3 max-w-[64ch] text-ink-2">Progres dihitung dari kegiatan yang Anda tuntaskan, misalnya membuka semua label preparat atau mencapai target ventilator. Angka ini tidak mengukur penguasaan materi.</p>
      {!hyd ? <Skeleton className="mt-8 h-72" /> : <>
        <div className="mt-8 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
          <Panel className="flex flex-col p-5"><p className="text-sm text-ink-2">Kegiatan selesai</p><p className="mt-1 font-display text-5xl font-bold">{all.n}<span className="text-xl font-medium text-ink-3"> dari {all.of}</span></p><p className="mt-3 text-sm text-ink-2">{Object.keys(structures).length} struktur anatomi sudah dijelajahi.</p><div className="min-h-4 flex-1" />{sg && <Button asChild variant="primary" className="w-fit max-w-full"><Link href={sg.a.href}><span className="truncate">{all.n ? "Lanjut" : "Mulai"}: {sg.a.label}</span><ArrowRight /></Link></Button>}</Panel>
          <Panel className="p-5"><Daily done={done} /></Panel>
        </div>
        <section aria-labelledby="h-mod" className="mt-12"><h2 id="h-mod" className="text-2xl">Per modul</h2>
          <ul className="mt-4 divide-y divide-line border-y border-line">{MODULES.map((m) => { const N = navOf(m), c = countOf(done, m), on = open === m; return <li key={m}>
            <button type="button" aria-expanded={on} onClick={() => setOpen(on ? null : m)} className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-4 text-left sm:grid-cols-[auto_240px_minmax(0,1fr)_auto]"><N.icon className="size-5 text-accent" /><span className="font-medium">{N.title}</span><span className="order-last col-span-3 h-2 overflow-hidden rounded-full bg-line sm:order-none sm:col-span-1"><span className="block h-full rounded-full bg-accent" style={{ width: `${(c.n / c.of) * 100}%` }} /></span><span className="num w-14 text-right text-sm text-ink-2">{c.n}/{c.of}</span></button>
            {on && <ul className="grid gap-x-6 pb-5 sm:grid-cols-2 lg:grid-cols-3">{ACTIVITIES.filter((a) => a.module === m).map((a) => <li key={a.id}><Link href={a.href} className="flex items-start gap-2.5 rounded-lg px-2 py-2 text-sm hover:bg-wash">{done[a.id] ? <Check aria-label="Selesai" className="mt-0.5 size-4 shrink-0 text-good" /> : <Circle aria-label="Belum" className="mt-0.5 size-4 shrink-0 text-ink-3" />}<span><span className={cn(!done[a.id] && "text-ink-2")}>{a.verb} {a.label}</span>{done[a.id] && <span className="block text-xs text-ink-3">{timeAgo(done[a.id])}</span>}</span></Link></li>)}</ul>}</li>; })}</ul></section>
        <section aria-labelledby="h-lat" className="mt-12"><h2 id="h-lat" className="text-2xl">Latihan mendengar</h2>
          {practice.length ? <><p className="mt-2 text-sm text-ink-2">Benar <span className="num text-ink">{tot.c}</span> dari <span className="num text-ink">{tot.t}</span> soal ({fmt((tot.c / Math.max(1, tot.t)) * 100)}%) dalam {practice.length} sesi.</p><ul className="mt-4 divide-y divide-line border-y border-line">{practice.slice(0, 10).map((p) => <li key={p.t} className="flex items-center justify-between py-2.5 text-sm"><span className="text-ink-2">{new Date(p.t).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}</span><span className="num">{p.correct}/{p.total}</span></li>)}</ul></> : <div className="mt-4"><EmptyState title="Belum ada sesi latihan" text="Latihan mendengar memutar suara tanpa nama, lalu Anda menebaknya. Hasilnya dicatat apa adanya."><Button asChild size="sm"><Link href="/suara-paru">Buka laboratorium suara</Link></Button></EmptyState></div>}</section>
      </>}
    </div>
  );
}
