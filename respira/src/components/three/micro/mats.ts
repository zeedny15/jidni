import * as THREE from "three";
export const NOISE = /* glsl */ `
float h31(vec3 p){p=fract(p*0.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return .5*vn(p)+.27*vn(p*2.1+3.)+.15*vn(p*4.3+7.)+.08*vn(p*8.7);}
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 vor2(vec2 x){vec2 n=floor(x),f=fract(x);float a=8.,b=8.;float id=0.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(float(i),float(j));vec2 o=.15+.7*vec2(h21(n+g),h21(n+g+17.3));vec2 r=g+o-f;float d=dot(r,r);if(d<a){b=a;a=d;id=h21(n+g+3.1);}else if(d<b)b=d;}return vec3(sqrt(a),sqrt(b),id);}
vec3 vor3(vec3 x){vec3 n=floor(x),f=fract(x);float a=8.,b=8.,id=0.;for(int k=-1;k<=1;k++)for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec3 g=vec3(float(i),float(j),float(k));vec3 o=vec3(h31(n+g),h31(n+g+17.3),h31(n+g+41.7));vec3 r=g+o-f;float d=dot(r,r);if(d<a){b=a;a=d;id=h31(n+g+7.);}else if(d<b)b=d;}return vec3(sqrt(a),sqrt(b),id);}
`;
export type U = Record<string, { value: unknown }>;
export type Mat = THREE.MeshPhysicalMaterial & { u: U };
/** MeshPhysicalMaterial dengan potongan GLSL: `vhead`/`vert` (ubah `transformed`, `objectNormal`), `frag` (ubah `col`, `H`, `alpha`, `emi`, `rough`). */
export function phys(key: string, p: THREE.MeshPhysicalMaterialParameters, u: U, s: { vhead?: string; vnormal?: string; vert?: string; fhead?: string; frag?: string; bump?: number }): Mat {
  const m = new THREE.MeshPhysicalMaterial(p) as Mat;
  m.u = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>\nvarying vec3 vP;${s.vhead ?? ""}`).replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>\n${s.vnormal ?? ""}`).replace("#include <begin_vertex>", `#include <begin_vertex>\n${s.vert ?? ""}\nvP=transformed;`);
    if (s.frag) sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vP;float gH=0.,gA=1.,gR=-1.;vec3 gE=vec3(0.);${NOISE}${s.fhead ?? ""}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n{vec3 col=diffuseColor.rgb,emi=vec3(0.);float H=0.,alpha=1.,rough=-1.;${s.frag}\ndiffuseColor.rgb=col;diffuseColor.a*=alpha;gH=H;gE=emi;gR=rough;}`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nif(gR>=0.)roughnessFactor=gR;")
      .replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\nif(dot(normal,vViewPosition)<0.){normal=-normal;nonPerturbedNormal=normal;}")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n{vec3 sx=dFdx(vViewPosition),sy=dFdy(vViewPosition);float hx=clamp(dFdx(gH),-.16,.16),hy=clamp(dFdy(gH),-.16,.16);vec3 r1=cross(sy,normal),r2=cross(normal,sx);float det=dot(sx,r1);vec3 g=sign(det)*(hx*r1+hy*r2);normal=normalize(max(abs(det),1e-9)*normal-g*${(s.bump ?? 0.02).toFixed(4)});}`)
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=gE;");
  };
  m.customProgramCacheKey = () => key;
  return m;
}
