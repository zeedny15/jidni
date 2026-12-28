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
vec3 warnaUdara(vec3 d){ float s=max(dot(d,ARAH_SURYA),0.); float a=pow(s,3.); return mix(vec3(.50,.45,.44),vec3(1.24,.76,.36),a*.8+.14)+vec3(1.,.54,.20)*pow(s,24.)*.75; }
vec4 udara(vec3 kam,vec3 dunia){ vec3 q=dunia-kam; float l=length(q); vec3 d=q/max(l,1e-3); float H=70.; float a=kam.y/H,b=q.y/H; float t=abs(b)<1e-3?exp(-a):exp(-a)*(1.-exp(-b))/b; float k=1.-exp(-max(l-6.,0.)*t*.00100-pow(l/1500.,3.)); return vec4(warnaUdara(normalize(vec3(d.x,max(d.y,0.),d.z)+1e-5)),clamp(k,0.,1.)); }`;

export function pasangCahaya() {
  const C = THREE.ShaderChunk; if (C.__senja) return; C.__senja = '1';
  C.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vPosPandang;\n#endif';
  C.fog_vertex = '#ifdef USE_FOG\n vFogDepth=-mvPosition.z; vPosPandang=mvPosition.xyz;\n#endif';
  C.fog_pars_fragment = `#ifdef USE_FOG\n uniform vec3 fogColor; varying float vFogDepth; varying vec3 vPosPandang; uniform float fogNear; uniform float fogFar;\n${GLSL_UDARA}\n#endif`;
  C.fog_fragment = '#ifdef USE_FOG\n { vec4 u_=udara(cameraPosition,cameraPosition+transpose(mat3(viewMatrix))*vPosPandang); gl_FragColor.rgb=mix(gl_FragColor.rgb,u_.rgb,u_.a); }\n#endif';
  // tiga lampu arah = satu matahari dengan tiga peta bayangan (dekat, sedang, jauh)
  const a = C.lights_fragment_begin.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )'), b = C.lights_fragment_begin.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )');
  // Bayangan melembut menurut jarak ke benda yang menghalangi: tajam di kaki, lembut di ujung bayangan pohon dan gedung.
  C.shadowmap_pars_fragment += `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 3
  float bayangLembut(sampler2DShadow m,vec3 c,vec3 ex,vec3 ey,float sisi,float texel){
    vec3 s=vec3(sisi,sisi,1495.); ex*=s; ey*=s; float det=ex.x*ey.y-ex.y*ey.x; vec2 l=abs(det)>1e-9?clamp(vec2(ey.y*ex.z-ex.y*ey.z,ex.x*ey.z-ey.x*ex.z)/det,vec2(-6.),vec2(6.)):vec2(0.); vec2 k=1./s.xy; float g=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),d=0.;
    for(int i=0;i<3;i++){ float a=(float(i)+g)*2.0943951; vec2 o=vec2(cos(a),sin(a))*.30; float z=c.z+dot(l,o)/1495.; vec2 q=c.xy+o*k; d+=(1.-texture(m,vec3(q,z-1.2/1495.)))*2.+(1.-texture(m,vec3(q,z-9./1495.)))*12.; }
    float r=clamp(d*.0077,texel*sisi*1.1,.42),t=0.; for(int i=0;i<14;i++){ float a=(float(i)+g)*2.3999632,q=sqrt((float(i)+.5)/14.)*r; vec2 o=vec2(cos(a),sin(a))*q; t+=texture(m,vec3(c.xy+o*k,c.z+(dot(l,o)-.03-q*.35)/1495.)); } return t/14.; }
#endif
`;
  C.lights_fragment_begin = 'float matahari_=1.;\n' + C.lights_fragment_begin.slice(0, a) + `
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
  { getDirectionalLightInfo( directionalLights[0], directLight ); float by=1.;
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 3
    if(receiveShadow){
      vec3 c0=vDirectionalShadowCoord[0].xyz,c1=vDirectionalShadowCoord[1].xyz,x0=dFdx(c0),y0=dFdy(c0),x1=dFdx(c1),y1=dFdy(c1); vec2 e0=abs(c0.xy-.5),e1=abs(c1.xy-.5); float t0=1.-smoothstep(.42,.49,max(e0.x,e0.y)),t1=1.-smoothstep(.42,.49,max(e1.x,e1.y));
      #define BY_(i) getShadow(directionalShadowMap[i],directionalLightShadows[i].shadowMapSize,directionalLightShadows[i].shadowIntensity,directionalLightShadows[i].shadowBias,directionalLightShadows[i].shadowRadius,vDirectionalShadowCoord[i])
      if(t0<1.){ float jauh=t1<1.?BY_(2):1.; by=t1>0.?mix(jauh,bayangLembut(directionalShadowMap[1],c1,x1,y1,210.,1./2048.),t1):jauh; } if(t0>0.) by=mix(by,bayangLembut(directionalShadowMap[0],c0,x0,y0,48.,1./2048.),t0); matahari_=by;
    }
  #endif
    directLight.color*=by; RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight ); }
#endif
` + C.lights_fragment_begin.slice(b);
}
