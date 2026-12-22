"use client";
import { Accordion as A } from "radix-ui";
import { ChevronDown, CircleAlert, Inbox, TriangleAlert, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./button";

export const Panel = ({ className, ...p }: React.ComponentProps<"div">) => <div className={cn("rounded-panel border border-line bg-panel", className)} {...p} />;

const tones = { accent: "border-accent/35 bg-wash text-accent", neutral: "border-line-2 text-ink-2", warn: "border-warn/40 bg-warn/10 text-warn", good: "border-good/40 bg-good/10 text-good", bad: "border-bad/40 bg-bad/10 text-bad" };
export function Badge({ tone = "neutral", icon: I, className, children }: { tone?: keyof typeof tones; icon?: LucideIcon; className?: string; children: React.ReactNode }) {
  return <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium", tones[tone], className)}>{I && <I className="size-3.5 shrink-0" />}{children}</span>;
}

export const Skeleton = ({ className }: { className?: string }) => <div aria-hidden className={cn("skeleton rounded-xl", className)} />;

export function LungLoader({ text = "Menyiapkan laboratorium…", progress }: { text?: string; progress?: number }) {
  return (
    <div role="status" className="grid h-full min-h-40 place-items-center">
      <div className="flex flex-col items-center gap-4">
        <svg viewBox="0 0 64 56" className="breathe h-14 w-16 text-accent" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M32 4v20m0 0c-2 5-6 6-9 8m9-8c2 5 6 6 9 8" /><path d="M25 16c-9 1-18 13-19 26-.3 7 3 10 8 8l9-4c3-1.300 4-3.500 4-7V20c0-3-.5-4.200-2-4Z" /><path d="M39 16c9 1 18 13 19 26 .3 7-3 10-8 8l-9-4c-3-1.300-4-3.500-4-7V20c0-3 .5-4.200 2-4Z" />
        </svg>
        <p className="text-sm text-ink-2">{text}</p>
        {progress !== undefined && <div className="h-1 w-44 overflow-hidden rounded-full bg-line-2"><div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${progress}%` }} /></div>}
      </div>
    </div>
  );
}
export function EmptyState({ title, text, children, icon: I = Inbox }: { title: string; text: string; children?: React.ReactNode; icon?: LucideIcon }) {
  return (
    <div className="flex flex-col items-start gap-2 rounded-panel border border-dashed border-line-2 p-6">
      <I className="size-5 text-ink-3" /><p className="font-display font-semibold">{title}</p><p className="max-w-prose text-sm text-ink-2">{text}</p>{children && <div className="mt-2">{children}</div>}
    </div>
  );
}
export function ErrorState({ title, text, onRetry }: { title: string; text: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-2 rounded-panel border border-bad/40 bg-bad/5 p-6">
      <CircleAlert className="size-5 text-bad" /><p className="font-display font-semibold">{title}</p><p className="max-w-prose text-sm text-ink-2">{text}</p>
      {onRetry && <Button size="sm" className="mt-2" onClick={onRetry}>Coba lagi</Button>}
    </div>
  );
}
export const Notice = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <p className={cn("flex items-start gap-2 text-xs leading-relaxed text-ink-3", className)}><TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-warn" /><span>{children}</span></p>
);

export function Accordion({ items, defaultOpen, multiple = true }: { items: { id: string; title: React.ReactNode; body: React.ReactNode }[]; defaultOpen?: string[]; multiple?: boolean }) {
  const inner = items.map((i) => (
    <A.Item key={i.id} value={i.id} className="border-b border-line last:border-0">
      <A.Header><A.Trigger className="group flex w-full items-center justify-between gap-3 py-3 text-left font-display text-sm font-semibold hover:text-accent">{i.title}<ChevronDown className="size-4 shrink-0 text-ink-3 transition-transform group-data-[state=open]:rotate-180" /></A.Trigger></A.Header>
      <A.Content className="overflow-hidden"><div className="pb-4 text-sm text-ink-2">{i.body}</div></A.Content>
    </A.Item>
  ));
  return multiple ? <A.Root type="multiple" defaultValue={defaultOpen}>{inner}</A.Root> : <A.Root type="single" collapsible defaultValue={defaultOpen?.[0]}>{inner}</A.Root>;
}
