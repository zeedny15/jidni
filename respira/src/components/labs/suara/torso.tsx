"use client";
import { Html } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useCallback, useMemo, useRef } from "react";
import * as THREE from "three";
import { AnatomyModel, type GroupId, type Styler } from "@/components/three/anatomy-model";
import { Rig, type View } from "@/components/three/rig";
import { Stage } from "@/components/three/stage";
import { SITES, type Site } from "@/data/sounds";
import { cn } from "@/lib/utils";

export const VIEWS: Record<string, View> = { depan: { az: 0, el: 4, dist: 9.3, at: [0, 0, 0] }, belakang: { az: 180, el: 4, dist: 9.3, at: [0, 0, 0] }, kanan: { az: -90, el: 4, dist: 9.3, at: [0, 0, 0] }, kiri: { az: 90, el: 4, dist: 9.3, at: [0, 0, 0] } };
const DIR: Record<Site["view"], (p: Site["p"]) => THREE.Vector3> = { depan: (p) => new THREE.Vector3(p[0] * 0.35, 0.15, 1), belakang: (p) => new THREE.Vector3(p[0] * 0.35, 0.15, -1), samping: (p) => new THREE.Vector3(Math.sign(p[0]), 0.05, 0.25) };
function Pin({ s, on, hot, onPick }: { s: Site; on: boolean; hot: boolean; onPick: () => void }) {
  const el = useRef<HTMLButtonElement>(null), n = useMemo(() => DIR[s.view](s.p).normalize(), [s]), at = useMemo(() => new THREE.Vector3(...s.p), [s]), { camera } = useThree(), v = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => { const b = el.current; if (!b) return; const f = v.copy(camera.position).sub(at).normalize().dot(n) > 0.22; b.style.opacity = f ? "1" : "0"; b.style.pointerEvents = f ? "auto" : "none"; b.tabIndex = f ? 0 : -1; });
  return (
    <Html position={s.p} center zIndexRange={[10, 0]}>
      <button ref={el} type="button" aria-label={`Titik auskultasi: ${s.name}`} aria-pressed={on} onClick={onPick} className="group grid size-9 place-items-center rounded-full transition-opacity">
        <span className={cn("grid place-items-center rounded-full border-2 transition-all", on ? "size-7 border-white bg-accent shadow-[0_0_0_6px_rgba(53,198,217,.28)]" : hot ? "size-5 border-white bg-[var(--c2)]" : "size-4 border-white/90 bg-[#0c1b2d]/80 group-hover:size-5 group-hover:bg-accent")}>{on && <span className="size-2 rounded-full bg-white" />}</span>
      </button>
    </Html>
  );
}
const GROUPS: GroupId[] = ["core", "airway", "skeleton", "skin"];
export function Torso({ site, hot, onSite, view, skin }: { site: string | null; hot: string[]; onSite: (id: string) => void; view: string; skin: number }) {
  const style = useCallback<Styler>((n) => {
    if (n === "skin") return skin > 0.02 ? { opacity: skin, xray: skin < 0.75, color: "#c99a80", pick: false } : null;
    if (n.startsWith("lobe_")) return { opacity: 0.96 };
    if (n.startsWith("bronchus") || ["trachea", "cricoid", "thyroid_cartilage", "sk_carina"].includes(n)) return { opacity: 1 };
    if (["ribs", "sternum", "costal_cartilage", "clavicle_scapula"].includes(n)) return { opacity: 0.38, xray: true };
    if (n === "vertebrae") return { opacity: 0.5, xray: true };
    if (n === "diaphragm") return { opacity: 0.85 };
    return null;
  }, [skin]);
  return (
    <Stage label="Toraks 3D dengan titik auskultasi" loadingText="Menyiapkan toraks…" camera={{ position: [0, 0.6, 8.2] }}>
      <AnatomyModel groups={GROUPS} style={style} breath={(t: number) => 0.12 + 0.12 * Math.sin(t * 1.5)} />
      {SITES.map((s) => <Pin key={s.id} s={s} on={s.id === site} hot={hot.includes(s.id)} onPick={() => onSite(s.id)} />)}
      <Rig view={VIEWS[view]} k={view} max={14} />
    </Stage>
  );
}
