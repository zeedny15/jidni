"use client";

import { AnimatePresence, motion } from "motion/react";
import { CircleAlert, CircleCheck, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { useT } from "@/client/i18n";
import { useJarvis } from "@/client/store";
import { cx, LIQUID } from "@/components/ui";

/** Short messages. A popover, so they stay visible above open windows. */
export function Toasts() {
  const tr = useT();
  const toasts = useJarvis((s) => s.toasts);
  const dismiss = useJarvis((s) => s.dismiss);
  const layer = useRef<HTMLDivElement>(null);
  const newest = toasts.at(-1)?.id;
  useEffect(() => {
    const el = layer.current;
    if (!el?.showPopover) return;
    if (el.matches(":popover-open")) el.hidePopover();
    if (newest) el.showPopover();
  }, [newest]);
  return (
    <div
      ref={layer}
      popover="manual"
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-auto bottom-[calc(6.25rem+env(safe-area-inset-bottom))] m-auto w-full max-w-md overflow-visible bg-transparent px-4 text-ink lg:bottom-6"
    >
      <AnimatePresence>
        {toasts.map((toast) => (
          <motion.div key={toast.id} layout initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.14 } }} transition={LIQUID} className="glass glass-raised pointer-events-auto mt-2 flex items-center gap-3 rounded-2xl py-2 pr-2 pl-4">
            {toast.tone !== "info" && (toast.tone === "error" ? <CircleAlert className="size-[1.1rem] shrink-0 text-alert" aria-hidden /> : <CircleCheck className="size-[1.1rem] shrink-0 text-ok" aria-hidden />)}
            <p className="min-w-0 flex-1 py-1.5 leading-snug">{toast.text}</p>
            {toast.action && (
              <button
                type="button"
                onClick={() => {
                  toast.action!.run();
                  dismiss(toast.id);
                }}
                className="min-h-9 shrink-0 rounded-xl bg-gold-wash px-3 font-[540] text-gold"
              >
                {toast.action.label}
              </button>
            )}
            <button type="button" aria-label={tr("Tutup pesan", "Dismiss")} onClick={() => dismiss(toast.id)} className={cx("grid size-9 shrink-0 place-items-center rounded-xl text-faint hover:bg-hover")}>
              <X className="size-4" aria-hidden />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
