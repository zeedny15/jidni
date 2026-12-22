"use client";
import { useId } from "react";
import { Select as RS, Slider as RSl, Switch as RSw, ToggleGroup } from "radix-ui";
import { Check, ChevronDown, Info } from "lucide-react";
import { cn, fmt } from "@/lib/utils";
import { Tip } from "./overlay";

export function Slider({ label, value, onChange, min, max, step = 1, unit = "", digits = 0, hint, disabled, format, className, mark }: {
  label: string; value: number; onChange: (v: number) => void; min: number; max: number; step?: number; unit?: string; digits?: number; hint?: string; disabled?: boolean; format?: (v: number) => string; className?: string; mark?: number;
}) {
  const id = useId();
  const txt = format ? format(value) : fmt(value, digits);
  return (
    <div className={cn("group", disabled && "opacity-45", className)}>
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <span id={id} className="flex items-center gap-1 text-[13px] text-ink-2">
          {label}
          {hint && (
            <Tip text={hint}>
              <button type="button" className="text-ink-3 hover:text-accent" aria-label={`Penjelasan ${label}`}><Info className="size-3.5" /></button>
            </Tip>
          )}
        </span>
        <span className="num text-[13px] font-medium text-ink">{txt}{unit && <span className="ml-1 text-[11px] text-ink-3">{unit}</span>}</span>
      </div>
      <RSl.Root className="relative flex h-6 touch-none select-none items-center" value={[value]} min={min} max={max} step={step} disabled={disabled} onValueChange={(v) => onChange(v[0])}>
        <RSl.Track className="relative h-1 grow overflow-hidden rounded-full bg-line-2">
          <RSl.Range className="absolute h-full rounded-full bg-accent" />
        </RSl.Track>
        {mark !== undefined && <span aria-hidden className="pointer-events-none absolute top-1/2 h-3 w-px -translate-y-1/2 bg-ink-3" style={{ left: `${((mark - min) / (max - min)) * 100}%` }} />}
        <RSl.Thumb aria-labelledby={id} aria-valuetext={`${txt} ${unit}`} className="block size-4 rounded-full border-2 border-accent bg-bg shadow transition-transform hover:scale-125 focus-visible:scale-125" />
      </RSl.Root>
    </div>
  );
}

export function Switch({ label, checked, onChange, desc, disabled }: { label: string; checked: boolean; onChange: (v: boolean) => void; desc?: string; disabled?: boolean }) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-3 py-1">
      <label htmlFor={id} className="min-w-0 text-[13px] text-ink-2">{label}{desc && <span className="block text-xs text-ink-3">{desc}</span>}</label>
      <RSw.Root id={id} checked={checked} onCheckedChange={onChange} disabled={disabled} className="h-5 w-9 shrink-0 rounded-full bg-line-2 transition-colors data-[state=checked]:bg-accent disabled:opacity-40">
        <RSw.Thumb className="block size-4 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[18px]" />
      </RSw.Root>
    </div>
  );
}

export interface Opt { value: string; label: React.ReactNode; aria?: string; disabled?: boolean }
export function Segmented({ value, onChange, options, label, size = "md", className, wrap }: { value: string; onChange: (v: string) => void; options: Opt[]; label: string; size?: "sm" | "md"; className?: string; wrap?: boolean }) {
  return (
    <ToggleGroup.Root type="single" aria-label={label} value={value} onValueChange={(v) => v && onChange(v)} className={cn("inline-flex max-w-full gap-0.5 rounded-xl border border-line bg-bg-2/70 p-1", wrap ? "flex-wrap" : "thin-scroll overflow-x-auto", className)}>
      {options.map((o) => (
        <ToggleGroup.Item key={o.value} value={o.value} aria-label={o.aria} disabled={o.disabled} className={cn("flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg font-medium text-ink-2 transition-colors hover:text-ink data-[state=on]:bg-panel-2 data-[state=on]:text-ink data-[state=on]:shadow-sm disabled:opacity-40", size === "sm" ? "h-7 px-2.5 text-xs" : "h-8 px-3 text-[13px]")}>{o.label}</ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}

export function Select({ value, onChange, options, label, className }: { value: string; onChange: (v: string) => void; options: { value: string; label: string; group?: string }[]; label: string; className?: string }) {
  const groups = [...new Set(options.map((o) => o.group ?? ""))];
  return (
    <RS.Root value={value} onValueChange={onChange}>
      <RS.Trigger aria-label={label} className={cn("flex h-10 w-full items-center justify-between gap-2 rounded-xl border border-line bg-panel px-3 text-left text-sm hover:border-line-2", className)}>
        <span className="truncate"><RS.Value /></span><RS.Icon><ChevronDown className="size-4 text-ink-3" /></RS.Icon>
      </RS.Trigger>
      <RS.Portal>
        <RS.Content position="popper" sideOffset={6} className="z-[80] max-h-[min(420px,var(--radix-select-content-available-height))] w-[var(--radix-select-trigger-width)] min-w-56 overflow-hidden rounded-xl border border-line-2 bg-panel shadow-2xl">
          <RS.Viewport className="p-1">
            {groups.map((g) => (
              <RS.Group key={g}>
                {g && <RS.Label className="px-3 pb-1 pt-2 text-xs text-ink-3">{g}</RS.Label>}
                {options.filter((o) => (o.group ?? "") === g).map((o) => (
                  <RS.Item key={o.value} value={o.value} className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm text-ink-2 outline-none data-[highlighted]:bg-wash data-[highlighted]:text-ink data-[state=checked]:text-ink">
                    <RS.ItemText>{o.label}</RS.ItemText><RS.ItemIndicator><Check className="size-4 text-accent" /></RS.ItemIndicator>
                  </RS.Item>
                ))}
              </RS.Group>
            ))}
          </RS.Viewport>
        </RS.Content>
      </RS.Portal>
    </RS.Root>
  );
}
