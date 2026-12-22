"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Headphones, Pause, Play, Repeat, RotateCcw, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Segmented, Slider } from "@/components/ui/controls";
import { ErrorState, Skeleton } from "@/components/ui/misc";
import { Tip } from "@/components/ui/overlay";
import { useWidth } from "@/components/charts/plot";
import META from "@/data/audio-meta.json";
import { spectrogram, type Spec } from "@/lib/fft";
import { useStore } from "@/lib/store";
import { asset, fmt } from "@/lib/utils";

type M = { dur: number; srcRate: number; events: { k: string; a: number; b: number }[]; peaks: number[] };
const meta = META as Record<string, M>;
const KIND: Record<string, [string, string]> = { insp: ["Inspirasi", "var(--c1)"], exp: ["Ekspirasi", "var(--c2)"], crackle: ["Ronki basah", "var(--c3)"], wheeze: ["Mengi", "var(--c3)"], rhonchi: ["Ronki", "var(--c3)"], stridor: ["Stridor", "var(--c3)"], normal: ["Normal", "var(--c4)"] };
let ctx: AudioContext | null = null;
const audio = () => (ctx ??= new AudioContext());
const cache = new Map<string, Promise<{ buf: AudioBuffer; spec: Spec }>>();
/** Mendekode klip sekali, lalu menyimpan buffer dan spektrogramnya. */
export const loadClip = (id: string) => {
  let p = cache.get(id);
  if (!p) {
    p = (async () => { const r = await fetch(asset(`/audio/${id}.mp3`)); if (!r.ok) throw new Error("berkas suara tidak ditemukan"); const buf = await audio().decodeAudioData(await r.arrayBuffer()); return { buf, spec: spectrogram(buf.getChannelData(0), buf.sampleRate) }; })();
    p.catch(() => cache.delete(id)); cache.set(id, p);
  }
  return p;
};
const ramp = [[7, 17, 31], [20, 58, 92], [22, 128, 148], [90, 205, 190], [255, 232, 150], [255, 250, 235]];
const heat = (v: number) => { const x = (v / 255) * (ramp.length - 1), i = Math.min(ramp.length - 2, Math.floor(x)), t = x - i; return ramp[i].map((c, k) => c + (ramp[i + 1][k] - c) * t); };

