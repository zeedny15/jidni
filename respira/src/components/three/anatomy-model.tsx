"use client";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import metaJson from "@/data/anatomy-meta.json";
import { asset } from "@/lib/utils";
import { useQuality } from "./stage";
import { BREATHE_GLSL, breathU, makeTissue, type Tissue, type TissueKind } from "./tissue";

export type GroupId = "core" | "airway" | "segments" | "derived" | "pleura" | "vessels" | "upper" | "skeleton" | "muscles" | "skin";
export interface NodeMeta { group: GroupId; src: string; center: [number, number, number]; size: number; tris: number }
export const META = metaJson as unknown as Record<string, NodeMeta>;
const plain = (s: string) => s.replace(/[^\w-]/g, "");
const REAL = new Map(Object.keys(META).map((k) => [plain(k), k]));
export const realName = (n: string) => REAL.get(plain(n)) ?? n;

export const SEG_COLOR: Record<string, string> = { S1: "#ff5d5d", "S1+2": "#ff5d5d", S2: "#ffb454", S3: "#ffe866", S4: "#7de06a", S5: "#37c6a0", S6: "#48c8ff", S7: "#5b8cff", "S7+8": "#5b8cff", S8: "#9b7bff", S9: "#e07bff", S10: "#ff7bb8" };
export const LOBE_COLOR: Record<string, string> = { RUL: "#e98a7f", RML: "#efc07a", RLL: "#d2737f", LUL: "#e98a7f", LLL: "#d2737f" };

/** [jenis jaringan, warna, [ikut diafragma, ikut iga]] */
export function lookOf(n: string): [TissueKind, string, [number, number]] {
  const L: [number, number] = [1, 1], M: [number, number] = [0.45, 0.35], R: [number, number] = [0, 1];
  if (n.startsWith("dv_seg_")) return ["lung", SEG_COLOR[n.split("_")[3]] ?? "#d98", L];
  if (n.startsWith("lobe_")) return ["lung", "#d9897f", L];
  if (n.startsWith("dv_pleura_visceral")) return ["membrane", "#f0c5bd", L];
  if (n.startsWith("dv_pleura_diaphragmatic")) return ["membrane", "#8fc7ff", [1, 0.9]];
  if (n.startsWith("dv_pleura_mediastinal")) return ["membrane", "#c9a7ff", M];
  if (n.startsWith("dv_pleura")) return ["membrane", n.includes("cervical") ? "#9ff0d4" : "#7ed6e6", R];
  if (n.startsWith("dv_fissure")) return ["membrane", n.includes("horizontal") ? "#ffd166" : "#35c6d9", L];
  if (n.startsWith("dv_")) return ["membrane", "#35c6d9", L];
  if (n.startsWith("bronchus_seg")) { const s = n.split("_").pop()!; return ["airway", SEG_COLOR[s] ?? "#e8d9c0", L]; }
  if (n.startsWith("bronchus")) return ["cartilage", "#e9dcc6", [0.6, 0.6]];
  if (n === "trachea" || n === "cricoid" || n === "thyroid_cartilage" || n === "sk_carina" || n === "sk_arytenoid") return ["cartilage", n === "sk_carina" ? "#ffb48a" : "#eae2d2", [0.25, 0]];
  if (n.startsWith("pa_")) return ["vessel", "#4f7fd6", M];
  if (n.startsWith("pv_")) return ["vessel", "#cf3d45", M];
  if (n.startsWith("aorta") || n === "sk_bronchial_arteries") return ["vessel", "#d5383f", [0.25, 0.1]];
  if (["svc", "ivc", "sk_bronchial_veins"].includes(n)) return ["vessel", "#4a69b8", [0.25, 0.1]];
  if (n === "heart") return ["muscle", "#b5453f", [0.5, 0.15]];
  if (n === "diaphragm") return ["muscle", "#b9524a", [1, 0.9]];
  if (n.startsWith("intercostal")) return ["muscle", n.endsWith("external") ? "#c05a50" : "#a5443f", R];
  if (["scm", "scalene", "pectoralis_minor", "serratus_anterior"].includes(n)) return ["muscle", "#b9524a", R];
  if (n === "esophagus") return ["muscle", "#b77a68", [0.2, 0]];
  if (["ribs", "sternum"].includes(n)) return ["bone", "#e6dbc4", R];
  if (n === "costal_cartilage") return ["cartilage", "#cfe0e6", R];
  if (n === "clavicle_scapula") return ["bone", "#e6dbc4", [0, 0.3]];
  if (["skull", "vertebrae", "hyoid", "nasal_bone", "ethmoid", "septum_vomer"].includes(n)) return ["bone", "#e6dbc4", [0, 0]];
  if (n === "discs") return ["cartilage", "#c9d6dc", [0, 0]];
  if (n === "nasal_cartilage") return ["cartilage", "#cfe0e6", [0, 0]];
  if (n.startsWith("sk_sinus")) return ["mucosa", "#e8b04b", [0, 0]];
  if (n.includes("pharynx")) return ["mucosa", n.includes("naso") ? "#e58a8a" : n.includes("oro") ? "#d9706f" : "#c75a62", [0, 0]];
  if (n.includes("concha") || n === "sk_nasal_cavity") return ["mucosa", "#e2807f", [0, 0]];
  if (n === "sk_vocal_folds") return ["mucosa", "#f6e9dc", [0, 0]];
  if (n === "sk_epiglottis") return ["mucosa", "#e8a88f", [0, 0]];
  if (n === "skin" || n === "external_nose") return ["skin", "#d9a78c", R];
  return ["mucosa", "#d9897f", [0, 0]];
}

