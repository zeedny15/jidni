"use client";
import { useEffect, useState } from "react";
import * as THREE from "three";
import type { FieldResult } from "./field";

export interface FieldGeo extends Omit<FieldResult, "mesh"> { geo: THREE.BufferGeometry }
const cache = new Map<string, Promise<FieldGeo>>();
const pack = ({ mesh: m, ...r }: FieldResult): FieldGeo => {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(m.pos, 3)); geo.setAttribute("normal", new THREE.BufferAttribute(m.nor, 3));
  geo.setAttribute("aA", new THREE.BufferAttribute(m.a, 1)); geo.setAttribute("aB", new THREE.BufferAttribute(m.b, 1)); geo.setIndex(new THREE.BufferAttribute(m.idx, 1));
  geo.computeBoundingSphere();
  return { geo, ...r };
};
/** Bangun jaringan di Web Worker agar antarmuka tetap responsif; tanpa Worker, hitung di utas utama. */
export function loadField(kind: "asinus" | "alveolus", h: number): Promise<FieldGeo> {
  const key = `${kind}-${h}`;
  let p = cache.get(key);
  if (!p) {
    const local = () => import("./field").then((f) => pack(kind === "asinus" ? f.buildAcinus(h) : f.buildAlveolus(h)));
    p = new Promise<FieldGeo>((res, rej) => {
      try {
        const w = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
        w.onmessage = (e: MessageEvent<FieldResult>) => { res(pack(e.data)); w.terminate(); };
        w.onerror = () => { w.terminate(); local().then(res, rej); };
        w.postMessage({ kind, h });
      } catch { local().then(res, rej); }
    });
    cache.set(key, p);
  }
  return p;
}
export function useField(kind: "asinus" | "alveolus", h: number) {
  const [r, set] = useState<FieldGeo | null>(null);
  useEffect(() => { let on = true; loadField(kind, h).then((g) => { if (on) set(g); }); return () => { on = false; }; }, [kind, h]);
  return r;
}
