"use client";
import { CameraControls, Html } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import type CameraControlsImpl from "camera-controls";
import { forwardRef, useEffect, useRef } from "react";
import * as THREE from "three";
import { useStore } from "@/lib/store";

export interface View { az?: number; el?: number; dist: number; at: [number, number, number] }
/** Kamera orbit dengan transisi halus menuju `view`; `shift` menggeser pusat gambar dari panel yang menutupi kanvas (piksel). */
export const Rig = forwardRef<CameraControlsImpl, { view: View; k?: string | number; shift?: [number, number]; min?: number; max?: number; auto?: number; limit?: boolean }>(function Rig({ view, k, shift = [0, 0], min = 0.4, max = 24, auto = 0 }, out) {
  const ref = useRef<CameraControlsImpl | null>(null);
  const first = useRef(true);
  const reduce = useStore((s) => s.motion === "reduce");
  const { camera, size } = useThree();
  const key = k ?? `${view.az}|${view.el}|${view.dist}|${view.at}`;
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const az = THREE.MathUtils.degToRad(view.az ?? 0), el = THREE.MathUtils.degToRad(view.el ?? 0), d = view.dist * Math.max(1, 1.02 / Math.min(1.6, size.width / size.height + 0.12));
    const [x, y, z] = view.at, soft = !first.current && !reduce;
    c.normalizeRotations();
    c.setLookAt(x + d * Math.sin(az) * Math.cos(el), y + d * Math.sin(el), z + d * Math.cos(az) * Math.cos(el), x, y, z, soft);
    first.current = false;
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const cur = useRef<[number, number]>([shift[0], shift[1]]);
  useFrame((_, dt) => {
    const a = 1 - Math.exp(-Math.min(dt, 0.1) * 7);
    cur.current[0] += (shift[0] - cur.current[0]) * a; cur.current[1] += (shift[1] - cur.current[1]) * a;
    const [x, y] = cur.current, cam = camera as THREE.PerspectiveCamera;
    if (Math.abs(x) + Math.abs(y) > 0.5) cam.setViewOffset(size.width, size.height, -x, -y, size.width, size.height); else if (cam.view?.enabled) cam.clearViewOffset();
    if (auto && ref.current && !reduce) ref.current.rotate(auto * dt, 0, false);
  });
  return <CameraControls ref={(c) => { ref.current = c; if (typeof out === "function") out(c); else if (out) out.current = c; }} minDistance={min} maxDistance={max} smoothTime={0.55} draggingSmoothTime={0.12} makeDefault />;
});

export function Tag({ at, children, on = true, side = "right" }: { at: [number, number, number]; children: React.ReactNode; on?: boolean; side?: "left" | "right" }) {
  if (!on) return null;
  return (
    <Html position={at} zIndexRange={[20, 0]} style={{ pointerEvents: "none" }}>
      <div className="flex w-max -translate-y-1/2 items-center gap-0" style={{ transform: `translate(${side === "left" ? "-100%" : "0"}, -50%)`, flexDirection: side === "left" ? "row-reverse" : "row" }}>
        <span className="size-2 shrink-0 rounded-full border-2 border-accent bg-bg" /><span className="h-px w-5 bg-accent/70" />
        <span className="glass max-w-44 rounded-lg px-2 py-1 text-[11px] font-medium leading-snug text-ink">{children}</span>
      </div>
    </Html>
  );
}
