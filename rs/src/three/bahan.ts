import * as THREE from 'three';
import { GLSL_MEDAN } from './medan';
import { pasangTekstur } from './pemuat';

/** Uniform bersama satu adegan: bidang potong, waktu, dan medan napas. */
export function buatUniform() {
  return {
    uPotong: { value: new THREE.Vector4(0, 0, 1, 1e4) }, uWaktu: { value: 0 },
    uNapas: { value: new THREE.Vector4() }, uKolaps: { value: new THREE.Vector4() },
    uBercak: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, 0.001)) }, uBercakW: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0.6, 0.05, 0.05, 0)) },
  };
}
export type UniformAdegan = ReturnType<typeof buatUniform>;

export interface OpsiBahan {
  warna: string; warna2?: string; kasar?: number; basah?: number; logam?: number;
  detail?: 'd_paru' | 'd_mukosa' | 'd_otot' | 'd_tulang'; skala?: number | [number, number, number]; kuat?: number; /** seberapa kuat warna kedua bercampur */ campur?: number;
  /** warna cahaya yang menembus jaringan di tepi */ sss?: string; kuatSss?: number;
  opasitas?: number; medan?: number; /** warna permukaan irisan */ dalam?: string; dua?: boolean; bercak?: boolean;
  pancar?: string; kuatPancar?: number; petaUv?: string; kuatUv?: number; xray?: number; warnaTitik?: boolean; datar?: boolean; tanpaPotong?: boolean;
  /** potongan GLSL tambahan */ vs?: string; vsAwal?: string; fsAwal?: string; fsWarna?: string; uniform?: Record<string, THREE.IUniform>;
}
const kosong = (() => { const t = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); t.needsUpdate = true; return t; })();

export type Bahan = THREE.MeshPhysicalMaterial & { opasDasar: number; atur: (o: number) => void };

