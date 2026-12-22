"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useId } from "react";
import { Bookmark, BookmarkCheck, Menu, Moon, PanelLeftClose, PanelLeftOpen, Search, Sun } from "lucide-react";
import { NAV, type NavItem } from "@/data/nav";
import { useHydrated, useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, Tip, TipProvider } from "@/components/ui/overlay";
import { startSync, SYNC_ON } from "@/lib/sync";
import { CommandSearch } from "./search";

const GROUPS: [NavItem["group"], string][] = [["utama", ""], ["lab", "Laboratorium"], ["belajar", "Belajar"]];
const isOn = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));

function Logo({ mini }: { mini?: boolean }) {
  const gid = useId().replace(/[^\w]/g, "");
  return (
    <Link href="/" aria-label="Respi Jidni, ke dasbor" className="flex items-center gap-3 rounded-xl px-2 py-1">
      <svg viewBox="0 0 40 40" className="size-9 shrink-0" aria-hidden>
        <defs><linearGradient id={gid} x1="0" x2="1" y1="0" y2="1"><stop stopColor="var(--cyan)" /><stop offset="1" stopColor="var(--teal)" /></linearGradient></defs>
        <path d="M20 5v13c0 3-2 5-4.500 6.500M20 18c0 3 2 5 4.500 6.500" fill="none" stroke="var(--ink)" strokeWidth="2.200" strokeLinecap="round" />
        <path d="M16 12C10 12.500 4.500 21 4 29c-.2 4.500 2 6.200 5 5l5.500-2.500c1.800-.8 2.500-2.200 2.500-4.300V14c0-1.500-.2-2-1-2Z" fill={`url(#${gid})`} opacity=".9" />
        <path d="M24 12c6 .5 11.500 9 12 17 .2 4.500-2 6.200-5 5l-5.500-2.500c-1.800-.8-2.500-2.200-2.500-4.300V14c0-1.500.2-2 1-2Z" fill={`url(#${gid})`} opacity=".6" />
      </svg>
      {!mini && <span className="font-display text-[17px] font-extrabold tracking-[0.02em]">Respi Jidni</span>}
    </Link>
  );
}

