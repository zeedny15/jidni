import * as THREE from 'three';
/** Kubah langit cerah berawan tipis + matahari + peta pantulan. */
export function langit(scene, renderer, { az = 62, el = 40 } = {}) {
  const a = az * Math.PI / 180, e = el * Math.PI / 180, arah = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uS: { value: arah } }, vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform vec3 uS; float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} float b(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
    void main(){ vec3 d=normalize(vD); float y=max(d.y,0.); vec3 c=mix(vec3(.66,.79,.92),vec3(.20,.41,.74),pow(y,.6)); c=mix(vec3(.80,.86,.90),c,smoothstep(0.,.16,y)); float s=max(dot(d,uS),0.); c+=vec3(1.,.86,.62)*(pow(s,900.)*6.+pow(s,26.)*.16+pow(s,5.)*.07);
    if(d.y>.02){ vec2 q=d.xz/(d.y+.22)*1.5; float k=smoothstep(.54,.84,b(q+3.))*smoothstep(.02,.25,d.y); c=mix(c,vec3(.97,.98,1.),k*.62);} if(d.y<0.) c=mix(vec3(.80,.86,.90),vec3(.50,.50,.45),smoothstep(0.,-.22,d.y)); gl_FragColor=vec4(pow(c,vec3(2.2)),1.);
#include <colorspace_fragment>
}` });
  const kubah = new THREE.Mesh(new THREE.SphereGeometry(10, 40, 24), mat); kubah.frustumCulled = false; kubah.renderOrder = -10; kubah.name = 'langit';
  const s2 = new THREE.Scene(); s2.add(kubah); const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(s2, 0, .1, 50).texture; scene.environmentIntensity = .42; pm.dispose(); scene.add(kubah);
  scene.fog = new THREE.Fog('#ccdbe6', 220, 1900);
  const hem = new THREE.HemisphereLight('#e4e9ee', '#b3aa9a', 1.35); scene.add(hem);
  const m = new THREE.DirectionalLight('#fff8ee', 3.0); m.castShadow = true; m.shadow.mapSize.set(2048, 2048); m.shadow.bias = -.0004; m.shadow.normalBias = .06; scene.add(m, m.target);
  const atur = (r) => { m.shadow.needsUpdate = true; Object.assign(m.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 10, far: 520 }); m.shadow.camera.updateProjectionMatrix(); m.userData.r = r; }; atur(95);
  const u = new THREE.Vector3(), k = new THREE.Vector3(), t = new THREE.Vector3(); k.crossVectors(Y0, arah).normalize(); u.crossVectors(arah, k);
  /** Bayangan mengikuti titik fokus, dikunci ke texel supaya tidak bergetar. */
  const ikuti = (p) => { const s = 2 * m.userData.r / 2048, a1 = Math.round(p.dot(k) / s) * s, b1 = Math.round(p.dot(u) / s) * s, c1 = p.dot(arah); t.set(0, 0, 0).addScaledVector(k, a1).addScaledVector(u, b1).addScaledVector(arah, c1); m.target.position.copy(t); m.position.copy(t).addScaledVector(arah, 260); m.target.updateMatrixWorld(); m.updateMatrixWorld(); };
  return { matahari: m, hem, ikuti, atur, arah };
}
const Y0 = new THREE.Vector3(0, 1, 0);
