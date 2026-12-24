"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, ChevronDown, LoaderCircle, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ComponentProps, type ReactNode } from "react";
import { useT } from "@/client/i18n";

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

/** The one easing used everywhere: quick to respond, slow to settle, like something moving in liquid. */
export const LIQUID = { type: "spring", stiffness: 260, damping: 30, mass: 0.9 } as const;

/* ---------- buttons ---------- */

const VARIANTS = {
  strong: "bg-strong text-on-strong hover:brightness-110 shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_10px_22px_-14px_var(--shade)]",
  glass: "bg-field text-ink shadow-[inset_0_0_0_1px_var(--line-strong)] hover:bg-hover",
  quiet: "text-soft hover:text-ink hover:bg-hover",
  gold: "bg-gold-wash text-gold hover:brightness-95 dark:hover:brightness-125",
  alert: "bg-alert-wash text-alert hover:brightness-95 dark:hover:brightness-125",
} as const;
const SIZES = { sm: "h-9 px-3 text-[0.8438rem] gap-1.5 pointer-coarse:h-11", md: "h-11 px-4 gap-2", lg: "h-12 px-5 text-base gap-2.5" } as const;
const shape = "inline-flex shrink-0 items-center justify-center rounded-control font-[540] whitespace-nowrap select-none transition-[background-color,color,filter,transform] duration-200 active:scale-[0.975] disabled:opacity-45 disabled:active:scale-100";

type Look = { variant?: keyof typeof VARIANTS; size?: keyof typeof SIZES; icon?: LucideIcon; busy?: boolean };

export function Button({ variant = "glass", size = "md", icon: Icon, busy, className, children, type = "button", disabled, ...rest }: Look & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type={type} className={cx(shape, VARIANTS[variant], SIZES[size], className)} disabled={disabled || busy} aria-busy={busy || undefined} {...rest}>
      {busy ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : Icon && <Icon className="size-4 shrink-0" strokeWidth={1.7} aria-hidden />}
      {children}
    </button>
  );
}

export function LinkButton({ variant = "glass", size = "md", icon: Icon, className, children, busy: _busy, ...rest }: Look & ComponentProps<typeof Link>) {
  return (
    <Link className={cx(shape, VARIANTS[variant], SIZES[size], className)} {...rest}>
      {Icon && <Icon className="size-4 shrink-0" strokeWidth={1.7} aria-hidden />}
      {children}
    </Link>
  );
}

export function IconButton({ icon: Icon, label, active, className, size = 44, ...rest }: { icon: LucideIcon; label: string; active?: boolean; size?: 36 | 40 | 44 } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      className={cx(
        "inline-flex shrink-0 items-center justify-center rounded-control transition-[background-color,color,transform] duration-200 active:scale-95 disabled:opacity-40 pointer-coarse:size-11",
        { 36: "size-9", 40: "size-10", 44: "size-11" }[size],
        active ? "bg-gold-wash text-gold" : "text-soft hover:bg-hover hover:text-ink",
        className,
      )}
      {...rest}
    >
      <Icon className="size-[1.15rem]" strokeWidth={1.7} aria-hidden />
    </button>
  );
}

/* ---------- surfaces ---------- */

export function Panel({ title, action, children, className, bodyClass, id }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; bodyClass?: string; id?: string }) {
  return (
    <section id={id} className={cx("glass", className)}>
      {(title || action) && (
        <header className="flex min-h-12 items-center justify-between gap-3 px-5 pt-3">
          <h2 className="title text-[0.9688rem]">{title}</h2>
          {action}
        </header>
      )}
      <div className={cx("px-5 pb-5", !title && !action && "pt-5", bodyClass)}>{children}</div>
    </section>
  );
}