/** Bahan jaringan: PBR lembap + detail triplanar (normal map) + cahaya tembus di tepi + irisan. */
export function jaringan(u: UniformAdegan, o: OpsiBahan): Bahan {
  const m = new THREE.MeshPhysicalMaterial({
    color: o.warna, roughness: o.kasar ?? 0.5, metalness: o.logam ?? 0, clearcoat: o.basah ?? 0.35, clearcoatRoughness: 0.28,
    side: o.dua === false ? THREE.FrontSide : THREE.DoubleSide, vertexColors: !!o.warnaTitik, flatShading: !!o.datar,
    emissive: o.pancar ?? '#000', emissiveIntensity: o.kuatPancar ?? 0, envMapIntensity: 0.9,
  }) as Bahan;
  const sk = o.skala ?? 1, uni: Record<string, THREE.IUniform> = {
    uDetail: { value: kosong }, uWarna2: { value: new THREE.Color(o.warna2 ?? o.warna) }, uSkala: { value: Array.isArray(sk) ? new THREE.Vector3(...sk) : new THREE.Vector3(sk, sk, sk) }, uKuat: { value: o.detail ? o.kuat ?? 0.5 : 0 },
    uSss: { value: new THREE.Color(o.sss ?? '#000') }, uKuatSss: { value: o.kuatSss ?? 0.35 }, uDalam: { value: new THREE.Color(o.dalam ?? o.warna) }, uAdaDalam: { value: o.dalam ? 1 : 0 }, uCampur: { value: o.detail ? o.campur ?? 0.8 : 0 },
    uXray: { value: o.xray ?? 0 }, uPetaUv: { value: kosong }, uKuatUv: { value: o.petaUv ? o.kuatUv ?? 1 : 0 }, ...o.uniform,
  };
  if (o.detail) pasangTekstur(o.detail, (t) => { uni.uDetail.value = t; }, () => { uni.uKuat.value = 0; });
  if (o.petaUv) pasangTekstur(o.petaUv, (t) => { uni.uPetaUv.value = t; }, () => { uni.uKuatUv.value = 0; });
  const medan = o.medan !== undefined;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vPo; varying vec3 vNo; varying vec3 vPw; ${o.petaUv ? 'varying vec2 vUv0;' : ''} uniform float uWaktu; ${medan ? GLSL_MEDAN : ''} ${o.vsAwal ?? ''}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n vNo = objectNormal; vPo = position; ${o.petaUv ? 'vUv0 = uv;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n ${o.vs ?? ''} ${medan ? `transformed = medanDada(transformed, ${o.medan!.toFixed(1)});` : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 pwJ = vec4(transformed,1.);
        #ifdef USE_INSTANCING
          pwJ = instanceMatrix * pwJ;
        #endif
        vPw = (modelMatrix * pwJ).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vPo; varying vec3 vNo; varying vec3 vPw; ${o.petaUv ? 'varying vec2 vUv0;' : ''} uniform mat3 normalMatrix; uniform vec4 uPotong; uniform float uWaktu;
      uniform sampler2D uDetail,uPetaUv; uniform vec3 uWarna2,uSkala,uSss,uDalam; uniform float uKuat,uCampur,uKuatSss,uAdaDalam,uXray,uKuatUv; ${o.bercak ? 'uniform vec4 uBercak[8]; uniform vec4 uBercakW[8];' : ''} ${o.fsAwal ?? ''}`)
      .replace('#include <clipping_planes_fragment>', `${o.tanpaPotong ? '' : 'if(dot(vPw,uPotong.xyz) > uPotong.w) discard;'}
        vec3 blJ = pow(abs(normalize(vNo)),vec3(4.)); blJ /= (blJ.x+blJ.y+blJ.z); vec3 qJ = vPo*uSkala;
        vec3 txJ = texture2D(uDetail,qJ.zy).xyz, tyJ = texture2D(uDetail,qJ.xz).xyz, tzJ = texture2D(uDetail,qJ.xy).xyz;
        float cJ = dot(vec3(txJ.z,tyJ.z,tzJ.z),blJ); float lesiJ = 0.;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, uWarna2, uCampur*smoothstep(.2,.8,cJ));
        ${o.bercak ? `for(int i=0;i<8;i++){ float dJ = distance(vPo,uBercak[i].xyz) + (cJ-.5)*.22; float wJ = (1. - smoothstep(uBercak[i].w*.6, uBercak[i].w, dJ))*uBercakW[i].a; diffuseColor.rgb = mix(diffuseColor.rgb,uBercakW[i].rgb,wJ); lesiJ = max(lesiJ,wJ); }` : ''}
        ${o.fsWarna ?? ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec2 a = txJ.xy*2.-1., b = tyJ.xy*2.-1., c = tzJ.xy*2.-1.;
          vec3 dJ = vec3(0.,a.y,a.x)*blJ.x + vec3(b.x,0.,b.y)*blJ.y + vec3(c.x,c.y,0.)*blJ.z;
          ${o.petaUv ? `if(uKuatUv > 0.){ vec3 nU = texture2D(uPetaUv,vUv0,-.2).xyz*2.-1.; vec3 e1 = dFdx(vViewPosition), e2 = dFdy(vViewPosition); vec2 s1 = dFdx(vUv0), s2 = dFdy(vUv0); vec3 T = -(e1*s2.y - e2*s1.y), B = -(-e1*s2.x + e2*s1.x); float iJ = max(dot(T,T),dot(B,B)); if(iJ > 0.){ iJ = inversesqrt(iJ); float dt = sign(s1.x*s2.y - s1.y*s2.x); normal = normalize(normal + (T*nU.x + B*nU.y)*iJ*uKuatUv*dt); } }` : ''}
          normal = normalize(normal + (normalMatrix*dJ)*uKuat*(gl_FrontFacing ? 1. : -1.)); }`)
      .replace('#include <clearcoat_normal_fragment_begin>', `vec3 clearcoatNormal = normalize(mix(nonPerturbedNormal, normal, .55));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float tepiJ = 1. - saturate(abs(dot(normalize(vViewPosition), normal)));
        totalEmissiveRadiance += uSss*uKuatSss*(pow(tepiJ,2.2) + .12);`)
      .replace('#include <opaque_fragment>', `
        if(uAdaDalam > .5 && !gl_FrontFacing){ outgoingLight = uDalam*(.55 + .3*cJ); }
        diffuseColor.a *= mix(1., .12 + .88*pow(tepiJ,1.4), uXray); diffuseColor.a = max(diffuseColor.a, lesiJ*.92);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => [medan ? o.medan : 'x', o.bercak, !!o.petaUv, !!o.tanpaPotong, o.vs, o.vsAwal, o.fsAwal, o.fsWarna].join('|');
  m.opasDasar = o.opasitas ?? 1;
  m.atur = (a) => { m.opacity = a; const tr = a < 0.985 || !!o.xray; if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } m.depthWrite = a > 0.6 && !o.xray; };
  m.atur(m.opasDasar);
  (m as unknown as { uni: typeof uni }).uni = uni;
  return m;
}
export const uniBahan = (m: THREE.Material) => (m as unknown as { uni: Record<string, THREE.IUniform> }).uni;

/** Bahan bayangan yang ikut medan napas. */
export function kedalaman(u: UniformAdegan, jenis: number) {
  const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${GLSL_MEDAN}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n transformed = medanDada(transformed, ${jenis.toFixed(1)});`); };
  m.customProgramCacheKey = () => 'kedalaman' + jenis;
  return m;
}

/** Kumpulan warna fungsional. Sama di semua adegan. */
export const WARNA = {
  o2: '#2f7df0', co2: '#f08a24', lendir: '#b9c24a', radang: '#d3263a', obat: '#ffffff', arteri: '#c8202c', vena: '#5a1f3a', eritOksi: '#d8232f', eritDeoksi: '#6b2140',
  mukosa: '#d98a86', mukosa2: '#b9545a', otot: '#a8433f', otot2: '#7d2a2c', rawan: '#bcd3dc', rawan2: '#8fb1c0', tulang: '#e6d8bd', tulang2: '#c9b48e', paru: '#d58a84', paru2: '#a4575c',
} as const;
