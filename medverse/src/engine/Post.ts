import * as THREE from 'three'
import { BlendFunction, BloomEffect, DepthOfFieldEffect, Effect, EffectAttribute, EffectComposer, EffectPass, FXAAEffect, Pass, RenderPass, SMAAEffect, SMAAPreset, VignetteEffect } from 'postprocessing'
import { N8AOPostPass } from 'n8ao'

class GradeEffect extends Effect {
  constructor() { super('Grade', `#include <tonemapping_pars_fragment>
uniform float fade; uniform float flash; uniform float sat;
void mainImage( const in vec4 inputColor, const in vec2 uv, out vec4 outputColor ) { vec3 c = CustomToneMapping( inputColor.rgb * exposureK ); float l = dot( c, vec3( .2126, .7152, .0722 ) ); c = mix( vec3( l ), c, sat );
outputColor = vec4( mix( c, vec3( 0. ), fade ) + flash, 1. ); }`.replace('uniform float fade;', 'uniform float fade; uniform float exposureK;'), { blendFunction: BlendFunction.NORMAL, uniforms: new Map<string, THREE.Uniform>([['fade', new THREE.Uniform(0)], ['flash', new THREE.Uniform(0)], ['exposureK', new THREE.Uniform(1)], ['sat', new THREE.Uniform(1)]]) }) }
}
/** Screen-space sun shafts: open sky near the sun is smeared outward. */
class ShaftEffect extends Effect {
  constructor(n: number) { super('Shafts', `uniform vec2 sunUv; uniform float k; uniform vec3 tint;
void mainImage( const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor ) { vec3 c = inputColor.rgb; if ( k > .002 ) { vec2 d = ( sunUv - uv ) * ( .82 / float( N_S ) ); vec2 p = uv + d * fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) ); float a = 0., w = 1.;
 for ( int i = 0; i < N_S; i ++ ) { float z = step( .99999, readDepth( p ) ); float r = length( ( p - sunUv ) * vec2( aspect, 1. ) ); a += z * w * exp( -r * r * 9. ); w *= .955; p += d; }
 c += tint * a / float( N_S ) * k; } outputColor = vec4( c, inputColor.a ); }`, { attributes: EffectAttribute.DEPTH, defines: new Map([['N_S', String(n)]]), uniforms: new Map<string, THREE.Uniform>([['sunUv', new THREE.Uniform(new THREE.Vector2())], ['k', new THREE.Uniform(0)], ['tint', new THREE.Uniform(new THREE.Color())]]) }) }
}
/** Last step: rebuilds the picture at the screen's own pixel count (Catmull-Rom) and restores edge contrast, limited by the local range so nothing rings. */
class SharpPass extends Pass {
  constructor(k: number) {
    super('Sharp'); this.needsSwap = false
    this.fullscreenMaterial = new THREE.ShaderMaterial({ uniforms: { map: { value: null }, size: { value: new THREE.Vector2(1, 1) }, k: { value: k } }, depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: 'varying vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4( position.xy, 1., 1. ); }',
      fragmentShader: `uniform sampler2D map; uniform vec2 size; uniform float k; varying vec2 vUv;
vec3 S( vec2 p ) { return sqrt( clamp( texture2D( map, p ).rgb, 0., 1. ) ); }
void main() { vec2 px = 1. / size, q = vUv * size, c = floor( q - .5 ) + .5, f = q - c;
 vec2 w0 = f * ( -.5 + f * ( 1. - .5 * f ) ), w1 = 1. + f * f * ( -2.5 + 1.5 * f ), w2 = f * ( .5 + f * ( 2. - 1.5 * f ) ), w3 = f * f * ( -.5 + .5 * f ), wm = w1 + w2, a = ( c - 1. ) * px, b = ( c + w2 / wm ) * px, d = ( c + 2. ) * px;
 vec3 o = S( vec2( b.x, a.y ) ) * wm.x * w0.y + S( vec2( a.x, b.y ) ) * w0.x * wm.y + S( b ) * wm.x * wm.y + S( vec2( d.x, b.y ) ) * w3.x * wm.y + S( vec2( b.x, d.y ) ) * wm.x * w3.y;
 o /= wm.x * w0.y + w0.x * wm.y + wm.x * wm.y + w3.x * wm.y + wm.x * w3.y;
 vec3 n = S( vUv + vec2( 0., px.y ) ), s = S( vUv - vec2( 0., px.y ) ), e = S( vUv + vec2( px.x, 0. ) ), w = S( vUv - vec2( px.x, 0. ) ), lo = min( min( n, s ), min( e, w ) ), hi = max( max( n, s ), max( e, w ) ); lo = min( lo, o ); hi = max( hi, o );
 vec3 m = -k * sqrt( clamp( min( lo, 1. - hi ) / max( hi, vec3( .001 ) ), 0., 1. ) ); o = clamp( ( o + ( n + s + e + w ) * m ) / ( 1. + 4. * m ), lo * .94, hi * 1.03 );
 gl_FragColor = vec4( o * o, 1. );
 #include <colorspace_fragment>
 gl_FragColor.rgb += ( fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) ) - .5 ) / 255.; }` })
  }
  render(r: THREE.WebGLRenderer, i: THREE.WebGLRenderTarget | null, o: THREE.WebGLRenderTarget | null) { const m = this.fullscreenMaterial as THREE.ShaderMaterial; m.uniforms.map.value = i!.texture; r.setRenderTarget(this.renderToScreen ? null : o); r.render(this.scene, this.camera) }
  setSize(w: number, h: number) { ((this.fullscreenMaterial as THREE.ShaderMaterial).uniforms.size.value as THREE.Vector2).set(w, h) }
}
export type Quality = 'ultra' | 'high' | 'medium' | 'low'
export interface QualitySpec { label: string; px: number; shadow: number; shadowR: number; ao: number; shafts: number; dof: boolean; smaa: boolean; grass: number; nearTree: number; farTree: number; mirror: boolean; hair: number; npc: number; aniso: number; bloom: boolean; cars: number; lamps: number }
export const QUALITY: Record<Quality, QualitySpec> = {
  ultra: { label: 'Ultra', px: 2, shadow: 4096, shadowR: 62, ao: 3, shafts: 26, dof: true, smaa: true, grass: 52000, nearTree: 34, farTree: 260, mirror: true, hair: 1, npc: 22, aniso: 16, bloom: true, cars: 5, lamps: 5 },
  high: { label: 'High', px: 1.5, shadow: 3072, shadowR: 55, ao: 2, shafts: 16, dof: true, smaa: true, grass: 28000, nearTree: 24, farTree: 220, mirror: true, hair: 0.85, npc: 18, aniso: 8, bloom: true, cars: 4, lamps: 4 },
  medium: { label: 'Medium', px: 1.25, shadow: 2048, shadowR: 46, ao: 0, shafts: 0, dof: false, smaa: true, grass: 12000, nearTree: 14, farTree: 170, mirror: false, hair: 0.6, npc: 14, aniso: 4, bloom: true, cars: 3, lamps: 2 },
  low: { label: 'Low', px: 1, shadow: 1024, shadowR: 34, ao: 0, shafts: 0, dof: false, smaa: false, grass: 0, nearTree: 7, farTree: 120, mirror: false, hair: 0.4, npc: 9, aniso: 2, bloom: false, cars: 2, lamps: 1 },
}
/** Handheld GPUs are strong but share memory bandwidth, so the costly extras shrink and the budget goes to sharpness. */
const HAND: Record<Quality, Partial<QualitySpec>> = {
  ultra: { shadow: 2048, shadowR: 46, ao: 1, shafts: 12, smaa: false, mirror: false, grass: 13000, nearTree: 16, farTree: 190, npc: 11, aniso: 8, lamps: 2, hair: 0.6, cars: 3 },
  high: { shadow: 2048, shadowR: 38, ao: 1, shafts: 8, smaa: false, mirror: false, grass: 9000, nearTree: 9, farTree: 160, npc: 9, aniso: 8, lamps: 1, hair: 0.42, cars: 3 },
  medium: { shadow: 1536, shadowR: 32, smaa: false, grass: 6000, nearTree: 6, farTree: 130, npc: 8, aniso: 4, lamps: 1, hair: 0.36, cars: 2 },
  low: { shadow: 1024, shadowR: 28, nearTree: 4, farTree: 100, npc: 7, aniso: 4, hair: 0.3, cars: 1 },
}
export const specOf = (q: Quality, hand: boolean): QualitySpec => (hand ? { ...QUALITY[q], ...HAND[q] } : QUALITY[q])
export class Post {
  composer!: EffectComposer; grade!: GradeEffect; private shafts: ShaftEffect | null = null; dof: DepthOfFieldEffect | null = null; private dofPass: EffectPass | null = null; ao: any = null
  constructor(private r: THREE.WebGLRenderer, private s: THREE.Scene, private c: THREE.PerspectiveCamera) {}
  build(q: QualitySpec, hand = false) {
    this.composer?.dispose(); const { r, s, c } = this, sz = r.getSize(new THREE.Vector2()); const cp = (this.composer = new EffectComposer(r, { frameBufferType: THREE.HalfFloatType, multisampling: 0 })); cp.addPass(new RenderPass(s, c)); this.shafts = null; this.dof = null; this.dofPass = null; this.ao = null
    if (q.ao) { const ao = new N8AOPostPass(s, c, sz.x, sz.y); ao.configuration.aoRadius = 1.6; ao.configuration.distanceFalloff = 0.8; ao.configuration.intensity = 2.4; ao.configuration.color = new THREE.Color(0.05, 0.03, 0.03); ao.configuration.halfRes = true; ao.configuration.depthAwareUpsampling = true; ao.configuration.gammaCorrection = false; if (hand) ao.configuration.transparencyAware = false; ao.setQualityMode(q.ao > 2 ? 'Medium' : q.ao > 1 ? 'Low' : 'Performance'); cp.addPass(ao); this.ao = ao }
    if (q.dof) { this.dof = new DepthOfFieldEffect(c, { worldFocusDistance: 2, worldFocusRange: 2.4, bokehScale: 2.6, resolutionScale: 0.5 } as any); this.dofPass = new EffectPass(c, this.dof); this.dofPass.enabled = false; cp.addPass(this.dofPass) }
    const fx: Effect[] = []; if (q.shafts) fx.push((this.shafts = new ShaftEffect(q.shafts))); if (q.bloom) fx.push(new BloomEffect({ mipmapBlur: true, luminanceThreshold: 1.5, luminanceSmoothing: 0.5, intensity: 0.42, radius: 0.72, levels: hand ? 5 : 6 }))
    this.grade = new GradeEffect(); fx.push(this.grade); fx.push(new VignetteEffect({ offset: 0.28, darkness: 0.42 })); cp.addPass(new EffectPass(c, ...fx)); cp.addPass(new EffectPass(c, q.smaa ? new SMAAEffect({ preset: SMAAPreset.MEDIUM }) : new FXAAEffect())); cp.addPass(new SharpPass(0.13))
  }
  /** Contact shading can be traded for sharpness on devices that cannot afford both. */
  shade(on: boolean) { if (this.ao) this.ao.enabled = on }
  focus(on: boolean, dist = 2) { if (!this.dofPass) return; this.dofPass.enabled = on; if (on && this.dof) (this.dof as any).cocMaterial.focusDistance = (this.dof as any).cocMaterial.worldFocusDistance = dist }
  sun(dir: THREE.Vector3, tint: THREE.Color, k: number) { if (!this.shafts) return; const u = this.shafts.uniforms, v = _v.copy(dir).multiplyScalar(500).add(this.c.position).project(this.c), f = _v2.set(0, 0, -1).applyQuaternion(this.c.quaternion).dot(dir); (u.get('sunUv')!.value as THREE.Vector2).set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5); u.get('k')!.value = f > 0 ? k * THREE.MathUtils.smoothstep(f, 0.25, 0.7) : 0; (u.get('tint')!.value as THREE.Color).copy(tint) }
  set(n: 'fade' | 'flash' | 'exposureK' | 'sat', v: number) { this.grade.uniforms.get(n)!.value = v }
  /** Every buffer uses the internal size; only the final pass works in screen pixels. */
  size(w: number, h: number) { const c = this.composer as any; if (!c) return; c.inputBuffer.setSize(w, h); c.outputBuffer.setSize(w, h); c.depthRenderTarget?.setSize(w, h); for (const p of c.passes) p.setSize(w, h) }
  render(dt: number) { this.composer.render(dt) }
}
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3()
