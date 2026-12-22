"use client";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowUpRight, Circle, Contrast, Hand, Maximize, Minimize, Minus, Plus, RotateCcw, Ruler, Tags, Trash2, Type, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider, Switch } from "@/components/ui/controls";
import { Tip } from "@/components/ui/overlay";
import { useFullscreen } from "@/lib/hooks";
import { useHydrated, useStore, type Annot } from "@/lib/store";
import { clamp, cn, fmt } from "@/lib/utils";

/** z = perbesaran relatif terhadap ukuran pas layar; x,y = pusat gambar (0–1). */
export interface VView { z: number; x: number; y: number }
export const FIT: VView = { z: 1, x: 0.5, y: 0.5 };
export interface VLabel { x: number; y: number; t: string; d?: string; r?: number }
type Tool = "geser" | Annot["type"];
const TOOLS: { id: Tool; icon: typeof Hand; label: string }[] = [{ id: "geser", icon: Hand, label: "Geser" }, { id: "panah", icon: ArrowUpRight, label: "Panah" }, { id: "ukur", icon: Ruler, label: "Ukur jarak" }, { id: "lingkar", icon: Circle, label: "Lingkari area" }, { id: "teks", icon: Type, label: "Catatan teks" }];
const NONE: Annot[] = [];

export function Viewer({ id, w, h, alt, children, view: V, onView, labels = [], active = null, onActive, unit, max = 12, className, filters = true, corner, onStep, bar, tools = true }: {
  id: string; w: number; h: number; alt: string; children: React.ReactNode; view?: VView; onView?: (v: VView) => void; labels?: VLabel[]; active?: number | null; onActive?: (i: number | null) => void;
  /** satuan per piksel; tanpa ini jarak ditampilkan relatif terhadap lebar gambar */ unit?: { per: number; name: string }; max?: number; className?: string; filters?: boolean; corner?: React.ReactNode; onStep?: (d: number) => void; bar?: React.ReactNode; tools?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null), box = useRef<HTMLDivElement>(null), [full, toggleFull] = useFullscreen(root), uid = useId(), ready = useHydrated();
  const [S, setS] = useState({ w: 600, h: 420 }), [own, setOwn] = useState<VView>(FIT), v = V ?? own;
  const setV = useCallback((n: VView) => { const c = { z: clamp(n.z, 1, max), x: clamp(n.x, 0, 1), y: clamp(n.y, 0, 1) }; if (onView) onView(c); else setOwn(c); }, [onView, max]);
  const [tool, setTool] = useState<Tool>("geser"), [lab, setLab] = useState(true), [flt, setFlt] = useState(false), [B, setB] = useState(100), [C, setC] = useState(100), [inv, setInv] = useState(false), [draft, setDraft] = useState<Annot | null>(null), [sel, setSel] = useState<string | null>(null), [ease, setEase] = useState(false);
  const annots = useStore((s) => s.annots[id]) ?? NONE, save = useStore((s) => s.setAnnots), list = ready ? annots : NONE;
  useEffect(() => { const el = box.current; if (!el) return; const ro = new ResizeObserver(([e]) => setS({ w: e.contentRect.width, h: e.contentRect.height })); ro.observe(el); return () => ro.disconnect(); }, []);
  const fit = Math.min(S.w / w, S.h / h), k = fit * v.z;
  // batas geser: gambar tidak boleh lepas dari layar
  const bound = useCallback((n: VView) => { const kk = fit * n.z, hx = Math.min(0.5, S.w / 2 / (w * kk)), hy = Math.min(0.5, S.h / 2 / (h * kk)); return { ...n, x: clamp(n.x, hx, 1 - hx), y: clamp(n.y, hy, 1 - hy) }; }, [fit, S, w, h]);
  const P = (x: number, y: number): [number, number] => [S.w / 2 + (x - v.x) * w * k, S.h / 2 + (y - v.y) * h * k];
  const live = useRef({ v, k, S, tool, bound, setV, onStep, fit }); useEffect(() => { live.current = { v, k, S, tool, bound, setV, onStep, fit }; });
  const inv_ = useCallback((cx: number, cy: number): [number, number] => { const r = box.current!.getBoundingClientRect(), L = live.current; return [L.v.x + (cx - r.left - L.S.w / 2) / (w * L.k), L.v.y + (cy - r.top - L.S.h / 2) / (h * L.k)]; }, [w, h]);
  const zoomAt = useCallback((f: number, cx?: number, cy?: number) => {
    const L = live.current, z = clamp(L.v.z * f, 1, max); if (cx === undefined || cy === undefined) return L.setV(L.bound({ ...L.v, z }));
    const [ix, iy] = inv_(cx, cy), r = L.v.z / z; L.setV(L.bound({ z, x: ix + (L.v.x - ix) * r, y: iy + (L.v.y - iy) * r }));
  }, [inv_, max]);
  useEffect(() => {
    const el = box.current!; const wheel = (e: WheelEvent) => { e.preventDefault(); const L = live.current; if (L.onStep && !e.ctrlKey && !e.metaKey) { L.onStep(Math.sign(e.deltaY)); return; } setEase(false); zoomAt(Math.exp(-clamp(e.deltaY, -120, 120) * 0.0022), e.clientX, e.clientY); };
    el.addEventListener("wheel", wheel, { passive: false }); return () => el.removeEventListener("wheel", wheel);
  }, [zoomAt]);
  // fokus ke label yang dipilih dari luar
  const lastActive = useRef<number | null>(null);
  useEffect(() => { if (active === lastActive.current) return; lastActive.current = active; const l = active !== null ? labels[active] : null; if (!l) return; setEase(true); const L = live.current; L.setV(L.bound({ z: Math.max(L.v.z, 1.9), x: l.x, y: l.y })); }, [active, labels]);

  const ptr = useRef(new Map<number, [number, number]>()), pinch = useRef(0), moved = useRef(0);
  const down = (e: React.PointerEvent) => {
    if ((e.target as Element).closest("button,input")) return;
    box.current!.setPointerCapture(e.pointerId); ptr.current.set(e.pointerId, [e.clientX, e.clientY]); moved.current = 0; setEase(false);
    if (ptr.current.size === 2) { const [a, b] = [...ptr.current.values()]; pinch.current = Math.hypot(a[0] - b[0], a[1] - b[1]); setDraft(null); return; }
    if (tool !== "geser") { const [x, y] = inv_(e.clientX, e.clientY); setSel(null); setDraft({ id: `${Date.now()}`, type: tool, x, y, x2: x, y2: y, text: "" }); }
  };
  const move = (e: React.PointerEvent) => {
    const p = ptr.current.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; moved.current += Math.abs(dx) + Math.abs(dy); ptr.current.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptr.current.size === 2) { const [a, b] = [...ptr.current.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch.current) zoomAt(d / pinch.current, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch.current = d; return; }
    if (draft) { const [x, y] = inv_(e.clientX, e.clientY); setDraft({ ...draft, x2: x, y2: y }); return; }
    if (tool === "geser") setV(bound({ ...v, x: v.x - dx / (w * k), y: v.y - dy / (h * k) }));
  };
  const up = (e: React.PointerEvent) => {
    ptr.current.delete(e.pointerId); pinch.current = 0;
    if (draft) { const far = Math.hypot((draft.x2 - draft.x) * w * k, (draft.y2 - draft.y) * h * k) > 8; if (far || draft.type === "teks") { save(id, [...list, draft]); setSel(draft.id); if (draft.type === "teks") setTool("geser"); } setDraft(null); } else if (moved.current < 5 && tool === "geser") { setSel(null); }
  };
  const key = (e: React.KeyboardEvent) => {
    if (e.target !== e.currentTarget) return; const s = 0.12 / v.z; setEase(true);
    const m: Record<string, () => void> = { "+": () => zoomAt(1.3), "=": () => zoomAt(1.3), "-": () => zoomAt(1 / 1.3), "0": () => setV(FIT), ArrowLeft: () => setV(bound({ ...v, x: v.x - s })), ArrowRight: () => setV(bound({ ...v, x: v.x + s })), ArrowUp: () => (onStep ? onStep(-1) : setV(bound({ ...v, y: v.y - s }))), ArrowDown: () => (onStep ? onStep(1) : setV(bound({ ...v, y: v.y + s }))) };
    if (m[e.key]) { e.preventDefault(); m[e.key](); }
  };
  const dist = (a: Annot) => { const d = Math.hypot((a.x2 - a.x) * w, (a.y2 - a.y) * h); if (!unit) return `${fmt((d / w) * 100, 1)}% lebar`; const q = d * unit.per; return unit.name === "µm" && q >= 1000 ? `${fmt(q / 1000, 2)} mm` : `${fmt(q, unit.name === "µm" ? 0 : 1)} ${unit.name}`; };
  const rul = list.filter((a) => a.type === "ukur"), selA = list.find((a) => a.id === sel);
  const bars = useMemo(() => { if (!unit) return null; const target = S.w * 0.18, raw = (target / k) * unit.per, m = 10 ** Math.floor(Math.log10(raw)), n = [1, 2, 5, 10].map((q) => q * m).filter((q) => q <= raw).pop() ?? m; return { px: (n / unit.per) * k, t: unit.name === "µm" && n >= 1000 ? `${n / 1000} mm` : `${n} ${unit.name}` }; }, [unit, S.w, k]);
  const line = (a: Annot, d?: boolean) => {
    const [x1, y1] = P(a.x, a.y), [x2, y2] = P(a.x2, a.y2), on = a.id === sel, st = on ? "#fff" : "#ffd166", hit = { onClick: () => setSel(a.id), className: "pointer-events-auto cursor-pointer" };
    const T = ({ x, y, t }: { x: number; y: number; t: string }) => <text x={x} y={y} fill="#fff" stroke="#07111f" strokeWidth={3.5} paintOrder="stroke" fontSize={12.5} fontWeight={600} className="num">{t}</text>;
    if (a.type === "teks") return <g key={a.id} {...hit}><circle cx={x1} cy={y1} r={5} fill={st} stroke="#07111f" strokeWidth={1.5} /><T x={x1 + 10} y={y1 + 4} t={a.text || (d ? "" : "Catatan")} /></g>;
    if (a.type === "lingkar") return <g key={a.id} {...hit}><ellipse cx={(x1 + x2) / 2} cy={(y1 + y2) / 2} rx={Math.abs(x2 - x1) / 2} ry={Math.abs(y2 - y1) / 2} fill="rgba(255,209,102,.07)" stroke={st} strokeWidth={2} />{a.text && <T x={Math.max(x1, x2) + 6} y={(y1 + y2) / 2 + 4} t={a.text} />}</g>;
    return <g key={a.id} {...hit}><line x1={x1} y1={y1} x2={x2} y2={y2} stroke="transparent" strokeWidth={14} /><line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#07111f" strokeOpacity={0.6} strokeWidth={4} /><line x1={x1} y1={y1} x2={x2} y2={y2} stroke={st} strokeWidth={2} markerEnd={a.type === "panah" ? `url(#${uid}a)` : undefined} />{a.type === "ukur" && <>{[[x1, y1], [x2, y2]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={3.5} fill={st} stroke="#07111f" />)}<T x={(x1 + x2) / 2 + 8} y={(y1 + y2) / 2 - 8} t={`${dist(a)}${a.text ? `, ${a.text}` : ""}`} /></>}{a.type === "panah" && a.text && <T x={x1 + 8} y={y1 + 4} t={a.text} />}</g>;
  };
  const drop = (q: string) => { save(id, list.filter((a) => a.id !== q)); setSel(null); };
  return (
    <div ref={root} className={cn("relative flex min-h-0 flex-col overflow-hidden rounded-panel border border-line bg-black", className)} data-viewer={id}>
      <div ref={box} role="group" aria-roledescription="penampil gambar" aria-label={`${alt}. Tombol panah menggeser, plus dan minus memperbesar, nol mengatur ulang.`} tabIndex={0} onKeyDown={key} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onDoubleClick={(e) => { if (tool === "geser" && !(e.target as Element).closest("button")) { setEase(true); zoomAt(1.8, e.clientX, e.clientY); } }}
        style={{ touchAction: v.z > 1.01 || tool !== "geser" ? "none" : "pan-y" }} className={cn("relative min-h-0 flex-1 select-none overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent", tool === "geser" ? (v.z > 1.01 ? "cursor-grab active:cursor-grabbing" : "cursor-default") : "cursor-crosshair")}>
        <div style={{ width: w, height: h, transformOrigin: "0 0", transform: `translate(${S.w / 2 - v.x * w * k}px,${S.h / 2 - v.y * h * k}px) scale(${k})`, transition: ease ? "transform .32s cubic-bezier(.2,.7,.2,1)" : undefined, filter: `brightness(${B}%) contrast(${C}%)${inv ? " invert(1)" : ""}` }} className="absolute left-0 top-0 [&>*]:block [&>*]:h-full [&>*]:w-full">{children}</div>
        {lab && labels.map((l, i) => { const [x, y] = P(l.x, l.y), on = i === active; return (
          <button key={i} type="button" aria-label={`Label ${i + 1}: ${l.t}`} aria-pressed={on} onClick={() => onActive?.(on ? null : i)} style={{ transform: `translate(${x}px,${y}px) translate(-50%,-50%)`, transition: ease ? "transform .32s cubic-bezier(.2,.7,.2,1)" : undefined }} className="group absolute left-0 top-0 z-[2] grid size-9 place-items-center">
            {on && l.r && <span aria-hidden className="pointer-events-none absolute rounded-full border-2 border-accent bg-accent/10" style={{ width: l.r * 2 * w * k, height: l.r * 2 * w * k }} />}
            <span className={cn("num grid size-6 place-items-center rounded-full border-2 border-white text-[11px] font-semibold shadow-[0_1px_6px_rgba(0,0,0,.6)] transition-colors", on ? "bg-accent text-[#06131f]" : "bg-[#0c1b2d]/90 text-white group-hover:bg-accent group-hover:text-[#06131f]")}>{i + 1}</span>
            <span className={cn("pointer-events-none absolute left-1/2 top-8 z-10 w-max max-w-48 -translate-x-1/2 rounded-lg bg-[#07111f]/92 px-2 py-1 text-xs font-medium leading-snug text-white transition-opacity", on ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100")}>{l.t}</span>
          </button>); })}
        <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full"><defs><marker id={`${uid}a`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill="#ffd166" /></marker></defs>{list.map((a) => line(a))}{draft && line(draft, true)}</svg>
        {bars && <div aria-hidden className="pointer-events-none absolute bottom-3 left-3 text-white [text-shadow:0_0_4px_#000]"><p className="num text-[11px] font-semibold">{bars.t}</p><div className="mt-0.5 h-1.5 border-x-2 border-b-2 border-white shadow-[0_1px_3px_rgba(0,0,0,.7)]" style={{ width: bars.px }} /></div>}
        {corner && <div className="pointer-events-none absolute right-3 top-3 text-right text-[11px] leading-snug text-white/85 [text-shadow:0_0_4px_#000]">{corner}</div>}
        {selA && <div className="glass absolute bottom-3 left-1/2 z-[3] flex w-[min(92%,340px)] -translate-x-1/2 items-center gap-1.5 rounded-xl p-1.5"><input autoFocus={selA.type === "teks"} aria-label="Teks anotasi" maxLength={60} placeholder="Tulis keterangan…" value={selA.text} onChange={(e) => save(id, list.map((a) => (a.id === selA.id ? { ...a, text: e.target.value } : a)))} onKeyDown={(e) => e.key === "Enter" && setSel(null)} className="h-9 min-w-0 flex-1 rounded-lg bg-bg/70 px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent" /><Button size="iconsm" variant="ghost" aria-label="Hapus anotasi" onClick={() => drop(selA.id)}><Trash2 /></Button><Button size="iconsm" variant="ghost" aria-label="Tutup" onClick={() => setSel(null)}><X /></Button></div>}
        {flt && <div className="glass absolute bottom-3 right-3 z-[3] w-60 space-y-3 rounded-2xl p-4"><Slider label="Kecerahan" value={B} min={30} max={220} step={1} unit="%" onChange={setB} /><Slider label="Kontras" value={C} min={30} max={260} step={1} unit="%" onChange={setC} /><Switch label="Balik warna" checked={inv} onChange={setInv} /><Button size="sm" className="w-full" onClick={() => { setB(100); setC(100); setInv(false); }}>Atur ulang</Button></div>}
      </div>
      {bar}
      <div className="flex shrink-0 flex-wrap items-center gap-1 border-t border-line bg-panel p-1.5">
        <Tip text="Perkecil"><Button size="iconsm" variant="ghost" aria-label="Perkecil" disabled={v.z <= 1.001} onClick={() => { setEase(true); zoomAt(1 / 1.5); }}><Minus /></Button></Tip><span className="num w-11 text-center text-xs text-ink-2">{fmt(v.z, 1)}×</span><Tip text="Perbesar"><Button size="iconsm" variant="ghost" aria-label="Perbesar" onClick={() => { setEase(true); zoomAt(1.5); }}><Plus /></Button></Tip><Tip text="Pas layar"><Button size="iconsm" variant="ghost" aria-label="Pas layar" onClick={() => { setEase(true); setV(FIT); onActive?.(null); }}><RotateCcw /></Button></Tip>
        {tools && <><span aria-hidden className="mx-1 h-5 w-px bg-line-2" />{TOOLS.map((t) => <Tip key={t.id} text={t.label}><Button size="iconsm" variant="ghost" active={tool === t.id} aria-pressed={tool === t.id} aria-label={t.label} onClick={() => setTool(t.id)}><t.icon /></Button></Tip>)}{!!list.length && <Tip text="Hapus semua anotasi"><Button size="iconsm" variant="ghost" aria-label="Hapus semua anotasi" onClick={() => { save(id, []); setSel(null); }}><Trash2 /></Button></Tip>}</>}
        <span className="ml-auto flex items-center gap-1">{rul.length >= 2 && <span className="num mr-1 text-xs text-ink-2">garis 1 : garis 2 = {fmt(Math.hypot((rul[0].x2 - rul[0].x) * w, (rul[0].y2 - rul[0].y) * h) / Math.max(1, Math.hypot((rul[1].x2 - rul[1].x) * w, (rul[1].y2 - rul[1].y) * h)), 2)}</span>}
          {!!labels.length && <Tip text={lab ? "Sembunyikan label" : "Tampilkan label"}><Button size="iconsm" variant="ghost" active={lab} aria-pressed={lab} aria-label="Label" onClick={() => setLab(!lab)}><Tags /></Button></Tip>}
          {filters && <Tip text="Kecerahan dan kontras"><Button size="iconsm" variant="ghost" active={flt} aria-pressed={flt} aria-label="Kecerahan dan kontras" onClick={() => setFlt(!flt)}><Contrast /></Button></Tip>}
          <Tip text={full ? "Keluar layar penuh" : "Layar penuh"}><Button size="iconsm" variant="ghost" aria-label={full ? "Keluar layar penuh" : "Layar penuh"} onClick={toggleFull}>{full ? <Minimize /> : <Maximize />}</Button></Tip></span>
      </div>
    </div>
  );
}
