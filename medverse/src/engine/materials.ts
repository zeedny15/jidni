import * as THREE from 'three'
import { bindAtm } from './atmosphere'
import { weaveNormal } from './tex'

// Extra lighting lobes are compiled in through defines, so every material still uses the stock PBR pipeline.
const LP = 'lights_physical_pars_fragment'
THREE.ShaderChunk[LP] = THREE.ShaderChunk[LP]
  .replace('reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;', `
#ifdef MV_HAIR
	{ vec3 T = normalize( vMvT ); vec3 H = normalize( directLight.direction + geometryViewDir );
	float th = dot( T, H ), s1 = sqrt( max( 0.0, 1.0 - th * th ) );
	vec3 T2 = normalize( T + geometryNormal * 0.22 ); float t2 = dot( T2, H ), s2 = sqrt( max( 0.0, 1.0 - t2 * t2 ) );
	float vis = saturate( dot( geometryNormal, directLight.direction ) * 0.75 + 0.35 );
	float bk = pow( saturate( dot( -directLight.direction, geometryViewDir ) ), 5.0 );
	reflectedLight.directSpecular += directLight.color * vis * ( vec3( 0.020, 0.018, 0.016 ) * pow( s1, 110.0 ) + vec3( 0.014, 0.0085, 0.005 ) * pow( s2, 26.0 ) ) + directLight.color * bk * vec3( 0.03, 0.014, 0.006 ) * pow( s2, 8.0 ); }
#else
	reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;
#endif`)
  .replace('reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );', `reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );
#ifdef MV_SKIN
	{ float nl = dot( geometryNormal, directLight.direction ); vec3 wr = vec3( 0.40, 0.14, 0.07 );
	vec3 w = saturate( ( nl + wr ) / ( 1.0 + wr ) ); w = mix( w, w * w, 0.35 );
	reflectedLight.directDiffuse += max( vec3( 0.0 ), w - dotNL ) * directLight.color * diffuseBRDF; }
#endif
#ifdef MV_CLOTH
	{ float nv = saturate( dot( geometryNormal, geometryViewDir ) ); reflectedLight.directDiffuse += directLight.color * saturate( dotNL * 0.8 + 0.2 ) * pow( 1.0 - nv, 3.0 ) * MV_CLOTH * ( material.diffuseContribution * 0.7 + 0.03 ); }
#endif
#ifdef MV_LEAF
	{ float tl = saturate( -dot( geometryNormal, directLight.direction ) ); float vv = pow( saturate( dot( -directLight.direction, geometryViewDir ) ), 3.0 );
	reflectedLight.directDiffuse += directLight.color * diffuseBRDF * vec3( 1.15, 1.05, 0.45 ) * ( tl * 0.75 + vv * 0.8 ); }
#endif`)

export function def<T extends THREE.Material>(m: T, d: Record<string, any>): T { m.defines = { ...(m.defines ?? {}), ...d }; return m }

export function clothMat(color: string | number, o: { rough?: number; weave?: number; scale?: number; sheen?: number; side?: THREE.Side } = {}) {
  const m = def(new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.86, vertexColors: true, side: o.side ?? THREE.FrontSide }), { MV_CLOTH: (o.sheen ?? 0.5).toFixed(3) })
  const k = { value: o.weave ?? 0.5 }, s = { value: o.scale ?? 26 }
  m.onBeforeCompile = (sh) => {
    bindAtm(sh); sh.uniforms.weaveT = { value: weaveNormal() }; sh.uniforms.weaveK = k; sh.uniforms.weaveS = s
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRP; varying vec3 vRN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRP = position; vRN = normal;')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRP; varying vec3 vRN; uniform sampler2D weaveT; uniform float weaveK, weaveS;')
      .replace('#include <color_fragment>', '#ifdef USE_COLOR\n diffuseColor.rgb *= mix( vec3( 0.45 ), vec3( 1.0 ), vColor.rgb );\n#endif')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 an = abs( vRN ); vec2 wuv = an.x > an.z ? vRP.zy : vRP.xy; if ( an.y > max( an.x, an.z ) ) wuv = vRP.xz;
        vec2 wn = texture2D( weaveT, wuv * weaveS ).xy * 2.0 - 1.0; float fade = 1.0 - smoothstep( 1.2, 7.0, length( vViewPosition ) );
        vec3 q0 = normalize( dFdx( vViewPosition ) + 1e-7 ); vec3 tx = normalize( q0 - normal * dot( q0, normal ) ); vec3 ty = cross( normal, tx ); normal = normalize( normal + ( tx * wn.x + ty * wn.y ) * weaveK * fade ); }`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>\n#ifdef USE_COLOR\n { float cao = vColor.r; reflectedLight.indirectDiffuse *= cao; reflectedLight.indirectSpecular *= cao; }\n#endif`)
  }
  m.customProgramCacheKey = () => 'cloth'
  return m
}

