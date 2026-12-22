"use client";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Bookmark, Check, FlaskConical, History, Layers, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, Panel, Skeleton } from "@/components/ui/misc";
import { ACTIVITIES, countOf, suggest } from "@/data/activities";
import { LABS, NAV, navOf } from "@/data/nav";
import { useHydrated, useStore } from "@/lib/store";
import { asset, cn, timeAgo } from "@/lib/utils";
import { Hero } from "./hero";

const IMG: Record<string, string> = { anatomi: "/preview/anatomi.webp", fisiologi: "/preview/fisiologi.webp", "suara-paru": "/preview/suara-paru.webp", radiologi: "/radiology/normal-pa-2.webp", "pertukaran-gas": "/preview/pertukaran-gas.webp", ventilator: "/preview/ventilator.webp", histopatologi: "/histology/karsinoma-skuamosa.webp", farmakologi: "/preview/farmakologi.webp" };
const SPAN: Record<string, string> = { anatomi: "sm:col-span-2 lg:row-span-2", farmakologi: "sm:col-span-2" };
export function Dashboard() {
  const hyd = useHydrated(), done = useStore((s) => s.done), visits = useStore((s) => s.visits), structures = useStore((s) => s.structures), history = useStore((s) => s.history), sims = useStore((s) => s.sims), marks = useStore((s) => s.bookmarks), toggle = useStore((s) => s.toggleMark);
  const D = hyd ? done : {}, sg = suggest(D), all = countOf(D);
  const recent = hyd ? Object.entries(visits).filter(([p]) => p !== "/").sort((a, b) => b[1].last - a[1].last).slice(0, 5) : [], label = (p: string) => NAV.find((n) => n.href === p)?.title ?? history.find((h) => h.href === p)?.label ?? ACTIVITIES.find((a) => a.href === p)?.label ?? p;
  const st = hyd ? history.filter((h) => h.kind === "struktur" && structures[h.href.split("s=")[1]]).slice(0, 8) : [];
  return (
    <>
      <Hero next={sg[0] && { href: sg[0].a.href, label: sg[0].a.label }} />
      <div className="mx-auto max-w-[1400px] space-y-14 px-4 py-10 sm:px-6 lg:px-10">
        <section aria-labelledby="h-lab">
          <h2 id="h-lab" className="text-2xl">Laboratorium</h2>
          <ul className="mt-5 grid auto-rows-[210px] gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {LABS.map((l) => { const c = countOf(D, l.id); return (
              <li key={l.id} className={cn("h-full", SPAN[l.id])}>
                <Link href={l.href} className="group relative flex h-full flex-col justify-end overflow-hidden rounded-panel border border-line bg-[#081422] text-white transition-colors hover:border-accent/60">
                  <Image src={asset(IMG[l.id])} alt="" fill unoptimized sizes="(min-width:1024px) 25vw, 50vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
                  <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#050d18] via-[#050d18]/62 via-35% to-transparent" />
                  <span className="relative p-4">
                    <span className="flex items-end justify-between gap-3"><span className="font-display text-[17px] font-bold leading-tight">{l.title.replace("Laboratorium ", "")}</span><span className="num shrink-0 text-xs text-white/80" aria-label={`${c.n} dari ${c.of} kegiatan selesai`}>{c.n}/{c.of}</span></span>
                    <span className="mt-1 block text-[13px] leading-snug text-white/75">{l.desc}</span>
                    <span aria-hidden className="mt-2.5 block h-0.5 rounded-full bg-white/20"><span className="block h-full rounded-full bg-[#35c6d9]" style={{ width: `${(c.n / c.of) * 100}%` }} /></span>
                  </span>
                </Link>
              </li>); })}
          </ul>
        </section>

        <section aria-labelledby="h-next" className="grid gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div>
            <h2 id="h-next" className="text-2xl">Saran berikutnya</h2>
            {!hyd ? <Skeleton className="mt-5 h-48" /> : sg.length ? <ul className="mt-4 divide-y divide-line border-y border-line">{sg.map(({ a, why }) => { const N = navOf(a.module); return <li key={a.id}><Link href={a.href} className="group flex items-center gap-4 py-4"><N.icon className="size-5 shrink-0 text-accent" /><span className="min-w-0 flex-1"><span className="block font-medium group-hover:text-accent">{a.verb} {a.label}</span><span className="block text-sm text-ink-3">{N.title}. {why}.</span></span><ArrowRight className="size-4 shrink-0 text-ink-3 transition-transform group-hover:translate-x-1 group-hover:text-accent" /></Link></li>; })}</ul> : <p className="mt-4 text-ink-2">Semua kegiatan sudah selesai. Ulangi latihan mendengar atau tinjau kembali markah Anda.</p>}
          </div>
          <Panel className="self-start p-5">
            <p className="text-sm text-ink-2">Kegiatan selesai</p>
            <p className="mt-1 font-display text-4xl font-bold">{all.n}<span className="text-lg font-medium text-ink-3"> dari {all.of}</span></p>
            <div role="progressbar" aria-label="Kegiatan selesai" aria-valuenow={all.n} aria-valuemin={0} aria-valuemax={all.of} className="mt-3 h-2 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-accent" style={{ width: `${(all.n / all.of) * 100}%` }} /></div>
            <p className="mt-3 text-[13px] text-ink-3">Angka ini menghitung kegiatan yang benar-benar Anda tuntaskan, bukan nilai penguasaan materi.</p>
            <Button asChild className="mt-4 w-full"><Link href="/progres">Lihat progres per modul</Link></Button>
          </Panel>
        </section>

        <section aria-labelledby="h-act">
          <h2 id="h-act" className="text-2xl">Aktivitas Anda</h2>
          {!hyd ? <Skeleton className="mt-5 h-56" /> : !recent.length && !sims.length && !marks.length ? <div className="mt-5"><EmptyState title="Belum ada aktivitas" text="Halaman yang Anda buka, struktur yang Anda jelajahi, dan simulasi yang Anda jalankan akan tercatat di sini. Data tersimpan di peramban ini." /></div> : (
            <div className="mt-5 grid gap-x-10 gap-y-8 md:grid-cols-2">
              <Block icon={History} title="Terakhir dibuka" empty="Belum ada halaman yang dibuka.">{recent.map(([p, v]) => <Row key={p} href={p} t={label(p)} s={timeAgo(v.last)} />)}</Block>
              <Block icon={FlaskConical} title="Riwayat simulasi" empty="Ubah satu parameter di simulator fisiologi, pertukaran gas, atau ventilator untuk mencatatnya.">{sims.slice(0, 5).map((s) => <Row key={s.t} href={s.href} t={`${s.lab}: ${s.label}`} s={s.detail} />)}</Block>
              <Block icon={Layers} title="Struktur anatomi yang dijelajahi" empty="Pilih struktur pada model anatomi untuk mencatatnya.">{st.length ? <li className="flex flex-wrap gap-2 py-3">{st.map((h) => <Link key={h.href} href={h.href} className="rounded-full border border-line bg-panel px-3 py-1.5 text-[13px] text-ink-2 hover:border-accent/50 hover:text-ink">{h.label}</Link>)}</li> : null}</Block>
              <Block icon={Bookmark} title="Markah" empty="Tekan ikon markah di kanan atas untuk menyimpan halaman.">{marks.slice(0, 6).map((m) => <li key={m.href} className="flex items-center gap-2"><Link href={m.href} className="min-w-0 flex-1 truncate py-2.5 text-sm hover:text-accent">{m.title}</Link><Button size="iconsm" variant="ghost" aria-label={`Hapus markah ${m.title}`} onClick={() => toggle(m)}><X /></Button></li>)}</Block>
            </div>)}
        </section>
      </div>
    </>
  );
}
function Block({ icon: I, title, empty, children }: { icon: typeof Check; title: string; empty: string; children: React.ReactNode }) {
  const has = Array.isArray(children) ? children.length > 0 : !!children;
  return <div><h3 className="flex items-center gap-2 text-base"><I className="size-4 text-ink-3" />{title}</h3>{has ? <ul className="mt-2 divide-y divide-line border-t border-line">{children}</ul> : <p className="mt-2 border-t border-line pt-3 text-sm text-ink-3">{empty}</p>}</div>;
}
const Row = ({ href, t, s }: { href: string; t: string; s: string }) => <li><Link href={href} className="flex items-baseline justify-between gap-4 py-2.5 text-sm hover:text-accent"><span className="shrink-0">{t}</span><span className="truncate text-right text-[13px] text-ink-3">{s}</span></Link></li>;
