import * as THREE from "three";

/** Seragam bersama: seluruh jaringan bergerak dengan satu medan deformasi pernapasan. */
export const breathU = { uB: { value: 0 }, uTime: { value: 0 } };

export const BREATHE_GLSL = /* glsl */ `
uniform float uB; uniform vec2 uK; uniform vec3 uOff;
vec3 breathe(vec3 p){
  vec2 q = vec2(p.x/1.3,(p.z+0.15)/1.05);
  float dome = 1.0-smoothstep(0.25,1.2,length(q));
  float h = smoothstep(1.0,-1.45,p.y);
  float below = smoothstep(-3.6,-1.9,p.y);
  float ring = smoothstep(1.5,0.1,p.y)*smoothstep(-3.0,-0.9,p.y);
  float front = smoothstep(-0.9,0.9,p.z);
  float dy = -uK.x*0.62*h*(0.28+0.72*dome)*below + uK.y*0.13*ring*(0.35*abs(p.x)+front);
  return p + uB*vec3(uK.y*0.15*ring*p.x, dy, uK.y*0.24*ring*front) + uOff;
}`;

const NOISE = /* glsl */ `
float h31(vec3 p){p=fract(p*0.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return .5*vn(p)+.27*vn(p*2.1+3.)+.15*vn(p*4.3+7.)+.08*vn(p*8.7);}
vec2 vor(vec3 x){vec3 n=floor(x),f=fract(x);float a=8.,b=8.;for(int k=-1;k<=1;k++)for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec3 g=vec3(float(i),float(j),float(k));vec3 o=vec3(h31(n+g),h31(n+g+17.3),h31(n+g+41.7));vec3 r=g+o-f;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}return vec2(sqrt(a),sqrt(b));}
`;
export type TissueKind = "lung" | "airway" | "cartilage" | "vessel" | "bone" | "muscle" | "skin" | "membrane" | "mucosa";
interface Look { rough: number; clear?: number; clearR?: number; sheen?: number; bump: number; body: string }
const LOOK: Record<TissueKind, Look> = {
  // Permukaan paru: batas lobulus sekunder tampak sebagai poligon halus
  lung: { rough: 0.48, clear: 0.55, clearR: 0.35, sheen: 0.4, bump: 0.35, body: "vec2 v=vor(P*7.5);float e=smoothstep(.0,.09,v.y-v.x);float m=fbm(P*3.);col*=mix(.74,1.,e)*mix(.86,1.14,m);col=mix(col,col*vec3(.55,.5,.56),smoothstep(.62,.8,fbm(P*9.))*.35);H=e*.25+fbm(P*26.)*.25;" },
  airway: { rough: 0.42, clear: 0.5, clearR: 0.3, bump: 0.3, body: "col*=.88+.24*fbm(P*14.);H=fbm(P*30.)*.35;" },
  cartilage: { rough: 0.38, clear: 0.6, clearR: 0.25, bump: 0.18, body: "col*=.93+.14*fbm(P*10.);H=fbm(P*22.)*.2;" },
  vessel: { rough: 0.3, clear: 0.8, clearR: 0.18, bump: 0.12, body: "col*=.88+.22*fbm(P*12.);H=fbm(P*24.)*.15;" },
  bone: { rough: 0.62, bump: 0.35, body: "float m=fbm(P*8.);col*=.84+.28*m;col=mix(col,vec3(.62,.5,.38)*col*1.3,smoothstep(.58,.8,fbm(P*3.+5.))*.45);H=fbm(P*40.)*.35+m*.2;" },
  muscle: { rough: 0.5, clear: 0.35, clearR: 0.4, bump: 0.55, body: "float s=sin(dot(P,uDir)*78.+fbm(P*5.)*9.);col*=.84+.16*s+.14*fbm(P*6.);H=s*.22+fbm(P*30.)*.1;" },
  skin: { rough: 0.55, sheen: 0.3, bump: 0.12, body: "col*=.93+.14*fbm(P*5.);H=fbm(P*60.)*.2;" },
  membrane: { rough: 0.2, clear: 1, clearR: 0.1, bump: 0.05, body: "H=0.;" },
  mucosa: { rough: 0.3, clear: 0.9, clearR: 0.15, bump: 0.3, body: "col*=.88+.26*fbm(P*11.);H=fbm(P*22.)*.4;" },
};

export type Tissue = THREE.MeshPhysicalMaterial & { u: { uK: { value: THREE.Vector2 }; uOff: { value: THREE.Vector3 }; uX: { value: number }; uGlow: { value: number }; uDir: { value: THREE.Vector3 } } };

/** Material jaringan PBR dengan detail prosedural dan mode tembus (rim/x-ray). */
export function makeTissue(kind: TissueKind, color: string, k: [number, number], simple = false): Tissue {
  const L = LOOK[kind];
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: L.rough, clearcoat: simple ? 0 : (L.clear ?? 0), clearcoatRoughness: L.clearR ?? 0.3, sheen: simple ? 0 : (L.sheen ?? 0), sheenRoughness: 0.5, sheenColor: new THREE.Color("#ffd9cf"), side: THREE.DoubleSide }) as Tissue;
  m.u = { uK: { value: new THREE.Vector2(...k) }, uOff: { value: new THREE.Vector3() }, uX: { value: 0 }, uGlow: { value: 0 }, uDir: { value: new THREE.Vector3(0.35, 0.9, 0.25) } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, m.u, breathU);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vP;${BREATHE_GLSL}`)
      .replace("#include <project_vertex>", `vec4 wP0=modelMatrix*vec4(transformed,1.);vP=wP0.xyz;vec4 wP1=vec4(breathe(wP0.xyz),1.);vec4 mvPosition=viewMatrix*wP1;gl_Position=projectionMatrix*mvPosition;`)
      .replace("#include <worldpos_vertex>", "vec4 worldPosition=wP1;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vP;uniform float uX,uGlow;uniform vec3 uDir;float gH=0.;${NOISE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n{vec3 P=vP;vec3 col=diffuseColor.rgb;float H=0.;${L.body}diffuseColor.rgb=col;gH=H;}`)
      .replace("#include <normal_fragment_maps>", simple ? "#include <normal_fragment_maps>" : `#include <normal_fragment_maps>
{vec3 sx=dFdx(vViewPosition),sy=dFdy(vViewPosition);float hx=dFdx(gH),hy=dFdy(gH);vec3 r1=cross(sy,normal),r2=cross(normal,sx);float det=dot(sx,r1);vec3 g=sign(det)*(hx*r1+hy*r2);normal=normalize(max(abs(det),1e-9)*normal-g*${(L.bump * 0.02).toFixed(4)});}`)
      .replace("#include <opaque_fragment>", `float nv=abs(dot(normalize(normal),normalize(vViewPosition)));float rim=pow(1.-nv,2.2);
if(uX>.5){diffuseColor.a=clamp(diffuseColor.a*(.35+1.9*rim),0.,1.);outgoingLight+=diffuseColor.rgb*rim*.35;}
outgoingLight+=mix(diffuseColor.rgb,vec3(.21,.78,.85),.55)*uGlow*(.18+.9*rim);
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `t-${kind}-${simple}`;
  return m;
}