function NavList({ mini, onPick }: { mini?: boolean; onPick?: () => void }) {
  const path = usePathname();
  return (
    <nav aria-label="Navigasi utama" className="flex flex-col gap-4">
      {GROUPS.map(([g, t]) => (
        <div key={g} className="flex flex-col gap-0.5">
          {t && !mini && <p className="px-3 pb-1 text-xs text-ink-3">{t}</p>}
          {t && mini && <hr className="mx-3 mb-1 border-line" />}
          {NAV.filter((n) => n.group === g).map((n) => {
            const on = isOn(path, n.href);
            const link = (
              <Link key={n.id} href={n.href} onClick={onPick} aria-current={on ? "page" : undefined} aria-label={mini ? n.title : undefined} className={cn("relative flex h-10 items-center gap-3 rounded-xl px-3 text-sm text-ink-2 transition-colors hover:bg-wash hover:text-ink", on && "bg-wash font-medium text-ink", mini && "justify-center px-0")}>
                {on && <span aria-hidden className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full bg-accent" />}
                <n.icon className={cn("size-[18px] shrink-0", on ? "text-accent" : "text-ink-3")} />
                {!mini && <span className="truncate">{n.title.replace("Laboratorium ", "")}</span>}
              </Link>
            );
            return mini ? <Tip key={n.id} text={n.title} side="right">{link}</Tip> : link;
          })}
        </div>
      ))}
    </nav>
  );
}

function BookmarkButton() {
  const path = usePathname();
  const hyd = useHydrated();
  const on = useStore((s) => s.bookmarks.some((b) => b.href === path));
  const toggle = useStore((s) => s.toggleMark);
  const active = hyd && on;
  return (
    <Tip text={active ? "Hapus markah halaman ini" : "Simpan halaman ini"} side="bottom">
      <Button variant="ghost" size="icon" aria-label={active ? "Hapus markah" : "Simpan markah"} onClick={() => toggle({ href: path, title: document.title.replace(/ · Respi Jidni$/, ""), kind: "Halaman" })}>
        {active ? <BookmarkCheck className="text-accent" /> : <Bookmark />}
      </Button>
    </Tip>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const hyd = useHydrated();
  const { theme, motion, rail, set, visit } = useStore();
  const [open, setOpen] = useState(false);
  const [find, setFind] = useState(false);
  const mini = hyd && !rail;

  useEffect(() => {
    if (!hyd) return;
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.motion = motion;
  }, [theme, motion, hyd]);
  useEffect(() => {
    const n = [...NAV].reverse().find((x) => isOn(path, x.href));
    const id = setTimeout(() => visit(path, path.startsWith("/pustaka/") ? document.title.replace(/ · Respi Jidni$/, "") : (n?.title ?? document.title)), 400);
    return () => clearTimeout(id);
  }, [path, visit]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement)?.closest?.("input,textarea,[contenteditable]");
      if ((e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) { e.preventDefault(); setFind(true); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  useEffect(() => (SYNC_ON && hyd ? startSync((m) => console.warn("Sinkronisasi Respi Jidni:", m)) : undefined), [hyd]);

  const cur = [...NAV].reverse().find((n) => isOn(path, n.href));
  return (
    <TipProvider>
      <a href="#isi" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[99] focus:rounded-lg focus:bg-accent focus:px-4 focus:py-2 focus:text-on-accent">Langsung ke isi</a>
      <div className="flex min-h-dvh">
        <aside className={cn("no-print sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-line bg-bg transition-[width] duration-200 lg:flex", mini ? "w-[72px]" : "w-60")}>
          <div className="flex h-16 items-center px-3"><Logo mini={mini} /></div>
          <div className="thin-scroll flex-1 overflow-y-auto px-3 py-2"><NavList mini={mini} /></div>
          <div className="border-t border-line p-3">
            <Button variant="ghost" size="sm" className="w-full" onClick={() => set({ rail: !rail })} aria-label={mini ? "Lebarkan menu" : "Ciutkan menu"}>{mini ? <PanelLeftOpen /> : <><PanelLeftClose />Ciutkan menu</>}</Button>
          </div>
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="no-print sticky top-0 z-40 flex h-16 items-center gap-2 border-b border-line bg-bg/85 px-3 backdrop-blur-xl sm:px-5">
            <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Buka menu" onClick={() => setOpen(true)}><Menu /></Button>
            <div className="lg:hidden"><Logo mini /></div>
            <p className="hidden min-w-0 truncate font-display text-[15px] font-semibold md:block">{cur?.title ?? (path.startsWith("/sumber") ? "Sumber dan lisensi" : "")}</p>
            <button type="button" onClick={() => setFind(true)} aria-label="Cari materi" className="ml-auto flex h-10 min-w-0 flex-1 items-center gap-2 rounded-xl border border-line bg-panel px-3 text-sm text-ink-3 transition-colors hover:border-line-2 hover:text-ink-2 sm:max-w-72">
              <Search className="size-4 shrink-0" /><span className="truncate">Cari struktur, penyakit, obat…</span>
              <kbd className="num ml-auto hidden whitespace-nowrap rounded-md border border-line px-1.5 text-[11px] sm:block">Ctrl K</kbd>
            </button>
            <BookmarkButton />
            <Tip text={theme === "dark" ? "Mode terang" : "Mode gelap"} side="bottom">
              <Button variant="ghost" size="icon" aria-label="Ganti tema terang atau gelap" onClick={() => set({ theme: theme === "dark" ? "light" : "dark" })}>{hyd && theme === "light" ? <Moon /> : <Sun />}</Button>
            </Tip>
          </header>
          <main id="isi" className="min-w-0 flex-1">{children}</main>
          <footer className="no-print border-t border-line px-5 py-6 text-xs leading-relaxed text-ink-3">
            <div className="mx-auto flex max-w-[1400px] flex-wrap items-start justify-between gap-x-10 gap-y-3">
              <p className="max-w-2xl">Respi Jidni adalah media pendidikan. Simulasi memakai model matematika yang disederhanakan, dan seluruh isi bukan alat diagnosis maupun pengganti keputusan klinis.</p>
              <nav aria-label="Tautan kaki" className="flex gap-5"><Link className="hover:text-ink" href="/sumber">Sumber dan lisensi</Link><Link className="hover:text-ink" href="/pengaturan">Pengaturan</Link></nav>
            </div>
          </footer>
        </div>
      </div>
      <Dialog open={open} onOpenChange={setOpen} title="Menu" side="right"><NavList onPick={() => setOpen(false)} /></Dialog>
      <CommandSearch open={find} onOpenChange={setFind} />
    </TipProvider>
  );
}
