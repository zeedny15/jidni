import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export const cn = (...v: ClassValue[]) => twMerge(clsx(v));

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";
/** Path aset publik yang tetap benar bila aplikasi dipasang di subfolder. */
export const asset = (p: string) => `${BASE}${p}`;
export const HIDE_NC = process.env.NEXT_PUBLIC_HIDE_NC === "1";

const cache = new Map<number, Intl.NumberFormat>();
/** Angka gaya Indonesia (koma desimal). */
export function fmt(n: number, d = 0) {
  if (!Number.isFinite(n)) return "–";
  let f = cache.get(d);
  if (!f) cache.set(d, (f = new Intl.NumberFormat("id-ID", { minimumFractionDigits: d, maximumFractionDigits: d })));
  return f.format(Math.abs(n) < 0.5 * 10 ** -d ? 0 : n);
}
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export function timeAgo(ts: number, now = Date.now()) {
  const m = Math.round((now - ts) / 60000);
  if (m < 1) return "baru saja";
  if (m < 60) return `${m} menit lalu`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} jam lalu`;
  const d = Math.round(h / 24);
  return d < 30 ? `${d} hari lalu` : new Date(ts).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
}
