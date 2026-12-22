"use client";
import { useRef, useState } from "react";
import { Dialog as D, Popover as P, Tooltip as T } from "radix-ui";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export const TipProvider = ({ children }: { children: React.ReactNode }) => <T.Provider delayDuration={250} skipDelayDuration={200}>{children}</T.Provider>;

export function Tip({ text, children, side = "top" }: { text: React.ReactNode; children: React.ReactElement; side?: "top" | "bottom" | "left" | "right" }) {
  return (
    <T.Root>
      <T.Trigger asChild>{children}</T.Trigger>
      <T.Portal>
        <T.Content side={side} sideOffset={6} collisionPadding={10} className="rise z-[90] max-w-72 rounded-lg border border-line-2 bg-panel px-3 py-2 text-xs leading-relaxed text-ink-2 shadow-xl">{text}<T.Arrow className="fill-[var(--panel)]" /></T.Content>
      </T.Portal>
    </T.Root>
  );
}

/** Penjelasan singkat yang terbuka dengan sorotan tetikus, ketukan, maupun papan ketik (tooltip biasa tidak terbuka di layar sentuh). */
export function Hint({ text, label, children }: { text: React.ReactNode; label: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false), pin = useRef(false), show = (o: boolean, p = false) => { pin.current = o && p; setOpen(o); };
  return (
    <P.Root open={open} onOpenChange={(o) => show(o, o)}>
      <P.Trigger asChild><button type="button" aria-label={label} onPointerEnter={(e) => e.pointerType === "mouse" && !open && show(true)} onPointerLeave={(e) => e.pointerType === "mouse" && !pin.current && show(false)} onClick={(e) => { e.preventDefault(); show(!(open && pin.current), true); }} className="relative text-ink-3 before:absolute before:-inset-2 hover:text-accent">{children}</button></P.Trigger>
      <P.Portal><P.Content side="top" sideOffset={6} collisionPadding={10} onOpenAutoFocus={(e) => e.preventDefault()} className="rise z-[90] max-w-72 rounded-lg border border-line-2 bg-panel px-3 py-2 text-xs leading-relaxed text-ink-2 shadow-xl">{text}<P.Arrow className="fill-[var(--panel)]" /></P.Content></P.Portal>
    </P.Root>
  );
}

export function Dialog({ open, onOpenChange, title, desc, children, trigger, className, side }: { open?: boolean; onOpenChange?: (o: boolean) => void; title: string; desc?: string; children: React.ReactNode; trigger?: React.ReactElement; className?: string; side?: "center" | "right" | "bottom" }) {
  const pos = side === "right" ? "right-0 top-0 h-dvh w-[min(420px,94vw)] rounded-l-3xl" : side === "bottom" ? "inset-x-0 bottom-0 max-h-[86dvh] rounded-t-3xl" : "left-1/2 top-1/2 max-h-[88dvh] w-[min(640px,94vw)] -translate-x-1/2 -translate-y-1/2 rounded-3xl";
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <D.Trigger asChild>{trigger}</D.Trigger>}
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-[2px]" />
        <D.Content aria-describedby={desc ? undefined : ""} className={cn("fixed z-[61] flex flex-col border border-line-2 bg-panel shadow-2xl", pos, className)}>
          <div className="flex items-start justify-between gap-4 px-6 pb-3 pt-5">
            <div><D.Title className="text-lg">{title}</D.Title>{desc && <D.Description className="mt-1 text-sm text-ink-2">{desc}</D.Description>}</div>
            <D.Close aria-label="Tutup" className="grid size-9 shrink-0 place-items-center rounded-xl text-ink-2 hover:bg-wash hover:text-ink"><X className="size-4" /></D.Close>
          </div>
          <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-6 pb-6">{children}</div>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