export function PageHeader({ name, description, actions }: { name: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 px-1 md:mb-8">
      <div className="max-w-2xl">
        <h1 className="display text-[clamp(1.65rem,1.2rem+1.6vw,2.35rem)]">
          <span className="text-faint">JARVIS</span> {name}
        </h1>
        {description && <p className="mt-2 text-soft">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function Empty({ icon: Icon, title, children, action }: { icon: LucideIcon; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mx-auto flex max-w-sm flex-col items-center py-8 text-center">
      <Icon className="mb-3 size-7 text-gold" strokeWidth={1.3} aria-hidden />
      <p className="title">{title}</p>
      {children && <p className="mt-1.5 text-soft">{children}</p>}
      {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

export function Problem({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const tr = useT();
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-control bg-alert-wash px-4 py-3 text-alert">
      <p className="min-w-0 flex-1">{message}</p>
      {onRetry && (
        <Button size="sm" variant="alert" onClick={onRetry}>
          {tr("Coba lagi", "Try again")}
        </Button>
      )}
    </div>
  );
}

export const Skeleton = ({ className }: { className?: string }) => <div className={cx("skeleton", className)} aria-hidden />;
export const SkeletonLines = ({ count = 3 }: { count?: number }) => (
  <div className="space-y-3" role="status" aria-label="…">
    {Array.from({ length: count }, (_, i) => (
      <Skeleton key={i} className={cx("h-12", i === count - 1 && "w-3/4")} />
    ))}
  </div>
);

export function Progress({ value, label, className }: { value: number | null; label: string; className?: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={value === null ? undefined : Math.round(value * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cx("h-1 overflow-hidden rounded-full bg-line", className)}
    >
      <div className={cx("h-full rounded-full bg-gold-fill transition-[width] duration-500 ease-out", value === null && "w-1/3 animate-pulse")} style={value === null ? undefined : { width: `${Math.max(2, value * 100)}%` }} />
    </div>
  );
}

/* ---------- form controls ---------- */

export function Field({ label, hint, error, children }: { label: string; hint?: ReactNode; error?: string | null; children: (props: { id: string; "aria-describedby"?: string; "aria-invalid"?: boolean }) => ReactNode }) {
  const id = useId();
  const note = error || hint;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-[540]">
        {label}
      </label>
      {children({ id, "aria-describedby": note ? `${id}-note` : undefined, "aria-invalid": error ? true : undefined })}
      {note && (
        <p id={`${id}-note`} role={error ? "alert" : undefined} className={cx("mt-1.5 text-[0.875rem]", error ? "text-alert" : "text-faint")}>
          {note}
        </p>
      )}
    </div>
  );
}

export function Select({ className, children, ...rest }: ComponentProps<"select">) {
  return (
    <span className={cx("relative block", className)}>
      <select className="input appearance-none pr-9" {...rest}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-faint" aria-hidden />
    </span>
  );
}

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (value: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="relative inline-flex h-11 w-13 shrink-0 items-center disabled:opacity-45"
    >
      <span className={cx("h-7 w-12 rounded-full transition-colors duration-300", checked ? "bg-gold-fill" : "bg-line-strong")} />
      <span className={cx("absolute left-1 size-5 rounded-full bg-white shadow-[0_1px_4px_rgb(0_0_0/0.35)] transition-transform duration-300 ease-out", checked && "translate-x-5")} />
    </button>
  );
}

export function Segmented<V extends string>({ value, options, onChange, label, className }: { value: V; options: { value: V; label: string; icon?: LucideIcon }[]; onChange: (value: V) => void; label: string; className?: string }) {
  const id = useId();
  return (
    <div role="radiogroup" aria-label={label} className={cx("no-scrollbar flex max-w-full gap-0.5 overflow-x-auto rounded-control bg-hover p-1", className)}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cx("relative flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-[0.65rem] px-3 text-[0.875rem] whitespace-nowrap transition-colors pointer-coarse:min-h-11", active ? "text-ink" : "text-soft hover:text-ink")}
          >
            {active && <motion.span layoutId={id} transition={LIQUID} className="absolute inset-0 rounded-[0.65rem] bg-solid shadow-[0_1px_3px_var(--shade-near),inset_0_1px_0_var(--edge)]" />}
            {o.icon && <o.icon className="relative size-4" strokeWidth={1.7} aria-hidden />}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function CheckRow({ checked, onChange, title, detail, disabled }: { checked: boolean; onChange: (value: boolean) => void; title: string; detail?: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="flex min-h-11 w-full items-center gap-3 rounded-control px-2.5 py-2 text-left transition-colors hover:bg-hover disabled:opacity-60"
    >
      <span className={cx("grid size-5 shrink-0 place-items-center rounded-md transition-colors", checked ? "bg-strong text-on-strong" : "shadow-[inset_0_0_0_1.5px_var(--line-strong)]")}>
        {checked && <Check className="size-3.5" strokeWidth={2.6} aria-hidden />}
      </span>
      <span className="min-w-0">
        <span className="block">{title}</span>
        {detail && <span className="block text-[0.875rem] text-faint">{detail}</span>}
      </span>
    </button>
  );
}

/* ---------- windows ---------- */

/** A window above the page: a sheet from below on phones, a floating pane elsewhere. */
export function Dialog({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const tr = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const still = useReducedMotion();
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);
  useEffect(() => {
    const dialog = ref.current;
    if (mounted && dialog && !dialog.open) dialog.showModal();
  }, [mounted]);
  if (!mounted) return null;
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none bg-transparent backdrop:bg-transparent"
    >
      <AnimatePresence onExitComplete={() => setMounted(false)}>
        {open && (
          <motion.div key="veil" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }} className="absolute inset-0 bg-black/25 backdrop-blur-[3px] dark:bg-black/50" onClick={onClose} />
        )}
        {open && (
          <motion.div
            key="pane"
            initial={still ? { opacity: 0 } : { opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={still ? { opacity: 0 } : { opacity: 0, y: 30, transition: { duration: 0.16 } }}
            transition={LIQUID}
            className="pointer-events-none absolute inset-0 flex items-end justify-center sm:items-center sm:p-6"
          >
            <div className={cx("glass glass-raised pointer-events-auto flex max-h-[92dvh] w-full flex-col rounded-b-none pb-[env(safe-area-inset-bottom)] sm:max-h-[86dvh] sm:rounded-b-panel sm:pb-0", wide ? "sm:max-w-3xl" : "sm:max-w-lg")}>
              <header className="flex items-center justify-between gap-4 py-2 pr-2.5 pl-5">
                <h2 className="title text-[1.0625rem]">{title}</h2>
                <IconButton icon={X} label={tr("Tutup", "Close")} onClick={onClose} />
              </header>
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-1 pb-5">{children}</div>
              {footer && <footer className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3.5">{footer}</footer>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </dialog>
  );
}

export function Confirm({ open, title, children, confirm, danger, busy, onConfirm, onClose }: { open: boolean; title: string; children: ReactNode; confirm: string; danger?: boolean; busy?: boolean; onConfirm: () => void; onClose: () => void }) {
  const tr = useT();
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="quiet" onClick={onClose}>
            {tr("Batal", "Cancel")}
          </Button>
          <Button variant={danger ? "alert" : "strong"} busy={busy} onClick={onConfirm}>
            {confirm}
          </Button>
        </>
      }
    >
      <div className="text-soft">{children}</div>
    </Dialog>
  );
}

export interface MenuItem {
  label: string;
  icon?: LucideIcon;
  onSelect: () => void;
  danger?: boolean;
  disabled?: boolean;
}

/** A small list of actions attached to its button. */
export function Menu({ label, icon, items, children, align = "end", size = 40 }: { label: string; icon?: LucideIcon; items: (MenuItem | false | null)[]; children?: ReactNode; align?: "start" | "end"; size?: 36 | 40 | 44 }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [above, setAbove] = useState(false);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", away);
    const rect = list.current?.getBoundingClientRect();
    if (rect && rect.bottom > innerHeight - 12) setAbove(true);
    list.current?.querySelector<HTMLElement>("[role=menuitem]:not(:disabled)")?.focus({ preventScroll: true });
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);
  const move = (by: number) => {
    const all = [...(list.current?.querySelectorAll<HTMLElement>("[role=menuitem]:not(:disabled)") ?? [])];
    all[(all.indexOf(document.activeElement as HTMLElement) + by + all.length) % all.length]?.focus();
  };
  const toggle = () => {
    setAbove(false);
    setOpen((v) => !v);
  };
  return (
    <div
      ref={box}
      className="relative"
      onKeyDown={(e) => {
        if (!open) return;
        if (e.key === "Escape") {
          e.stopPropagation();
          setOpen(false);
          box.current?.querySelector("button")?.focus();
        } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          move(e.key === "ArrowDown" ? 1 : -1);
        } else if (e.key === "Tab") setOpen(false);
      }}
    >
      {children ? (
        <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={toggle} className={cx(shape, VARIANTS.glass, SIZES.md)}>
          {children}
          <ChevronDown className="size-4 text-faint" aria-hidden />
        </button>
      ) : (
        <IconButton icon={icon!} label={label} size={size} aria-haspopup="menu" aria-expanded={open} onClick={toggle} />
      )}
      <AnimatePresence>
        {open && (
          <motion.div
            ref={list}
            role="menu"
            aria-label={label}
            initial={{ opacity: 0, scale: 0.96, y: above ? 4 : -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.1 } }}
            transition={{ duration: 0.16, ease: [0.2, 0.8, 0.2, 1] }}
            className={cx("glass glass-raised absolute z-40 min-w-56 rounded-2xl p-1.5", above ? "bottom-full mb-1.5" : "top-full mt-1.5", align === "end" ? "right-0" : "left-0")}
          >
            {items.map(
              (item) =>
                item && (
                  <button
                    key={item.label}
                    type="button"
                    role="menuitem"
                    disabled={item.disabled}
                    onClick={() => {
                      setOpen(false);
                      item.onSelect();
                    }}
                    className={cx("flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left transition-colors hover:bg-hover focus-visible:bg-hover focus-visible:outline-none disabled:opacity-45 pointer-coarse:min-h-11", item.danger && "text-alert")}
                  >
                    {item.icon && <item.icon className={cx("size-4 shrink-0", !item.danger && "text-soft")} strokeWidth={1.7} aria-hidden />}
                    {item.label}
                  </button>
                ),
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export const Spinner = ({ label }: { label: string }) => (
  <p role="status" className="flex items-center gap-2.5 text-soft">
    <LoaderCircle className="size-4 animate-spin text-gold" aria-hidden />
    {label}
  </p>
);
