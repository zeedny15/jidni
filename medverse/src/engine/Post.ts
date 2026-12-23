import * as THREE from 'three'
import { BlendFunction, BloomEffect, DepthOfFieldEffect, Effect, EffectAttribute, EffectComposer, EffectPass, FXAAEffect, RenderPass, SMAAEffect, SMAAPreset, VignetteEffect } from 'postprocessing'
import { N8AOPostPass } from 'n8ao'

class GradeEffect extends Effect {
  constructor() { super('Grade', `#include <tonemapping_pars_fragment>
uniform float fade; uniform float flash; uniform float sat;
void mainImage( const in vec4 inputColor, const in vec2 uv, out vec4 outputColor ) { vec3 c = CustomToneMapping( inputColor.rgb * exposureK ); float l = dot( c, vec3( .2126, .7152, .0722 ) ); c = mix( vec3( l ), c, sat );
c += ( fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) ) - .5 ) / 255.; outputColor = vec4( mix( c, vec3( 0. ), fade ) + flash, 1. ); }`.replace('uniform float fade;', 'uniform float fade; uniform float exposureK;'), { blendFunction: BlendFunction.NORMAL, uniforms: new Map<string, THREE.Uniform>([['fade', new THREE.Uniform(0)], ['flash', new THREE.Uniform(0)], ['exposureK', new THREE.Uniform(1)], ['sat', new THREE.Uniform(1)]]) }) }
}
/** Screen-space sun shafts: open sky near the sun is smeared outward. */
class ShaftEffect extends Effect {
  constructor(n: number) { super('Shafts', `uniform vec2 sunUv; uniform float k; uniform vec3 tint;
void mainImage( const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor ) { vec3 c = inputColor.rgb; if ( k > .002 ) { vec2 d = ( sunUv - uv ) * ( .82 / float( N_S ) ); vec2 p = uv + d * fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) ); float a = 0., w = 1.;
 for ( int i = 0; i < N_S; i ++ ) { float z = step( .99999, readDepth( p ) ); float r = length( ( p - sunUv ) * vec2( aspect, 1. ) ); a += z * w * exp( -r * r * 9. ); w *= .955; p += d; }
 c += tint * a / float( N_S ) * k; } outputColor = vec4( c, inputColor.a ); }`, { attributes: EffectAttribute.DEPTH, defines: new Map([['N_S', String(n)]]), uniforms: new Map<string, THREE.Uniform>([['sunUv', new THREE.Uniform(new THREE.Vector2())], ['k', new THREE.Uniform(0)], ['tint', new THREE.Uniform(new THREE.Color())]]) }) }
}
export type Quality = 'ultra' | 'high' | 'medium' | 'low'
export interface QualitySpec { label: string; px: number; shadow: number; shadowR: number; ao: number; shafts: number; dof: boolean; smaa: boolean; grass: number; nearTree: number; farTree: number; mirror: boolean; hair: number; npc: number; aniso: number; bloom: boolean; cars: number; lamps: number }
export const QUALITY: Record<Quality, QualitySpec> = {
  ultra: { label: 'Ultra', px: 2, shadow: 4096, shadowR: 62, ao: 3, shafts: 26, dof: true, smaa: true, grass: 52000, nearTree: 34, farTree: 260, mirror: true, hair: 1, npc: 22, aniso: 16, bloom: true, cars: 5, lamps: 5 },
  high: { label: 'High', px: 1.5, shadow: 3072, shadowR: 55, ao: 2, shafts: 16, dof: true, smaa: true, grass: 28000, nearTree: 24, farTree: 220, mirror: true, hair: 0.85, npc: 18, aniso: 8, bloom: true, cars: 4, lamps: 4 },
  medium: { label: 'Medium', px: 1.25, shadow: 2048, shadowR: 46, ao: 0, shafts: 0, dof: false, smaa: true, grass: 12000, nearTree: 14, farTree: 170, mirror: false, hair: 0.6, npc: 14, aniso: 4, bloom: true, cars: 3, lamps: 2 },
  low: { label: 'Low', px: 1, shadow: 1024, shadowR: 34, ao: 0, shafts: 0, dof: false, smaa: false, grass: 0, nearTree: 7, farTree: 120, mirror: false, hair: 0.4, npc: 9, aniso: 2, bloom: false, cars: 2, lamps: 1 },
}
export class Post {
  composer!: EffectComposer; grade!: GradeEffect; private shafts: ShaftEffect | null = null; dof: DepthOfFieldEffect | null = null; private dofPass: EffectPass | null = null; ao: any = null
  constructor(private r: THREE.WebGLRenderer, private s: THREE.Scene, private c: THREE.PerspectiveCamera) {}
  build(q: QualitySpec) {
    this.composer?.dispose(); const { r, s, c } = this, sz = r.getSize(new THREE.Vector2()); const cp = (this.composer = new EffectComposer(r, { frameBufferType: THREE.HalfFloatType, multisampling: 0 })); cp.addPass(new RenderPass(s, c)); this.shafts = null; this.dof = null; this.dofPass = null; this.ao = null
    if (q.ao) { const ao = new N8AOPostPass(s, c, sz.x, sz.y); ao.configuration.aoRadius = 1.6; ao.configuration.distanceFalloff = 0.8; ao.configuration.intensity = 2.4; ao.configuration.color = new THREE.Color(0.05, 0.03, 0.03); ao.configuration.halfRes = true; ao.configuration.depthAwareUpsampling = true; ao.configuration.gammaCorrection = false; ao.setQualityMode(q.ao > 2 ? 'Medium' : 'Low'); cp.addPass(ao); this.ao = ao }
    if (q.dof) { this.dof = new DepthOfFieldEffect(c, { worldFocusDistance: 2, worldFocusRange: 2.4, bokehScale: 2.6, resolutionScale: 0.5 } as any); this.dofPass = new EffectPass(c, this.dof); this.dofPass.enabled = false; cp.addPass(this.dofPass) }
    const fx: Effect[] = []; if (q.shafts) fx.push((this.shafts = new ShaftEffect(q.shafts))); if (q.bloom) fx.push(new BloomEffect({ mipmapBlur: true, luminanceThreshold: 1.5, luminanceSmoothing: 0.5, intensity: 0.42, radius: 0.72, levels: 6 }))
    this.grade = new GradeEffect(); fx.push(this.grade); fx.push(new VignetteEffect({ offset: 0.28, darkness: 0.42 })); cp.addPass(new EffectPass(c, ...fx)); cp.addPass(new EffectPass(c, q.smaa ? new SMAAEffect({ preset: SMAAPreset.MEDIUM }) : new FXAAEffect()))
  }
  focus(on: boolean, dist = 2) { if (!this.dofPass) return; this.dofPass.enabled = on; if (on && this.dof) (this.dof as any).cocMaterial.focusDistance = (this.dof as any).cocMaterial.worldFocusDistance = dist }
  sun(dir: THREE.Vector3, tint: THREE.Color, k: number) { if (!this.shafts) return; const u = this.shafts.uniforms, v = _v.copy(dir).multiplyScalar(500).add(this.c.position).project(this.c), f = _v2.set(0, 0, -1).applyQuaternion(this.c.quaternion).dot(dir); (u.get('sunUv')!.value as THREE.Vector2).set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5); u.get('k')!.value = f > 0 ? k * THREE.MathUtils.smoothstep(f, 0.25, 0.7) : 0; (u.get('tint')!.value as THREE.Color).copy(tint) }
  set(n: 'fade' | 'flash' | 'exposureK' | 'sat', v: number) { this.grade.uniforms.get(n)!.value = v }
  size(w: number, h: number) { this.composer?.setSize(w, h) }
  render(dt: number) { this.composer.render(dt) }
}
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3()
