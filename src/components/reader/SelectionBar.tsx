"use client";

import { motion } from "motion/react";
import { Lightbulb, NotebookPen, Sparkles, Volume2 } from "lucide-react";
import { useEffect, useRef, useState, type RefObject } from "react";
import { useT } from "@/client/i18n";
import { useJarvis } from "@/client/store";
import { askJarvis } from "@/client/chat";
import { readAloud } from "@/client/voice";
import { toSpeech } from "@/lib/content";
import { cx } from "@/components/ui";

/** Lines of a PDF come one by one; a reader sees sentences. */
export const cleanSelection = (raw: string) =>
  raw
    .replace(/(\p{L})-\s*\n\s*(\p{Ll})/gu, "$1$2")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 4000);

/** Appears beside selected text. What is selected is also what “bagian ini” means, typed or spoken. */
export function SelectionBar({ area, onNote }: { area: RefObject<HTMLElement | null>; onNote: (quote: string) => void }) {
  const tr = useT();
  const [spot, setSpot] = useState<{ x: number; y: number; below: boolean; text: string } | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const inside = (node: Node | null) => Boolean(node && area.current?.contains(node));
    let timer = 0;
    const read = () => {
      const selection = getSelection();
      const value = selection && !selection.isCollapsed && inside(selection.anchorNode) ? cleanSelection(selection.toString()) : "";
      if (value.length < 2) return setSpot(null);
      useJarvis.getState().setContext({ selection: value });
      const rects = [...selection!.getRangeAt(0).getClientRects()].filter((r) => r.width > 1);
      if (!rects.length) return;
      const top = Math.min(...rects.map((r) => r.top));
      const bottom = Math.max(...rects.map((r) => r.bottom));
      const below = top < 130;
      setSpot({ x: Math.min(innerWidth - 190, Math.max(190, (rects[0]!.left + rects[0]!.right) / 2)), y: below ? Math.min(bottom + 10, innerHeight - 140) : top - 10, below, text: value });
    };
    const later = () => {
      clearTimeout(timer);
      timer = window.setTimeout(read, 180);
    };
    // A new click in the text lets go of the old selection; clicks in the conversation do not.
    const press = (e: PointerEvent) => {
      if (inside(e.target as Node) && !bar.current?.contains(e.target as Node)) useJarvis.getState().clearContext(["selection"]);
    };
    document.addEventListener("selectionchange", later);
    document.addEventListener("pointerdown", press);
    const hide = () => setSpot(null);
    addEventListener("scroll", hide, { passive: true });
    return () => {
      clearTimeout(timer);
      document.removeEventListener("selectionchange", later);
      document.removeEventListener("pointerdown", press);
      removeEventListener("scroll", hide);
    };
  }, [area]);
  if (!spot) return null;
  const actions = [
    { icon: Lightbulb, label: tr("Jelaskan", "Explain"), run: () => askJarvis(tr("Jelaskan bagian ini.", "Explain this part.")) },
    { icon: Sparkles, label: tr("Sederhanakan", "Simplify"), run: () => askJarvis(tr("Sederhanakan bagian ini agar mudah dipahami.", "Simplify this part so it is easy to understand.")) },
    { icon: NotebookPen, label: tr("Catat", "Note"), run: () => onNote(spot.text) },
    { icon: Volume2, label: tr("Bacakan", "Read"), run: () => void readAloud(toSpeech(spot.text), tr("Teks terpilih", "Selected text")) },
  ];
  return (
    <div ref={bar} className="fixed z-40 max-lg:!top-auto max-lg:!right-3 max-lg:!bottom-[calc(6.1rem+env(safe-area-inset-bottom))] max-lg:!left-3 max-lg:!transform-none lg:w-max" style={{ left: spot.x, top: spot.y, transform: `translate(-50%, ${spot.below ? "0" : "-100%"})` }}>
      <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.14 }} role="toolbar" aria-label={tr("Tindakan untuk teks terpilih", "Actions for the selected text")} className="glass glass-raised flex justify-around rounded-2xl p-1">
        {actions.map(({ icon: Icon, label, run }) => (
          <button
            key={label}
            type="button"
            // The selection must survive the press.
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => {
              run();
              setSpot(null);
            }}
            className={cx("flex min-h-10 items-center gap-1.5 rounded-xl px-2.5 text-[0.875rem] transition-colors hover:bg-hover pointer-coarse:min-h-12 max-sm:flex-col max-sm:justify-center max-sm:gap-0.5 max-sm:text-[0.75rem]")}
          >
            <Icon className="size-4 text-gold" strokeWidth={1.7} aria-hidden />
            {label}
          </button>
        ))}
      </motion.div>
    </div>
  );
}
