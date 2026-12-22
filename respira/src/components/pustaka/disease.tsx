"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Check } from "lucide-react";
import { Blocks } from "@/components/lesson/blocks";
import { DoneButton, RefList } from "@/components/lesson/lesson";
import { Rich } from "@/components/lesson/rich";
import { DISEASES, diseaseOf, STAGES, type StageId } from "@/data/diseases";
import { NAV } from "@/data/nav";
import { cn } from "@/lib/utils";

const iconOf = (href: string) => NAV.find((n) => n.href !== "/" && href.startsWith(n.href))!;
export function DiseaseView({ id }: { id: string }) {
  const d = diseaseOf(id)!, i = DISEASES.indexOf(d), prev = DISEASES[i - 1], next = DISEASES[i + 1], [cur, setCur] = useState<StageId>("anatomi"), nav = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) setCur(e.target.id as StageId); }), { rootMargin: "-22% 0px -68% 0px" });
    STAGES.forEach(([s]) => { const el = document.getElementById(s); if (el) io.observe(el); });
    return () => io.disconnect();
  }, []);
  useEffect(() => { const l = nav.current, a = l?.querySelector<HTMLElement>("[aria-current]"); if (l && a) l.scrollTo({ left: a.offsetLeft - l.clientWidth / 2 + a.clientWidth / 2, behavior: "smooth" }); }, [cur]);
  return (
    <article className="pb-16">
      <header className="mx-auto max-w-[1180px] px-4 pt-8 sm:px-6">
        <Link href="/pustaka" className="inline-flex items-center gap-1.5 text-sm text-ink-2 hover:text-accent"><ArrowLeft className="size-4" />Pustaka</Link>
        <h1 className="mt-4 text-4xl sm:text-5xl">{d.name}</h1><p className="mt-1 text-lg italic text-ink-3">{d.en}</p>
        <p className="mt-4 max-w-[60ch] text-[17px] leading-relaxed text-ink-2">{d.sum}</p>
        <ul className="mt-5 max-w-[70ch] space-y-1.5 text-sm text-ink-2" aria-label="Tujuan belajar">{d.goals.map((g) => <li key={g} className="flex gap-2.5"><Check className="mt-1 size-4 shrink-0 text-accent" /><span><Rich>{g}</Rich></span></li>)}</ul>
      </header>
      <nav aria-label="Tahap penyakit" className="no-print sticky top-16 z-30 mt-8 border-y border-line bg-bg/90 backdrop-blur-xl">
        <ol ref={nav} className="thin-scroll relative mx-auto flex max-w-[1180px] gap-1 overflow-x-auto px-4 py-2 sm:px-6">{STAGES.map(([s, t], k) => <li key={s} className="shrink-0"><a href={`#${s}`} aria-current={cur === s ? "step" : undefined} className={cn("flex items-center gap-2 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[13px] transition-colors", cur === s ? "bg-wash font-medium text-ink" : "text-ink-2 hover:text-ink")}><span className={cn("num text-xs", cur === s ? "text-accent" : "text-ink-3")}>{k + 1}</span>{t}</a></li>)}</ol>
      </nav>
      <div className="mx-auto max-w-[1180px] px-4 sm:px-6">
        {STAGES.map(([s, t], k) => { const x = d.s[s]; return (
          <section key={s} id={s} aria-labelledby={`h-${s}`} className="grid scroll-mt-32 gap-x-10 gap-y-4 border-b border-line py-9 lg:grid-cols-[minmax(0,1fr)_250px]">
            <div className="min-w-0"><h2 id={`h-${s}`} className="mb-4 text-2xl"><span className="num mr-3 text-base font-medium text-accent">{k + 1}</span>{t}</h2><Blocks items={x.b} /></div>
            {!!x.l?.length && <ul className="flex flex-wrap content-start gap-2 lg:block lg:space-y-2 lg:pt-12" aria-label={`Laboratorium terkait ${t.toLowerCase()}`}>{x.l.map((l) => { const N = iconOf(l.href); return <li key={l.href + l.label}><Link href={l.href} className="group flex items-center gap-3 rounded-xl border border-line bg-panel px-3 py-2.5 transition-colors hover:border-accent/60"><N.icon className="size-[18px] shrink-0 text-accent" /><span className="min-w-0 flex-1"><span className="block text-sm font-medium leading-snug">{l.label}</span><span className="block text-xs text-ink-3">{N.short}</span></span><ArrowUpRight className="size-4 shrink-0 text-ink-3 group-hover:text-accent" /></Link></li>; })}</ul>}
          </section>); })}
        <div className="grid gap-x-12 gap-y-10 py-10 lg:grid-cols-2">
          <section aria-labelledby="h-ddx"><h2 id="h-ddx" className="text-xl">Diagnosis banding</h2><dl className="mt-3 divide-y divide-line border-y border-line">{d.ddx.map(([a, b]) => <div key={a} className="grid gap-x-4 py-3 text-sm sm:grid-cols-[180px_1fr]"><dt className="font-medium">{a}</dt><dd className="text-ink-2"><Rich>{b}</Rich></dd></div>)}</dl></section>
          <section aria-labelledby="h-key"><h2 id="h-key" className="text-xl">Poin inti</h2><ul className="mt-3 space-y-2.5 rounded-panel border border-accent/30 bg-wash p-5 text-sm text-ink-2">{d.key.map((t) => <li key={t} className="flex gap-3"><span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" /><span><Rich>{t}</Rich></span></li>)}</ul></section>
        </div>
        <section aria-labelledby="h-ref" className="border-t border-line py-8"><h2 id="h-ref" className="mb-4 text-xl">Referensi</h2><RefList ids={d.refs} /><div className="mt-7"><DoneButton id={`pustaka:${d.id}`} label={`Membaca ${d.name}`} href={`/pustaka/${d.id}`} /></div></section>
        <nav aria-label="Penyakit lain" className="flex justify-between gap-4 border-t border-line pt-5 text-sm">{prev ? <Link href={`/pustaka/${prev.id}`} className="inline-flex items-center gap-2 text-ink-2 hover:text-accent"><ArrowLeft className="size-4" />{prev.name}</Link> : <span />}{next && <Link href={`/pustaka/${next.id}`} className="inline-flex items-center gap-2 text-ink-2 hover:text-accent">{next.name}<ArrowRight className="size-4" /></Link>}</nav>
      </div>
    </article>
  );
}
