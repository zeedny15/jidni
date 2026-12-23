import * as THREE from 'three'

/** Uniforms shared by reference with every material in the game. */
export const ATM = {
  uTime: { value: 0 },
  uWind: { value: 1 },
  uSunDir: { value: new THREE.Vector3(-0.8, 0.2, 0.3) },
  uFogSun: { value: new THREE.Color() },
  uFogAnti: { value: new THREE.Color() },
  uFogDen: { value: 0.0022 },
  uIndoor: { value: 0 },
}

// Directional, height-aware aerial perspective replaces the stock fog.
THREE.ShaderChunk.fog_pars_vertex = `#ifdef USE_FOG
varying vec3 vFogV; varying float vFogY;
#endif`
THREE.ShaderChunk.fog_vertex = `#ifdef USE_FOG
vFogV = transpose( mat3( viewMatrix ) ) * mvPosition.xyz; vFogY = cameraPosition.y;
#endif`
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
uniform vec3 fogColor; varying vec3 vFogV; varying float vFogY;
uniform vec3 uSunDir; uniform vec3 uFogSun; uniform vec3 uFogAnti; uniform float uFogDen; uniform float uIndoor;
#ifdef FOG_EXP2
uniform float fogDensity;
#else
uniform float fogNear; uniform float fogFar;
#endif
#endif`
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
{ float fd = length( vFogV ); vec3 fv = vFogV / max( fd, 1e-4 );
float hy = max( vFogY + vFogV.y * 0.5, 0.0 );
float den = uFogDen * exp( -hy * 0.018 ) * ( 1.0 - uIndoor * 0.9 * ( 1.0 - smoothstep( 45.0, 160.0, fd ) ) );
float ff = 1.0 - exp( -pow( fd * den, 1.25 ) );
float s = max( dot( normalize( vec3( fv.x, fv.y * 0.5, fv.z ) ), normalize( vec3( uSunDir.x, uSunDir.y * 0.5, uSunDir.z ) ) ), 0.0 );
vec3 fc = mix( uFogAnti, uFogSun, pow( s, 3.0 ) ) + uFogSun * pow( s, 24.0 ) * 0.45;
gl_FragColor.rgb = mix( gl_FragColor.rgb, fc, clamp( ff, 0.0, 0.985 ) ); }
#endif`

export function bindAtm(shader: { uniforms: Record<string, THREE.IUniform> }) { Object.assign(shader.uniforms, ATM) }
THREE.Material.prototype.onBeforeCompile = function (shader: any) { bindAtm(shader) }

type Key = { t: number; zen: string; mid: string; sunH: string; anti: string; sun: string; sunI: number; elev: number; amb: number; exp: number; fogS: string; fogA: string; fog: number; cloudL: string; cloudD: string; night: number }
const K: Key[] = [
  { t: 15.5, zen: '#2f6cbd', mid: '#8fb8dd', sunH: '#ffe2b4', anti: '#bcd2e8', sun: '#ffe3bd', sunI: 4.6, elev: 33, amb: 1.0, exp: 0.92, fogS: '#f6dcb4', fogA: '#b4c8dc', fog: 0.0019, cloudL: '#fff4e2', cloudD: '#a7b6cc', night: 0 },
  { t: 17.2, zen: '#3b6cb0', mid: '#b4bccb', sunH: '#ffb968', anti: '#cbb9bf', sun: '#ffbe7c', sunI: 6.4, elev: 13.5, amb: 1.0, exp: 1.0, fogS: '#ffc486', fogA: '#b9b0b4', fog: 0.0030, cloudL: '#ffd39a', cloudD: '#a28a92', night: 0 },
  { t: 18.0, zen: '#38508c', mid: '#b490a4', sunH: '#ff8038', anti: '#9d87a6', sun: '#ff8440', sunI: 3.4, elev: 4.2, amb: 0.85, exp: 1.12, fogS: '#ff9650', fogA: '#8f7d96', fog: 0.0036, cloudL: '#ff9c62', cloudD: '#6f5e80', night: 0.05 },
  { t: 18.7, zen: '#182a5c', mid: '#5b5f94', sunH: '#d9745c', anti: '#34426f', sun: '#7f96d8', sunI: 0.75, elev: 20, amb: 0.80, exp: 1.45, fogS: '#a86a6a', fogA: '#37436c', fog: 0.0034, cloudL: '#b0727c', cloudD: '#2b355c', night: 0.65 },
  { t: 20.5, zen: '#060a1c', mid: '#101a38', sunH: '#26304f', anti: '#141d3a', sun: '#8fa8e6', sunI: 0.55, elev: 38, amb: 0.60, exp: 1.7, fogS: '#202a48', fogA: '#141c36', fog: 0.0030, cloudL: '#39466e', cloudD: '#10172e', night: 1 },
]
export const TOD = { afternoon: 15.8, golden: 17.2, sunset: 18.0, blue: 18.7, night: 20.5 } as const

