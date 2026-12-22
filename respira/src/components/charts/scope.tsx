"use client";
import { useEffect, useRef } from "react";
import { useWidth } from "./plot";
import { fmt } from "@/lib/utils";

export interface ScopePoint { t: number; y: number }
/** Layar gelombang bergulir (gaya monitor): data dibaca langsung dari ref agar tidak memicu render ulang React. */
export function Scope({ title, unit, color, range, getData, now, span = 12, h = 130, zero = true, extra, digits = 0 }: {
  title: string; unit: string; color: string; range: [number, number]; getData: () => ScopePoint[]; now: () => number; span?: number; h?: number; zero?: boolean; digits?: number;
  extra?: (ctx: CanvasRenderingContext2D, X: (t: number) => number, Y: (v: number) => number, W: number, H: number) => void;
}) {
  const [box, W] = useWidth<HTMLDivElement>(600);
  const cv = useRef<HTMLCanvasElement>(null);
  const live = useRef({ range, extra });
  useEffect(() => { live.current = { range, extra }; });
  useEffect(() => {
    const c = cv.current!, ctx = c.getContext("2d")!;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = W * dpr; c.height = h * dpr;
    let id = 0, lo = live.current.range[0], hi = live.current.range[1];
    const css = (v: string) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
    let col = "", line = "", ink = "", tick = 0;
    const draw = () => {
      id = requestAnimationFrame(draw);
      if (tick++ % 60 === 0) { col = color.startsWith("--") ? css(color) : color; line = css("--line"); ink = css("--ink-3"); }
      const r = live.current.range;
      lo += (r[0] - lo) * 0.12; hi += (r[1] - hi) * 0.12;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, h);
      const t1 = now(), sweep = t1 % span, L = 40, iw = W - L - 6;
      const X = (t: number) => L + ((((t % span) + span) % span) / span) * iw, Y = (v: number) => 8 + (1 - (v - lo) / (hi - lo)) * (h - 16);
      ctx.font = '10px "Geist Mono Variable", monospace'; ctx.textAlign = "right"; ctx.lineWidth = 1;
      for (let i = 0; i <= 2; i++) { const v = r[0] + ((r[1] - r[0]) * i) / 2; ctx.strokeStyle = line; ctx.beginPath(); ctx.moveTo(L, Y(v)); ctx.lineTo(W - 6, Y(v)); ctx.stroke(); ctx.fillStyle = ink; ctx.fillText(fmt(v, digits), L - 6, Y(v) + 3); }
      if (zero && lo < 0) { ctx.strokeStyle = ink; ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.moveTo(L, Y(0)); ctx.lineTo(W - 6, Y(0)); ctx.stroke(); ctx.globalAlpha = 1; }
      live.current.extra?.(ctx, X, Y, W, h);
      const d = getData(), gap = span * 0.035, t0 = t1 - span + gap;
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.lineJoin = "round"; ctx.beginPath();
      let pen = false, px = -1;
      for (const q of d) { if (q.t < t0) continue; const x = X(q.t); if (!pen || x < px) ctx.moveTo(x, Y(q.y)); else ctx.lineTo(x, Y(q.y)); pen = true; px = x; }
      ctx.stroke();
      const last = d[d.length - 1];
      if (last) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(X(last.t), Y(last.y), 3.5, 0, 7); ctx.fill(); }
      void sweep;
    };
    draw();
    return () => cancelAnimationFrame(id);
  }, [W, h, color, span, getData, now, zero, digits]);
  return (
    <figure className="min-w-0">
      <figcaption className="flex items-center gap-2 text-xs text-ink-2"><span aria-hidden className="h-0.5 w-4 rounded" style={{ background: color.startsWith("--") ? `var(${color})` : color }} />{title}<span className="text-ink-3">{unit}</span></figcaption>
      <div ref={box}><canvas ref={cv} role="img" aria-label={`Gelombang ${title} terhadap waktu, satuan ${unit}`} style={{ width: "100%", height: h, display: "block" }} /></div>
    </figure>
  );
}
