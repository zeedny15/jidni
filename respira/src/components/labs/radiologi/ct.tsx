"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Viewer, type VView } from "@/components/viewer/viewer";
import { Segmented, Slider, Switch } from "@/components/ui/controls";
import { Skeleton } from "@/components/ui/misc";
import { CT, WINDOWS, type RImg, type WinId } from "@/data/cases";
import { asset, cn, fmt } from "@/lib/utils";

const cache = new Map<string, Promise<Uint8Array>>();
/** Mendekode irisan CT 8-bit (HU = piksel × 1500/255 − 1100). */
function slice(id: string, f: string, w: number, h: number) {
  const k = `${id}/${f}`; let p = cache.get(k);
  if (!p) {
    p = (async () => { const im = new Image(); im.src = asset(`/radiology/${k}.webp`); await im.decode(); const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d", { willReadFrequently: true })!; g.drawImage(im, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data, o = new Uint8Array(w * h); for (let i = 0; i < o.length; i++) o[i] = d[i * 4]; return o; })();
    p.catch(() => cache.delete(k)); cache.set(k, p);
  }
  return p;
}
const pad = (n: number) => String(n).padStart(2, "0");
export function CtViewer({ img, view, onView, active, onActive, className, sync, onSync }: { img: RImg; view?: VView; onView?: (v: VView) => void; active: number | null; onActive: (i: number | null) => void; className?: string; sync?: number; onSync?: (n: number) => void }) {
  const m = CT[img.id], [plane, setPlane] = useState<"a" | "k">("a"), [ax, setAx] = useState(img.start ?? 20), [co, setCo] = useState(7), [win, setWin] = useState<WinId | "atur">(img.win ?? "paru"), [C, setC] = useState(WINDOWS[img.win ?? "paru"].c), [Wd, setW] = useState(WINDOWS[img.win ?? "paru"].w), [mask, setMask] = useState(!!img.mask);
  const A = plane === "a", n = A ? m.n : m.nk, i = A ? sync ?? ax : co, w = m.size, h = A ? m.size : m.kh, set = (v: number) => { const c = Math.max(0, Math.min(n - 1, v)); if (A) { setAx(c); onSync?.(c); } else setCo(c); };
  const cv = useRef<HTMLCanvasElement>(null), scout = useRef<HTMLCanvasElement>(null), [ready, setReady] = useState(false), [done, setDone] = useState(0);
  const lut = useMemo(() => { const o = new Uint8ClampedArray(256); for (let p = 0; p < 256; p++) o[p] = (((p * 1500) / 255 - 1100 - (C - Wd / 2)) / Wd) * 255; return o; }, [C, Wd]);
  useEffect(() => { let live = true, c = 0; (async () => { const ord = Array.from({ length: n }, (_, q) => q).sort((a, b) => Math.abs(a - i) - Math.abs(b - i)); for (const q of ord) { if (!live) return; try { await slice(img.id, `${plane}${pad(q)}`, w, h); } catch { /* irisan dilewati */ } if (live) setDone(++c / n); } })(); return () => { live = false; }; }, [img.id, plane, n, w, h]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    let live = true;
    slice(img.id, `${plane}${pad(i)}`, w, h).then((d) => { const c = cv.current; if (!live || !c) return; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const g = c.getContext("2d")!, im = g.createImageData(w, h), T = 25.5; for (let q = 0; q < d.length; q++) { const v = lut[d[q]], k = q * 4, y = (q / w) | 0, x = q - y * w, body = d[q] < T && d[q] > 3 && inside(d, x, y, w, h); if (mask && body) { im.data[k] = 40 + v * 0.4; im.data[k + 1] = 150 + v * 0.3; im.data[k + 2] = 230; } else im.data[k] = im.data[k + 1] = im.data[k + 2] = v; im.data[k + 3] = 255; } g.putImageData(im, 0, 0); setReady(true); }).catch(() => undefined);
    return () => { live = false; };
  }, [img.id, plane, i, lut, mask, w, h]);
  useEffect(() => { let live = true; slice(img.id, "k07", m.size, m.kh).then((d) => { const c = scout.current; if (!live || !c) return; c.width = m.size; c.height = m.kh; const g = c.getContext("2d")!, im = g.createImageData(m.size, m.kh); for (let q = 0; q < d.length; q++) { const v = (((d[q] * 1500) / 255 - 1100 + 1350) / 1500) * 255; im.data[q * 4] = im.data[q * 4 + 1] = im.data[q * 4 + 2] = v; im.data[q * 4 + 3] = 255; } g.putImageData(im, 0, 0); }).catch(() => undefined); return () => { live = false; }; }, [img.id, m.size, m.kh]);
  const idx = img.labels.map((l, q) => ({ l, q })).filter(({ l }) => A && l.s === i), lab = idx.map(({ l }) => l);
  const act = active === null ? null : idx.findIndex(({ q }) => q === active);
  const lastA = useRef<number | null>(null);
  // Label dipilih di panel induk; penampil melompat ke irisannya dan memberi tahu penampil pembanding.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { if (active === lastA.current) return; lastA.current = active; const s = active !== null ? img.labels[active]?.s : undefined; if (s !== undefined && s !== i) { setPlane("a"); setAx(s); onSync?.(s); } }, [active, img.labels, i, onSync]);
  const marks = [...new Set(img.labels.map((l) => l.s!))];
  return (
    <Viewer id={`${img.id}-${plane}${pad(i)}`} w={w} h={h} alt={`CT toraks ${img.label}, irisan ${A ? "aksial" : "koronal"} ${i + 1} dari ${n}`} view={view} onView={onView} labels={lab} active={act !== null && act >= 0 ? act : null} onActive={(q) => onActive(q === null ? null : idx[q].q)} unit={{ per: m.mm, name: "mm" }} filters={false} onStep={(d) => set(i + d)} className={className}
      corner={<><p>{A ? "Aksial" : "Koronal"} {i + 1}/{n}</p><p>C {C} · W {Wd} HU</p><p>{fmt(m.th, 1)} mm · {m.kvp} kVp</p></>}
      bar={<div className="shrink-0 space-y-2.5 border-t border-line bg-panel px-3 py-2.5">
        <div className="flex items-end gap-3">
          <div className="min-w-0 flex-1"><Slider label={A ? "Irisan (atas ke bawah)" : "Irisan (depan ke belakang)"} value={i + 1} min={1} max={n} step={1} onChange={(v) => set(v - 1)} />{A && !!marks.length && <div className="mt-1.5 flex flex-wrap gap-1 text-xs text-ink-3">Irisan berlabel:{marks.map((s) => <button key={s} type="button" onClick={() => set(s)} className={cn("num rounded px-1.5 text-accent hover:underline", s === i && "bg-accent/15")}>{s + 1}</button>)}</div>}</div>
          <div aria-hidden className="relative hidden w-16 shrink-0 overflow-hidden rounded border border-line-2 sm:block"><canvas ref={scout} className="block w-full" />{A && <span className="absolute inset-x-0 h-px bg-accent shadow-[0_0_4px_#35c6d9]" style={{ top: `${(-m.zs[i] / (m.kh * m.mm)) * 100}%` }} />}</div>
        </div>
        <div className="flex flex-wrap items-center gap-2"><Segmented size="sm" label="Bidang" value={plane} onChange={(v) => { setReady(false); setDone(0); setPlane(v as "a" | "k"); }} options={[{ value: "a", label: "Aksial" }, { value: "k", label: "Koronal" }]} /><Segmented size="sm" wrap label="Jendela" value={win} onChange={(v) => { setWin(v as WinId); if (v !== "atur") { setC(WINDOWS[v as WinId].c); setW(WINDOWS[v as WinId].w); } }} options={[...Object.entries(WINDOWS).map(([k, x]) => ({ value: k, label: x.label })), { value: "atur", label: "Atur sendiri" }]} />{done < 1 && <span className="num text-xs text-ink-3" role="status">memuat {fmt(done * 100)}%</span>}</div>
        {win === "atur" && <div className="grid gap-3 sm:grid-cols-2"><Slider label="Pusat (C)" value={C} min={-1000} max={350} step={10} unit="HU" onChange={setC} /><Slider label="Lebar (W)" value={Wd} min={100} max={1500} step={10} unit="HU" onChange={setW} /></div>}
        <Switch label="Warnai densitas di bawah −950 HU" checked={mask} onChange={setMask} />
      </div>}>
      <><canvas ref={cv} style={{ opacity: ready ? 1 : 0 }} />{!ready && <div className="absolute inset-0 p-10"><Skeleton className="h-full" /></div>}</>
    </Viewer>
  );
}
/** Menyaring udara luar tubuh: piksel dianggap di dalam bila ada jaringan padat di keempat arah. */
function inside(d: Uint8Array, x: number, y: number, w: number, h: number) {
  const D = 150; let a = 0;
  for (let q = x; q >= 0; q -= 6) if (d[y * w + q] > D) { a++; break; } for (let q = x; q < w; q += 6) if (d[y * w + q] > D) { a++; break; }
  if (a < 2) return false; for (let q = y; q >= 0; q -= 6) if (d[q * w + x] > D) { a++; break; }
  if (a < 3) return false; for (let q = y; q < h; q += 6) if (d[q * w + x] > D) return true; return false;
}
