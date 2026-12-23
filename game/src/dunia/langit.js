// Langit senja: matahari rendah di barat laut, awan tersinari dari samping, peta pantulan, dan bayangan tiga tingkat.
import * as THREE from 'three';
import { ARAH, GLSL_UDARA, GLSL_WARAS } from '../inti/cahaya.js';
import { tipeHDR } from '../inti/tipe.js';

// Semua pangkat di sini harus berbasis >= 0: satu texel NaN menyebar ke seluruh peta pantulan dan membuat kampus hitam putih di iPhone.
const LANGIT = `
float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p,int n){ float s=0.,a=.5; mat2 m=mat2(1.6,1.2,-1.2,1.6); for(int i=0;i<n;i++){ s+=a*n2(p); p=m*p+3.7; a*=.5; } return s; }
float gumpal(vec2 p){ vec2 w=vec2(fb(p*.6+1.7,4),fb(p*.6+8.3,4)); float d=fb(p*.95+w*1.5,8); float besar=fb(p*.22+4.,3); return smoothstep(.50,.80,d*.75+besar*.42-.06); }
float serat(vec2 p){ p=mat2(.86,.5,-.5,.86)*p; vec2 w=vec2(fb(p*.5,4)); return smoothstep(.46,.86,fb(vec2(p.x*.42,p.y*2.1)+w*1.2,7)); }
vec3 langit(vec3 d){
  float y=max(d.y,0.),s=max(dot(d,ARAH_SURYA),0.); vec2 az=normalize(d.xz+1e-5),as=normalize(ARAH_SURYA.xz); float k=clamp(dot(az,as)*.5+.5,0.,1.);
  vec3 puncak=vec3(.10,.19,.36),tengah=mix(vec3(.40,.34,.45),vec3(.84,.50,.36),k*k),kaki=mix(vec3(.84,.48,.44),vec3(2.0,.80,.24),pow(k,1.8));
  vec3 c=mix(kaki,tengah,smoothstep(0.,.23,y)); c=mix(c,puncak,smoothstep(.12,.85,y)); c+=vec3(1.,.42,.10)*pow(s,4.)*.90*exp(-y*2.2); c+=vec3(1.,.54,.19)*pow(s,42.)*1.3;
  // awan tinggi berserat, lalu gumpalan yang lebih rendah
  if(d.y>.012){ vec2 q=d.xz/(d.y+.10); float pudar=smoothstep(.012,.12,d.y); vec2 g=-as*.16;
    float a1=serat(q*.55); vec3 w1=mix(vec3(.62,.46,.50),vec3(1.75,.86,.42),k)*(.72+.9*pow(s,6.)); c=mix(c,w1,a1*.55*pudar);
    vec2 p=d.xz/(d.y+.14)*.86+vec2(1.3,.4); float a2=gumpal(p),a3=gumpal(p+g); float terang=clamp(.62+(a2-a3)*1.35-a2*.34,0.,1.4); vec3 gelap=mix(vec3(.30,.26,.33),vec3(.56,.36,.31),k),sinar=mix(vec3(1.45,.74,.52),vec3(3.2,1.38,.44),k*k); vec3 w2=mix(gelap,sinar,smoothstep(.28,1.12,terang)); w2+=sinar*pow(s,10.)*(1.-a2)*1.1; c=mix(c,w2,a2*.93*pudar); }
  vec3 u=warnaUdara(normalize(vec3(d.x,.0,d.z)+1e-5)); c=mix(u,c,smoothstep(-.005,.085,d.y)*.86+.14*smoothstep(0.,.3,d.y)); if(d.y<0.) c=mix(u,vec3(.42,.31,.22),smoothstep(-.03,-.35,d.y)); return c; }`;
const CAKRAM = 'float s_=dot(d,ARAH_SURYA); c+=vec3(1.,.66,.33)*smoothstep(.99985,.99994,s_)*42.+vec3(1.,.60,.26)*pow(max(s_,0.),1400.)*5.;';

