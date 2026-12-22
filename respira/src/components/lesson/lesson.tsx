"use client";
import Link from "next/link";
import { ArrowUpRight, Check, Clock, Circle } from "lucide-react";
import { getRef } from "@/data/refs";
import type { Lesson } from "@/data/types";
import { useHydrated, useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Blocks } from "./blocks";
import { Rich } from "./rich";

export function RefList({ ids }: { ids: string[] }) {
  return (
    <ol className="space-y-2 text-[13px] text-ink-2">
      {ids.map((id) => {
        const r = getRef(id);
        return (
          <li key={id} className="flex gap-2"><span aria-hidden className="mt-2 size-1 shrink-0 rounded-full bg-accent" />
            <span>{r.text} {r.url && <a href={r.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-accent hover:underline">Buka sumber<ArrowUpRight className="size-3" /></a>}</span></li>
        );
      })}
    </ol>
  );
}

export function DoneButton({ id, label, href }: { id: string; label: string; href: string }) {
  const hyd = useHydrated();
  const done = useStore((s) => !!s.done[id]) && hyd;
  const { complete, uncomplete } = useStore();
  return (
    <Button variant={done ? "soft" : "primary"} onClick={() => (done ? uncomplete(id) : complete(id, label, href))} aria-pressed={done}>
      {done ? <><Check className="text-good" />Sudah dibaca</> : <><Circle />Tandai selesai dibaca</>}
    </Button>
  );
}

const SECS: [string, string][] = [["tujuan", "Tujuan belajar"], ["pengantar", "Pengantar"], ["konsep", "Konsep dasar"], ["rinci", "Penjelasan rinci"], ["mekanisme", "Mekanisme"], ["struktur", "Struktur terkait"], ["visual", "Visualisasi"], ["klinis", "Korelasi klinis"], ["inti", "Poin inti"], ["ref", "Referensi"]];

const S = ({ id, i, children }: { id: string; i: number; children: React.ReactNode }) => (
  <section id={`${id}-${SECS[i][0]}`} aria-labelledby={`${id}-h${i}`} className="scroll-mt-24 border-t border-line pt-7 first:border-0 first:pt-0">
    <h3 id={`${id}-h${i}`} className="mb-4 text-xl">{SECS[i][1]}</h3>{children}
  </section>
);
export function LessonView({ lesson: l, href }: { lesson: Lesson; href: string }) {
  const chip = "inline-flex items-center gap-1.5 rounded-full border border-line bg-panel px-3 py-1.5 text-[13px] text-ink-2 transition-colors hover:border-accent/50 hover:text-ink";
  return (
    <article className="grid gap-10 lg:grid-cols-[200px_minmax(0,1fr)]">
      <nav aria-label="Daftar isi materi" className="no-print hidden lg:block">
        <ul className="sticky top-24 space-y-0.5 border-l border-line text-[13px]">{SECS.map(([k, t]) => <li key={k}><a href={`#${l.id}-${k}`} className="-ml-px block border-l border-transparent py-1 pl-4 text-ink-3 hover:border-accent hover:text-ink">{t}</a></li>)}</ul>
      </nav>
      <div className="min-w-0 space-y-9">
        <header>
          <h2 className="text-3xl">{l.title}</h2>
          <p className="mt-2 flex items-center gap-2 text-sm text-ink-3"><Clock className="size-4" />Sekitar {l.minutes} menit membaca</p>
        </header>
        <S id={l.id} i={0}><ul className="max-w-[70ch] space-y-2 text-ink-2">{l.objectives.map((o) => <li key={o} className="flex gap-3"><Check className="mt-1 size-4 shrink-0 text-accent" /><span>{o}</span></li>)}</ul></S>
        <S id={l.id} i={1}><div className="prose-id max-w-[68ch] space-y-4 text-[16px] leading-relaxed">{l.intro.map((p) => <p key={p}><Rich>{p}</Rich></p>)}</div></S>
        <S id={l.id} i={2}><Blocks items={l.concepts} /></S>
        <S id={l.id} i={3}><Blocks items={l.detail} /></S>
        <S id={l.id} i={4}><Blocks items={l.mechanism} /></S>
        <S id={l.id} i={5}><div className="flex flex-wrap gap-2">{l.structures.map((s) => <Link key={s.href + s.label} href={s.href} className={chip}>{s.label}<ArrowUpRight className="size-3.5 text-accent" /></Link>)}</div></S>
        <S id={l.id} i={6}><p className="mb-3 max-w-[70ch] text-ink-2"><Rich>{l.visual.text}</Rich></p><div className="flex flex-wrap gap-2">{l.visual.links.map((s) => <Link key={s.href + s.label} href={s.href} className={chip}>{s.label}<ArrowUpRight className="size-3.5 text-accent" /></Link>)}</div></S>
        <S id={l.id} i={7}><Blocks items={l.clinical} /></S>
        <S id={l.id} i={8}><ul className={cn("max-w-[74ch] space-y-2 rounded-2xl border border-accent/30 bg-wash p-5 text-ink-2")}>{l.takeaways.map((t) => <li key={t} className="flex gap-3"><span aria-hidden className="mt-2.5 size-1.5 shrink-0 rounded-full bg-accent" /><span><Rich>{t}</Rich></span></li>)}</ul></S>
        <S id={l.id} i={9}><RefList ids={l.refs} /></S>
        <div className="border-t border-line pt-6"><DoneButton id={`materi:${l.id}`} label={`Membaca ${l.title}`} href={href} /></div>
      </div>
    </article>
  );
}
