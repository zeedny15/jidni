"use client";

import { motion } from "motion/react";
import { Ellipsis, Search } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@/client/i18n";
import { useJarvis } from "@/client/store";
import { useVoice, voice } from "@/client/voice";
import { OrbStill } from "@/components/core/Orb";
import { cx, Dialog, LIQUID } from "@/components/ui";
import { isCurrent, PLACES } from "./nav";

/** The floating rail on computers. The bead at the top is JARVIS: press it to talk. */
export function Rail() {
  const tr = useT();
  const path = usePathname();
  const show = useJarvis((s) => s.show);
  const active = useVoice((s) => s.active);
  return (
    <nav aria-label={tr("Menu utama", "Main menu")} className="glass glass-clear no-print fixed top-4 bottom-4 left-4 z-30 hidden w-[5.25rem] flex-col items-center py-3 lg:flex">
      <button
        type="button"
        onClick={() => voice.open()}
        aria-label={tr("Bicara dengan JARVIS", "Talk to JARVIS")}
        title={tr("Bicara dengan JARVIS", "Talk to JARVIS")}
        className={cx("mb-1 rounded-full transition-transform duration-300 hover:scale-105 active:scale-95", active && "scale-105")}
      >
        <OrbStill className="w-14" />
      </button>
      <button type="button" onClick={() => show({ type: "command" })} title="Ctrl K" className="mb-3 flex h-9 w-[4.25rem] items-center justify-center gap-1 rounded-xl text-[0.75rem] text-soft transition-colors hover:bg-hover hover:text-ink">
        <Search className="size-4" strokeWidth={1.7} aria-hidden />
        {tr("Cari", "Find")}
      </button>
      <ul className="no-scrollbar flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto">
        {PLACES.map((p) => {
          const current = isCurrent(path, p.href);
          return (
            <li key={p.to} className={cx(p.to === "settings" && "mt-auto")}>
              <Link href={p.href} aria-current={current ? "page" : undefined} title={tr(...p.name)} className={cx("relative flex h-[3.4rem] w-[4.25rem] flex-col items-center justify-center gap-1 rounded-2xl text-[0.75rem] transition-colors", current ? "text-ink" : "text-soft hover:text-ink")}>
                {current && <motion.span layoutId="rail" transition={LIQUID} className="absolute inset-0 rounded-2xl bg-gold-wash shadow-[inset_0_1px_0_var(--edge)]" />}
                <p.icon className={cx("relative size-[1.2rem]", current && "text-gold")} strokeWidth={1.6} aria-hidden />
                <span className="relative">{tr(...p.short)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

const TABS = ["command-center", "library", "studio"] as const;

/** On phones: three places, everything else one tap away, and JARVIS in the middle. */
export function TabBar() {
  const tr = useT();
  const path = usePathname();
  const show = useJarvis((s) => s.show);
  const tabs = TABS.map((to) => PLACES.find((p) => p.to === to)!);
  const others = !tabs.some((p) => isCurrent(path, p.href));
  const item = (current: boolean) => cx("flex h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[0.75rem]", current ? "text-ink" : "text-soft");
  const tab = (p: (typeof tabs)[number]) => {
    const current = isCurrent(path, p.href);
    return (
      <Link key={p.to} href={p.href} aria-current={current ? "page" : undefined} className={item(current)}>
        <p.icon className={cx("size-[1.3rem]", current && "text-gold")} strokeWidth={1.6} aria-hidden />
        {tr(...p.short)}
      </Link>
    );
  };
  return (
    <nav aria-label={tr("Menu utama", "Main menu")} className="glass glass-raised no-print fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 flex items-center rounded-[1.75rem] px-1.5 lg:hidden">
      {tab(tabs[0]!)}
      {tab(tabs[1]!)}
      <button type="button" onClick={() => voice.open()} aria-label={tr("Bicara dengan JARVIS", "Talk to JARVIS")} className="-my-3 shrink-0 rounded-full active:scale-95">
        <OrbStill className="w-[4.75rem]" />
      </button>
      {tab(tabs[2]!)}
      <button type="button" aria-haspopup="dialog" onClick={() => show({ type: "menu" })} className={item(others)}>
        <Ellipsis className={cx("size-[1.3rem]", others && "text-gold")} strokeWidth={1.8} aria-hidden />
        {tr("Lainnya", "More")}
      </button>
    </nav>
  );
}

export function MobileMenu() {
  const tr = useT();
  const overlay = useJarvis((s) => s.overlay);
  const show = useJarvis((s) => s.show);
  const path = usePathname();
  return (
    <Dialog open={overlay?.type === "menu"} onClose={() => show(null)} title="JARVIS">
      <button type="button" onClick={() => show({ type: "command" })} className="input mb-3 flex items-center gap-2.5 text-left text-faint">
        <Search className="size-4" aria-hidden />
        {tr("Cari atau beri perintah", "Search or give a command")}
      </button>
      <ul className="grid grid-cols-2 gap-1.5">
        {PLACES.map((p) => (
          <li key={p.to}>
            <Link href={p.href} onClick={() => show(null)} aria-current={isCurrent(path, p.href) ? "page" : undefined} className={cx("flex min-h-14 items-center gap-3 rounded-2xl px-3.5", isCurrent(path, p.href) ? "bg-gold-wash" : "bg-hover")}>
              <p.icon className="size-5 shrink-0 text-gold" strokeWidth={1.5} aria-hidden />
              {tr(...p.name)}
            </Link>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