export interface NodeStyle { opacity: number; xray?: boolean; color?: string; glow?: number; off?: [number, number, number]; pick?: boolean }
export type Styler = (name: string) => NodeStyle | null;

const PICK_VERT = `${BREATHE_GLSL}\n#include <clipping_planes_pars_vertex>\nvoid main(){vec4 w=modelMatrix*vec4(position,1.);vec4 mvPosition=viewMatrix*vec4(breathe(w.xyz),1.);gl_Position=projectionMatrix*mvPosition;\n#include <clipping_planes_vertex>\n}`;
const PICK_FRAG = `uniform vec3 uId;\n#include <clipping_planes_pars_fragment>\nvoid main(){\n#include <clipping_planes_fragment>\ngl_FragColor=vec4(uId,1.);}`;

function Group({ id, lite, style, simple, planes, items }: { id: GroupId; lite: boolean; style: Styler; simple: boolean; planes: THREE.Plane[]; items: Map<string, Item> }) {
  const { scene } = useGLTF(asset(`/models/anatomy/${id}${lite ? "-lite" : ""}.glb`), false, true);
  const list = useMemo(() => {
    scene.updateMatrixWorld(true);
    const out: { name: string; geo: THREE.BufferGeometry; mat: Tissue; mx: THREE.Matrix4 }[] = [];
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      let nm = m.name, p: THREE.Object3D | null = m;
      while (p && !META[realName(nm)]) { p = p.parent; nm = p?.name ?? ""; }
      const name = realName(nm || m.name), [k, c, br] = lookOf(name);
      out.push({ name, geo: m.geometry, mat: makeTissue(k, c, br, simple), mx: m.matrixWorld.clone() });
    });
    return out;
  }, [scene, simple]);
  useEffect(() => {
    list.forEach((l) => { l.mat.clippingPlanes = planes.length ? planes : null; });
  }, [list, planes]);
  useEffect(() => () => list.forEach((l) => l.mat.dispose()), [list]);
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useEffect(() => {
    list.forEach((l, i) => items.set(l.name + "#" + i, { name: l.name, mesh: refs.current[i]!, mat: l.mat }));
    return () => { list.forEach((l, i) => items.delete(l.name + "#" + i)); };
  }, [list, items]);
  useFrame((_, dt) => {
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 9);
    list.forEach((l, i) => {
      const mesh = refs.current[i];
      if (!mesh) return;
      const s = style(l.name), m = l.mat, target = s?.opacity ?? 0;
      const a = m.opacity + (target - m.opacity) * k;
      m.opacity = Math.abs(a - target) < 0.004 ? target : a;
      mesh.visible = m.opacity > 0.01;
      const see = m.opacity < 0.985 || !!s?.xray;
      if (m.transparent !== see) { m.transparent = see; m.needsUpdate = true; }
      m.depthWrite = !see || m.opacity > 0.6;
      m.u.uX.value = s?.xray ? 1 : 0;
      mesh.renderOrder = see ? (m.opacity < 0.3 ? 3 : 2) : 0;
      m.u.uGlow.value += ((s?.glow ?? 0) - m.u.uGlow.value) * k;
      m.color.lerp(tmp.set(s?.color ?? lookOf(l.name)[1]), k);
      const o = s?.off, u = m.u.uOff.value;
      u.x += ((o?.[0] ?? 0) - u.x) * k; u.y += ((o?.[1] ?? 0) - u.y) * k; u.z += ((o?.[2] ?? 0) - u.z) * k;
    });
  });
  return <>{list.map((l, i) => <mesh key={l.name + i} ref={(m) => { refs.current[i] = m; }} geometry={l.geo} material={l.mat} matrix={l.mx} matrixAutoUpdate={false} frustumCulled={false} />)}</>;
}
const tmp = new THREE.Color();
interface Item { name: string; mesh: THREE.Mesh; mat: Tissue }

