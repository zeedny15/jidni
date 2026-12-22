"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type CameraControlsImpl from "camera-controls";
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, Layers3, Maximize, Minimize, RotateCcw, Scissors, Search, SlidersHorizontal, Tags, Wind } from "lucide-react";
import { DISSECTIONS } from "@/data/dissection";
import { MICRO } from "@/data/micro";
import { NODE_LABEL, SEGMENTS, STRUCTURES, hasNode, segName, structureOf, structureOfNode } from "@/data/anatomy";
import { AnatomyModel, META, type GroupId, type NodeStyle, type Styler } from "@/components/three/anatomy-model";
import { Rig, Tag, type View } from "@/components/three/rig";
import { Stage } from "@/components/three/stage";
import { Airway } from "@/components/three/micro/airway";
import { Acinus } from "@/components/three/micro/acinus";
import { Alveolus } from "@/components/three/micro/alveolus";
import { Membrane } from "@/components/three/micro/membrane";
import { Rich } from "@/components/lesson/rich";
import { Button } from "@/components/ui/button";
import { Segmented, Slider, Switch } from "@/components/ui/controls";
import { Dialog, Tip } from "@/components/ui/overlay";
import { Notice } from "@/components/ui/misc";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { useFullscreen, useWide } from "@/lib/hooks";
import { InfoPanel } from "./panel";

type LayerId = "kulit" | "kerangka" | "otot" | "diafragma" | "pleura" | "paru" | "segmen" | "bronkus" | "pulmonal" | "jantung" | "atas";
const LAYERS: { id: LayerId; label: string; def: number }[] = [
  { id: "kulit", label: "Kulit", def: 0.12 }, { id: "kerangka", label: "Kerangka", def: 0.25 }, { id: "otot", label: "Otot dada dan leher", def: 0 }, { id: "diafragma", label: "Diafragma", def: 1 }, { id: "pleura", label: "Pleura", def: 0 }, { id: "paru", label: "Paru", def: 0.9 }, { id: "segmen", label: "Segmen bronkopulmonal", def: 0 }, { id: "bronkus", label: "Trakea dan bronkus", def: 1 }, { id: "pulmonal", label: "Pembuluh pulmonal", def: 1 }, { id: "jantung", label: "Jantung dan pembuluh besar", def: 0.9 }, { id: "atas", label: "Saluran napas atas", def: 1 },
];
const DEF = Object.fromEntries(LAYERS.map((l) => [l.id, l.def])) as Record<LayerId, number>;
function layerOf(n: string): LayerId {
  if (n === "skin") return "kulit";
  if (["ribs", "sternum", "costal_cartilage", "vertebrae", "discs", "clavicle_scapula", "skull"].includes(n)) return "kerangka";
  if (n === "diaphragm") return "diafragma";
  if (META[n]?.group === "muscles" && n !== "esophagus") return "otot";
  if (n.startsWith("dv_seg")) return "segmen";
  if (n.startsWith("dv_")) return "pleura";
  if (n.startsWith("lobe_")) return "paru";
  if (n.startsWith("bronchus") || n === "trachea" || n === "sk_carina") return "bronkus";
  if (n.startsWith("pa_") || n.startsWith("pv_") || n.startsWith("sk_bronchial")) return "pulmonal";
  if (["heart", "svc", "ivc", "esophagus"].includes(n) || n.startsWith("aorta")) return "jantung";
  return "atas";
}
const NODES = Object.keys(META);
const HIDE_DEFAULT = /^dv_(apex|base|hilum|fissure)/;
const VIEWS: { id: string; label: string; az: number; el: number }[] = [{ id: "a", label: "Depan", az: 0, el: 3 }, { id: "p", label: "Belakang", az: 180, el: 3 }, { id: "r", label: "Kanan", az: -90, el: 3 }, { id: "l", label: "Kiri", az: 90, el: 3 }, { id: "s", label: "Atas", az: 0, el: 80 }, { id: "i", label: "Bawah", az: 0, el: -75 }];
const HOME: View = { az: -14, el: 4, dist: 11.6, at: [0, 0.55, 0] };
const nodeText = (n: string) => (n.startsWith("dv_seg_") || n.startsWith("bronchus_seg_") ? `${segName(n)}, ${(SEGMENTS[n.split("_")[3]] ?? "").toLowerCase()}` : (structureOfNode(n)?.name ?? NODE_LABEL[n] ?? n));
type Mode = "jelajah" | "diseksi" | "mikro";

