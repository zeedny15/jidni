import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { Mannequin } from './Mannequin'
import { ANIMS } from './poses'
import { EXERCISES, ruleForDay } from '../data/program'
import { usePrefersReducedMotion } from '../lib/hooks'

interface Props { exerciseId: string; compact?: boolean; speed?: number; replayKey?: number; day?: number }

const ease = (t: number) => t * t * (3 - 2 * t)

function Figure({ exerciseId, speed = 1, replayKey = 0, eccentric }: { exerciseId: string; speed: number; replayKey: number; eccentric: number }) {
  const anim = ANIMS[exerciseId]
  const ex = EXERCISES[exerciseId] as (typeof EXERCISES)[string] | undefined
  const reduced = usePrefersReducedMotion()
  const [man, setMan] = useState<Mannequin | null>(null)
  const bench = useRef<THREE.Mesh>(null)
  const t = useRef(0)
  const { invalidate } = useThree()

  useEffect(() => {
    const m = new Mannequin()
    m.setHighlight(ex?.muscles ?? [])
    m.setProps(anim)
    m.apply(anim.a, anim.a, 0)
    setMan(m)
    return () => { m.dispose(); setMan(null) }
  }, [exerciseId]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!man) return
    // bangku untuk gerakan duduk / tumpuan
    if (bench.current) {
      bench.current.visible = !!anim.bench
      if (anim.bench === 'seat') {
        const p = man.pelvisWorld(); const h = Math.max(0.2, p.y - 0.1)
        bench.current.scale.set(0.42, h, 0.36); bench.current.position.set(p.x, h / 2, p.z - 0.05)
      } else if (anim.bench === 'support') {
        const hand = man.handWorld(true)
        const h = Math.max(0.2, hand.y - 0.05)
        bench.current.scale.set(0.4, h, 0.5); bench.current.position.set(hand.x, h / 2, hand.z)
      }
    }
    invalidate()
  }, [man]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { t.current = 0 }, [replayKey])

  useFrame((_, dt) => {
    if (!man) return
    const [holdA, up, holdB, down] = anim.lobby ? [2.6, 0.9, 2.2, 0.9] : anim.fast ? [0.05, 0.45, 0.05, 0.45] : [0.5, 1.0, 0.35, eccentric]
    const total = holdA + up + holdB + down
    t.current = (t.current + Math.min(dt, 0.05) * speed) % total
    const x = t.current
    let k: number
    if (reduced) k = 0.5
    else if (anim.hold) k = 0.5 + 0.5 * Math.sin((x / total) * Math.PI * 2)
    else if (x < holdA) k = 0
    else if (x < holdA + up) k = ease((x - holdA) / up)
    else if (x < holdA + up + holdB) k = 1
    else k = 1 - ease((x - holdA - up - holdB) / down)
    man.apply(anim.a, anim.b, k)
    man.matHot.emissiveIntensity = 0.45 + 0.25 * Math.sin(performance.now() / 350)
  })

  return (
    <>
      {man && <primitive object={man.root} />}
      <mesh ref={bench} visible={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#141414" roughness={0.9} />
      </mesh>
    </>
  )
}

function Floor() {
  const grid = useMemo(() => {
    const g = new THREE.GridHelper(8, 32, 0x2a2a2a, 0x1a1a1a)
    ;(g.material as THREE.Material).transparent = true
    ;(g.material as THREE.Material).opacity = 0.8
    return g
  }, [])
  useEffect(() => () => { grid.geometry.dispose(); (grid.material as THREE.Material).dispose() }, [grid])
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.001}>
        <circleGeometry args={[4, 48]} />
        <meshStandardMaterial color="#0c0c0c" roughness={1} />
      </mesh>
      <primitive object={grid} />
    </>
  )
}

export default function Viewer({ exerciseId, compact = false, speed = 1, replayKey = 0, day = 8 }: Props) {
  const anim = ANIMS[exerciseId]
  if (!anim) return <div className="grid h-full place-items-center text-mute">Animasi belum tersedia</div>
  const floor = !!anim.floor
  const eccentric = ruleForDay(day).week === 1 ? 2 : 3
  // kamera dibuat dekat supaya figur memenuhi bingkai (tinggi badan ±1,8 m)
  const target: [number, number, number] = anim.lobby ? [0, 1.12, 0] : floor ? [0, 0.25, 0] : [0, 1.0, 0]
  const cam: [number, number, number] = anim.lobby ? [0.45, 1.35, 2.25] : floor ? [1.5, 1.15, 1.1] : [1.55, 1.45, 2.75]
  return (
    <Canvas dpr={[1, 1.75]} camera={{ position: cam, fov: 44 }} gl={{ antialias: true, powerPreference: 'high-performance' }}
      aria-label={`Animasi 3D ${EXERCISES[exerciseId]?.name ?? 'avatar'}`} role="img" style={{ touchAction: compact ? 'pan-y' : 'none' }}>
      <color attach="background" args={['#0A0A0A']} />
      <fog attach="fog" args={['#0A0A0A', 4, 9]} />
      <ambientLight intensity={0.55} />
      <hemisphereLight args={['#ffffff', '#0A0A0A', 0.5]} />
      <directionalLight position={[2.5, 4, 3]} intensity={2.2} color="#ffffff" />
      <directionalLight position={[-2, 3, 3]} intensity={0.7} color="#ffffff" />
      <directionalLight position={[-3, 2.5, -3]} intensity={0.9} color="#E10600" />
      <pointLight position={[0, 1.6, -1.6]} intensity={2.5} color="#E10600" distance={3.5} />
      <Figure key={exerciseId} exerciseId={exerciseId} speed={speed} replayKey={replayKey} eccentric={eccentric} />
      <Floor />
      <OrbitControls target={target} enablePan={false} enableZoom={!compact} enableRotate minDistance={1.1} maxDistance={6} maxPolarAngle={Math.PI * 0.49} />
    </Canvas>
  )
}
