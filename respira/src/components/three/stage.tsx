"use client";
import { Canvas, useThree } from "@react-three/fiber";
import { AdaptiveDpr, Environment, Lightformer, PerformanceMonitor, useProgress } from "@react-three/drei";
import { Component, Suspense, useEffect, useRef, useState, useSyncExternalStore } from "react";
import * as THREE from "three";
import { ErrorState, LungLoader } from "@/components/ui/misc";
import { resolveQuality, useHydrated, useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import dynamic from "next/dynamic";
import { TagCtx, TagLayer, useTagStore } from "./tags";

const Effects = dynamic(() => import("./effects"), { ssr: false });

let webgl: boolean | null = null;
export function hasWebGL() {
  if (webgl === null) {
    try {
      const gl = document.createElement("canvas").getContext("webgl2");
      webgl = !!gl;
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch { webgl = false; }
  }
  return webgl;
}
export const useQuality = () => { const q = useStore((s) => s.quality); const h = useHydrated(); return h ? resolveQuality(q) : "medium"; };

/** Pencahayaan studio prosedural (peta lingkungan HDR dibuat di GPU, tanpa unduhan). */
export function StudioLight({ intensity = 1 }: { intensity?: number }) {
  const light = useStore((s) => s.theme === "light");
  return (
    <>
      <Environment resolution={128} frames={1} environmentIntensity={(light ? 0.85 : 0.6) * intensity}>
        <color attach="background" args={[light ? "#8e979f" : "#141c26"]} />
        <Lightformer form="rect" intensity={3.4} color="#fff3e6" position={[4, 6, 5]} scale={[7, 5, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.5} color="#cfe8ff" position={[-7, 2, 3]} scale={[4, 8, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={2.4} color="#8fdcf0" position={[0, 3, -8]} scale={[10, 3, 1]} target={[0, 0, 0]} />
        <Lightformer form="circle" intensity={0.7} color="#ffd9c7" position={[0, -6, 2]} scale={6} target={[0, 0, 0]} />
      </Environment>
      <directionalLight position={[3, 5, 6]} intensity={1.35 * intensity} color="#fff6ec" />
      <directionalLight position={[-5, 2, -4]} intensity={0.8 * intensity} color="#9fdcff" />
    </>
  );
}

class Boundary extends Component<{ children: React.ReactNode; fallback: (r: () => void) => React.ReactNode }, { err: boolean }> {
  state = { err: false };
  static getDerivedStateFromError() { return { err: true }; }
  componentDidCatch(e: Error) { console.error("Adegan 3D gagal dimuat:", e); }
  render() { return this.state.err ? this.props.fallback(() => this.setState({ err: false })) : this.props.children; }
}
function Loading({ text }: { text?: string }) {
  const { active, progress } = useProgress();
  const [first, setFirst] = useState(true);
  useEffect(() => { if (!active) { const t = setTimeout(() => setFirst(false), 350); return () => clearTimeout(t); } }, [active]);
  if (!active && !first) return null;
  return <div className="pointer-events-none absolute inset-0 z-10"><LungLoader text={text} progress={active ? progress : 100} /></div>;
}
/** Paksa satu render ulang saat ukuran berubah ketika loop berhenti. */
function Kick({ on }: { on: boolean }) { const inv = useThree((s) => s.invalidate); useEffect(() => inv(), [on, inv]); return null; }

const noSub = () => () => {};
export interface StageProps {
  children: React.ReactNode; camera?: { position: [number, number, number]; fov?: number; near?: number; far?: number }; className?: string; label: string; loadingText?: string; fallback?: React.ReactNode; effects?: boolean; light?: number; bg?: boolean; onMiss?: () => void;
}
export function Stage({ children, camera, className, label, loadingText, fallback, effects = true, light = 1, bg = true, onMiss }: StageProps) {
  const ok = useSyncExternalStore(noSub, () => hasWebGL(), () => true);
  const hyd = useHydrated();
  const q = useQuality();
  const box = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(true);
  const [dpr, setDpr] = useState(1.5);
  const tags = useTagStore();
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let vis = true;
    const up = () => setSeen(vis && !document.hidden);
    const io = new IntersectionObserver(([e]) => { vis = e.isIntersecting; up(); }, { rootMargin: "80px" });
    io.observe(el);
    document.addEventListener("visibilitychange", up);
    return () => { io.disconnect(); document.removeEventListener("visibilitychange", up); };
  }, []);
  const max = q === "high" ? 2 : q === "medium" ? 1.5 : 1;
  return (
    <div ref={box} className={cn("relative h-full w-full overflow-hidden", bg && "stage", className)}>
      {hyd && ok && (
        <Boundary fallback={(r) => <div className="grid h-full place-items-center p-6"><ErrorState title="Model 3D gagal dimuat" text="Periksa koneksi lalu coba lagi. Materi teks tetap bisa dibaca pada tab Materi." onRetry={r} /></div>}>
          <Canvas role="img" aria-label={label} frameloop={seen ? "always" : "never"} dpr={Math.min(max, dpr)} camera={{ fov: 32, near: 0.05, far: 100, ...camera }} gl={{ antialias: q !== "high" || !effects, powerPreference: "high-performance", localClippingEnabled: true } as THREE.WebGLRendererParameters} onCreated={({ gl }) => { gl.localClippingEnabled = true; gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05; }} onPointerMissed={onMiss}>
            <PerformanceMonitor onDecline={() => setDpr((d) => Math.max(0.75, d - 0.25))} onIncline={() => setDpr((d) => Math.min(2, d + 0.25))} />
            <AdaptiveDpr pixelated={false} />
            <Kick on={seen} />
            <Suspense fallback={null}>
              <StudioLight intensity={light} />
              <TagCtx.Provider value={tags}>{children}</TagCtx.Provider>
            </Suspense>
            {effects && q === "high" && <Effects />}
          </Canvas>
          <TagLayer store={tags} />
          <Loading text={loadingText} />
        </Boundary>
      )}
      {hyd && !ok && <div className="grid h-full place-items-center overflow-auto p-6">{fallback ?? <ErrorState title="WebGL tidak tersedia" text="Peramban atau perangkat ini tidak mendukung WebGL 2, sehingga model 3D tidak dapat ditampilkan. Aktifkan akselerasi perangkat keras, atau pelajari topik yang sama pada tab Materi." />}</div>}
      {!hyd && <LungLoader />}
    </div>
  );
}