export function AnatomyModel({ groups, style, onPick, onHover, breath, clip, liteOverride }: {
  groups: GroupId[]; style: Styler; onPick?: (n: string | null) => void; onHover?: (n: string | null) => void;
  /** Dipanggil tiap frame; mengembalikan inflasi paru 0..1 (0 = FRC, 1 = TLC). */
  breath?: (t: number) => number; clip?: { axis: "x" | "y" | "z"; at: number; flip?: boolean } | null; liteOverride?: boolean;
}) {
  const q = useQuality();
  const lite = liteOverride ?? q !== "high";
  const items = useMemo(() => new Map<string, Item>(), []);
  const { gl, camera, size } = useThree();
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, -1), 0), []);
  const planes = useMemo(() => (clip ? [plane] : []), [!!clip, plane]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!clip) return;
    const s = clip.flip ? 1 : -1;
    plane.normal.set(clip.axis === "x" ? s : 0, clip.axis === "y" ? s : 0, clip.axis === "z" ? s : 0);
    plane.constant = -s * clip.at;
  }, [clip, plane]);
  useFrame(({ clock }) => { breathU.uB.value = breath ? breath(clock.elapsedTime) : 0; breathU.uTime.value = clock.elapsedTime; });

  // Pemilihan struktur di GPU: tepat pada bentuk yang sedang bernapas, dan mengabaikan lapisan tembus.
  const live = useRef({ onPick, onHover, style, planes });
  useEffect(() => { live.current = { onPick, onHover, style, planes }; });
  useEffect(() => {
    if (!live.current.onPick && !live.current.onHover) return;
    const rt = new THREE.WebGLRenderTarget(1, 1), px = new Uint8Array(4), scene = new THREE.Scene(), mats = new Map<string, THREE.ShaderMaterial>(), el = gl.domElement;
    scene.matrixWorldAutoUpdate = false;
    const read = (cx: number, cy: number): string | null => {
      scene.clear();
      const names: string[] = [];
      items.forEach((it, key) => {
        const s = live.current.style(it.name);
        if (!it.mesh || !s || s.pick === false || s.opacity < 0.35 || it.mat.opacity < 0.2) return;
        let mt = mats.get(key);
        if (!mt) { mt = new THREE.ShaderMaterial({ vertexShader: PICK_VERT, fragmentShader: PICK_FRAG, uniforms: { ...breathU, uK: it.mat.u.uK, uOff: it.mat.u.uOff, uId: { value: new THREE.Vector3() } }, side: THREE.DoubleSide, clipping: true }); mats.set(key, mt); }
        mt.clippingPlanes = live.current.planes.length ? live.current.planes : null;
        names.push(it.name);
        const id = names.length;
        mt.uniforms.uId.value.set((id & 255) / 255, (id >> 8) / 255, 0);
        const m = new THREE.Mesh(it.mesh.geometry, mt);
        m.matrixAutoUpdate = false; m.matrix.copy(it.mesh.matrix); m.matrixWorld.copy(it.mesh.matrixWorld); m.frustumCulled = false;
        scene.add(m);
      });
      const r = el.getBoundingClientRect(), cam = camera as THREE.PerspectiveCamera;
      const view = cam.view ? { ...cam.view } : null;
      cam.setViewOffset(r.width, r.height, cx - r.left - (view?.enabled ? -view.offsetX : 0), cy - r.top - (view?.enabled ? -view.offsetY : 0), 1, 1);
      const old = gl.getRenderTarget(), oc = gl.getClearColor(new THREE.Color()), oa = gl.getClearAlpha(), tone = gl.toneMapping;
      gl.toneMapping = THREE.NoToneMapping; gl.setRenderTarget(rt); gl.setClearColor(0, 0); gl.clear(); gl.render(scene, cam); gl.readRenderTargetPixels(rt, 0, 0, 1, 1, px);
      gl.setRenderTarget(old); gl.setClearColor(oc, oa); gl.toneMapping = tone;
      if (view?.enabled) cam.setViewOffset(view.fullWidth, view.fullHeight, view.offsetX, view.offsetY, view.width, view.height); else cam.clearViewOffset();
      const id = px[0] + (px[1] << 8);
      return id ? names[id - 1] : null;
    };
    let down: [number, number] | null = null, last = 0, hov: string | null = null;
    const dn = (e: PointerEvent) => { down = [e.clientX, e.clientY]; };
    const up = (e: PointerEvent) => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6 && e.button === 0) live.current.onPick?.(read(e.clientX, e.clientY)); down = null; };
    const mv = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || e.buttons || performance.now() - last < 90 || !live.current.onHover) return;
      last = performance.now();
      const n = read(e.clientX, e.clientY);
      if (n !== hov) { hov = n; el.style.cursor = n ? "pointer" : ""; live.current.onHover(n); }
    };
    const lv = () => { if (hov) { hov = null; live.current.onHover?.(null); } };
    el.addEventListener("pointerdown", dn); el.addEventListener("pointerup", up); el.addEventListener("pointermove", mv); el.addEventListener("pointerleave", lv);
    return () => { el.removeEventListener("pointerdown", dn); el.removeEventListener("pointerup", up); el.removeEventListener("pointermove", mv); el.removeEventListener("pointerleave", lv); rt.dispose(); mats.forEach((m) => m.dispose()); };
  }, [gl, camera, items, size]);

  return <group>{groups.map((g) => <Group key={g + lite} id={g} lite={lite} style={style} simple={q === "low"} planes={planes} items={items} />)}</group>;
}
export const preloadAnatomy = (gs: GroupId[], lite: boolean) => gs.forEach((g) => useGLTF.preload(asset(`/models/anatomy/${g}${lite ? "-lite" : ""}.glb`), false, true));
