import{A as e,B as t,C as n,D as r,E as i,F as a,H as o,I as s,L as c,M as ee,N as l,O as te,R as ne,S as u,T as d,U as f,V as p,W as m,_ as h,a as g,b as _,c as re,d as ie,f as v,g as y,h as ae,i as oe,j as se,k as ce,l as le,m as b,n as ue,o as de,p as fe,r as pe,s as me,t as he,u as x,v as ge,w as _e,x as ve,y as S,z as C}from"./hero-Dn1NDR1W.js";import{n as ye,t as be}from"./index-vK2V0hiC.js";var w={name:`CopyShader`,uniforms:{tDiffuse:{value:null},opacity:{value:1}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform float opacity;

		uniform sampler2D tDiffuse;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );
			gl_FragColor = opacity * texel;


		}`},T=class{constructor(){this.isPass=!0,this.enabled=!0,this.needsSwap=!0,this.clear=!1,this.renderToScreen=!1}setSize(){}render(){console.error(`THREE.Pass: .render() must be implemented in derived pass.`)}dispose(){}},E=new n(-1,1,1,-1,0,1),D=new class extends me{constructor(){super(),this.setAttribute(`position`,new b([-1,3,0,-1,-1,0,3,-1,0],3)),this.setAttribute(`uv`,new b([0,2,0,0,2,0],2))}},O=class{constructor(e){this._mesh=new S(D,e)}dispose(){this._mesh.geometry.dispose()}render(e){e.render(this._mesh,E)}get material(){return this._mesh.material}set material(e){this._mesh.material=e}},k=class extends T{constructor(e,t=`tDiffuse`){super(),this.textureID=t,this.uniforms=null,this.material=null,e instanceof s?(this.uniforms=e.uniforms,this.material=e):e&&(this.uniforms=p.clone(e.uniforms),this.material=new s({name:e.name===void 0?`unspecified`:e.name,defines:Object.assign({},e.defines),uniforms:this.uniforms,vertexShader:e.vertexShader,fragmentShader:e.fragmentShader})),this._fsQuad=new O(this.material)}render(e,t,n){this.uniforms[this.textureID]&&(this.uniforms[this.textureID].value=n.texture),this._fsQuad.material=this.material,this.renderToScreen?(e.setRenderTarget(null),this._fsQuad.render(e)):(e.setRenderTarget(t),this.clear&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),this._fsQuad.render(e))}dispose(){this.material.dispose(),this._fsQuad.dispose()}},A=class extends T{constructor(e,t){super(),this.scene=e,this.camera=t,this.clear=!0,this.needsSwap=!1,this.inverse=!1}render(e,t,n){let r=e.getContext(),i=e.state;i.buffers.color.setMask(!1),i.buffers.depth.setMask(!1),i.buffers.color.setLocked(!0),i.buffers.depth.setLocked(!0);let a,o;this.inverse?(a=0,o=1):(a=1,o=0),i.buffers.stencil.setTest(!0),i.buffers.stencil.setOp(r.REPLACE,r.REPLACE,r.REPLACE),i.buffers.stencil.setFunc(r.ALWAYS,a,0xffffffff),i.buffers.stencil.setClear(o),i.buffers.stencil.setLocked(!0),e.setRenderTarget(n),this.clear&&e.clear(),e.render(this.scene,this.camera),e.setRenderTarget(t),this.clear&&e.clear(),e.render(this.scene,this.camera),i.buffers.color.setLocked(!1),i.buffers.depth.setLocked(!1),i.buffers.color.setMask(!0),i.buffers.depth.setMask(!0),i.buffers.stencil.setLocked(!1),i.buffers.stencil.setFunc(r.EQUAL,1,0xffffffff),i.buffers.stencil.setOp(r.KEEP,r.KEEP,r.KEEP),i.buffers.stencil.setLocked(!0)}},xe=class extends T{constructor(){super(),this.needsSwap=!1}render(e){e.state.buffers.stencil.setLocked(!1),e.state.buffers.stencil.setTest(!1)}},Se=class{constructor(e,t){if(this.renderer=e,this._pixelRatio=e.getPixelRatio(),t===void 0){let n=e.getSize(new o);this._width=n.width,this._height=n.height,t=new m(this._width*this._pixelRatio,this._height*this._pixelRatio,{type:h}),t.texture.name=`EffectComposer.rt1`}else this._width=t.width,this._height=t.height;this.renderTarget1=t,this.renderTarget2=t.clone(),this.renderTarget2.texture.name=`EffectComposer.rt2`,this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2,this.renderToScreen=!0,this.passes=[],this.copyPass=new k(w),this.copyPass.material.blending=0,this.timer=new C}swapBuffers(){let e=this.readBuffer;this.readBuffer=this.writeBuffer,this.writeBuffer=e}addPass(e){this.passes.push(e),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}insertPass(e,t){this.passes.splice(t,0,e),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}removePass(e){let t=this.passes.indexOf(e);t!==-1&&this.passes.splice(t,1)}isLastEnabledPass(e){for(let t=e+1;t<this.passes.length;t++)if(this.passes[t].enabled)return!1;return!0}render(e){this.timer.update(),e===void 0&&(e=this.timer.getDelta());let t=this.renderer.getRenderTarget(),n=!1;for(let t=0,r=this.passes.length;t<r;t++){let r=this.passes[t];if(r.enabled!==!1){if(r.renderToScreen=this.renderToScreen&&this.isLastEnabledPass(t),r.render(this.renderer,this.writeBuffer,this.readBuffer,e,n),r.needsSwap){if(n){let t=this.renderer.getContext(),n=this.renderer.state.buffers.stencil;n.setFunc(t.NOTEQUAL,1,0xffffffff),this.copyPass.render(this.renderer,this.writeBuffer,this.readBuffer,e),n.setFunc(t.EQUAL,1,0xffffffff)}this.swapBuffers()}A!==void 0&&(r instanceof A?n=!0:r instanceof xe&&(n=!1))}}this.renderer.setRenderTarget(t)}reset(e){if(e===void 0){let t=this.renderer.getSize(new o);this._pixelRatio=this.renderer.getPixelRatio(),this._width=t.width,this._height=t.height,e=this.renderTarget1.clone(),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.renderTarget1=e,this.renderTarget2=e.clone(),this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2}setSize(e,t){this._width=e,this._height=t;let n=this._width*this._pixelRatio,r=this._height*this._pixelRatio;this.renderTarget1.setSize(n,r),this.renderTarget2.setSize(n,r);for(let e=0;e<this.passes.length;e++)this.passes[e].setSize(n,r)}setPixelRatio(e){this._pixelRatio=e,this.setSize(this._width,this._height)}dispose(){this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.copyPass.dispose()}},Ce=class extends T{constructor(e,t,n=null,r=null,i=null){super(),this.scene=e,this.camera=t,this.overrideMaterial=n,this.clearColor=r,this.clearAlpha=i,this.clear=!0,this.clearDepth=!1,this.needsSwap=!1,this.isRenderPass=!0,this._oldClearColor=new x}render(e,t,n){let r=e.autoClear;e.autoClear=!1;let i,a;this.overrideMaterial!==null&&(a=this.scene.overrideMaterial,this.scene.overrideMaterial=this.overrideMaterial),this.clearColor!==null&&(e.getClearColor(this._oldClearColor),e.setClearColor(this.clearColor,e.getClearAlpha())),this.clearAlpha!==null&&(i=e.getClearAlpha(),e.setClearAlpha(this.clearAlpha)),this.clearDepth==1&&e.clearDepth(),e.setRenderTarget(this.renderToScreen?null:n),this.clear===!0&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),e.render(this.scene,this.camera),this.clearColor!==null&&e.setClearColor(this._oldClearColor),this.clearAlpha!==null&&e.setClearAlpha(i),this.overrideMaterial!==null&&(this.scene.overrideMaterial=a),e.autoClear=r}},we={name:`LuminosityHighPassShader`,uniforms:{tDiffuse:{value:null},luminosityThreshold:{value:1},smoothWidth:{value:1},defaultColor:{value:new x(0)},defaultOpacity:{value:0}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;

			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform sampler2D tDiffuse;
		uniform vec3 defaultColor;
		uniform float defaultOpacity;
		uniform float luminosityThreshold;
		uniform float smoothWidth;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );

			float v = luminance( texel.xyz );

			vec4 outputColor = vec4( defaultColor.rgb, defaultOpacity );

			float alpha = smoothstep( luminosityThreshold, luminosityThreshold + smoothWidth, v );

			gl_FragColor = mix( outputColor, texel, alpha );

		}`},Te=class e extends T{constructor(e,t=1,n,r){super(),this.strength=t,this.radius=n,this.threshold=r,this.resolution=e===void 0?new o(256,256):new o(e.x,e.y),this.clearColor=new x(0,0,0),this.needsSwap=!1,this.renderTargetsHorizontal=[],this.renderTargetsVertical=[],this.nMips=5;let i=Math.round(this.resolution.x/2),a=Math.round(this.resolution.y/2);this.renderTargetBright=new m(i,a,{type:h,depthBuffer:!1}),this.renderTargetBright.texture.name=`UnrealBloomPass.bright`,this.renderTargetBright.texture.generateMipmaps=!1;for(let e=0;e<this.nMips;e++){let t=new m(i,a,{type:h,depthBuffer:!1});t.texture.name=`UnrealBloomPass.h`+e,t.texture.generateMipmaps=!1,this.renderTargetsHorizontal.push(t);let n=new m(i,a,{type:h,depthBuffer:!1});n.texture.name=`UnrealBloomPass.v`+e,n.texture.generateMipmaps=!1,this.renderTargetsVertical.push(n),i=Math.round(i/2),a=Math.round(a/2)}let c=we;this.highPassUniforms=p.clone(c.uniforms),this.highPassUniforms.luminosityThreshold.value=r,this.highPassUniforms.smoothWidth.value=.01,this.materialHighPassFilter=new s({uniforms:this.highPassUniforms,vertexShader:c.vertexShader,fragmentShader:c.fragmentShader}),this.separableBlurMaterials=[];let ee=[6,10,14,18,22];i=Math.round(this.resolution.x/2),a=Math.round(this.resolution.y/2);for(let e=0;e<this.nMips;e++)this.separableBlurMaterials.push(this._getSeparableBlurMaterial(ee[e])),this.separableBlurMaterials[e].uniforms.invSize.value=new o(1/i,1/a),i=Math.round(i/2),a=Math.round(a/2);this.compositeMaterial=this._getCompositeMaterial(this.nMips),this.compositeMaterial.uniforms.blurTexture1.value=this.renderTargetsVertical[0].texture,this.compositeMaterial.uniforms.blurTexture2.value=this.renderTargetsVertical[1].texture,this.compositeMaterial.uniforms.blurTexture3.value=this.renderTargetsVertical[2].texture,this.compositeMaterial.uniforms.blurTexture4.value=this.renderTargetsVertical[3].texture,this.compositeMaterial.uniforms.blurTexture5.value=this.renderTargetsVertical[4].texture,this.compositeMaterial.uniforms.bloomStrength.value=t,this.compositeMaterial.uniforms.bloomRadius.value=.1;let l=[1,.8,.6,.4,.2];this.compositeMaterial.uniforms.bloomFactors.value=l,this.bloomTintColors=[new f(1,1,1),new f(1,1,1),new f(1,1,1),new f(1,1,1),new f(1,1,1)],this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,this.copyUniforms=p.clone(w.uniforms),this.blendMaterial=new s({uniforms:this.copyUniforms,vertexShader:w.vertexShader,fragmentShader:w.fragmentShader,premultipliedAlpha:!0,blending:2,depthTest:!1,depthWrite:!1,transparent:!0}),this._oldClearColor=new x,this._oldClearAlpha=1,this._basic=new _,this._fsQuad=new O(null)}dispose(){for(let e=0;e<this.renderTargetsHorizontal.length;e++)this.renderTargetsHorizontal[e].dispose();for(let e=0;e<this.renderTargetsVertical.length;e++)this.renderTargetsVertical[e].dispose();this.renderTargetBright.dispose();for(let e=0;e<this.separableBlurMaterials.length;e++)this.separableBlurMaterials[e].dispose();this.compositeMaterial.dispose(),this.blendMaterial.dispose(),this._basic.dispose(),this._fsQuad.dispose()}setSize(e,t){let n=Math.round(e/2),r=Math.round(t/2);this.renderTargetBright.setSize(n,r);for(let e=0;e<this.nMips;e++)this.renderTargetsHorizontal[e].setSize(n,r),this.renderTargetsVertical[e].setSize(n,r),this.separableBlurMaterials[e].uniforms.invSize.value=new o(1/n,1/r),n=Math.round(n/2),r=Math.round(r/2)}render(t,n,r,i,a){t.getClearColor(this._oldClearColor),this._oldClearAlpha=t.getClearAlpha();let o=t.autoClear;t.autoClear=!1,t.setClearColor(this.clearColor,0),a&&t.state.buffers.stencil.setTest(!1),this.renderToScreen&&(this._fsQuad.material=this._basic,this._basic.map=r.texture,t.setRenderTarget(null),t.clear(),this._fsQuad.render(t)),this.highPassUniforms.tDiffuse.value=r.texture,this.highPassUniforms.luminosityThreshold.value=this.threshold,this._fsQuad.material=this.materialHighPassFilter,t.setRenderTarget(this.renderTargetBright),t.clear(),this._fsQuad.render(t);let s=this.renderTargetBright;for(let n=0;n<this.nMips;n++)this._fsQuad.material=this.separableBlurMaterials[n],this.separableBlurMaterials[n].uniforms.colorTexture.value=s.texture,this.separableBlurMaterials[n].uniforms.direction.value=e.BlurDirectionX,t.setRenderTarget(this.renderTargetsHorizontal[n]),t.clear(),this._fsQuad.render(t),this.separableBlurMaterials[n].uniforms.colorTexture.value=this.renderTargetsHorizontal[n].texture,this.separableBlurMaterials[n].uniforms.direction.value=e.BlurDirectionY,t.setRenderTarget(this.renderTargetsVertical[n]),t.clear(),this._fsQuad.render(t),s=this.renderTargetsVertical[n];this._fsQuad.material=this.compositeMaterial,this.compositeMaterial.uniforms.bloomStrength.value=this.strength,this.compositeMaterial.uniforms.bloomRadius.value=this.radius,this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,t.setRenderTarget(this.renderTargetsHorizontal[0]),t.clear(),this._fsQuad.render(t),this._fsQuad.material=this.blendMaterial,this.copyUniforms.tDiffuse.value=this.renderTargetsHorizontal[0].texture,a&&t.state.buffers.stencil.setTest(!0),this.renderToScreen?(t.setRenderTarget(null),this._fsQuad.render(t)):(t.setRenderTarget(r),this._fsQuad.render(t)),t.setClearColor(this._oldClearColor,this._oldClearAlpha),t.autoClear=o}_getSeparableBlurMaterial(e){let t=[],n=e/3;for(let r=0;r<e;r++)t.push(.39894*Math.exp(-.5*r*r/(n*n))/n);let r=[],i=[];for(let n=1;n<e;n+=2){let a=t[n],o=n+1<e?t[n+1]:0,s=a+o;r.push((n*a+(n+1)*o)/s),i.push(s)}return new s({defines:{KERNEL_PAIRS:r.length},uniforms:{colorTexture:{value:null},invSize:{value:new o(.5,.5)},direction:{value:new o(.5,.5)},centerWeight:{value:t[0]},gaussianOffsets:{value:r},gaussianWeights:{value:i}},vertexShader:`

				varying vec2 vUv;

				void main() {

					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

				}`,fragmentShader:`

				#include <common>

				varying vec2 vUv;

				uniform sampler2D colorTexture;
				uniform vec2 invSize;
				uniform vec2 direction;
				uniform float centerWeight;
				uniform float gaussianOffsets[KERNEL_PAIRS];
				uniform float gaussianWeights[KERNEL_PAIRS];

				void main() {

					vec3 diffuseSum = texture2D( colorTexture, vUv ).rgb * centerWeight;

					for ( int i = 0; i < KERNEL_PAIRS; i ++ ) {

						vec2 uvOffset = direction * invSize * gaussianOffsets[ i ];
						vec3 sample1 = texture2D( colorTexture, vUv + uvOffset ).rgb;
						vec3 sample2 = texture2D( colorTexture, vUv - uvOffset ).rgb;
						diffuseSum += ( sample1 + sample2 ) * gaussianWeights[ i ];

					}

					gl_FragColor = vec4( diffuseSum, 1.0 );

				}`})}_getCompositeMaterial(e){return new s({defines:{NUM_MIPS:e},uniforms:{blurTexture1:{value:null},blurTexture2:{value:null},blurTexture3:{value:null},blurTexture4:{value:null},blurTexture5:{value:null},bloomStrength:{value:1},bloomFactors:{value:null},bloomTintColors:{value:null},bloomRadius:{value:0}},vertexShader:`

				varying vec2 vUv;

				void main() {

					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

				}`,fragmentShader:`

				varying vec2 vUv;

				uniform sampler2D blurTexture1;
				uniform sampler2D blurTexture2;
				uniform sampler2D blurTexture3;
				uniform sampler2D blurTexture4;
				uniform sampler2D blurTexture5;
				uniform float bloomStrength;
				uniform float bloomRadius;
				uniform float bloomFactors[NUM_MIPS];
				uniform vec3 bloomTintColors[NUM_MIPS];

				float lerpBloomFactor( const in float factor ) {

					float mirrorFactor = 1.2 - factor;
					return mix( factor, mirrorFactor, bloomRadius );

				}

				void main() {

					// 3.0 for backwards compatibility with previous alpha-based intensity
					vec3 bloom = 3.0 * bloomStrength * (
						lerpBloomFactor( bloomFactors[ 0 ] ) * bloomTintColors[ 0 ] * texture2D( blurTexture1, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 1 ] ) * bloomTintColors[ 1 ] * texture2D( blurTexture2, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 2 ] ) * bloomTintColors[ 2 ] * texture2D( blurTexture3, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 3 ] ) * bloomTintColors[ 3 ] * texture2D( blurTexture4, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 4 ] ) * bloomTintColors[ 4 ] * texture2D( blurTexture5, vUv ).rgb
					);

					float bloomAlpha = max( bloom.r, max( bloom.g, bloom.b ) );
					gl_FragColor = vec4( bloom, bloomAlpha );

				}`})}};Te.BlurDirectionX=new o(1,0),Te.BlurDirectionY=new o(0,1);var j={name:`OutputShader`,uniforms:{tDiffuse:{value:null},toneMappingExposure:{value:1}},vertexShader:`
		precision highp float;

		uniform mat4 modelViewMatrix;
		uniform mat4 projectionMatrix;

		attribute vec3 position;
		attribute vec2 uv;

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		precision highp float;

		uniform sampler2D tDiffuse;

		#include <tonemapping_pars_fragment>
		#include <colorspace_pars_fragment>

		varying vec2 vUv;

		void main() {

			gl_FragColor = texture2D( tDiffuse, vUv );

			// tone mapping

			#ifdef LINEAR_TONE_MAPPING

				gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );

			#elif defined( REINHARD_TONE_MAPPING )

				gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );

			#elif defined( CINEON_TONE_MAPPING )

				gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );

			#elif defined( ACES_FILMIC_TONE_MAPPING )

				gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );

			#elif defined( AGX_TONE_MAPPING )

				gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );

			#elif defined( NEUTRAL_TONE_MAPPING )

				gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );

			#elif defined( CUSTOM_TONE_MAPPING )

				gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );

			#endif

			// color space

			#ifdef SRGB_TRANSFER

				gl_FragColor = sRGBTransferOETF( gl_FragColor );

			#endif

		}`},Ee=class extends T{constructor(){super(),this.isOutputPass=!0,this.uniforms=p.clone(j.uniforms),this.material=new ce({name:j.name,uniforms:this.uniforms,vertexShader:j.vertexShader,fragmentShader:j.fragmentShader}),this._fsQuad=new O(this.material),this._outputColorSpace=null,this._toneMapping=null}render(e,t,n){this.uniforms.tDiffuse.value=n.texture,this.uniforms.toneMappingExposure.value=e.toneMappingExposure,(this._outputColorSpace!==e.outputColorSpace||this._toneMapping!==e.toneMapping)&&(this._outputColorSpace=e.outputColorSpace,this._toneMapping=e.toneMapping,this.material.defines={},ie.getTransfer(this._outputColorSpace)===`srgb`&&(this.material.defines.SRGB_TRANSFER=``),this._toneMapping===1?this.material.defines.LINEAR_TONE_MAPPING=``:this._toneMapping===2?this.material.defines.REINHARD_TONE_MAPPING=``:this._toneMapping===3?this.material.defines.CINEON_TONE_MAPPING=``:this._toneMapping===4?this.material.defines.ACES_FILMIC_TONE_MAPPING=``:this._toneMapping===6?this.material.defines.AGX_TONE_MAPPING=``:this._toneMapping===7?this.material.defines.NEUTRAL_TONE_MAPPING=``:this._toneMapping===5&&(this.material.defines.CUSTOM_TONE_MAPPING=``),this.material.needsUpdate=!0),this.renderToScreen===!0?(e.setRenderTarget(null),this._fsQuad.render(e)):(e.setRenderTarget(t),this.clear&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),this._fsQuad.render(e))}dispose(){this.material.dispose(),this._fsQuad.dispose()}};function M(e,t,n){let r=document.createElement(`canvas`);r.width=e,r.height=t,n(r.getContext(`2d`));let i=new re(r);return i.colorSpace=l,i.anisotropy=4,i}var De=()=>M(64,64,e=>{let t=e.createRadialGradient(32,32,0,32,32,32);t.addColorStop(0,`rgba(255,255,255,1)`),t.addColorStop(.25,`rgba(255,255,255,0.65)`),t.addColorStop(1,`rgba(255,255,255,0)`),e.fillStyle=t,e.fillRect(0,0,64,64)});function N(n,s){let p=new oe({canvas:n,antialias:!0,powerPreference:`high-performance`});p.toneMapping=4,p.toneMappingExposure=1.05,p.outputColorSpace=l,p.shadowMap.enabled=!0,p.shadowMap.type=1;let m=new a;m.background=new x(`#04101d`),m.fog=new ae(`#061a2c`,8,24);let h=new pe(p),ie=new ue,ce=h.fromScene(ie,.04).texture;m.environment=ce,m.environmentIntensity=.55,ie.dispose();let b=new _e(30,16/9,.1,80),C=new f(0,1.38,6.3),be=new f(0,1.02,0);b.position.copy(C),b.lookAt(be);let w=[ce,h],T=e=>(w.push(e),e),E=new x(s.aura??ye(s.hero).color),D=new S(T(new le(30,64)),T(new u({color:`#0a1a2d`,metalness:.55,roughness:.3})));D.rotation.x=-Math.PI/2,D.receiveShadow=!0,m.add(D);let O=T(M(1024,1024,e=>{e.clearRect(0,0,1024,1024),e.strokeStyle=`rgba(94,234,212,0.55)`,e.lineWidth=1.5;let t=1024/28;for(let n=0;n<=28;n++)e.beginPath(),e.moveTo(n*t,0),e.lineTo(n*t,1024),e.stroke(),e.beginPath(),e.moveTo(0,n*t),e.lineTo(1024,n*t),e.stroke();e.globalCompositeOperation=`destination-in`;let n=e.createRadialGradient(512,512,40,512,512,512);n.addColorStop(0,`rgba(0,0,0,1)`),n.addColorStop(.55,`rgba(0,0,0,0.5)`),n.addColorStop(1,`rgba(0,0,0,0)`),e.fillStyle=n,e.fillRect(0,0,1024,1024)})),k=new S(T(new d(28,28)),T(new _({map:O,transparent:!0,opacity:.22,blending:2,depthWrite:!1})));k.rotation.x=-Math.PI/2,k.position.y=.003,m.add(k);let A=new y;m.add(A);let xe=T(new u({color:`#0d2236`,metalness:.85,roughness:.28})),we=T(new u({color:`#132f4a`,metalness:.6,roughness:.35})),j=new S(T(new v(1.05,1.18,.22,6)),xe);j.position.y=.11,j.rotation.y=Math.PI/6,j.receiveShadow=!0,j.castShadow=!0,A.add(j);let N=new S(T(new v(.96,1,.04,6)),we);N.position.y=.24,N.rotation.y=Math.PI/6,N.receiveShadow=!0,A.add(N);let Oe=[],P=(e,t)=>{let n=T(new _({color:E,transparent:!0,opacity:e,blending:2,depthWrite:!1,side:2,...t?{map:t}:{}}));return Oe.push(n),n},F=new S(T(new v(1.06,1.06,.025,6,1,!0)),P(.95));F.position.y=.205,F.rotation.y=Math.PI/6,A.add(F);let ke=T(M(1024,32,e=>{for(let t=0;t<48;t++)e.fillStyle=t%6==0?`rgba(255,255,255,1)`:`rgba(255,255,255,0.55)`,e.fillRect(1024/48*t,0,1024/48*.55,32)}));ke.wrapS=se;let I=new S(T(new ee(1.42,1.48,128,1)),P(.75,ke));I.rotation.x=-Math.PI/2,I.position.y=.012,A.add(I);let L=new S(T(new ee(1.7,1.715,128,1)),P(.5));L.rotation.x=-Math.PI/2,L.position.y=.01,A.add(L);let Ae=T(De()),R=new S(T(new d(4.2,4.2)),P(.35,Ae));R.rotation.x=-Math.PI/2,R.position.y=.006,A.add(R);let je=P(.1,T(M(8,256,e=>{let t=e.createLinearGradient(0,0,0,256);t.addColorStop(0,`rgba(255,255,255,0)`),t.addColorStop(1,`rgba(255,255,255,1)`),e.fillStyle=t,e.fillRect(0,0,8,256)})));je.side=1;let Me=new S(T(new v(.9,1.02,3.4,6,1,!0)),je);Me.position.y=1.9,Me.rotation.y=Math.PI/6,A.add(Me);let Ne=T(M(512,512,e=>{e.fillStyle=`#071a2c`,e.fillRect(0,0,512,512),e.fillStyle=`#0b2440`,e.fillRect(16,40,480,300),e.strokeStyle=`#173c60`,e.lineWidth=3,e.strokeRect(16,40,480,300),e.fillStyle=`#5eead4`,e.globalAlpha=.9,e.fillRect(0,372,512,7),e.globalAlpha=.35,e.fillRect(0,392,512,2),e.globalAlpha=.25;for(let t=0;t<6;t++)e.fillRect(40+t*76,70,46,4);e.globalAlpha=1,e.fillStyle=`#0a2036`,e.fillRect(0,420,512,92)}));Ne.wrapS=se,Ne.repeat.set(10,1);let Pe=T(M(512,512,e=>{e.fillStyle=`#000`,e.fillRect(0,0,512,512),e.fillStyle=`#5eead4`,e.fillRect(0,372,512,7),e.globalAlpha=.4,e.fillRect(0,392,512,2),e.globalAlpha=.3;for(let t=0;t<6;t++)e.fillRect(40+t*76,70,46,4)}));Pe.wrapS=se,Pe.repeat.set(10,1);let Fe=new S(T(new v(10,10,8,96,1,!0,Math.PI*.62,Math.PI*.76)),T(new u({map:Ne,emissiveMap:Pe,emissive:`#ffffff`,emissiveIntensity:1.1,roughness:.6,metalness:.3,side:1})));Fe.position.set(0,4,.5),m.add(Fe);let Ie=T(new u({color:`#0c2236`,metalness:.7,roughness:.35})),Le=T(new u({color:`#5eead4`,emissive:`#5eead4`,emissiveIntensity:3}));for(let e of[-1.15,-.62,.62,1.15]){let t=8.6,n=new y;n.position.set(Math.sin(e)*t,0,-Math.cos(e)*t+.5),n.rotation.y=-e,n.add(new S(T(new g(.7,8,.5)),Ie));let r=new S(T(new g(.06,6.5,.04)),Le);r.position.set(0,3.4,.27),n.add(r),n.children[0].position.y=4,m.add(n)}let Re=T(new u({color:`#dffcff`,emissive:`#c9fbff`,emissiveIntensity:2.4}));for(let e=0;e<6;e++)for(let t of[-2.2,2.2]){let n=new S(T(new g(.22,.04,1.6)),Re);n.position.set(t,6.2,-8+e*2.4),m.add(n)}let z=document.createElement(`canvas`);z.width=512,z.height=256;let ze=T(new re(z));ze.colorSpace=l;let B=z.getContext(`2d`),Be=e=>T(new _({map:e,transparent:!0,opacity:.95,blending:2,depthWrite:!1,side:2})),V=new S(T(new d(2.6,1.3)),Be(ze));V.position.set(-3.9,2.9,-6.2),V.rotation.y=.42,m.add(V);let Ve=T(new u({color:`#0e2a44`,metalness:.8,roughness:.3})),He=new S(T(new g(2.75,1.45,.05)),Ve);He.position.copy(V.position).add(new f(.02,0,-.04)),He.rotation.y=.42,m.add(He);let H=0,Ue=128;B.fillStyle=`#000`,B.fillRect(0,0,512,256);let We=e=>{let t=e%170/170;return t>.3&&t<.34?128-(t-.3)*1400:t>=.34&&t<.38?72+(t-.34)*3600:t>=.38&&t<.41?216-(t-.38)*2900:t>.55&&t<.68?128-Math.sin((t-.55)/.13*Math.PI)*18:128+Math.sin(e*.3)*1.2},Ge=e=>{for(let t=0;t<e;t++){B.fillStyle=`rgba(0,0,0,1)`,B.fillRect(H+1,0,14,256);let e=We(H);B.strokeStyle=`#4ade80`,B.lineWidth=3,B.beginPath(),B.moveTo(H-1,Ue),B.lineTo(H,e),B.stroke(),Ue=e,H=(H+1)%512,H===0&&(Ue=128)}B.fillStyle=`#000`,B.fillRect(380,8,124,60),B.fillStyle=`#4ade80`,B.font=`bold 40px sans-serif`,B.fillText(`72`,392,56),B.font=`bold 18px sans-serif`,B.fillText(`BPM`,450,56),ze.needsUpdate=!0},Ke=T(M(512,256,e=>{e.fillStyle=`#000`,e.fillRect(0,0,512,256),e.strokeStyle=`rgba(94,234,212,0.7)`,e.lineWidth=2,e.strokeRect(6,6,500,244),e.fillStyle=`#5eead4`,e.font=`bold 22px sans-serif`,e.fillText(`PATHOPOLY · BANGSAL BELAJAR`,24,44),[[`SpO₂`,`98%`,`#38bdf8`],[`TD`,`120/80`,`#f472b6`],[`RR`,`16x`,`#facc15`]].forEach(([t,n,r],i)=>{e.fillStyle=`rgba(255,255,255,0.6)`,e.font=`18px sans-serif`,e.fillText(t,24+i*160,100),e.fillStyle=r,e.font=`bold 38px sans-serif`,e.fillText(n,24+i*160,146)});for(let t=0;t<14;t++)e.fillStyle=`rgba(94,234,212,${.25+t%3*.2})`,e.fillRect(24+t*34,220-t*37%60,22,t*37%60+10)})),qe=new S(T(new d(2.4,1.2)),Be(Ke));qe.position.set(4.3,3.3,-6.6),qe.rotation.y=-.45,m.add(qe);let Je=T(M(256,256,e=>{e.clearRect(0,0,256,256),e.shadowColor=`#5eead4`,e.shadowBlur=24,e.fillStyle=`#5eead4`,e.fillRect(98,40,60,176),e.fillRect(40,98,176,60)})),Ye=new S(T(new d(1.4,1.4)),Be(Je));Ye.position.set(0,5.2,-8.6),m.add(Ye);let U=new y;U.position.set(3.4,.2,-3.6);let Xe=T(new u({color:`#38bdf8`,emissive:`#38bdf8`,emissiveIntensity:1.7})),Ze=T(new u({color:`#a78bfa`,emissive:`#a78bfa`,emissiveIntensity:1.7})),Qe=T(new u({color:`#99f6e4`,emissive:`#5eead4`,emissiveIntensity:.8,transparent:!0,opacity:.7})),$e=T(new c(.07,12,8)),et=T(new v(.014,.014,1,6));for(let e=0;e<26;e++){let t=e*.48,n=e*.16,r=new f(Math.cos(t)*.42,n,Math.sin(t)*.42),i=new f(-Math.cos(t)*.42,n,-Math.sin(t)*.42),a=new S($e,Xe);a.position.copy(r);let o=new S($e,Ze);if(o.position.copy(i),U.add(a,o),e%2==0){let e=new S(et,Qe);e.position.copy(r).add(i).multiplyScalar(.5),e.scale.y=.84,e.quaternion.setFromUnitVectors(new f(0,1,0),i.clone().sub(r).normalize()),U.add(e)}}m.add(U);let tt=[],nt=T(new ve({color:`#ff6b7a`,roughness:.3,clearcoat:1,emissive:`#7f1d2d`,emissiveIntensity:.4})),rt=T(new t(.16,.085,16,32));for(let[e,t,n,r]of[[-3.2,2,-2.8,1],[-2.6,3.1,-4.2,.8],[-4.4,1.4,-4.6,1.2],[2.6,3.6,-2.4,.7]]){let i=new S(rt,nt);i.position.set(e,t,n),i.scale.setScalar(r),i.rotation.set(Math.random()*3,Math.random()*3,0),m.add(i),tt.push(i)}let it=(e=>{let t=new Float32Array(e*3),n=new Float32Array(e);for(let r=0;r<e;r++)t[r*3]=(Math.random()-.5)*16,t[r*3+1]=Math.random()*7,t[r*3+2]=-8+Math.random()*10,n[r]=.08+Math.random()*.25;let i=new me;i.setAttribute(`position`,new de(t,3));let a=new te({size:.07,map:Ae,color:`#a5f3fc`,transparent:!0,opacity:.8,depthWrite:!1,blending:2,sizeAttenuation:!0}),o=new r(i,a);return w.push(i,a),{p:o,spd:n}})(s.quality===`high`?420:160);m.add(it.p);let W=(()=>{let e=new Float32Array(180),t=new Float32Array(60);for(let e=0;e<60;e++)t[e]=Math.random();let n=new me;n.setAttribute(`position`,new de(e,3));let i=new te({size:.09,map:Ae,color:E,transparent:!0,opacity:.9,depthWrite:!1,blending:2});return w.push(n,i),{p:new r(n,i),seed:t,pos:e,m:i}})();A.add(W.p),m.add(new ge(`#a5e8ff`,`#071426`,.55));let G=new fe(`#fff3e6`,1.45);G.position.set(2.2,5.5,4.2),G.target.position.set(0,1,0),G.castShadow=!0,G.shadow.mapSize.set(1024,1024),G.shadow.camera.left=-2.2,G.shadow.camera.right=2.2,G.shadow.camera.top=3,G.shadow.camera.bottom=-1,G.shadow.camera.near=1,G.shadow.camera.far=14,G.shadow.bias=-4e-4,G.shadow.normalBias=.02,G.shadow.radius=5,m.add(G,G.target);let K=new ne(E,55,14,.55,.7,2);K.position.set(-2.8,3.6,-2.6),K.target.position.set(0,1.1,0),m.add(K,K.target);let at=new ne(`#8b7bff`,45,14,.55,.7,2);at.position.set(2.9,3.4,-2.4),at.target.position.set(0,1.1,0),m.add(at,at.target);let ot=new i(E,.9,2.6,2);ot.position.set(0,.32,1.5),m.add(ot);let st=new i(`#cde7ff`,7,12,2);st.position.set(-1.8,2.2,3.6),m.add(st);let ct=new Map,q=null,J=null,lt=e=>{let t=ct.get(e);return t||(t=he(ye(e)),t.root.position.y=.26,ct.set(e,t)),t},ut=new y;ut.position.y=.26,m.add(ut);function dt(e,t=!0){q?.def.id!==e&&(q&&(J={rig:q,t0:bt}),q=lt(e),q.root.position.set(0,0,0),ut.add(q.root),t&&q.enter())}let Y=s.quality,ft=s.pixelScale,X=null,pt=null,mt=()=>{X?.dispose(),X=null,pt=null,Y===`high`&&(X=new Se(p),X.addPass(new Ce(m,b)),pt=new Te(new o(256,256),.5,.45,1.7),X.addPass(pt),X.addPass(new Ee)),p.shadowMap.enabled=Y===`high`,it.p.visible=!0,ht()},Z=0,Q=0;function ht(){let e=n.parentElement;Z=e.clientWidth||960,Q=e.clientHeight||540;let t=Math.min(window.devicePixelRatio||1,Y===`high`?1.75:1.25),r=Math.min(2.4,t*ft);p.setPixelRatio(r),p.setSize(Z,Q,!1),X?.setPixelRatio(r),X?.setSize(Z,Q),b.aspect=Z/Q,b.fov=Z/Q<1.6?34:30,b.updateProjectionMatrix()}let gt=new ResizeObserver(ht);gt.observe(n.parentElement);let $={x:0,y:0},_t=e=>{let t=n.getBoundingClientRect();$.x=Math.max(-1,Math.min(1,(e.clientX-t.left)/t.width*2-1)),$.y=Math.max(-1,Math.min(1,(e.clientY-t.top)/t.height*2-1))};window.addEventListener(`pointermove`,_t);let vt=new e,yt=e=>{if(!q)return;let t=n.getBoundingClientRect(),r=new o((e.clientX-t.left)/t.width*2-1,-((e.clientY-t.top)/t.height)*2+1);vt.setFromCamera(r,b),vt.intersectObject(q.root,!0).length&&(q.cheer(),s.onHeroTap?.())};n.addEventListener(`pointerdown`,yt);let bt=0,xt=performance.now(),St=0,Ct=0,wt=4,Tt=new f,Et=()=>{St=requestAnimationFrame(Et);let e=performance.now(),t=Math.min(.05,(e-xt)/1e3);if(xt=e,document.hidden)return;bt+=t;let n=bt;Tt.set(C.x+$.x*.35,C.y-$.y*.12,C.z),b.position.lerp(Tt,Math.min(1,t*2.5)),b.lookAt(be),I.rotation.z=n*.25,L.rotation.z=-n*.12,ke.offset.x=n*.03,F.material.opacity=.75+Math.sin(n*2.4)*.2,R.material.opacity=.28+Math.sin(n*1.6)*.06,U.rotation.y=n*.35,Ye.material.opacity=.75+Math.sin(n*1.3)*.2,tt.forEach((e,r)=>{e.rotation.x+=t*(.2+r*.05),e.rotation.y+=t*.3,e.position.y+=Math.sin(n*.8+r)*t*.08});let r=it.p.geometry.getAttribute(`position`);for(let e=0;e<r.count;e++){let n=r.getY(e)+it.spd[e]*t;n>7&&(n=0),r.setY(e,n)}r.needsUpdate=!0;for(let e=0;e<W.seed.length;e++){let t=W.seed[e],r=(n*(.18+t*.2)+t)%1,i=t*Math.PI*2+n*.3,a=.6+t*.45;W.pos[e*3]=Math.cos(i)*a,W.pos[e*3+1]=.25+r*2.8,W.pos[e*3+2]=Math.sin(i)*a}if(W.p.geometry.getAttribute(`position`).needsUpdate=!0,W.m.opacity=.9,Ct+=t*160,Ct>=1&&(Ge(Math.floor(Ct)),Ct%=1),q&&(q.update(n,t,$),n>wt&&(q.wave(),wt=n+9+Math.random()*6)),J){let e=(n-J.t0)/.25;e>=1?(ut.remove(J.rig.root),J=null):(J.rig.root.scale.setScalar(1-e),J.rig.root.position.y=e*.4)}X?X.render(t):p.render(m,b)};return dt(s.hero,!1),mt(),Ge(512),St=requestAnimationFrame(Et),{setHero:e=>{dt(e,!0),wt=bt+1.2},greet:()=>q?.wave(),cheer:()=>q?.cheer(),setQuality(e){e!==Y&&(Y=e,mt())},setPixelScale(e){ft=e,ht()},setAura(e){E=new x(e),Oe.forEach(e=>e.color.copy(E)),W.m.color.copy(E),K.color.copy(E),ot.color.copy(E)},dispose(){cancelAnimationFrame(St),gt.disconnect(),window.removeEventListener(`pointermove`,_t),n.removeEventListener(`pointerdown`,yt),ct.forEach(e=>e.dispose()),X?.dispose(),w.forEach(e=>e.dispose()),m.traverse(e=>{let t=e;t.isMesh&&t.geometry&&t.geometry.dispose()}),p.dispose(),p.forceContextLoss()}}}be.map(e=>e.id);export{N as createLobbyScene};