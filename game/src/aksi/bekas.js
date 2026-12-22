// Bekas hangus: kotak proyeksi yang menempel di permukaan apa pun lewat kedalaman layar. Jenis 0 = ledakan, 1 = jejak laser.
import * as THREE from 'three';
import { bersama } from '../dunia/bahan.js';

export class Bekas {
  constructor(pasca, n = 380) {
    this.n = n; this.i = 0; this.u = { tD: { value: null }, uVi: { value: new THREE.Matrix4() }, uPi: { value: new THREE.Matrix4() }, uRes: { value: new THREE.Vector2(1, 1) }, uT: { value: 0 }, tN: bersama.tN }; pasca.uBekas = this.u;
    const k = new THREE.BoxGeometry(2, 2, 2), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', k.attributes.position); g.setIndex(k.index); g.instanceCount = 0; this.g = g;
    const A = (nama) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(nama, a); return a; }; this.a = A('aP'); this.b = A('aN');
    const m = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.BackSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 aP,aN; varying vec4 vP,vN; varying mat3 vB; void main(){ vP=aP; vN=aN; vec3 n=normalize(aN.xyz),a=normalize(abs(n.y)>.9?cross(n,vec3(1.,0.,0.)):cross(vec3(0.,1.,0.),n)),b=cross(n,a); vB=mat3(a,b,n); float s=abs(aP.w); vec3 p=aP.xyz+vB*(position*vec3(s,s,min(s,1.6))); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `uniform sampler2D tD,tN; uniform mat4 uVi,uPi; uniform vec2 uRes; uniform float uT; varying vec4 vP,vN; varying mat3 vB;
        void main(){ vec2 q=gl_FragCoord.xy/uRes; float d=texture2D(tD,q).x; if(d>=.99999) discard; vec4 p=uPi*vec4(vec3(q,d)*2.-1.,1.); vec3 w=(uVi*vec4(p.xyz/p.w,1.)).xyz-vP.xyz; float s=abs(vP.w); vec3 l=w*vB; if(abs(l.z)>min(s,1.6)) discard; vec2 u=l.xy/s; float r=length(u); if(r>1.) discard;
          float n=texture2D(tN,l.xy*.23+vP.xz*.13).g,n2=texture2D(tN,l.xy*.71+vP.zy*.17).r,umur=uT-vN.w; float tepi=1.-smoothstep(.6,1.,abs(l.z)/min(s,1.6));
          if(vP.w>0.){ float a=atan(u.y,u.x); float jari=texture2D(tN,vec2(a*.9+vP.x,.37)).g; float k=1.-smoothstep(.18,.62+jari*.55,r+(n-.5)*.35); float urat=1.-smoothstep(.0,.045,abs(n2-.5)+abs(n-.5)*.12); float bara=urat*k*exp(-umur*.22)*(1.-smoothstep(.15,.6,r)); gl_FragColor=vec4(vec3(1.,.26,.04)*bara*1.5,k*.66)*tepi; }
          else { float k=1.-smoothstep(.22,.95,r+(n-.5)*.7); float pijar=exp(-umur*1.05)*(1.-smoothstep(.0,.46,r+(n2-.5)*.25)); vec3 c=vec3(1.,.30,.05)*pijar*4.5+vec3(1.,.72,.38)*pow(pijar,5.)*7.; gl_FragColor=vec4(c,k*.84)*tepi; } }` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.visible = false; pasca.bekas.add(this.mesh);
  }
  cap(jenis, x, y, z, nx, ny, nz, s) { const i = this.i++ % this.n; this.a.setXYZW(i, x, y, z, jenis ? -s : s); this.b.setXYZW(i, nx, ny, nz, this.u.uT.value); for (const a of [this.a, this.b]) { a.addUpdateRange(i * 4, 4); a.needsUpdate = true; } this.g.instanceCount = Math.min(this.i, this.n); this.mesh.visible = true; }
  perbarui(dt) { this.u.uT.value += dt; }
  hapus() { this.i = 0; this.g.instanceCount = 0; this.mesh.visible = false; }
}