/** One material for a whole NPC body: palette slot in vertex alpha, baked AO in rgb. */
export function bodyMat(pal: THREE.ColorRepresentation[]) {
  const m = def(new THREE.MeshStandardMaterial({ roughness: 0.85, vertexColors: true, side: THREE.DoubleSide }), { MV_CLOTH: '0.350', MV_SLOT: 1 }); const cols = pal.map((c) => new THREE.Color(c)); m.userData.pal = cols
  m.onBeforeCompile = (sh) => {
    bindAtm(sh); sh.uniforms.pal = { value: cols }; sh.uniforms.weaveT = { value: weaveNormal() }
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 pal[8]; varying vec3 vPal; varying float vSlot; varying vec3 vRP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRP = position; vSlot = floor( color.a * 255.0 / 30.0 ); vPal = pal[ int( vSlot ) ];')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPal; varying float vSlot; varying vec3 vRP; uniform sampler2D weaveT;')
      .replace('#include <color_fragment>', 'float isSkin = 1.0 - step( 0.5, vSlot ); diffuseColor.rgb = vPal * mix( 0.42, 1.0, vColor.r );')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( vSlot > 3.5 && vSlot < 5.5 ? 0.6 : vSlot > 6.5 ? 0.35 : 0.86, 0.52, isSkin );')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= vColor.r; reflectedLight.indirectSpecular *= vColor.r; { float tl = isSkin * 0.12; reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3( 1.0, 0.45, 0.3 ) * tl * 0.12; }')
  }
  m.customProgramCacheKey = () => 'npcbody'; return m
}

export function skinMat(o: { map?: THREE.Texture | null; normalMap?: THREE.Texture | null; roughnessMap?: THREE.Texture | null; color?: THREE.ColorRepresentation; vertexColors?: boolean }) {
  const m = def(new THREE.MeshStandardMaterial({ color: o.color ?? 0xffffff, roughness: o.roughnessMap ? 1 : 0.52, vertexColors: !!o.vertexColors }), { MV_SKIN: 1 })
  if (o.map) m.map = o.map; if (o.normalMap) { m.normalMap = o.normalMap; m.normalScale.set(0.9, 0.9) } if (o.roughnessMap) m.roughnessMap = o.roughnessMap
  m.envMapIntensity = 0.85; return m
}

export function hairMat(color: THREE.ColorRepresentation = 0x120c09) {
  const m = def(new THREE.MeshStandardMaterial({ color, roughness: 0.62, side: THREE.DoubleSide }), { MV_HAIR: 1 }); m.envMapIntensity = 0.55
  m.onBeforeCompile = (sh) => {
    bindAtm(sh)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n attribute vec4 tangent; varying vec3 vMvT; varying vec2 vHU;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vHU = uv; vMvT = ( modelViewMatrix * vec4( tangent.xyz, 0.0 ) ).xyz;')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n varying vec3 vMvT; varying vec2 vHU;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= ( 0.30 + 0.95 * vHU.x ) * ( 0.65 + 0.7 * vHU.y );')
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= 0.35 + 0.65 * vHU.x; reflectedLight.indirectSpecular *= 0.25 + 0.6 * vHU.x;')
  }
  m.customProgramCacheKey = () => 'hair'; return m
}

export function eyeMat(map: THREE.Texture) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.07, metalness: 0 }); m.envMapIntensity = 0.9
  m.onBeforeCompile = (sh) => {
    bindAtm(sh)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vEP;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vEP = normalize( position );')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n varying vec3 vEP;')
      .replace('#include <map_fragment>', '#include <map_fragment>\n { float lid = smoothstep( 0.62, 0.02, vEP.y ) * smoothstep( 0.72, 0.30, abs( vEP.x ) ); diffuseColor.rgb *= mix( 0.30, 1.0, lid ); }')
  }
  m.customProgramCacheKey = () => 'eye'; return m
}

// Film curve: AgX base with a "punchy" look so skin, foliage and sky keep contrast and colour at sunset.
{
  const src = THREE.ShaderChunk.tonemapping_pars_fragment, a = src.indexOf('vec3 AgXToneMapping'), b = src.indexOf('vec3 NeutralToneMapping')
  let f = src.slice(a, b); const c = f.lastIndexOf('}'); f = f.slice(0, c + 1)
  f = f.replace('AgXToneMapping', 'CustomToneMapping').replace('color = AgXOutsetMatrix * color;', 'color = pow( max( vec3( 0.0 ), color ), vec3( 1.30 ) ); { float l = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) ); color = max( vec3( 0.0 ), l + 1.32 * ( color - l ) ); }\n\tcolor = AgXOutsetMatrix * color;')
  THREE.ShaderChunk.tonemapping_pars_fragment = src.replace(/vec3 CustomToneMapping\( vec3 color \) \{ return color; \}/, f)
}