export class Atmosphere {
  readonly dome: THREE.Mesh
  readonly sun: THREE.DirectionalLight
  readonly hemi: THREE.HemisphereLight
  readonly sunDir = new THREE.Vector3()
  tod = TOD.golden as number
  night = 0
  exposure = 1
  shadowRadius = 70
  private mat: THREE.ShaderMaterial
  private pmrem: THREE.PMREMGenerator
  private envScene = new THREE.Scene()
  private envRT: THREE.WebGLRenderTarget | null = null
  private lastEnv = -99
  constructor(private renderer: THREE.WebGLRenderer, private scene: THREE.Scene) {
    this.pmrem = new THREE.PMREMGenerator(renderer)
    const c = () => ({ value: new THREE.Color() })
    this.mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false, toneMapped: false,
      uniforms: { zen: c(), mid: c(), sunH: c(), anti: c(), sunC: c(), cl: c(), cd: c(), sunI: { value: 1 }, night: { value: 0 }, sunDisk: { value: 1 }, uSunDir: ATM.uSunDir, uTime: ATM.uTime, realSun: { value: new THREE.Vector3() }, oct: { value: 5 } },
      vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4( mat3( modelViewMatrix ) ) * vec4( position, 1.0 ); gl_Position = p.xyww; }`,
      fragmentShader: `varying vec3 vD; uniform vec3 zen,mid,sunH,anti,sunC,cl,cd,realSun; uniform float sunI,night,uTime,sunDisk; uniform int oct;
      float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
      float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<oct;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
      void main(){ vec3 d=normalize(vD); float y=max(d.y,0.0); vec2 az=normalize(d.xz+1e-5), sz=normalize(realSun.xz+1e-5);
        float s=dot(az,sz)*.5+.5; float sd=max(dot(d,realSun),0.);
        vec3 hor=mix(anti,sunH,pow(s,2.2)); vec3 m=mix(mix(mid,anti,.35),mid,s);
        vec3 col=mix(hor,m,smoothstep(0.0,.20,y)); col=mix(col,zen,smoothstep(.10,.78,y));
        col+=sunC*(pow(sd,6.)*.16+pow(sd,42.)*.45+pow(sd,420.)*1.6)*(1.-night)*min(sunI/4.,1.2);
        if(d.y>.015){ vec2 uv=d.xz/(d.y+.16); vec2 w=vec2(uTime*.0035,uTime*.0012);
          float q=fbm(uv*.75+w); float n=fbm(uv*1.35+q*1.4+w*1.6); float streak=fbm(vec2(dot(uv,sz)*.55,dot(uv,vec2(-sz.y,sz.x))*2.6)+w*2.);
          float cov=smoothstep(.50,.86,n*.78+streak*.36)*smoothstep(.015,.14,d.y); float n2=fbm((uv+sz*.09)*1.35+q*1.4+w*1.6);
          float lit=clamp((n-n2)*4.5+.55,0.,1.); vec3 cc=mix(cd,cl,lit)*(1.+pow(sd,5.)*1.3*(1.-night)); col=mix(col,cc,cov*.78); }
        col+=sunC*smoothstep(.99955,.99985,dot(d,realSun))*42.*sunDisk*(1.-night);
        if(night>.2){ vec2 g=d.xz/(1.+d.y)*170.; vec2 id=floor(g); float r=h21(id); float st=smoothstep(.988,1.,r)*smoothstep(.42,.0,length(fract(g)-.5)); col+=vec3(.8,.88,1.)*st*(night-.2)*1.3*smoothstep(.02,.3,d.y)*(.7+.3*sin(uTime*2.+r*99.)); }
        if(d.y<0.) col=mix(hor,hor*vec3(.42,.38,.33),smoothstep(0.,-.12,d.y));
        gl_FragColor=vec4(col,1.); }`,
    })
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), this.mat)
    this.dome.frustumCulled = false; this.dome.renderOrder = 1000; this.dome.name = 'sky'
    scene.add(this.dome)
    const envDome = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 24), this.mat); envDome.frustumCulled = false
    this.envScene.add(envDome)
    this.sun = new THREE.DirectionalLight(0xffffff, 4); this.sun.castShadow = true
    this.sun.shadow.bias = -0.00025; this.sun.shadow.normalBias = 0.035
    scene.add(this.sun, this.sun.target)
    this.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 0.3); scene.add(this.hemi)
    scene.fog = new THREE.FogExp2(0xffffff, 0.002)
    this.set(this.tod)
  }
  setShadow(size: number, radius: number) {
    const s = this.sun.shadow; this.shadowRadius = radius
    if (s.mapSize.x !== size) { s.mapSize.set(size, size); s.map?.dispose(); s.map = null as any }
    const c = s.camera as THREE.OrthographicCamera; c.left = c.bottom = -radius; c.right = c.top = radius; c.near = 1; c.far = 420; c.updateProjectionMatrix()
  }
  set(t: number, forceEnv = true) {
    this.tod = t; let i = 0; while (i < K.length - 2 && t > K[i + 1].t) i++
    const a = K[i], b = K[i + 1], f = THREE.MathUtils.clamp((t - a.t) / (b.t - a.t), 0, 1)
    const col = (k: keyof Key, u: { value: THREE.Color }) => u.value.set(a[k] as string).lerp(new THREE.Color(b[k] as string), f)
    const num = (k: keyof Key) => THREE.MathUtils.lerp(a[k] as number, b[k] as number, f)
    const u = this.mat.uniforms as any
    col('zen', u.zen); col('mid', u.mid); col('sunH', u.sunH); col('anti', u.anti); col('sun', u.sunC); col('cloudL', u.cl); col('cloudD', u.cd)
    this.night = num('night'); u.night.value = this.night; u.sunI.value = num('sunI')
    // The visible sun keeps sinking; the key light becomes moonlight after dusk.
    const realElev = THREE.MathUtils.degToRad(THREE.MathUtils.clamp((18.25 - t) * 12, -12, 40)), az = THREE.MathUtils.degToRad(200)
    u.realSun.value.set(Math.cos(realElev) * Math.cos(az), Math.sin(realElev), Math.cos(realElev) * Math.sin(az) * -1).normalize()
    const el = THREE.MathUtils.degToRad(num('elev')), moon = this.night > 0.35, la = moon ? THREE.MathUtils.degToRad(130) : az
    this.sunDir.set(Math.cos(el) * Math.cos(la), Math.sin(el), -Math.cos(el) * Math.sin(la)).normalize()
    ATM.uSunDir.value.copy(moon ? u.realSun.value : this.sunDir)
    this.sun.color.copy(u.sunC.value); this.sun.intensity = num('sunI')
    col('fogS', ATM.uFogSun); col('fogA', ATM.uFogAnti); ATM.uFogDen.value = num('fog')
    this.hemi.color.copy(u.zen.value).lerp(u.mid.value, 0.5); this.hemi.groundColor.copy(u.sunH.value).multiplyScalar(0.32); this.hemi.intensity = 0.32 * num('amb')
    this.exposure = num('exp'); this.scene.environmentIntensity = 0.85 * num('amb')
    if (forceEnv || Math.abs(t - this.lastEnv) > 0.04) this.bakeEnv()
  }
  private bakeEnv() {
    this.lastEnv = this.tod; const u = this.mat.uniforms; u.sunDisk.value = 0.0; u.oct.value = 3
    const rt = this.pmrem.fromScene(this.envScene, 0.02, 0.1, 100); u.sunDisk.value = 1; u.oct.value = 5
    this.scene.environment = rt.texture; this.envRT?.dispose(); this.envRT = rt
  }
  /** Keep the shadow frustum centred ahead of the player, snapped to texels to avoid shimmer. */
  follow(p: THREE.Vector3, fwd: THREE.Vector3) {
    const r = this.shadowRadius, c = _v.copy(p).addScaledVector(fwd, r * 0.45); c.y = Math.max(0, p.y)
    const texel = (2 * r) / this.sun.shadow.mapSize.x, L = this.sunDir
    _x.set(-L.z, 0, L.x).normalize(); _y.crossVectors(L, _x)
    const a = Math.round(c.dot(_x) / texel) * texel, b = Math.round(c.dot(_y) / texel) * texel, d = c.dot(L)
    c.set(0, 0, 0).addScaledVector(_x, a).addScaledVector(_y, b).addScaledVector(L, d)
    this.sun.target.position.copy(c); this.sun.position.copy(c).addScaledVector(L, 210); this.sun.target.updateMatrixWorld(); this.sun.updateMatrixWorld()
  }
}
const _v = new THREE.Vector3(), _x = new THREE.Vector3(), _y = new THREE.Vector3()
