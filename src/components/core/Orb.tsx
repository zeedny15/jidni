"use client";

import { useEffect, useRef, useState } from "react";
import { level as voiceLevel, useVoice, type Phase } from "@/client/voice";

const VERTEX = `attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}`;

/**
 * A drop of clear liquid glass: silk-like currents of champagne and ice inside a
 * see-through sphere, brightest where the light leaves it. `u_level` is real
 * loudness; the phases change its flow.
 */
const FRAGMENT = `precision highp float;
varying vec2 v;
uniform float u_time,u_level,u_listen,u_think,u_speak,u_dark;
float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*f*(f*(f*6.-15.)+10.);
return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float soft(vec3 p){return noise(p)*.68+noise(p*1.9+5.3)*.32;}
void main(){
  vec2 uv=v*1.22;
  float t=u_time*(.13+.30*u_think+.10*u_speak);
  float ang=atan(uv.y,uv.x);
  float wob=noise(vec3(cos(ang)*1.4,sin(ang)*1.4,u_time*(.5+u_think)))-.5;
  float R=.9+wob*(.016+.09*u_level+.03*u_think)+.045*u_level;
  float r=length(uv);
  float px=fwidth(r)*1.2;
  float mask=1.-smoothstep(R-px,R+px,r);
  vec2 q=uv/R;
  float d=min(dot(q,q),1.);
  float z=sqrt(1.-d);
  // Look through the surface: what is inside bends more strongly towards the rim.
  vec2 bent=q*(1.-.46*z);
  vec3 f=vec3(bent*.95,t);
  vec2 warp=vec2(soft(f*1.25+vec3(0.,t,1.7)),soft(f*1.25+vec3(4.2,1.3,-t)))-.5;
  // Two veils that fold over each other.
  float w=bent.y*2.1+bent.x*.9+warp.x*(2.7+1.2*u_speak);
  float k=bent.y*1.5-bent.x*1.7+warp.y*(2.9+1.2*u_listen);
  float veil1=pow(.5+.5*sin(w*2.6+t*2.2),2.2);
  float veil2=pow(.5+.5*sin(k*2.3-t*1.7+1.2),2.2);
  float fold1=pow(.5+.5*sin(w*2.6+t*2.2),18.);
  float fold2=pow(.5+.5*sin(k*2.3-t*1.7+1.2),18.);
  vec3 gold=mix(vec3(.84,.67,.38),vec3(.93,.76,.47),u_dark);
  vec3 ice=mix(vec3(.55,.74,.84),vec3(.52,.74,.86),u_dark);
  vec3 body=mix(vec3(.990,.980,.960),vec3(.105,.118,.135),u_dark);
  float edge=smoothstep(1.,.30,d);
  float g=veil1*(.62-.34*u_listen+.30*u_speak*(.4+u_level));
  float c=veil2*(.58+.34*u_listen*(.4+u_level));
  vec3 col=body;
  col=mix(col,ice,c*mix(.72,.50,u_dark));
  col=mix(col,gold,g*mix(.70,.56,u_dark));
  col+=(fold1*gold+fold2*ice)*mix(.10,.42,u_dark)*(.55+u_level+.5*u_think)*edge;
  // Light enters above and gathers low on the far side, as it does in a lens.
  col*=mix(.90,1.03,smoothstep(-.9,.5,q.y));
  float gather=smoothstep(.95,.0,length((q-vec2(.20,-.56))*vec2(.82,1.35)));
  col+=gather*gather*mix(vec3(.20,.15,.07),vec3(.62,.48,.26),u_dark)*(.75+.9*u_level);
  // The rim: a dark refraction line, then a bright thin edge.
  float rim=1.-z;
  col=mix(col,mix(vec3(.66,.61,.52),vec3(.055,.062,.072),u_dark),smoothstep(.40,.80,rim)*.42*smoothstep(1.,.84,rim));
  col+=pow(rim,6.)*mix(vec3(.34),vec3(.70,.64,.54),u_dark)*(.55+.45*q.y*.8+.35);
  // A broad soft highlight above, a small sharp one inside it, and their echo below.
  vec2 h=q-vec2(-.26,.60);
  h=vec2(h.x*.90+h.y*.44,h.y*.90-h.x*.44);
  float sheen=smoothstep(1.,.0,length(h/vec2(.46,.20)));
  float spark=smoothstep(1.,.25,length((q-vec2(-.40,.52))/vec2(.085,.055)));
  float echo=smoothstep(1.,.0,length((q-vec2(.42,-.70))/vec2(.26,.09)));
  float shine=sheen*mix(.80,.34,u_dark)+spark*mix(.75,.85,u_dark)+echo*mix(.35,.22,u_dark);
  col+=shine;
  // Clear in the middle, denser where there is more glass or more light.
  float body_a=mix(.80,.62,u_dark);
  float alpha=mask*clamp(body_a+.38*rim+.30*max(g,c)+shine*.6+gather*.2,0.,1.);
  // A soft light it throws on what is around it.
  float halo=(1.-mask)*exp(-(r-R)*mix(9.,7.,u_dark))*(.10+.32*u_level+.10*u_think)*smoothstep(1.22,1.,r);
  vec3 glow=mix(gold,ice,u_listen);
  gl_FragColor=vec4(min(col,1.)*alpha+glow*halo,alpha+halo*mix(.7,.5,u_dark));
}`;

