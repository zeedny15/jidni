// Langit senja: matahari rendah di barat laut, awan tersinari dari samping, peta pantulan, dan bayangan tiga tingkat.
import * as THREE from 'three';
import { ARAH, GLSL_UDARA, GLSL_WARAS } from '../inti/cahaya.js';
import { tipeHDR } from '../inti/tipe.js';
import langitUrl from '../data/foto/langit.webp';

// Langit dari foto HDR asli (Poly Haven "kloppenheim_06_puresky", CC0), disimpan sebagai webp dengan v = sqrt(x / (x + 1)).
// Matahari foto (tinggi 7,8 derajat) digeser ke matahari permainan, dan cakrawalanya dihangatkan menurut foto senja di lapangan kampus.
// Semua pangkat harus berbasis >= 0: satu texel NaN menyebar ke seluruh peta pantulan dan membuat kampus hitam putih di iPhone.
const LANGIT = `uniform sampler2D tH;
vec3 langit(vec3 d){
  float y=max(d.y,0.),s=max(dot(d,ARAH_SURYA),0.); vec2 az=normalize(d.xz+1e-5),as=normalize(ARAH_SURYA.xz); float k=clamp(dot(az,as)*.5+.5,0.,1.);
  float e=asin(clamp(y,0.,1.))/1.5707963,ef=e*(.555+.445*e),u=.5+atan(as.x*az.y-as.y*az.x,dot(as,az))/6.2831853; vec3 v=texture2D(tH,vec2(u,1.-(1.-ef)*1024./1088.)).rgb; v=min(v*v,vec3(.965)); vec3 c=v/(1.-v);
  float g=dot(c,vec3(.3,.59,.11)); c=mix(vec3(g),c,.80)*mix(vec3(1.),vec3(1.34,.92,.50),exp(-y*2.9)*(.42+.58*k)); c*=mix(.92,.62,smoothstep(0.,.55,y)); c+=vec3(1.,.52,.18)*(pow(s,6.)*.80*exp(-y*1.5)+pow(s,60.)*1.3);
  vec3 h=warnaUdara(normalize(vec3(d.x,.0,d.z)+1e-5)); c=mix(h,c,smoothstep(-.005,.075,d.y)*.88+.12*smoothstep(0.,.3,d.y)); if(d.y<0.) c=mix(h,vec3(.36,.31,.25),smoothstep(-.03,-.35,d.y)); return c; }`;
const CAKRAM = 'float s_=dot(d,ARAH_SURYA); c+=vec3(1.,.66,.33)*smoothstep(.99985,.99994,s_)*42.+vec3(1.,.60,.26)*pow(max(s_,0.),1400.)*5.;';

/** Peta bayangan yang hanya butuh kedalaman: lampiran warnanya satu kanal saja, bukan empat, supaya hemat memori. */
const petaBayangan = (n) => { const t = new THREE.WebGLRenderTarget(n, n, { format: THREE.RedFormat, generateMipmaps: false }), d = t.depthTexture = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); d.format = THREE.DepthFormat; d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; return t; };

export async function langit(scene, renderer) {
  const tH = await new THREE.TextureLoader().loadAsync(langitUrl); tH.generateMipmaps = false; tH.minFilter = tH.magFilter = THREE.LinearFilter; tH.wrapS = THREE.RepeatWrapping; tH.colorSpace = THREE.NoColorSpace;
  const vert = 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }';
  const kubus = new THREE.WebGLCubeRenderTarget(1024, { type: tipeHDR(renderer), generateMipmaps: false, depthBuffer: false }), bola = new THREE.SphereGeometry(10, 48, 24), s2 = new THREE.Scene();
  const panggang = new THREE.Mesh(bola, new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { tH: { value: tH } }, vertexShader: vert, fragmentShader: `varying vec3 vD; ${GLSL_WARAS} ${GLSL_UDARA} ${LANGIT} void main(){ vec3 c=langit(normalize(vD)); if(gila(c)) c=vec3(.50,.43,.48); gl_FragColor=vec4(clamp(c,0.,60.),1.); }` })); s2.add(panggang);
  const nada = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; new THREE.CubeCamera(.1, 50, kubus).update(renderer, s2);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromCubemap(kubus.texture).texture; scene.environmentIntensity = 1.3; pm.dispose(); renderer.toneMapping = nada; panggang.material.dispose(); tH.dispose(); tH.image.src = ''; tH.source.data = null;
  const kubah = new THREE.Mesh(bola, new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms: { tK: { value: kubus.texture } }, vertexShader: vert, fragmentShader: `varying vec3 vD; uniform samplerCube tK; ${GLSL_UDARA} void main(){ vec3 d=normalize(vD); vec3 c=textureCube(tK,d).rgb; ${CAKRAM} gl_FragColor=vec4(c,1.); }` })); kubah.frustumCulled = false; kubah.renderOrder = -10; kubah.name = 'langit'; scene.add(kubah);
  scene.fog = new THREE.Fog('#b89a8a', 100, 2000);
  const tingkat = [[24, 2048, 1], [105, 2048, 3], [470, 2048, 1e9]].map(([r, n, tiap], i) => { const m = new THREE.DirectionalLight('#ffb066', i ? 0 : 11.5); m.castShadow = true; m.shadow.mapSize.set(n, n); m.shadow.bias = [-.00012, -.00022, -.0004][i]; m.shadow.normalBias = [.025, .09, .4][i]; m.shadow.radius = [1.9, 1.3, 1][i]; m.shadow.autoUpdate = false; m.shadow.map = petaBayangan(n); Object.assign(m.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 5, far: 1500 }); m.shadow.camera.updateProjectionMatrix(); m.userData = { r, n, tiap, akhir: -1e9, pos: new THREE.Vector3(1e9, 0, 0) }; scene.add(m, m.target); return m; });
  const k = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), ARAH).normalize(), u = new THREE.Vector3().crossVectors(ARAH, k), t = new THREE.Vector3(); let n = 0, paksa = true;
  /** Tiap peta bayangan berpusat di pemain, dikunci ke texel supaya tidak bergetar. Peta sedang dan jauh tidak digambar tiap bingkai. */
  const ikuti = (p) => { n++; let ada = false; tingkat.forEach((m, i) => { const q = m.userData, jauh = q.pos.distanceTo(p); if (!(paksa || (i < 2 ? n - q.akhir >= q.tiap : (jauh > 60 || q.minta && n - q.akhir > 40)))) return; q.akhir = n; q.minta = false; q.pos.copy(p); const s = 2 * q.r / q.n, a = Math.round(p.dot(k) / s) * s, b = Math.round(p.dot(u) / s) * s; t.set(0, 0, 0).addScaledVector(k, a).addScaledVector(u, b).addScaledVector(ARAH, p.dot(ARAH)); m.target.position.copy(t); m.position.copy(t).addScaledVector(ARAH, 750); m.target.updateMatrixWorld(); m.updateMatrixWorld(); m.shadow.needsUpdate = true; ada = true; }); paksa = false; renderer.shadowMap.needsUpdate = ada; };
  return { matahari: tingkat[0], tingkat, ikuti, arah: ARAH, kubus, segarkan: () => { paksa = true; }, mintaJauh: () => { tingkat[2].userData.minta = true; } };
}
