import * as THREE from 'three'
import { Atmosphere, TOD } from '../engine/atmosphere'
import '../engine/materials'
import { Avatar } from '../engine/avatar'
const W = window as any, q = new URLSearchParams(location.search)
const r = new THREE.WebGLRenderer({ canvas: document.getElementById('c') as HTMLCanvasElement, antialias: true, preserveDrawingBuffer: true }); r.setSize(+(q.get('w') ?? 800), +(q.get('h') ?? 1000)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.CustomToneMapping
const s = new THREE.Scene(), at = new Atmosphere(r, s); at.set(TOD.golden); at.setShadow(4096, 3); r.toneMappingExposure = at.exposure * 1.25
const g = new THREE.Mesh(new THREE.CircleGeometry(60, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9a8f80, roughness: 0.8 })); g.receiveShadow = true; s.add(g)
const cam = new THREE.PerspectiveCamera(24, +(q.get('w') ?? 800) / +(q.get('h') ?? 1000), 0.05, 2000)
const a = await Avatar.player(); s.add(a.root); W.a = a; W.THREE = THREE
W.shot = (o: any) => {
  a.setOutfit(o.outfit ?? 'coat'); a.gesture = o.gesture ?? 'none'; a.sit = o.sit ?? 0; a.talking = !!o.talk; a.root.rotation.y = o.yaw ?? 0; a.mood = o.mood ?? 0; a.resetSprings()
  a.look = o.look ? new THREE.Vector3(...(o.look as [number, number, number])) : null
  const v = o.speed ?? 0; a.t = o.t ?? 3; for (let i = 0; i < (o.n ?? 90); i++) a.update(1 / 60, { speed: v, accel: 0, turn: 0, grounded: true, vy: 0 })
  if (o.noblink !== false) { a.morph('blinkL', 0); a.morph('blinkR', 0) }
  at.sun.target.position.set(0, 1, 0); at.sunDir.set(...((o.sun ?? [0.75, 0.42, 0.75]) as [number, number, number])).normalize(); at.follow(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 0))
  cam.fov = o.fov ?? 24; cam.position.set(...(o.cam as [number, number, number])); cam.lookAt(...(o.at as [number, number, number])); cam.updateProjectionMatrix(); r.render(s, cam)
}
if (q.get('npc')) { const N = await Promise.all((['stuM','stuF','stuH','docM','docF','nurF','nurM','prof','patM','patF'] as const).map((k, i) => Avatar.npc(k, k.startsWith('nur') ? { top: '#2c7a7b', bottom: '#2c7a7b' } : k.startsWith('pat') ? { top: '#b9cbd6', bottom: '#b9cbd6' } : k === 'stuH' ? { top: '#6f7f6a', accent: '#d8c7ae' } : k === 'docF' ? { accent: '#35506b' } : k === 'prof' ? { coat: '#3a3630', top: '#e8e4da', accent: '#4a2f55' } : {}))); N.forEach((n, i) => { n.root.position.x = (i - 4.5) * 0.72; s.add(n.root) }); a.root.visible = false; W.N = N
  W.npcshot = (o: any) => { N.forEach((n) => { for (let i = 0; i < 60; i++) n.update(1 / 60, { speed: o.speed ?? 0, accel: 0, turn: 0, grounded: true, vy: 0 }); n.morph('blinkL', 0); n.morph('blinkR', 0) }); cam.fov = o.fov ?? 24; cam.position.set(...(o.cam as [number, number, number])); cam.lookAt(...(o.at as [number, number, number])); cam.updateProjectionMatrix(); at.setShadow(4096, 6); r.render(s, cam) } }
W.ready = true
