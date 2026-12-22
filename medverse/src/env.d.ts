/// <reference types="vite/client" />
declare module 'three/examples/jsm/libs/meshopt_simplifier.module.js' { export const MeshoptSimplifier: { ready: Promise<void>; simplify(i: Uint32Array, p: Float32Array, stride: number, target: number, err: number, flags?: string[]): [Uint32Array, number] } }
declare module 'n8ao' { export const N8AOPostPass: any; export const N8AOPass: any }