function compile(gl: WebGLRenderingContext): WebGLProgram | null {
  gl.getExtension("OES_standard_derivatives");
  const program = gl.createProgram()!;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, `#extension GL_OES_standard_derivatives : enable\n${FRAGMENT}`],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}

/** JARVIS itself. Without WebGL it is drawn as a still glass bead. */
export function Orb({ className, phase }: { className?: string; phase?: Phase }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [flat, setFlat] = useState(false);
  const live = useVoice((s) => s.phase);
  const current = useRef<Phase>("idle");
  useEffect(() => {
    current.current = phase ?? live;
  }, [phase, live]);

  useEffect(() => {
    const el = canvas.current!;
    const gl = el.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "low-power" });
    const program = gl && compile(gl);
    if (!gl || !program) return setFlat(true);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(program, "p");
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    const uniform = (name: string) => gl.getUniformLocation(program, name);
    const u = { time: uniform("u_time"), level: uniform("u_level"), listen: uniform("u_listen"), think: uniform("u_think"), speak: uniform("u_speak"), dark: uniform("u_dark") };
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    const mix = { level: 0, listen: 0, think: 0, speak: 0, dark: document.documentElement.dataset.theme === "dark" ? 1 : 0 };
    let frame = 0;
    let time = 8 + Math.random() * 20;
    let last = performance.now();
    let visible = true;

    const resize = () => {
      const scale = Math.min(2, devicePixelRatio);
      const size = Math.round(el.clientWidth * scale);
      if (size && el.width !== size) el.width = el.height = size;
      gl.viewport(0, 0, el.width, el.height);
    };
    const draw = () => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const p = current.current;
      const ease = (key: keyof typeof mix, target: number, speed: number) => (mix[key] += (target - mix[key]) * (1 - Math.exp(-dt * speed)));
      ease("level", p === "listening" || p === "speaking" ? voiceLevel() : 0, 14);
      ease("listen", p === "listening" ? 1 : 0, 4);
      ease("think", p === "processing" ? 1 : 0, 3);
      ease("speak", p === "speaking" ? 1 : 0, 4);
      ease("dark", document.documentElement.dataset.theme === "dark" ? 1 : 0, 6);
      if (!still.matches) time += dt * (1 + mix.think * 1.4 + mix.level);
      gl.uniform1f(u.time, time);
      gl.uniform1f(u.level, mix.level);
      gl.uniform1f(u.listen, mix.listen);
      gl.uniform1f(u.think, mix.think);
      gl.uniform1f(u.speak, mix.speak);
      gl.uniform1f(u.dark, mix.dark);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (visible && !document.hidden) frame = requestAnimationFrame(draw);
    };
    const wake = () => {
      cancelAnimationFrame(frame);
      last = performance.now();
      if (visible && !document.hidden) frame = requestAnimationFrame(draw);
    };
    resize();
    wake();
    const sizes = new ResizeObserver(resize);
    sizes.observe(el);
    const sight = new IntersectionObserver(([entry]) => {
      visible = entry!.isIntersecting;
      wake();
    });
    sight.observe(el);
    document.addEventListener("visibilitychange", wake);
    const lost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(frame);
      setFlat(true);
    };
    el.addEventListener("webglcontextlost", lost);
    return () => {
      visible = false;
      cancelAnimationFrame(frame);
      sizes.disconnect();
      sight.disconnect();
      document.removeEventListener("visibilitychange", wake);
      el.removeEventListener("webglcontextlost", lost);
      gl.deleteProgram(program);
    };
  }, []);

  if (flat) return <OrbStill className={className} />;
  // The width must come from the page: a canvas left to its own takes it from its pixels, which follow the width.
  return <canvas ref={canvas} aria-hidden className={`block aspect-square ${className ?? "w-full"}`} />;
}

/** The same bead without motion, for small places and for browsers without WebGL. */
export function OrbStill({ className }: { className?: string }) {
  return (
    <span aria-hidden className={`relative block aspect-square ${className ?? ""}`}>
      <span
        className="absolute inset-[9%] rounded-full"
        style={{
          background:
            "radial-gradient(ellipse 34% 20% at 34% 20%, rgb(255 255 255 / .95), rgb(255 255 255 / 0) 100%), radial-gradient(circle at 58% 66%, rgb(255 244 214 / .95), rgb(232 200 132 / .5) 26%, transparent 50%), radial-gradient(circle at 36% 28%, #ffffff, #edf4f7 30%, #bcd5e0 60%, #dcc48e 84%, #96742f)",
          boxShadow: "inset 0 0 0 1px rgb(255 255 255 / .5), inset 0 -6px 12px -4px rgb(110 82 30 / .45), 0 3px 10px -3px var(--shade)",
        }}
      />
    </span>
  );
}