export function AnatomyLab() {
  const sp = useSearchParams(), router = useRouter(), wide = useWide();
  const mode = (["diseksi", "mikro"].includes(sp.get("mode") ?? "") ? sp.get("mode") : "jelajah") as Mode;
  const sel = structureOf(sp.get("s")), diss = DISSECTIONS.find((d) => d.id === sp.get("d")) ?? DISSECTIONS[0], step = Math.min(diss.steps.length - 1, Math.max(0, Number(sp.get("l") ?? 1) - 1)), micro = MICRO.find((m) => m.id === sp.get("z")) ?? MICRO[0];
  const go = useCallback((q: Record<string, string | null>) => { const n = new URLSearchParams(window.location.search); Object.entries(q).forEach(([k, v]) => (v === null ? n.delete(k) : n.set(k, v))); router.replace(`/anatomi${n.size ? `?${n}` : ""}`, { scroll: false }); }, [router]);
  const { explore, complete } = useStore();
  const [layers, setLayers] = useState(DEF), [node, setNode] = useState<string | null>(null), [hover, setHover] = useState<string | null>(null), [isolate, setIsolate] = useState(false), [breathOn, setBreath] = useState(true), [labels, setLabels] = useState(true), [clip, setClip] = useState<{ axis: "x" | "y" | "z"; at: number; flip?: boolean } | null>(null), [q, setQ] = useState(""), [sheet, setSheet] = useState(false), [side, setSide] = useState(true), [view, setView] = useState<View>(HOME), [vk, setVk] = useState(0), [tone, setTone] = useState(0.15);
  const box = useRef<HTMLDivElement>(null), rig = useRef<CameraControlsImpl>(null), [full, toggleFull] = useFullscreen(box);
  const look = useCallback((v: View) => { setView(v); setVk((k) => k + 1); }, []);
  const D = diss.steps[step];

  const selNodes = useMemo(() => (sel ? NODES.filter((n) => hasNode(sel, n)) : []), [sel]);
  const focus = useCallback((ns: string[], az?: number) => {
    if (!ns.length) return;
    let lo = [9, 9, 9], hi = [-9, -9, -9], big = 0;
    ns.forEach((n) => { const m = META[n], r = m.size * 0.28; big = Math.max(big, m.size); lo = lo.map((v, i) => Math.min(v, m.center[i] - r)); hi = hi.map((v, i) => Math.max(v, m.center[i] + r)); });
    const at = lo.map((v, i) => (v + hi[i]) / 2) as [number, number, number], size = Math.max(big, Math.hypot(...hi.map((v, i) => v - lo[i])));
    look({ az: az ?? (at[2] < -0.35 ? 150 : at[0] < -0.3 ? -28 : at[0] > 0.3 ? 28 : -14), el: 5, dist: Math.max(1.5, size * 1.95), at });
  }, [look]);
  const aim = mode === "diseksi" ? `d:${diss.id}:${step}` : mode === "jelajah" && sel ? `s:${sel.id}` : "", [lastAim, setLastAim] = useState("");
  useEffect(() => { if (mode === "jelajah" && sel) explore(sel.id, sel.name); }, [sel, mode, explore]);
  // Kamera mengikuti pilihan dari URL; disesuaikan saat render agar tidak ada satu bingkai dengan sudut lama.
  if (aim !== lastAim) { setLastAim(aim); if (mode === "diseksi") look(D.view); else if (mode === "jelajah" && selNodes.length) focus(selNodes); }
  useEffect(() => { if (mode === "mikro") explore(micro.structure, structureOf(micro.structure)!.name); }, [mode, micro, explore]);

  const pick = useCallback((n: string | null) => { if (!n) return; const s = structureOfNode(n); setNode(n); if (s) go({ s: s.id, mode: null }); }, [go]);
  const styler = useMemo<Styler>(() => {
    const cache = new Map<string, NodeStyle | null>(), small = selNodes.length > 0 && Math.max(...selNodes.map((n) => META[n].size)) < 2.6;
    const calc = (n: string): NodeStyle | null => {
      if (mode === "diseksi") {
        const hit = D.show.find(([p]) => new RegExp(p).test(n));
        if (!hit) return null;
        const s = hit[1], c = META[n].center;
        const off: [number, number, number] | undefined = s.e ? (n.startsWith("lobe_") ? [0, n.endsWith("UL") ? 0.34 * s.e : n.endsWith("RML") ? -0.02 : -0.26 * s.e, n.endsWith("RML") ? 0.36 * s.e : n.endsWith("LL") ? -0.2 * s.e : 0.04] : [(c[0] - (c[0] < 0 ? -0.64 : 0.66)) * s.e, (c[1] + 0.2) * 0.45 * s.e, (c[2] - 0.05) * s.e]) : undefined;
        return { opacity: s.o, xray: s.x, color: s.c, glow: s.g, off, pick: s.pick };
      }
      const L = layerOf(n), op = layers[L], isSel = !!sel && hasNode(sel, n);
      if (isSel) { const shell = n.startsWith("dv_") && !n.startsWith("dv_seg"), one = node && node !== n && hasNode(sel, node) && (n.startsWith("dv_seg") || n.startsWith("bronchus_seg")); return { opacity: shell ? 0.62 : one ? 0.75 : 1, xray: shell, glow: one ? 0 : shell ? 0.8 : 0.34 }; }
      if (HIDE_DEFAULT.test(n)) return null;
      if (sel && isolate) return null;
      if (op <= 0.02) return null;
      if (sel && sel.nodes.length) { const back = ["kulit", "kerangka", "otot", "diafragma"].includes(L); if (["pleura", "segmen"].includes(L) || (back && small)) return null; return { opacity: Math.min(op, back ? 0.05 : L === "paru" ? 0.1 : 0.11), xray: true, color: "#8fa9bf", pick: !back }; }
      return { opacity: op, xray: op < 0.97, pick: L !== "kulit" || op > 0.6 };
    };
    return (n) => { let v = cache.get(n); if (v === undefined) cache.set(n, (v = calc(n))); return v; };
  }, [mode, D, layers, sel, isolate, node, selNodes]);
  const need = useMemo(() => { const g = new Set<GroupId>(); NODES.forEach((n) => { if (styler(n)) g.add(META[n].group); }); return g; }, [styler]);
  const [loaded, setLoaded] = useState<GroupId[]>([]);
  const fresh = [...need].filter((g) => !loaded.includes(g));
  if (fresh.length) setLoaded([...loaded, ...fresh]);

  const list = STRUCTURES.filter((s) => { const t = q.trim().toLowerCase(); return !t || `${s.name} ${s.latin} ${s.region}`.toLowerCase().includes(t); });
  const regions = [...new Set(list.map((s) => s.region))];
  const structureList = (
    <div className="flex h-full min-h-0 flex-col">
      <div className="p-3 pb-2"><label className="flex h-10 items-center gap-2 rounded-xl border border-line bg-bg-2/70 px-3 focus-within:border-accent"><Search className="size-4 text-ink-3" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari struktur…" aria-label="Cari struktur anatomi" className="w-full bg-transparent text-sm outline-none placeholder:text-ink-3" /></label></div>
      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {regions.map((r) => <div key={r} className="mb-2"><p className="px-2 pb-1 pt-2 text-xs text-ink-3">{r}</p>{list.filter((s) => s.region === r).map((s) => <button key={s.id} type="button" onClick={() => { setNode(null); setSheet(false); go({ s: s.id, mode: null }); }} aria-current={sel?.id === s.id} className={cn("block w-full rounded-lg px-2 py-1.5 text-left text-[13px] text-ink-2 hover:bg-wash hover:text-ink", sel?.id === s.id && mode === "jelajah" && "bg-wash font-medium text-accent")}>{s.name}</button>)}</div>)}
        {!list.length && <p className="px-2 py-4 text-sm text-ink-2">Tidak ada struktur yang cocok. Coba nama Latin atau Indonesia lain.</p>}
      </div>
    </div>
  );
  const layerPanel = (
    <div className="space-y-1 p-3">
      {LAYERS.map((l) => (
        <div key={l.id} className="flex items-center gap-2">
          <button type="button" aria-label={`${layers[l.id] > 0 ? "Sembunyikan" : "Tampilkan"} ${l.label}`} aria-pressed={layers[l.id] > 0} onClick={() => setLayers((s) => ({ ...s, [l.id]: s[l.id] > 0 ? 0 : l.def || (l.id === "pleura" ? 0.45 : 1) }))} className={cn("grid size-8 shrink-0 place-items-center rounded-lg hover:bg-wash", layers[l.id] > 0 ? "text-accent" : "text-ink-3")}>{layers[l.id] > 0 ? <Eye className="size-4" /> : <EyeOff className="size-4" />}</button>
          <Slider className="min-w-0 flex-1" label={l.label} value={Math.round(layers[l.id] * 100)} min={0} max={100} step={5} unit="%" onChange={(v) => setLayers((s) => ({ ...s, [l.id]: v / 100 }))} />
        </div>
      ))}
      <Button size="sm" className="mt-2 w-full" onClick={() => setLayers(DEF)}>Kembalikan lapisan</Button>
    </div>
  );
  const [tab, setTab] = useState("struktur");
  const leftBody = <><div className="px-3 pt-3"><Segmented size="sm" className="w-full" label="Panel" value={tab} onChange={setTab} options={[{ value: "struktur", label: "Struktur" }, { value: "lapisan", label: "Lapisan" }]} /></div><div className="thin-scroll min-h-0 flex-1 overflow-y-auto">{tab === "struktur" ? structureList : layerPanel}</div></>;
  const panel = mode === "jelajah" && sel, right = wide && (panel || mode !== "jelajah") ? 380 : 0, left = wide && side && mode === "jelajah" ? 268 : 0;
  const shift: [number, number] = wide ? [(left - right) / 2, 0] : [0, panel || mode !== "jelajah" ? -120 : 0];
  const breath = useCallback((t: number) => { const p = (t % 4.6) / 4.6; return p < 0.4 ? 0.55 * (0.5 - 0.5 * Math.cos((p / 0.4) * Math.PI)) : 0.55 * Math.exp(-(p - 0.4) * 6.5); }, []);
  const doneStep = () => { if (step < diss.steps.length - 1) go({ l: String(step + 2) }); else complete(`diseksi:${diss.id}`, `Diseksi ${diss.title}`, `/anatomi?mode=diseksi&d=${diss.id}`); };
  const doneD = useStore((s) => !!s.done[`diseksi:${diss.id}`]);
  const caption = hover ? nodeText(hover) : null;

  const side2 = mode === "diseksi" ? (
    <div className="flex h-full min-h-0 flex-col">
      <div className="px-4 pt-4"><p className="mb-2 text-xs text-ink-3">Pilih bagian yang dibedah</p><div className="flex flex-wrap gap-1.5">{DISSECTIONS.map((d) => <Button key={d.id} size="sm" active={d.id === diss.id} onClick={() => go({ d: d.id, l: null })}>{d.title}</Button>)}</div></div>
      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <p className="num text-xs text-ink-3">Langkah {step + 1} dari {diss.steps.length}</p>
        <h2 className="mt-1 text-xl">{D.t}</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-2"><Rich>{D.text}</Rich></p>
        <ol className="mt-4 space-y-0.5">{diss.steps.map((s, i) => <li key={s.t}><button type="button" aria-current={i === step ? "step" : undefined} onClick={() => go({ l: String(i + 1) })} className={cn("flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left text-[13px]", i === step ? "bg-wash text-accent" : "text-ink-2 hover:text-ink")}><span className={cn("num grid size-5 shrink-0 place-items-center rounded-full border text-[10px]", i <= step ? "border-accent" : "border-line-2")}>{i + 1}</span>{s.t}</button></li>)}</ol>
      </div>
      <div className="flex gap-2 border-t border-line p-3"><Button size="sm" disabled={!step} onClick={() => go({ l: String(step) })}><ArrowLeft />Sebelumnya</Button><Button size="sm" variant="primary" className="flex-1" onClick={doneStep}>{step < diss.steps.length - 1 ? <>Lanjut<ArrowRight /></> : doneD ? <><Check />Selesai dicatat</> : "Tandai selesai"}</Button></div>
    </div>
  ) : mode === "mikro" ? (
    <div className="flex h-full min-h-0 flex-col">
      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto p-4">
        <p className="num text-xs text-ink-3">{micro.scale} · perbesaran {micro.mag}</p>
        <h2 className="mt-1 text-xl">{micro.title}</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-2"><Rich>{micro.text}</Rich></p>
        {(micro.id === "bronkiolus" || micro.id === "bronkus") && <Slider className="mt-4" label="Tonus otot polos" value={Math.round(tone * 100)} min={0} max={100} unit="%" onChange={(v) => setTone(v / 100)} />}
        <div className="mt-4 flex flex-wrap gap-2"><Button size="sm" onClick={() => go({ mode: null, s: micro.structure })}>Baca struktur ini</Button><Button size="sm" onClick={() => router.push(`/histopatologi?i=${micro.id === "bronkus" ? "bronkus-normal" : micro.id === "bronkiolus" ? "bronkiolus-normal" : "alveolus-normal"}`)}>Bandingkan dengan preparat asli</Button></div>
        <Notice className="mt-5">{micro.note}</Notice>
      </div>
    </div>
  ) : sel ? <InfoPanel s={sel} node={node && hasNode(sel, node) && /_seg_/.test(node) ? nodeText(node) : undefined} isolate={isolate} onIsolate={() => setIsolate((v) => !v)} onFocus={() => focus(selNodes)} onClose={() => { setNode(null); setIsolate(false); go({ s: null }); }} onMicro={() => go({ mode: "mikro", z: sel.micro! })} /> : null;

  return (
    <div ref={box} className="relative h-[calc(100dvh-118px)] min-h-[560px] overflow-hidden border-t border-line bg-bg">
      <Stage key={mode === "mikro" ? "m" : "k"} label={mode === "mikro" ? `Model 3D mikroskopis: ${micro.title}` : "Model 3D interaktif sistem pernapasan manusia"} loadingText={mode === "mikro" ? "Membangun jaringan…" : "Memuat model anatomi…"} camera={{ position: mode === "mikro" ? [2, 2, 9] : [-2, 1, 12] }}>
        {mode === "mikro" ? (
          <>
            {micro.id === "bronkus" && <Airway kind="bronkus" con={tone * 0.6} peel={0.7} />}
            {micro.id === "bronkiolus" && <Airway kind="bronkiolus" con={tone} peel={0.6} />}
            {micro.id === "asinus" && <Acinus breath={breathOn ? breath : undefined} />}
            {micro.id === "alveolus" && <Alveolus playing={breathOn} />}
            {micro.id === "membran" && <Membrane playing={breathOn} />}
            {micro.tags.map((t) => <Tag key={micro.id + t.t} at={t.at} side={t.side} on={labels}>{t.t}</Tag>)}
            <Rig view={micro.view} k={micro.id} shift={shift} min={2} max={16} />
          </>
        ) : (
          <>
            <AnatomyModel groups={loaded} style={styler} onPick={mode === "jelajah" ? pick : undefined} onHover={setHover} breath={breathOn ? breath : undefined} clip={mode === "diseksi" ? (D.clip ?? null) : clip} />
            <Rig ref={rig} view={view} k={vk} shift={shift} max={18} />
          </>
        )}
      </Stage>

      <div className="absolute left-3 top-3 z-20 flex max-w-[calc(100%-24px)] flex-wrap items-center gap-2">
        <Segmented label="Mode" value={mode} className="glass" onChange={(m) => go({ mode: m === "jelajah" ? null : m, s: null })} options={[{ value: "jelajah", label: "Jelajah" }, { value: "diseksi", label: "Diseksi" }, { value: "mikro", label: "Mikroskopis" }]} />
        {!wide && mode === "jelajah" && <Button variant="glass" size="md" onClick={() => setSheet(true)}><SlidersHorizontal />Struktur dan lapisan</Button>}
      </div>
      {wide && mode === "jelajah" && (side ? <aside aria-label="Struktur dan lapisan" className="glass absolute bottom-3 left-3 top-[68px] z-10 flex w-64 flex-col overflow-hidden rounded-panel">{leftBody}<button type="button" className="border-t border-line py-2 text-xs text-ink-3 hover:text-ink" onClick={() => setSide(false)}>Sembunyikan panel</button></aside> : <Button variant="glass" className="absolute left-3 top-[68px] z-10" onClick={() => setSide(true)}><Layers3 />Struktur dan lapisan</Button>)}
      {!wide && <Dialog open={sheet} onOpenChange={setSheet} side="bottom" title="Struktur dan lapisan"><div className="-mx-6 h-[60dvh]">{leftBody}</div></Dialog>}
      {side2 && <aside aria-label="Penjelasan" className={cn("glass absolute z-10 overflow-hidden", wide ? "bottom-3 right-3 top-3 w-[368px] rounded-panel" : "inset-x-0 bottom-0 h-[46%] rounded-t-3xl")}>{side2}</aside>}

      <div className={cn("pointer-events-none absolute z-10 flex flex-col items-center gap-2", wide ? "bottom-4" : "right-3 top-[68px]")} style={wide ? { left: left + 12, right: right + 12 } : undefined}>
        {caption && wide && <div className="glass rounded-full px-4 py-1.5 text-sm font-medium">{caption}</div>}
        {mode === "mikro" && wide && <div className="glass pointer-events-auto flex items-center gap-1 rounded-2xl p-1.5" role="group" aria-label="Tingkat perbesaran">{MICRO.map((m, i) => <span key={m.id} className="flex items-center gap-1">{i > 0 && <span className="text-ink-3" aria-hidden>→</span>}<Button size="sm" variant="ghost" active={m.id === micro.id} onClick={() => go({ z: m.id })}>{m.title}</Button></span>)}</div>}
        <div className={cn("glass pointer-events-auto flex items-center justify-center gap-0.5 rounded-2xl p-1", wide ? "max-w-full flex-wrap" : "flex-col")}>
          {mode === "jelajah" && wide && VIEWS.map((v) => <Button key={v.id} size="sm" variant="ghost" onClick={() => look({ ...view, az: v.az, el: v.el })}>{v.label}</Button>)}
          {mode !== "mikro" && <Tip text="Kembalikan kamera"><Button size="iconsm" variant="ghost" aria-label="Kembalikan kamera" onClick={() => (mode === "diseksi" ? look(D.view) : (setNode(null), setClip(null), setIsolate(false), go({ s: null }), look(HOME)))}><RotateCcw /></Button></Tip>}
          <Tip text={breathOn ? "Hentikan gerak" : "Jalankan gerak"}><Button size="iconsm" variant="ghost" aria-label="Animasi napas" active={breathOn} onClick={() => setBreath((v) => !v)}><Wind /></Button></Tip>
          {mode === "jelajah" && <Tip text="Potong model untuk melihat bagian dalam"><Button size="iconsm" variant="ghost" aria-label="Bidang potong" active={!!clip} onClick={() => setClip((c) => (c ? null : { axis: "z", at: 0.25 }))}><Scissors /></Button></Tip>}
          {mode === "mikro" && <Tip text="Label struktur"><Button size="iconsm" variant="ghost" aria-label="Label struktur" active={labels} onClick={() => setLabels((v) => !v)}><Tags /></Button></Tip>}
          <Tip text="Layar penuh"><Button size="iconsm" variant="ghost" aria-label="Layar penuh" onClick={toggleFull}>{full ? <Minimize /> : <Maximize />}</Button></Tip>
        </div>
      </div>
      {mode === "mikro" && !wide && <div className="thin-scroll absolute inset-x-3 bottom-[47%] z-10 flex gap-1.5 overflow-x-auto">{MICRO.map((m) => <Button key={m.id} size="sm" variant="glass" active={m.id === micro.id} onClick={() => go({ z: m.id })}>{m.title}</Button>)}</div>}
      {clip && mode === "jelajah" && (
        <div className="glass absolute z-20 w-60 rounded-panel p-3" style={wide ? { left: left + 16, top: 68 } : { left: 12, top: 118 }}>
          <Segmented size="sm" className="mb-3 w-full" label="Bidang" value={clip.axis} onChange={(a) => setClip({ ...clip, axis: a as "x", at: 0 })} options={[{ value: "z", label: "Koronal" }, { value: "x", label: "Sagital" }, { value: "y", label: "Aksial" }]} />
          <Slider label="Posisi potongan" value={clip.at} min={clip.axis === "y" ? -2.6 : -1.7} max={clip.axis === "y" ? 3.6 : 1.7} step={0.02} digits={0} format={(v) => `${v >= 0 ? "+" : "−"}${Math.round(Math.abs(v) * 100)}`} unit="mm" onChange={(at) => setClip({ ...clip, at })} />
          <Switch label="Balik arah" checked={!!clip.flip} onChange={(flip) => setClip({ ...clip, flip })} />
        </div>
      )}
      {!sel && mode === "jelajah" && wide && <p className="pointer-events-none absolute right-5 top-5 z-10 max-w-56 text-right text-xs leading-relaxed text-ink-3">Klik struktur untuk membukanya. Seret untuk memutar, gulir untuk memperbesar, klik kanan untuk menggeser.</p>}
    </div>
  );
}
