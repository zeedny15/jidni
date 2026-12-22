"use client";
import { CameraControls } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import type CameraControlsImpl from "camera-controls";
import { forwardRef, useContext, useEffect, useId, useRef } from "react";
import * as THREE from "three";
import { useStore } from "@/lib/store";
import { TagCtx } from "./tags";

export interface View { az?: number; el?: number; dist: number; at: [number, number, number] }
/** Kamera orbit dengan transisi halus menuju `view`; `shift` menggeser pusat gambar dari panel yang menutupi kanvas (piksel). */
export const Rig = forwardRef<CameraControlsImpl, { view: View; k?: string | number; shift?: [number, number]; min?: number; max?: number; auto?: number; limit?: boolean; /** lebar dunia yang harus selalu terlihat */ wide?: number }>(function Rig({ view, k, shift = [0, 0], min = 0.4, max = 24, auto = 0, wide = 0 }, out) {
  const ref = useRef<CameraControlsImpl | null>(null);
  const first = useRef(true);
  const reduce = useStore((s) => s.motion === "reduce");
  const { camera, size } = useThree();
  const key = k ?? `${view.az}|${view.el}|${view.dist}|${view.at}`;
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const az = THREE.MathUtils.degToRad(view.az ?? 0), el = THREE.MathUtils.degToRad(view.el ?? 0), ar = size.width / size.height, d = Math.max(view.dist * Math.max(1, 1.02 / Math.min(1.6, ar + 0.12)), wide / (2 * Math.tan(THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov / 2)) * ar));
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

const P = new THREE.Vector3();
export function Tag({ at, children, on = true, side = "right" }: { at: [number, number, number]; children: React.ReactNode; on?: boolean; side?: "left" | "right" }) {
  const id = useId(), store = useContext(TagCtx), ref = useRef<THREE.Group>(null);
  useEffect(() => { if (on) store?.set({ id, node: children, side }); else store?.del(id); }, [on, children, side, id, store]);
  useEffect(() => () => store?.del(id), [id, store]);
  useFrame(({ camera, size }) => {
    const el = store?.els.get(id), g = ref.current;
    if (!el || !g) return;
    g.updateWorldMatrix(true, false);
    P.setFromMatrixPosition(g.matrixWorld).project(camera);
    const x = (P.x + 1) / 2 * size.width;
    el.dataset.side = x > size.width - 120 ? "left" : x < 120 ? "right" : side;
    el.style.transform = `translate(${x.toFixed(1)}px, ${((1 - P.y) / 2 * size.height).toFixed(1)}px)`;
    el.style.opacity = P.z < 1 ? "1" : "0";
    el.style.zIndex = String(Math.round((1 - P.z) * 5000));
  });
  return <group ref={ref} position={at} />;
}