export function Player({ id, title, hideEvents, onHeard, autoplay, compact }: { id: string; title: string; hideEvents?: boolean; onHeard?: () => void; autoplay?: boolean; compact?: boolean }) {
  const m = meta[id], vol = useStore((s) => s.volume), set = useStore((s) => s.set);
  const [clip, setClip] = useState<{ buf: AudioBuffer; spec: Spec } | null>(null), [err, setErr] = useState(false), [on, setOn] = useState(false), [rate, setRate] = useState("1"), [loop, setLoop] = useState(false), [try_, setTry] = useState(0);
  const src = useRef<AudioBufferSourceNode | null>(null), gain = useRef<GainNode | null>(null), at = useRef({ t0: 0, off: 0, rate: 1 }), pos = useRef(0);
  const [box, W] = useWidth<HTMLDivElement>(560), wv = useRef<HTMLCanvasElement>(null), sp = useRef<HTMLCanvasElement>(null), head = useRef<HTMLDivElement>(null), clock = useRef<HTMLSpanElement>(null), range = useRef<HTMLInputElement>(null);
  const H = compact ? 64 : 92, SH = compact ? 96 : 150;
  useEffect(() => { let live = true; loadClip(id).then((c) => live && setClip(c), () => live && setErr(true)); return () => { live = false; }; }, [id, try_]);
  const heard = useRef(onHeard), acc = useRef(0); useEffect(() => { heard.current = onHeard; });
  const now = useCallback(() => (src.current ? Math.min(at.current.off + (audio().currentTime - at.current.t0) * at.current.rate, 1e6) : pos.current), []);
  const paint = useCallback((t: number) => { const f = m.dur ? Math.min(1, t / m.dur) : 0; if (head.current) head.current.style.left = `${f * 100}%`; if (clock.current) clock.current.textContent = `${fmt(Math.min(t, m.dur), 1)} / ${fmt(m.dur, 1)} dtk`; if (range.current) { range.current.value = String(f * 1000); range.current.setAttribute("aria-valuetext", `${fmt(t, 1)} detik`); } }, [m.dur]);
  const stop = useCallback(() => { const s = src.current; if (!s) return; pos.current = Math.min(m.dur, now() % (s.loop ? s.buffer!.duration : 1e6)); src.current = null; s.onended = null; try { s.stop(); } catch { /* sudah berhenti */ } setOn(false); }, [m.dur, now]);
  const start = useCallback(async (from = pos.current) => {
    if (!clip) return;
    stop(); const A = audio(); if (A.state !== "running") await A.resume();
    if (!gain.current) { gain.current = A.createGain(); gain.current.connect(A.destination); }
    const s = A.createBufferSource(); s.buffer = clip.buf; s.loop = loop; s.playbackRate.value = Number(rate); s.connect(gain.current);
    if (from >= clip.buf.duration - 0.05) from = 0;
    gain.current.gain.setValueAtTime(0, A.currentTime); gain.current.gain.linearRampToValueAtTime(useStore.getState().volume, A.currentTime + 0.03);
    s.start(0, from); at.current = { t0: A.currentTime, off: from, rate: Number(rate) }; src.current = s; setOn(true);
    window.dispatchEvent(new CustomEvent("respira-play", { detail: s }));
    s.onended = () => { if (src.current !== s) return; src.current = null; pos.current = 0; setOn(false); paint(0); };
  }, [clip, loop, rate, stop, paint]);
  useEffect(() => { const f = (e: Event) => { if ((e as CustomEvent).detail !== src.current) stop(); }; window.addEventListener("respira-play", f); return () => { window.removeEventListener("respira-play", f); stop(); }; }, [stop]);
  useEffect(() => { if (gain.current) gain.current.gain.setTargetAtTime(vol, audio().currentTime, 0.02); }, [vol]);
  // Memulai Web Audio (sistem luar) begitu klip siap, hanya sekali per klip.
  // eslint-disable-next-line react-hooks/exhaustive-deps, react-hooks/set-state-in-effect
  useEffect(() => { if (autoplay && clip) start(0); }, [clip]);
  useEffect(() => { if (!on) return; let r = 0, l = performance.now(); const go = () => { const d = clip?.buf.duration ?? m.dur, q = performance.now(), b = acc.current; acc.current += (q - l) / 1000; l = q; if (b < 5 && acc.current >= 5) heard.current?.(); paint(now() % d); r = requestAnimationFrame(go); }; go(); return () => cancelAnimationFrame(r); }, [on, now, paint, clip, m.dur]);
  const theme = useStore((s) => s.theme);
  useEffect(() => {
    const c = wv.current; if (!c) return; const d = Math.min(2, devicePixelRatio), g = c.getContext("2d")!, css = getComputedStyle(document.documentElement);
    c.width = W * d; c.height = H * d; g.scale(d, d); const mx = [...m.peaks].sort((a, b) => a - b)[Math.floor(m.peaks.length * 0.985)], n = m.peaks.length, bw = W / n;
    m.peaks.forEach((p, i) => { const t = (i / n) * m.dur, ev = hideEvents ? undefined : m.events.find((e) => !["insp", "exp", "normal"].includes(e.k) && t >= e.a && t <= e.b) ?? m.events.find((e) => t >= e.a && t <= e.b); g.fillStyle = css.getPropertyValue(ev ? KIND[ev.k][1].slice(4, -1) : "--ink-3"); const h = Math.max(1.5, Math.min(1, p / mx) * (H - 8)); g.fillRect(i * bw, (H - h) / 2, Math.max(1, bw * 0.72), h); });
  }, [W, H, m, hideEvents, theme]);
  useEffect(() => {
    const c = sp.current; if (!c || !clip) return; const { w, h, data } = clip.spec, g = c.getContext("2d")!, im = g.createImageData(w, h); c.width = w; c.height = h;
    for (let i = 0; i < data.length; i++) { const [r, q, b] = heat(data[i]); im.data[i * 4] = r; im.data[i * 4 + 1] = q; im.data[i * 4 + 2] = b; im.data[i * 4 + 3] = 255; } g.putImageData(im, 0, 0);
  }, [clip]);
  if (err) return <ErrorState title="Suara tidak dapat dimuat" text="Periksa koneksi, lalu coba lagi." onRetry={() => { setErr(false); setTry((n) => n + 1); }} />;
  const kinds = hideEvents ? [] : [...new Set(m.events.map((e) => e.k))];
  const seek = (f: number) => { const was = on; stop(); pos.current = f * m.dur; paint(pos.current); if (was) start(pos.current); };
  return (
    <div className="space-y-3" data-player={id}>
      <div ref={box} className="relative select-none overflow-hidden rounded-xl border border-line bg-bg">
        <canvas ref={wv} style={{ width: "100%", height: H, display: "block" }} role="img" aria-label={`Bentuk gelombang ${title}`} />
        <div className="relative border-t border-line">{clip ? <canvas ref={sp} style={{ width: "100%", height: SH, display: "block" }} role="img" aria-label={`Spektrogram ${title}, 0 sampai 2.000 Hz`} /> : <div style={{ height: SH }}><Skeleton className="h-full rounded-none" /></div>}
          {["2.000 Hz", "1.000", "0"].map((l, i) => <span key={l} className="num pointer-events-none absolute left-1.5 text-[10px] text-white/80 [text-shadow:0_0_3px_#000]" style={{ top: i === 0 ? 4 : i === 1 ? SH / 2 - 7 : SH - 16 }}>{l}</span>)}</div>
        <div ref={head} aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-px bg-white shadow-[0_0_6px_#35c6d9]" />
        <input ref={range} type="range" min={0} max={1000} defaultValue={0} aria-label={`Posisi putar ${title}`} onChange={(e) => seek(Number(e.target.value) / 1000)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0 focus-visible:opacity-40" />
      </div>
      {!!kinds.length && <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-2">{kinds.map((k) => <span key={k} className="flex items-center gap-1.5"><span className="size-2 rounded-sm" style={{ background: KIND[k][1] }} />{KIND[k][0]}</span>)}<span className="text-ink-3">menurut label anotator</span></div>}
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="primary" disabled={!clip} onClick={() => (on ? stop() : start())} className="min-w-28">{on ? <Pause /> : <Play />}{on ? "Jeda" : "Putar"}</Button>
        <Tip text="Ulang dari awal"><Button size="icon" aria-label="Ulang dari awal" disabled={!clip} onClick={() => start(0)}><RotateCcw /></Button></Tip>
        <Tip text="Putar berulang"><Button size="icon" aria-label="Putar berulang" aria-pressed={loop} active={loop} onClick={() => { const v = !loop; setLoop(v); if (src.current) src.current.loop = v; }}><Repeat /></Button></Tip>
        <Segmented size="sm" label="Kecepatan putar" value={rate} onChange={(v) => { const t = now(); setRate(v); if (src.current) { src.current.playbackRate.value = Number(v); at.current = { t0: audio().currentTime, off: t, rate: Number(v) }; } }} options={[{ value: "0.5", label: "0,5×" }, { value: "0.75", label: "0,75×" }, { value: "1", label: "1×" }]} />
        <span ref={clock} className="num ml-auto text-xs text-ink-2">0,0 / {fmt(m.dur, 1)} dtk</span>
      </div>
      {!compact && <div className="flex items-center gap-3"><Volume2 className="size-4 shrink-0 text-ink-3" /><Slider className="flex-1" label="Volume" value={vol * 100} min={0} max={100} step={1} unit="%" onChange={(v) => set({ volume: v / 100 })} /></div>}
      {!compact && <p className="flex gap-2 text-xs text-ink-3"><Headphones className="size-4 shrink-0" />Gunakan penyuara telinga. Pengeras suara ponsel dan laptop hampir tidak mengeluarkan frekuensi di bawah 200 Hz, tempat sebagian besar suara paru berada.</p>}
    </div>
  );
}
