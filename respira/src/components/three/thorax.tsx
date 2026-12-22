"use client";
import { useFrame } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useStore } from "@/lib/store";
import { rng } from "@/lib/geo/field";
import { AnatomyModel, META, type GroupId, type Styler } from "./anatomy-model";
import { useQuality } from "./stage";
import { BREATHE_GLSL, breathU } from "./tissue";

/** Jalur udara dari hidung sampai pusat tiap segmen, dibangun dari pusat tiap bronkus pada model. */
export function airPaths() {
  const C = (n: string) => new THREE.Vector3(...META[n].center), out: THREE.Vector3[][] = [];
  const top = [new THREE.Vector3(0, 2.32, 0.85), new THREE.Vector3(0, 2.35, 0.35), new THREE.Vector3(0, 2.05, 0.02), new THREE.Vector3(0, 1.6, 0.05), C("trachea"), new THREE.Vector3(C("sk_carina").x, C("sk_carina").y + 0.12, C("sk_carina").z)];
  Object.keys(META).filter((n) => n.startsWith("bronchus_seg_")).forEach((n) => {
    const [, , lobe] = n.split("_"), R = lobe[0] === "R", p = [...top, C(R ? "bronchus_main_R" : "bronchus_main_L")];
    if (R && lobe !== "RUL") p.push(C("bronchus_intermedius"));
    p.push(C(`bronchus_lobar_${lobe}`), C(n));
    const s = META[`dv_seg_${lobe}_${n.split("_")[3]}`]; if (s) { const e = new THREE.Vector3(...s.center); p.push(p[p.length - 1].clone().lerp(e, 0.6), e); }
    out.push(new THREE.CatmullRomCurve3(p, false, "centripetal").getSpacedPoints(90));
  });
  return out;
}
/** Partikel udara mengikuti aliran (L/detik): positif = inspirasi. */
export function AirFlow({ flow, n = 420, gain = 1 }: { flow: () => number; n?: number; gain?: number }) {
  const low = useQuality() === "low", N = low ? Math.round(n * 0.55) : n, light = useStore((s) => s.theme === "light");
  const S = useMemo(() => {
    const R = rng(17), paths = airPaths(), g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute("aO", new THREE.BufferAttribute(new Float32Array(N), 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { ...breathU, uK: { value: new THREE.Vector2(0.7, 0.6) }, uOff: { value: new THREE.Vector3() }, uC: { value: new THREE.Color("#7ff0ff") }, uS: { value: 30 } }, vertexShader: `attribute float aO;varying float vO;uniform float uS;${BREATHE_GLSL}void main(){vO=aO;vec4 v=viewMatrix*vec4(breathe(position),1.);gl_Position=projectionMatrix*v;gl_PointSize=uS/-v.z;}`, fragmentShader: "uniform vec3 uC;varying float vO;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.12,d);gl_FragColor=vec4(uC,a*vO);}" });
    return { paths, g, m, p: Array.from({ length: N }, () => ({ k: Math.floor(R() * paths.length), u: R(), w: 0.7 + R() * 0.6, x: (R() - 0.5) * 0.07, y: (R() - 0.5) * 0.07, z: (R() - 0.5) * 0.07 })), R };
  }, [N]);
  useEffect(() => () => { S.g.dispose(); S.m.dispose(); }, [S]);
  const cur = useRef(0), A = useMemo(() => new THREE.Color(light ? "#0a86a5" : "#7ff0ff"), [light]), B = useMemo(() => new THREE.Color(light ? "#b45a10" : "#ffbe73"), [light]);
  useFrame(({ gl }, dt) => {
    const f = flow() * gain, pos = S.g.attributes.position.array as Float32Array, o = S.g.attributes.aO.array as Float32Array;
    cur.current += (f - cur.current) * 0.25; const s = Math.sign(cur.current), mag = Math.abs(cur.current);
    S.m.uniforms.uC.value.lerp(s >= 0 ? A : B, 0.15); S.m.uniforms.uS.value = 46 * gl.getPixelRatio();
    S.p.forEach((p, i) => {
      const prox = p.u < 0.5, v = Math.min(0.9, mag * 0.75) * (prox ? 1.25 : Math.max(0.18, 1.6 - p.u * 1.55));
      p.u += s * v * Math.min(dt, 0.05) * p.w; if (p.u > 1) { p.u = 0; p.k = Math.floor(S.R() * S.paths.length); } else if (p.u < 0) { p.u = 1; p.k = Math.floor(S.R() * S.paths.length); }
      const P = S.paths[p.k], x = p.u * (P.length - 1), a = Math.min(P.length - 2, Math.floor(x)), t = x - a, sp = p.u > 0.72 ? 1 + (p.u - 0.72) * 14 : 1;
      pos[i * 3] = P[a].x + (P[a + 1].x - P[a].x) * t + p.x * sp; pos[i * 3 + 1] = P[a].y + (P[a + 1].y - P[a].y) * t + p.y * sp; pos[i * 3 + 2] = P[a].z + (P[a + 1].z - P[a].z) * t + p.z * sp;
      o[i] = Math.min(0.95, 0.12 + mag * 1.6) * Math.min(1, p.u * 14, (1 - p.u) * 6);
    });
    S.g.attributes.position.needsUpdate = true; S.g.attributes.aO.needsUpdate = true;
  });
  return <points geometry={S.g} material={S.m} frustumCulled={false} renderOrder={10} />;
}
const GROUPS: GroupId[] = ["core", "airway", "muscles", "skeleton"];
/** Toraks yang bernapas menurut simulator: inflasi paru, turunnya diafragma, gerak iga, dan aliran udara. */
export function Thorax({ inflate, flow, lung = 0.7, tint, skin = false, vessels = false, ribs = 0.22, gain = 1, onPick }: { inflate: () => number; flow?: () => number; lung?: number; tint?: string; skin?: boolean; vessels?: boolean; ribs?: number; gain?: number; onPick?: (n: string | null) => void }) {
  const style = useCallback<Styler>((n) => {
    if (n.startsWith("lobe_")) return { opacity: lung, xray: lung < 0.97, color: tint };
    if (n.startsWith("bronchus") || ["trachea", "cricoid", "thyroid_cartilage", "sk_carina"].includes(n)) return { opacity: 1 };
    if (n === "diaphragm") return { opacity: 1 };
    if (["ribs", "sternum", "costal_cartilage"].includes(n)) return ribs ? { opacity: ribs, xray: true, pick: false } : null;
    if (n === "vertebrae") return { opacity: 0.4, xray: true, pick: false };
    if (n === "skin") return skin ? { opacity: 0.1, xray: true, pick: false } : null;
    if (vessels && (n.startsWith("pa_") || n.startsWith("pv_") || n === "heart")) return { opacity: n === "heart" ? 0.85 : 1 };
    return null;
  }, [lung, tint, skin, vessels, ribs]);
  const groups = useMemo<GroupId[]>(() => [...GROUPS, ...(skin ? ["skin" as const] : []), ...(vessels ? ["vessels" as const] : [])], [skin, vessels]);
  return <><AnatomyModel groups={groups} style={style} breath={() => inflate()} onPick={onPick} />{flow && <AirFlow flow={flow} gain={gain} />}</>;
}
