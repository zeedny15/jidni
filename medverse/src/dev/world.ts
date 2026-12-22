import * as THREE from 'three'
import { Engine } from '../engine/Engine'
import type { Quality } from '../engine/Post'
const W = window as any, q = new URLSearchParams(location.search)
const E = new Engine(document.getElementById('c') as HTMLCanvasElement); W.E = E; W.THREE = THREE; const t0 = performance.now()
await E.load((q.get('q') ?? 'high') as Quality, (f, t) => console.log(f, t, (performance.now() - t0) | 0)); E.dyn = false; E.finish((q.get('q') ?? 'high') as Quality); E.mode = 'play'
W.go = (o: any) => { if (o.p) E.player.teleport(o.p[0], o.p[1], o.p[2], o.yaw ?? Math.PI); if (o.tod) E.setTod(o.tod, true); if (o.cam) { E.rig.setFixed(new THREE.Vector3(...(o.cam as [number, number, number])), new THREE.Vector3(...(o.at as [number, number, number])), o.fov ?? 45, 0.001) } else { E.rig.mode = 'play'; E.rig.snap(E.player.pos, o.cy ?? (o.yaw ?? Math.PI) + Math.PI) } if (o.key) E.input.keys.add(o.key); for (let i = 0; i < (o.n ?? 30); i++) E.step(1 / 30); if (o.key) E.input.keys.delete(o.key); const t = performance.now(); E.draw(1 / 30); E.draw(1 / 30); return { ms: (performance.now() - t) | 0, calls: E.renderer.info.render.calls, tris: E.renderer.info.render.triangles } }
W.ready = true
