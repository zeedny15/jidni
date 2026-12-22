"use client";
import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const styles = cva(
  "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap font-medium transition-[background,color,border,transform,opacity] duration-150 active:translate-y-px disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-accent text-on-accent hover:brightness-110",
        soft: "border border-line bg-panel text-ink hover:border-line-2 hover:bg-panel-2",
        ghost: "text-ink-2 hover:bg-wash hover:text-ink",
        glass: "glass text-ink hover:border-line-2",
        danger: "border border-bad/40 text-bad hover:bg-bad/10",
      },
      size: { sm: "h-8 rounded-lg px-3 text-[13px]", md: "h-10 rounded-xl px-4 text-sm", lg: "h-12 rounded-2xl px-6 text-[15px]", icon: "size-10 rounded-xl", iconsm: "size-8 rounded-lg" },
      active: { true: "!border-accent/60 !bg-wash !text-accent", false: "" },
    },
    defaultVariants: { variant: "soft", size: "md", active: false },
  },
);
export interface ButtonProps extends Omit<React.ComponentProps<"button">, "color">, VariantProps<typeof styles> { asChild?: boolean }
export function Button({ className, variant, size, active, asChild, type, ...p }: ButtonProps) {
  const C = asChild ? Slot.Root : "button";
  return <C type={asChild ? undefined : (type ?? "button")} aria-pressed={active ?? undefined} className={cn(styles({ variant, size, active }), className)} {...p} />;
}
