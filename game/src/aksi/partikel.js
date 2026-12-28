// Partikel di GPU: api, asap, debu, percikan, dan bara. Gerakannya dihitung di shader, jadi CPU hanya menulis saat partikel lahir.
import * as THREE from 'three';
import { GLSL_UDARA } from '../inti/cahaya.js';
import { bersama } from '../dunia/bahan.js';

export const API = 0, ASAP = 1, DEBU = 2, PERCIK = 3, KILAT = 4, BARA = 5, LIDAH = 6, AIR = 7;
export class Partikel {
  constructor(adegan, pasca, n = 3200) {
    this.n = n; this.i = 0; this.u = { uT: { value: 0 }, tN: bersama.tN, tD: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, near: { value: .3 }, far: { value: 2600 } }; pasca.uAsap = this.u;
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n;
    const A = (nama) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(nama, a); return a; }; this.a = A('aP'); this.b = A('aV'); this.c = A('aS'); this.a.array.fill(-1e4); this.g = g; this.kotor = [n, 0];
    const m = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `uniform float uT; attribute vec4 aP,aV,aS; varying vec2 u; varying float vU,vJ,vB,vZ,vD; varying vec3 vW; varying vec2 vPutar;
        void main(){ float t=uT-aP.w,U=t/aV.w; vJ=floor(aS.z+.5); vB=fract(aS.w); u=position.xy; vU=U; if(U<0.||U>=1.||aP.w<0.){ gl_Position=vec4(2.,2.,2.,1.); return; }
          vec3 p=aP.xyz; float s=mix(aS.x,aS.y,pow(U,.5)); float k=vJ==2.?1.5:vJ==1.?1.1:vJ==0.?2.2:vJ==6.?1.6:.0; vec3 V=aV.xyz; vec3 hal=vec3(sin(t*1.7+vB*40.),0.,cos(t*1.4+vB*31.));
          if(vJ<2.5||vJ==6.) p+=V*(1.-exp(-k*t))/k; else p+=V*t;
          if(vJ==0.) p.y+=1.5*t*t+t*.6; if(vJ==6.) p.y+=1.1*t+.9*t*t; if(vJ==1.) p+=vec3(.75*t+.09*t*t,1.35*t+.05*t*t,-.25*t)+hal*.12*t; if(vJ==2.) p+=vec3(.5*t,.16*t-.06*t*t,-.2*t); if(vJ==3.) p.y-=8.5*t*t; if(vJ==7.) p.y-=4.9*t*t; if(vJ==5.) p+=vec3(.6*t,.75*t*t*.4+t*.5,0.)+hal*.35;
          if(p.y<.05&&vJ==3.) p.y=.05; if(vJ==7.&&p.y<.05){ gl_Position=vec4(2.,2.,2.,1.); return; } vec4 mv=viewMatrix*vec4(p,1.); vec2 q=position.xy; float pu=(vB-.5)*(vJ==1.?1.2:2.4)*t*.35+vB*40.; vPutar=vec2(cos(pu),sin(pu));
          if(vJ==3.||vJ==7.){ vec3 v=(viewMatrix*vec4(V+vec3(0.,vJ==3.?-17.*t:-9.8*t,0.),0.)).xyz; vec2 d=normalize(v.xy+1e-4); mv.xy+=(d*q.y*(length(v)*.022+s)+vec2(d.y,-d.x)*q.x*s*.55); } else if(vJ==6.) mv.xy+=vec2(q.x*.66,(q.y+.62)*1.25)*s; else mv.xy+=mat2(vPutar.x,vPutar.y,-vPutar.y,vPutar.x)*q*s;
          vW=(cameraPosition+transpose(mat3(viewMatrix))*mv.xyz); vZ=-mv.z; vD=vJ==1.||vJ==2.?clamp((-mv.z-.6)/(s*.55+.8),0.,1.):1.; gl_Position=vD<=0.?vec4(2.,2.,2.,1.):projectionMatrix*mv; }`,
      fragmentShader: `varying float vJ; uniform float uT,near,far; uniform sampler2D tN,tD; uniform vec2 uRes; varying vec2 u; varying float vU,vB,vZ,vD; varying vec3 vW; varying vec2 vPutar; ${GLSL_UDARA}
        vec3 bara(float h){ return vec3(1.,.24,.03)*h*1.3+vec3(1.,.42,.08)*pow(h,3.)*1.6+vec3(1.,.70,.30)*pow(h,10.)*1.5; }
        void main(){ float J=floor(vJ+.5); float r=length(u); if(J!=6.&&r>1.) discard; float z0=texture2D(tD,gl_FragCoord.xy/uRes).x; float z=2.*near*far/(far+near-(z0*2.-1.)*(far-near)); float lembut=clamp((z-vZ)/(J==1.||J==2.?1.8:J==7.?.05:.5),0.,1.); if(J==4.) lembut=smoothstep(-7.,1.5,z-vZ); if(lembut<=0.) discard;
          if(J==3.){ float a=(1.-abs(u.x))*(1.-r)*(1.-vU); gl_FragColor=vec4(bara(1.-vU*.55)*a*2.2,a*.2)*lembut; return; }
          if(J==7.){ float a=(1.-abs(u.x))*(1.-r)*(1.-vU*vU); float k=pow(max(dot(normalize(vW-cameraPosition),ARAH_SURYA),0.),4.); gl_FragColor=vec4((vec3(.95,.95,.96)+vec3(3.2,2.1,1.1)*k)*a,a*.5)*lembut; return; }
          if(J==5.){ float a=smoothstep(1.,.1,r)*(1.-vU)*(.6+.4*sin(uT*17.+vB*90.)); gl_FragColor=vec4(vec3(1.,.38,.08)*a*7.,0.)*lembut; return; }
          if(J==4.){ float a=(1.-r)*(1.-r)*(1.-vU)*(1.-vU); gl_FragColor=vec4(vec3(1.,.74,.42)*a*13.,a*.4)*lembut; return; }
          if(J==6.){ float y=u.y*.5+.5; vec2 k=vec2(u.x*.20+vB*7.3,y*.30-uT*.55+vB*3.1); float a1=texture2D(tN,k).r,a2=texture2D(tN,k*2.6+vec2(0.,-uT*.5)).g; float x=u.x+(a1-.5)*(.35+1.7*y)+(a2-.5)*.55*y; float lebar=mix(.62,.05,smoothstep(.12,1.,y))*smoothstep(-.06,.10,y); float d=1.-smoothstep(lebar*.25,lebar+.10,abs(x)); d*=1.-smoothstep(.55,1.,y+(a2-.5)*.7); float hdp=smoothstep(0.,.14,vU)*(1.-smoothstep(.45,1.,vU)); float h=clamp(d*(1.12-y*.62)*(.70+.5*a2)-vU*.22,0.,1.); gl_FragColor=vec4(bara(h)*1.25*hdp*step(.01,d),d*.34*hdp)*lembut; return; }
          vec2 q=u*.32+vec2(vB*7.3,vB*3.1); vec4 n1=texture2D(tN,q+vec2(0.,-uT*(J==0.?.22:.02))),n2=texture2D(tN,q*2.3+vec2(vB,-uT*(J==0.?.42:.03))); float f=n1.r*.55+n2.g*.45;
          if(J==0.){ float d=smoothstep(1.05,.15,r+(f-.5)*1.25+vU*.42); float h=clamp(d*(.62+f*.62)-vU*.50,0.,1.); vec3 c=bara(h); float a=d*(1.-smoothstep(.55,1.,vU)); gl_FragColor=vec4(c*a,a*.55)*lembut; return; }
          float d=smoothstep(1.02,.28,r+(f-.5)*1.15); float a=d*smoothstep(0.,.06,vU)*pow(max(1.-vU,0.),1.25)*(J==1.?.82:.74)*vD; if(a<.004) discard;
          vec2 g=vec2(texture2D(tN,q+vec2(.02,0.)).r-n1.r,texture2D(tN,q+vec2(0.,.02)).r-n1.r); vec2 nn=u-g*5.; nn=mat2(vPutar.x,vPutar.y,-vPutar.y,vPutar.x)*nn; vec3 N=normalize(vec3(nn,sqrt(max(.05,1.-dot(nn,nn)))));
          vec3 S=(viewMatrix*vec4(ARAH_SURYA,0.)).xyz; float L=clamp(dot(N,S)*.6+.4,0.,1.),balik=pow(max(dot(normalize(vW-cameraPosition),ARAH_SURYA),0.),5.);
          vec3 al=J==1.?mix(vec3(.055,.05,.047),vec3(.26,.245,.24),smoothstep(.0,.75,vU+vB*.25)):mix(vec3(.47,.43,.38),vec3(.60,.565,.51),vB); vec3 c=al*(vec3(.50,.47,.52)*(.6+.4*N.y)+vec3(3.4,1.75,.80)*L*(.35+.65*f)+vec3(2.6,1.3,.5)*balik);
          if(J==1.) c+=bara(clamp(1.-vU*7.,0.,1.)*d*f*1.4)*.8; vec4 k=udara(cameraPosition,vW); c=mix(c,k.rgb,k.a); gl_FragColor=vec4(c*a,a)*lembut; }` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.visible = false; pasca.asap.add(this.mesh); this.habis = 0;
  }
  /** jenis, posisi, kecepatan, umur, ukuran awal, ukuran akhir */
  lahir(jenis, x, y, z, vx, vy, vz, umur, s0, s1, tunda = 0) { const i = this.i++ % this.n, k = i * 4, t = this.u.uT.value + tunda; this.a.array.set([x, y, z, t], k); this.b.array.set([vx, vy, vz, umur], k); this.c.array.set([s0, s1, jenis, Math.random() * .98 + .01], k); this.kotor[0] = Math.min(this.kotor[0], i); this.kotor[1] = Math.max(this.kotor[1], i + 1); this.habis = Math.max(this.habis, t + umur); }
  // rentang tidak dihapus di sini: three.js sendiri yang menghapusnya setelah terkirim, jadi beberapa langkah per gambar tetap aman
  perbarui(dt) { this.u.uT.value += dt; this.mesh.visible = this.habis > this.u.uT.value; if (this.kotor[1] > this.kotor[0]) { for (const a of [this.a, this.b, this.c]) { a.addUpdateRange(this.kotor[0] * 4, (this.kotor[1] - this.kotor[0]) * 4); a.needsUpdate = true; } this.kotor = [this.n, 0]; } }
}
