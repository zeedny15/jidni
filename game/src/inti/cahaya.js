// Pengaturan cahaya bersama untuk semua bahan: arah matahari senja, bayangan tiga tingkat, dan kabut udara.
// Dipasang sekali sebelum bahan apa pun dikompilasi, dengan mengganti potongan shader three.js.
import * as THREE from 'three';

const az = 293 * Math.PI / 180, el = 14 * Math.PI / 180;          // matahari sore akhir Juni di Surabaya: barat laut, rendah
export const ARAH = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
const v3 = (v) => `vec3(${v.x.toFixed(5)},${v.y.toFixed(5)},${v.z.toFixed(5)})`;
/** Cek NaN atau tak hingga lewat pola bit. isnan() tidak bisa diandalkan karena bisa dibuang oleh optimasi "fast math" di GPU Apple. */
export const GLSL_WARAS = 'bool gila(vec3 c){ return any(equal(floatBitsToUint(c)&uvec3(0x7f800000u),uvec3(0x7f800000u))); }';
export const GLSL_UDARA = `
const vec3 ARAH_SURYA=${v3(ARAH)};
vec3 warnaUdara(vec3 d){ float s=max(dot(d,ARAH_SURYA),0.); float a=pow(s,3.); return mix(vec3(.50,.43,.48),vec3(1.42,.70,.28),a*.8+.16)+vec3(1.,.45,.13)*pow(s,24.)*.75; }
vec4 udara(vec3 kam,vec3 dunia){ vec3 q=dunia-kam; float l=length(q); vec3 d=q/max(l,1e-3); float H=70.; float a=kam.y/H,b=q.y/H; float t=abs(b)<1e-3?exp(-a):exp(-a)*(1.-exp(-b))/b; float k=1.-exp(-max(l-6.,0.)*t*.00100-pow(l/1500.,3.)); return vec4(warnaUdara(normalize(vec3(d.x,max(d.y,0.),d.z)+1e-5)),clamp(k,0.,1.)); }`;

export function pasangCahaya() {
  const C = THREE.ShaderChunk; if (C.__senja) return; C.__senja = '1';
  C.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vPosPandang;\n#endif';
  C.fog_vertex = '#ifdef USE_FOG\n vFogDepth=-mvPosition.z; vPosPandang=mvPosition.xyz;\n#endif';
  C.fog_pars_fragment = `#ifdef USE_FOG\n uniform vec3 fogColor; varying float vFogDepth; varying vec3 vPosPandang; uniform float fogNear; uniform float fogFar;\n${GLSL_UDARA}\n#endif`;
  C.fog_fragment = '#ifdef USE_FOG\n { vec4 u_=udara(cameraPosition,cameraPosition+transpose(mat3(viewMatrix))*vPosPandang); gl_FragColor.rgb=mix(gl_FragColor.rgb,u_.rgb,u_.a); }\n#endif';
  // tiga lampu arah = satu matahari dengan tiga peta bayangan (dekat, sedang, jauh)
  const a = C.lights_fragment_begin.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )'), b = C.lights_fragment_begin.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )');
  C.lights_fragment_begin = C.lights_fragment_begin.slice(0, a) + `
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
  { getDirectionalLightInfo( directionalLights[0], directLight ); float by=1.;
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 3
    if(receiveShadow){
      vec3 c0=vDirectionalShadowCoord[0].xyz,c1=vDirectionalShadowCoord[1].xyz; vec2 e0=abs(c0.xy-.5),e1=abs(c1.xy-.5); float t0=1.-smoothstep(.42,.49,max(e0.x,e0.y)),t1=1.-smoothstep(.42,.49,max(e1.x,e1.y));
      #define BY_(i) getShadow(directionalShadowMap[i],directionalLightShadows[i].shadowMapSize,directionalLightShadows[i].shadowIntensity,directionalLightShadows[i].shadowBias,directionalLightShadows[i].shadowRadius,vDirectionalShadowCoord[i])
      if(t0<1.){ float jauh=t1<1.?BY_(2):1.; by=t1>0.?mix(jauh,BY_(1),t1):jauh; } if(t0>0.) by=mix(by,BY_(0),t0);
    }
  #endif
    directLight.color*=by; RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight ); }
#endif
` + C.lights_fragment_begin.slice(b);
}
