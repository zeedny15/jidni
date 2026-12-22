"use client";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Table2, ChartLine } from "lucide-react";
import { cn, fmt } from "@/lib/utils";

export interface Pt { x: number; y: number }
export interface Series { id: string; label: string; color: string; data: Pt[]; dash?: boolean; width?: number; area?: boolean }
export interface PlotProps {
  title: string; sub?: string; series: Series[]; x: [number, number]; y: [number, number]; xl: string; yl: string;
  xt?: number[]; yt?: number[]; xd?: number; yd?: number; h?: number; marks?: { x: number; y: number; label?: string; color?: string }[];
  refs?: { y?: number; x?: number; label: string }[]; hover?: "x" | "near"; className?: string; bare?: boolean; tableRows?: number; onPick?: (x: number) => void;
}
export function ticks(a: number, b: number, n = 5) {
  const raw = (b - a) / n, m = 10 ** Math.floor(Math.log10(raw)), s = [1, 2, 2.5, 5, 10].map((k) => k * m).find((k) => k >= raw)!;
  const out: number[] = [];
  for (let v = Math.ceil(a / s - 1e-9) * s; v <= b + 1e-9; v += s) out.push(Math.abs(v) < 1e-9 ? 0 : v);
  return out;
}
export function useWidth<T extends HTMLElement>(init = 420) {
  const ref = useRef<T>(null);
  const [w, setW] = useState(init);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(200, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/** Grafik garis SVG dengan sorotan kursor, legenda, dan tampilan tabel. */
export function Plot(p: PlotProps) {
  const { series, x, y, h = 230, hover = "x", xd = 1, yd = 1 } = p;
  const [ref, W] = useWidth<HTMLDivElement>();
  const [cur, setCur] = useState<{ px: number; py: number } | null>(null);
  const [table, setTable] = useState(false);
  const clip = useId();
  const m = { l: 46, r: 14, t: 10, b: 38 };
  const iw = W - m.l - m.r, ih = h - m.t - m.b;
  const X = (v: number) => m.l + ((v - x[0]) / (x[1] - x[0])) * iw, Y = (v: number) => m.t + ih - ((v - y[0]) / (y[1] - y[0])) * ih;
  const xt = p.xt ?? ticks(x[0], x[1], W < 360 ? 4 : 6), yt = p.yt ?? ticks(y[0], y[1], 5);
  const paths = useMemo(() => series.map((s) => s.data.map((d, i) => `${i ? "L" : "M"}${X(d.x).toFixed(1)} ${Y(d.y).toFixed(1)}`).join("")), [series, W, h, x[0], x[1], y[0], y[1]]); // eslint-disable-line react-hooks/exhaustive-deps
  const hit = useMemo(() => {
    if (!cur) return null;
    return series.map((s) => {
      let best: Pt | null = null, bd = Infinity;
      for (const d of s.data) { const dx = X(d.x) - cur.px, dy = hover === "near" ? Y(d.y) - cur.py : 0, k = dx * dx + dy * dy; if (k < bd) { bd = k; best = d; } }
      return best && (hover === "near" ? bd < 1600 : Math.abs(X(best.x) - cur.px) < 14) ? { s, d: best } : null;
    }).filter(Boolean) as { s: Series; d: Pt }[];
  }, [cur, series, hover, W, h]); // eslint-disable-line react-hooks/exhaustive-deps
  const hx = hit?.[0] ? X(hit[0].d.x) : null;
  const move = (e: React.PointerEvent<SVGSVGElement>) => { const r = e.currentTarget.getBoundingClientRect(); setCur({ px: ((e.clientX - r.left) / r.width) * W, py: ((e.clientY - r.top) / r.height) * h }); };
  const key = (e: React.KeyboardEvent) => { if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return; e.preventDefault(); const d = (e.key === "ArrowRight" ? 1 : -1) * iw * 0.03; setCur((c) => ({ px: Math.min(W - m.r, Math.max(m.l, (c?.px ?? m.l) + d)), py: c?.py ?? m.t + ih / 2 })); };
  return (
    <figure className={cn(!p.bare && "rounded-panel border border-line bg-panel p-4", p.className)}>
      <figcaption className="mb-1 flex items-start justify-between gap-3">
        <div><p className="font-display text-sm font-semibold text-ink">{p.title}</p>{p.sub && <p className="text-xs text-ink-3">{p.sub}</p>}</div>
        <button type="button" onClick={() => setTable(!table)} className="grid size-7 shrink-0 place-items-center rounded-lg text-ink-3 hover:bg-wash hover:text-ink" aria-label={table ? "Tampilkan grafik" : "Tampilkan tabel data"} title={table ? "Grafik" : "Tabel data"}>{table ? <ChartLine className="size-4" /> : <Table2 className="size-4" />}</button>
      </figcaption>
      {series.length > 1 && <ul className="mb-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-2">{series.map((s) => <li key={s.id} className="flex items-center gap-1.5"><svg width="16" height="4" aria-hidden><line x1="0" x2="16" y1="2" y2="2" stroke={s.color} strokeWidth="2.500" strokeDasharray={s.dash ? "4 3" : undefined} /></svg>{s.label}</li>)}</ul>}
      <div ref={ref} className="relative">
        {table ? <DataTable {...p} h={h} /> : (
          <svg viewBox={`0 0 ${W} ${h}`} width="100%" height={h} role="img" aria-label={`${p.title}. Sumbu x ${p.xl}, sumbu y ${p.yl}.`} tabIndex={0} className="block touch-pan-y select-none" onPointerMove={move} onPointerLeave={() => setCur(null)} onKeyDown={key} onBlur={() => setCur(null)} onClick={() => p.onPick && hit?.[0] && p.onPick(hit[0].d.x)}>
            <defs><clipPath id={clip}><rect x={m.l} y={m.t - 4} width={iw} height={ih + 8} /></clipPath></defs>
            {yt.map((v) => <g key={v}><line x1={m.l} x2={W - m.r} y1={Y(v)} y2={Y(v)} stroke="var(--line)" /><text x={m.l - 7} y={Y(v) + 3.5} textAnchor="end" className="num fill-ink-3 text-[10px]">{fmt(v, v % 1 ? 1 : 0)}</text></g>)}
            {xt.map((v) => <text key={v} x={X(v)} y={h - 20} textAnchor="middle" className="num fill-ink-3 text-[10px]">{fmt(v, v % 1 ? 1 : 0)}</text>)}
            {y[0] < 0 && y[1] > 0 && <line x1={m.l} x2={W - m.r} y1={Y(0)} y2={Y(0)} stroke="var(--line-2)" />}
            <text x={m.l + iw / 2} y={h - 4} textAnchor="middle" className="fill-ink-3 text-[10.5px]">{p.xl}</text>
            <text transform={`translate(11 ${m.t + ih / 2}) rotate(-90)`} textAnchor="middle" className="fill-ink-3 text-[10.5px]">{p.yl}</text>
            <g clipPath={`url(#${clip})`}>
              {series.map((s, i) => s.area && <path key={s.id + "a"} d={`${paths[i]}L${X(s.data.at(-1)!.x)} ${Y(Math.max(0, y[0]))}L${X(s.data[0].x)} ${Y(Math.max(0, y[0]))}Z`} fill={s.color} opacity=".1" />)}
              {series.map((s, i) => <path key={s.id} d={paths[i]} fill="none" stroke={s.color} strokeWidth={s.width ?? 2} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={s.dash ? "5 4" : undefined} />)}
            </g>
            {p.refs?.map((r) => r.y !== undefined
              ? <g key={r.label}><line x1={m.l} x2={W - m.r} y1={Y(r.y)} y2={Y(r.y)} stroke="var(--ink-2)" strokeWidth="1.500" strokeDasharray="6 4" /><text x={W - m.r} y={Y(r.y) - 5} textAnchor="end" className="fill-ink-2 text-[10px]">{r.label}</text></g>
              : <g key={r.label}><line x1={X(r.x!)} x2={X(r.x!)} y1={m.t} y2={m.t + ih} stroke="var(--ink-2)" strokeWidth="1.500" strokeDasharray="6 4" /><text x={X(r.x!) + (X(r.x!) > W * 0.7 ? -5 : 5)} y={m.t + 10} textAnchor={X(r.x!) > W * 0.7 ? "end" : "start"} className="fill-ink-2 text-[10px]">{r.label}</text></g>)}
            {p.marks?.filter((k) => k.x >= x[0] && k.x <= x[1]).map((k, i) => <g key={i}><circle cx={X(k.x)} cy={Y(k.y)} r="5" fill={k.color ?? "var(--c1)"} stroke="var(--panel)" strokeWidth="2" />{k.label && <text x={X(k.x) + (X(k.x) > W * 0.65 ? -9 : 9)} y={Y(k.y) + (Y(k.y) < 30 ? 14 : -7)} textAnchor={X(k.x) > W * 0.65 ? "end" : "start"} className="fill-ink text-[11px] font-medium">{k.label}</text>}</g>)}
            {hit && hit.length > 0 && hx !== null && <g pointerEvents="none">{hover === "x" && <line x1={hx} x2={hx} y1={m.t} y2={m.t + ih} stroke="var(--line-2)" />}{hit.map(({ s, d }) => <circle key={s.id} cx={X(d.x)} cy={Y(d.y)} r="4" fill={s.color} stroke="var(--panel)" strokeWidth="2" />)}</g>}
          </svg>
        )}
        {!table && hit && hit.length > 0 && hx !== null && (
          <div className="pointer-events-none absolute z-10 min-w-28 rounded-lg border border-line-2 bg-panel px-2.5 py-1.5 text-xs shadow-xl" style={{ top: 6, ...(hx > W / 2 ? { right: W - hx + 10 } : { left: hx + 10 }) }}>
            <p className="num text-[11px] text-ink-3">{hover === "x" ? `${fmt(hit[0].d.x, xd)} · ${p.xl}` : p.xl}</p>
            {hit.map(({ s, d }) => <p key={s.id} className="flex items-center gap-1.5 whitespace-nowrap"><span className="h-0.5 w-3 rounded" style={{ background: s.color }} /><b className="num font-semibold text-ink">{hover === "near" ? `${fmt(d.x, xd)} ; ${fmt(d.y, yd)}` : fmt(d.y, yd)}</b><span className="text-ink-3">{series.length > 1 ? s.label : p.yl}</span></p>)}
          </div>
        )}
      </div>
    </figure>
  );
}
function DataTable({ series, xl, yl, xd = 1, yd = 1, h = 230, tableRows = 12 }: PlotProps) {
  return (
    <div className="thin-scroll overflow-auto rounded-lg border border-line" style={{ height: h }}>
      <table className="num w-full text-left text-xs">
        <thead className="sticky top-0 bg-panel-2 text-ink-2"><tr><th className="px-2 py-1 font-medium">{xl}</th>{series.map((s) => <th key={s.id} className="px-2 py-1 font-medium">{series.length > 1 ? s.label : yl}</th>)}</tr></thead>
        <tbody>{Array.from({ length: tableRows + 1 }, (_, i) => { const at = (s: Series) => s.data[Math.round((i / tableRows) * (s.data.length - 1))]; return <tr key={i} className="border-t border-line"><td className="px-2 py-1 text-ink-3">{fmt(at(series[0]).x, xd)}</td>{series.map((s) => <td key={s.id} className="px-2 py-1">{fmt(at(s).y, yd)}</td>)}</tr>; })}</tbody>
      </table>
    </div>
  );
}

export function Stat({ label, value, unit, note, tone, className }: { label: string; value: string; unit?: string; note?: string; tone?: "good" | "warn" | "bad"; className?: string }) {
  return (
    <div className={cn("min-w-0", className)}>
      <p className="truncate text-xs text-ink-3">{label}</p>
      <p className="num text-xl font-medium leading-tight text-ink">{value}{unit && <span className="ml-1 text-xs text-ink-3">{unit}</span>}</p>
      {note && <p className={cn("text-xs", tone === "good" ? "text-good" : tone === "warn" ? "text-warn" : tone === "bad" ? "text-bad" : "text-ink-3")}>{note}</p>}
    </div>
  );
}