/** Peta bayangan yang hanya butuh kedalaman: lampiran warnanya satu kanal saja, bukan empat, supaya hemat memori. */
const petaBayangan = (n) => { const t = new THREE.WebGLRenderTarget(n, n, { format: THREE.RedFormat, generateMipmaps: false }), d = t.depthTexture = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); d.format = THREE.DepthFormat; d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; return t; };

export function langit(scene, renderer) {
  const vert = 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }';
  const kubus = new THREE.WebGLCubeRenderTarget(1024, { type: tipeHDR(renderer), generateMipmaps: false, depthBuffer: false }), bola = new THREE.SphereGeometry(10, 48, 24), s2 = new THREE.Scene();
  const panggang = new THREE.Mesh(bola, new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, vertexShader: vert, fragmentShader: `varying vec3 vD; ${GLSL_WARAS} ${GLSL_UDARA} ${LANGIT} void main(){ vec3 c=langit(normalize(vD)); if(gila(c)) c=vec3(.50,.43,.48); gl_FragColor=vec4(clamp(c,0.,60.),1.); }` })); s2.add(panggang);
  const nada = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; new THREE.CubeCamera(.1, 50, kubus).update(renderer, s2);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromCubemap(kubus.texture).texture; scene.environmentIntensity = 1.75; pm.dispose(); renderer.toneMapping = nada; panggang.material.dispose();
  const kubah = new THREE.Mesh(bola, new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms: { tK: { value: kubus.texture } }, vertexShader: vert, fragmentShader: `varying vec3 vD; uniform samplerCube tK; ${GLSL_UDARA} void main(){ vec3 d=normalize(vD); vec3 c=textureCube(tK,d).rgb; ${CAKRAM} gl_FragColor=vec4(c,1.); }` })); kubah.frustumCulled = false; kubah.renderOrder = -10; kubah.name = 'langit'; scene.add(kubah);
  scene.fog = new THREE.Fog('#b89a8a', 100, 2000);
  const tingkat = [[24, 2048, 1], [105, 2048, 3], [470, 2048, 1e9]].map(([r, n, tiap], i) => { const m = new THREE.DirectionalLight('#ff9c52', i ? 0 : 13); m.castShadow = true; m.shadow.mapSize.set(n, n); m.shadow.bias = [-.00012, -.00022, -.0004][i]; m.shadow.normalBias = [.025, .09, .4][i]; m.shadow.radius = [1.9, 1.3, 1][i]; m.shadow.autoUpdate = false; m.shadow.map = petaBayangan(n); Object.assign(m.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 5, far: 1500 }); m.shadow.camera.updateProjectionMatrix(); m.userData = { r, n, tiap, akhir: -1e9, pos: new THREE.Vector3(1e9, 0, 0) }; scene.add(m, m.target); return m; });
  const k = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), ARAH).normalize(), u = new THREE.Vector3().crossVectors(ARAH, k), t = new THREE.Vector3(); let n = 0, paksa = true;
  /** Tiap peta bayangan berpusat di pemain, dikunci ke texel supaya tidak bergetar. Peta sedang dan jauh tidak digambar tiap bingkai. */
  const ikuti = (p) => { n++; let ada = false; tingkat.forEach((m, i) => { const q = m.userData, jauh = q.pos.distanceTo(p); if (!(paksa || (i < 2 ? n - q.akhir >= q.tiap : (jauh > 60 || q.minta && n - q.akhir > 40)))) return; q.akhir = n; q.minta = false; q.pos.copy(p); const s = 2 * q.r / q.n, a = Math.round(p.dot(k) / s) * s, b = Math.round(p.dot(u) / s) * s; t.set(0, 0, 0).addScaledVector(k, a).addScaledVector(u, b).addScaledVector(ARAH, p.dot(ARAH)); m.target.position.copy(t); m.position.copy(t).addScaledVector(ARAH, 750); m.target.updateMatrixWorld(); m.updateMatrixWorld(); m.shadow.needsUpdate = true; ada = true; }); paksa = false; renderer.shadowMap.needsUpdate = ada; };
  return { matahari: tingkat[0], tingkat, ikuti, arah: ARAH, kubus, segarkan: () => { paksa = true; }, mintaJauh: () => { tingkat[2].userData.minta = true; } };
}
