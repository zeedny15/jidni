"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface View {
  x: number;
  y: number;
  k: number;
}

/** Drag to move, wheel or two fingers to zoom. The surface keeps its own transform and never moves the page. */
export function usePanZoom(limits: { min: number; max: number } = { min: 0.2, max: 2.5 }) {
  const surface = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>({ x: 0, y: 0, k: 1 });
  const moved = useRef(false);
  const { min, max } = limits;
  const zoomAt = useCallback(
    (factor: number, cx?: number, cy?: number) =>
      setView((v) => {
        const box = surface.current!.getBoundingClientRect();
        const px = cx === undefined ? box.width / 2 : cx - box.left;
        const py = cy === undefined ? box.height / 2 : cy - box.top;
        const k = Math.min(max, Math.max(min, v.k * factor));
        return { k, x: px - ((px - v.x) * k) / v.k, y: py - ((py - v.y) * k) / v.k };
      }),
    [min, max],
  );
  /** Shows a rectangle of the drawing in the middle. What would become smaller than `least` runs off the edge instead, starting around x = 0. */
  const fit = useCallback(
    (box: { x: number; y: number; width: number; height: number }, largest = 1.1, least = min) => {
      const el = surface.current;
      if (!el || !box.width || !box.height) return;
      const k = Math.min(largest, Math.max(least, Math.min((el.clientWidth - 48) / box.width, (el.clientHeight - 48) / box.height)));
      const middle = el.clientWidth / 2 - (box.x + box.width / 2) * k;
      const start = Math.max(el.clientWidth - 16 - (box.x + box.width) * k, Math.min(16 - box.x * k, el.clientWidth / 2));
      setView({ k, x: box.width * k > el.clientWidth - 32 ? start : middle, y: el.clientHeight / 2 - (box.y + box.height / 2) * k });
    },
    [min],
  );
  const centerOn = useCallback((x: number, y: number) => {
    const el = surface.current;
    if (el) setView((v) => ({ ...v, x: el.clientWidth / 2 - x * v.k, y: el.clientHeight / 2 - y * v.k }));
  }, []);
  useEffect(() => {
    const el = surface.current;
    if (!el) return;
    const points = new Map<number, { x: number; y: number }>();
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) >= 40) zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)), e.clientX, e.clientY);
      else setView((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }));
    };
    const down = (e: PointerEvent) => {
      if (e.button) return;
      points.set(e.pointerId, { x: e.clientX, y: e.clientY });
      moved.current = false;
    };
    const move = (e: PointerEvent) => {
      const before = points.get(e.pointerId);
      if (!before) return;
      const now = { x: e.clientX, y: e.clientY };
      if (points.size === 1) {
        const dx = now.x - before.x;
        const dy = now.y - before.y;
        if (!moved.current && Math.hypot(dx, dy) < 5) return;
        if (!moved.current) el.setPointerCapture(e.pointerId);
        moved.current = true;
        setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy }));
      } else if (points.size === 2) {
        moved.current = true;
        const other = [...points].find(([id]) => id !== e.pointerId)![1];
        const was = Math.hypot(before.x - other.x, before.y - other.y);
        const is = Math.hypot(now.x - other.x, now.y - other.y);
        if (was > 0) zoomAt(is / was, (now.x + other.x) / 2, (now.y + other.y) / 2);
      }
      points.set(e.pointerId, now);
    };
    const up = (e: PointerEvent) => void points.delete(e.pointerId);
    // The click that ends a drag is not a choice.
    const click = (e: MouseEvent) => {
      if (!moved.current) return;
      e.stopPropagation();
      e.preventDefault();
      moved.current = false;
    };
    el.addEventListener("wheel", wheel, { passive: false });
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("click", click, true);
    return () => {
      el.removeEventListener("wheel", wheel);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("click", click, true);
    };
  }, [zoomAt]);
  return { surface, view, zoomAt, fit, centerOn };
}
