/**
 * Adegan 3D lobby: ruang rumah sakit futuristik dengan pencahayaan sinematik,
 * panggung hologram, partikel, heliks DNA, layar monitor EKG, dan hero di tengah.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { createHero, type HeroRig } from './hero';
import { HEROES, heroOf } from '../lib/heroes';
import { DANCE_BEATS, DANCE_BPM, danceBeatPos, startDanceBeat, stopDanceBeat } from '../lib/sound';

export type Quality = 'high' | 'low';

export interface LobbyScene {
  setHero(id: string): void;
  greet(): void;
  cheer(): void;
  setQuality(q: Quality): void;
  setPixelScale(s: number): void;
  setAura(color: string): void;
  /** Hentikan gambar ulang saat panel menu menutupi adegan (animasi panel jadi mulus) */
  setPaused(b: boolean): void;
  dispose(): void;
}

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const spriteTex = () =>
  canvasTex(64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.25, 'rgba(255,255,255,0.65)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
  });

export function createLobbyScene(
  canvas: HTMLCanvasElement,
  opts: { hero: string; quality: Quality; pixelScale: number; aura?: string; onHeroTap?: (dancing: boolean) => void },
): LobbyScene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#04101d');
  scene.fog = new THREE.Fog('#061a2c', 8, 24);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const envTex = pmrem.fromScene(room, 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.55;
  room.dispose();

  const camera = new THREE.PerspectiveCamera(30, 16 / 9, 0.1, 80);
  const camBase = new THREE.Vector3(0, 1.38, 6.3);
  const target = new THREE.Vector3(0, 1.02, 0);
  camera.position.copy(camBase);
  camera.lookAt(target);

  const disposables: { dispose(): void }[] = [envTex, pmrem];
  const T = <X extends { dispose(): void }>(x: X) => (disposables.push(x), x);

  const auraColor = new THREE.Color(opts.aura ?? heroOf(opts.hero).color);
  const auraTarget = auraColor.clone();

  /* ---------------- Lantai ---------------- */
  const floor = new THREE.Mesh(T(new THREE.CircleGeometry(30, 64)), T(new THREE.MeshStandardMaterial({ color: '#0a1a2d', metalness: 0.55, roughness: 0.3 })));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const gridTex = T(
    canvasTex(1024, 1024, (g) => {
      g.clearRect(0, 0, 1024, 1024);
      g.strokeStyle = 'rgba(94,234,212,0.55)';
      g.lineWidth = 1.5;
      const step = 1024 / 28;
      for (let i = 0; i <= 28; i++) {
        g.beginPath();
        g.moveTo(i * step, 0);
        g.lineTo(i * step, 1024);
        g.stroke();
        g.beginPath();
        g.moveTo(0, i * step);
        g.lineTo(1024, i * step);
        g.stroke();
      }
      g.globalCompositeOperation = 'destination-in';
      const r = g.createRadialGradient(512, 512, 40, 512, 512, 512);
      r.addColorStop(0, 'rgba(0,0,0,1)');
      r.addColorStop(0.55, 'rgba(0,0,0,0.5)');
      r.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = r;
      g.fillRect(0, 0, 1024, 1024);
    }),
  );
  const grid = new THREE.Mesh(T(new THREE.PlaneGeometry(28, 28)), T(new THREE.MeshBasicMaterial({ map: gridTex, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false })));
  grid.rotation.x = -Math.PI / 2;
  grid.position.y = 0.003;
  scene.add(grid);

  /* ---------------- Panggung hologram ---------------- */
  const stage = new THREE.Group();
  scene.add(stage);
  const baseMat = T(new THREE.MeshStandardMaterial({ color: '#0d2236', metalness: 0.85, roughness: 0.28 }));
  const topMat = T(new THREE.MeshStandardMaterial({ color: '#132f4a', metalness: 0.6, roughness: 0.35 }));
  const base = new THREE.Mesh(T(new THREE.CylinderGeometry(1.05, 1.18, 0.22, 6)), baseMat);
  base.position.y = 0.11;
  base.rotation.y = Math.PI / 6;
  base.receiveShadow = true;
  base.castShadow = true;
  stage.add(base);
  const top = new THREE.Mesh(T(new THREE.CylinderGeometry(0.96, 1.0, 0.04, 6)), topMat);
  top.position.y = 0.24;
  top.rotation.y = Math.PI / 6;
  top.receiveShadow = true;
  stage.add(top);
  const auraMats: THREE.MeshBasicMaterial[] = [];
  const auraMat = (opacity: number, map?: THREE.Texture) => {
    const m = T(new THREE.MeshBasicMaterial({ color: auraColor, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, ...(map ? { map } : {}) }));
    auraMats.push(m);
    return m;
  };
  const edge = new THREE.Mesh(T(new THREE.CylinderGeometry(1.06, 1.06, 0.025, 6, 1, true)), auraMat(0.95));
  edge.position.y = 0.205;
  edge.rotation.y = Math.PI / 6;
  stage.add(edge);
  const dashTex = T(
    canvasTex(1024, 32, (g) => {
      for (let i = 0; i < 48; i++) {
        g.fillStyle = i % 6 === 0 ? 'rgba(255,255,255,1)' : 'rgba(255,255,255,0.55)';
        g.fillRect(i * (1024 / 48), 0, (1024 / 48) * 0.55, 32);
      }
    }),
  );
  dashTex.wrapS = THREE.RepeatWrapping;
  const ring1 = new THREE.Mesh(T(new THREE.RingGeometry(1.42, 1.48, 128, 1)), auraMat(0.75, dashTex));
  ring1.rotation.x = -Math.PI / 2;
  ring1.position.y = 0.012;
  stage.add(ring1);
  const ring2 = new THREE.Mesh(T(new THREE.RingGeometry(1.7, 1.715, 128, 1)), auraMat(0.5));
  ring2.rotation.x = -Math.PI / 2;
  ring2.position.y = 0.01;
  stage.add(ring2);
  const glowTex = T(spriteTex());
  const pool = new THREE.Mesh(T(new THREE.PlaneGeometry(4.2, 4.2)), auraMat(0.35, glowTex));
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.006;
  stage.add(pool);
  const beamTex = T(
    canvasTex(8, 256, (g) => {
      const l = g.createLinearGradient(0, 0, 0, 256);
      l.addColorStop(0, 'rgba(255,255,255,0)');
      l.addColorStop(1, 'rgba(255,255,255,1)');
      g.fillStyle = l;
      g.fillRect(0, 0, 8, 256);
    }),
  );
  const beamMat = auraMat(0.1, beamTex);
  beamMat.side = THREE.BackSide;
  const beam = new THREE.Mesh(T(new THREE.CylinderGeometry(0.9, 1.02, 3.4, 6, 1, true)), beamMat);
  beam.position.y = 1.9;
  beam.rotation.y = Math.PI / 6;
  stage.add(beam);
  // Efek ganti hero: kolom cahaya yang menyala lalu memudar + cincin kejut di panggung
  const flashMat = auraMat(0, beamTex);
  const flash = new THREE.Mesh(T(new THREE.CylinderGeometry(0.62, 0.7, 3.2, 24, 1, true)), flashMat);
  flash.position.y = 1.84;
  stage.add(flash);
  const burstMat = auraMat(0);
  const burst = new THREE.Mesh(T(new THREE.RingGeometry(0.86, 0.98, 64, 1)), burstMat);
  burst.rotation.x = -Math.PI / 2;
  burst.position.y = 0.27;
  stage.add(burst);

  /* ---------------- Dinding & ruang ---------------- */
  const wallTex = T(
    canvasTex(512, 512, (g) => {
      g.fillStyle = '#071a2c';
      g.fillRect(0, 0, 512, 512);
      g.fillStyle = '#0b2440';
      g.fillRect(16, 40, 480, 300);
      g.strokeStyle = '#173c60';
      g.lineWidth = 3;
      g.strokeRect(16, 40, 480, 300);
      g.fillStyle = '#5eead4';
      g.globalAlpha = 0.9;
      g.fillRect(0, 372, 512, 7);
      g.globalAlpha = 0.35;
      g.fillRect(0, 392, 512, 2);
      g.globalAlpha = 0.25;
      for (let i = 0; i < 6; i++) g.fillRect(40 + i * 76, 70, 46, 4);
      g.globalAlpha = 1;
      g.fillStyle = '#0a2036';
      g.fillRect(0, 420, 512, 92);
    }),
  );
  wallTex.wrapS = THREE.RepeatWrapping;
  wallTex.repeat.set(10, 1);
  const wallEmissive = T(
    canvasTex(512, 512, (g) => {
      g.fillStyle = '#000';
      g.fillRect(0, 0, 512, 512);
      g.fillStyle = '#5eead4';
      g.fillRect(0, 372, 512, 7);
      g.globalAlpha = 0.4;
      g.fillRect(0, 392, 512, 2);
      g.globalAlpha = 0.3;
      for (let i = 0; i < 6; i++) g.fillRect(40 + i * 76, 70, 46, 4);
    }),
  );
  wallEmissive.wrapS = THREE.RepeatWrapping;
  wallEmissive.repeat.set(10, 1);
  const wall = new THREE.Mesh(
    T(new THREE.CylinderGeometry(10, 10, 8, 96, 1, true, Math.PI * 0.62, Math.PI * 0.76)),
    T(new THREE.MeshStandardMaterial({ map: wallTex, emissiveMap: wallEmissive, emissive: '#ffffff', emissiveIntensity: 1.1, roughness: 0.6, metalness: 0.3, side: THREE.BackSide })),
  );
  wall.position.set(0, 4, 0.5);
  scene.add(wall);

  // Pilar bercahaya
  const pillarMat = T(new THREE.MeshStandardMaterial({ color: '#0c2236', metalness: 0.7, roughness: 0.35 }));
  const stripMat = T(new THREE.MeshStandardMaterial({ color: '#5eead4', emissive: '#5eead4', emissiveIntensity: 3 }));
  for (const a of [-1.15, -0.62, 0.62, 1.15]) {
    const r = 8.6;
    const p = new THREE.Group();
    p.position.set(Math.sin(a) * r, 0, -Math.cos(a) * r + 0.5);
    p.rotation.y = -a;
    p.add(new THREE.Mesh(T(new THREE.BoxGeometry(0.7, 8, 0.5)), pillarMat));
    const s = new THREE.Mesh(T(new THREE.BoxGeometry(0.06, 6.5, 0.04)), stripMat);
    s.position.set(0, 3.4, 0.27);
    p.add(s);
    p.children[0].position.y = 4;
    scene.add(p);
  }

  // Panel cahaya langit-langit
  const ceilMat = T(new THREE.MeshStandardMaterial({ color: '#dffcff', emissive: '#c9fbff', emissiveIntensity: 2.4 }));
  for (let i = 0; i < 6; i++) {
    for (const x of [-2.2, 2.2]) {
      const l = new THREE.Mesh(T(new THREE.BoxGeometry(0.22, 0.04, 1.6)), ceilMat);
      l.position.set(x, 6.2, -8 + i * 2.4);
      scene.add(l);
    }
  }

  // Layar monitor EKG (kiri belakang)
  const ecgCanvas = document.createElement('canvas');
  ecgCanvas.width = 512;
  ecgCanvas.height = 256;
  const ecgTex = T(new THREE.CanvasTexture(ecgCanvas));
  ecgTex.colorSpace = THREE.SRGBColorSpace;
  const ecg = ecgCanvas.getContext('2d')!;
  const screenMat = (map: THREE.Texture) => T(new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  const monitor = new THREE.Mesh(T(new THREE.PlaneGeometry(2.6, 1.3)), screenMat(ecgTex));
  monitor.position.set(-3.9, 2.9, -6.2);
  monitor.rotation.y = 0.42;
  scene.add(monitor);
  const frameMat = T(new THREE.MeshStandardMaterial({ color: '#0e2a44', metalness: 0.8, roughness: 0.3 }));
  const frame = new THREE.Mesh(T(new THREE.BoxGeometry(2.75, 1.45, 0.05)), frameMat);
  frame.position.copy(monitor.position).add(new THREE.Vector3(0.02, 0, -0.04));
  frame.rotation.y = 0.42;
  scene.add(frame);
  let ecgX = 0;
  let ecgLast = 128;
  ecg.fillStyle = '#000';
  ecg.fillRect(0, 0, 512, 256);
  const ecgAt = (x: number) => {
    const c = (x % 170) / 170;
    if (c > 0.3 && c < 0.34) return 128 - (c - 0.3) * 1400;
    if (c >= 0.34 && c < 0.38) return 72 + (c - 0.34) * 3600;
    if (c >= 0.38 && c < 0.41) return 216 - (c - 0.38) * 2900;
    if (c > 0.55 && c < 0.68) return 128 - Math.sin(((c - 0.55) / 0.13) * Math.PI) * 18;
    return 128 + Math.sin(x * 0.3) * 1.2;
  };
  const drawEcg = (steps: number) => {
    for (let i = 0; i < steps; i++) {
      ecg.fillStyle = 'rgba(0,0,0,1)';
      ecg.fillRect(ecgX + 1, 0, 14, 256);
      const y = ecgAt(ecgX);
      ecg.strokeStyle = '#4ade80';
      ecg.lineWidth = 3;
      ecg.beginPath();
      ecg.moveTo(ecgX - 1, ecgLast);
      ecg.lineTo(ecgX, y);
      ecg.stroke();
      ecgLast = y;
      ecgX = (ecgX + 1) % 512;
      if (ecgX === 0) ecgLast = 128;
    }
    ecg.fillStyle = '#000';
    ecg.fillRect(380, 8, 124, 60);
    ecg.fillStyle = '#4ade80';
    ecg.font = 'bold 40px sans-serif';
    ecg.fillText('72', 392, 56);
    ecg.font = 'bold 18px sans-serif';
    ecg.fillText('BPM', 450, 56);
    ecgTex.needsUpdate = true;
  };

  // Panel tanda vital (kanan belakang)
  const vitTex = T(
    canvasTex(512, 256, (g) => {
      g.fillStyle = '#000';
      g.fillRect(0, 0, 512, 256);
      g.strokeStyle = 'rgba(94,234,212,0.7)';
      g.lineWidth = 2;
      g.strokeRect(6, 6, 500, 244);
      g.fillStyle = '#5eead4';
      g.font = 'bold 22px sans-serif';
      g.fillText('PATHOPOLY · BANGSAL BELAJAR', 24, 44);
      const rows: [string, string, string][] = [
        ['SpO₂', '98%', '#38bdf8'],
        ['TD', '120/80', '#f472b6'],
        ['RR', '16x', '#facc15'],
      ];
      rows.forEach(([k, v, c], i) => {
        g.fillStyle = 'rgba(255,255,255,0.6)';
        g.font = '18px sans-serif';
        g.fillText(k, 24 + i * 160, 100);
        g.fillStyle = c;
        g.font = 'bold 38px sans-serif';
        g.fillText(v, 24 + i * 160, 146);
      });
      for (let i = 0; i < 14; i++) {
        g.fillStyle = `rgba(94,234,212,${0.25 + (i % 3) * 0.2})`;
        g.fillRect(24 + i * 34, 220 - ((i * 37) % 60), 22, ((i * 37) % 60) + 10);
      }
    }),
  );
  const vitals = new THREE.Mesh(T(new THREE.PlaneGeometry(2.4, 1.2)), screenMat(vitTex));
  vitals.position.set(4.3, 3.3, -6.6);
  vitals.rotation.y = -0.45;
  scene.add(vitals);

  // Lambang palang medis bercahaya
  const crossTex = T(
    canvasTex(256, 256, (g) => {
      g.clearRect(0, 0, 256, 256);
      g.shadowColor = '#5eead4';
      g.shadowBlur = 24;
      g.fillStyle = '#5eead4';
      g.fillRect(98, 40, 60, 176);
      g.fillRect(40, 98, 176, 60);
    }),
  );
  const crossM = new THREE.Mesh(T(new THREE.PlaneGeometry(1.4, 1.4)), screenMat(crossTex));
  crossM.position.set(0, 5.2, -8.6);
  scene.add(crossM);

  // Heliks DNA (kanan)
  const dna = new THREE.Group();
  dna.position.set(3.4, 0.2, -3.6);
  const dnaA = T(new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#38bdf8', emissiveIntensity: 1.7 }));
  const dnaB = T(new THREE.MeshStandardMaterial({ color: '#a78bfa', emissive: '#a78bfa', emissiveIntensity: 1.7 }));
  const rungM = T(new THREE.MeshStandardMaterial({ color: '#99f6e4', emissive: '#5eead4', emissiveIntensity: 0.8, transparent: true, opacity: 0.7 }));
  const ballG = T(new THREE.SphereGeometry(0.07, 12, 8));
  const rungG = T(new THREE.CylinderGeometry(0.014, 0.014, 1, 6));
  for (let i = 0; i < 26; i++) {
    const a = i * 0.48;
    const y = i * 0.16;
    const pA = new THREE.Vector3(Math.cos(a) * 0.42, y, Math.sin(a) * 0.42);
    const pB = new THREE.Vector3(-Math.cos(a) * 0.42, y, -Math.sin(a) * 0.42);
    const m1 = new THREE.Mesh(ballG, dnaA);
    m1.position.copy(pA);
    const m2 = new THREE.Mesh(ballG, dnaB);
    m2.position.copy(pB);
    dna.add(m1, m2);
    if (i % 2 === 0) {
      const r = new THREE.Mesh(rungG, rungM);
      r.position.copy(pA).add(pB).multiplyScalar(0.5);
      r.scale.y = 0.84;
      r.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), pB.clone().sub(pA).normalize());
      dna.add(r);
    }
  }
  scene.add(dna);

  // Kapsul & sel melayang (kiri)
  const floaters: THREE.Object3D[] = [];
  const cellMat = T(new THREE.MeshPhysicalMaterial({ color: '#ff6b7a', roughness: 0.3, clearcoat: 1, emissive: '#7f1d2d', emissiveIntensity: 0.4 }));
  const rbcG = T(new THREE.TorusGeometry(0.16, 0.085, 16, 32));
  for (const [x, y, z, s] of [
    [-3.2, 2.0, -2.8, 1],
    [-2.6, 3.1, -4.2, 0.8],
    [-4.4, 1.4, -4.6, 1.2],
    [2.6, 3.6, -2.4, 0.7],
  ] as const) {
    const m = new THREE.Mesh(rbcG, cellMat);
    m.position.set(x, y, z);
    m.scale.setScalar(s);
    m.rotation.set(Math.random() * 3, Math.random() * 3, 0);
    scene.add(m);
    floaters.push(m);
  }

  /* ---------------- Partikel ---------------- */
  const makeParticles = (n: number) => {
    const pos = new Float32Array(n * 3);
    const spd = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 16;
      pos[i * 3 + 1] = Math.random() * 7;
      pos[i * 3 + 2] = -8 + Math.random() * 10;
      spd[i] = 0.08 + Math.random() * 0.25;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.PointsMaterial({ size: 0.07, map: glowTex, color: '#a5f3fc', transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
    const p = new THREE.Points(g, m);
    disposables.push(g, m);
    return { p, spd };
  };
  const dust = makeParticles(opts.quality === 'high' ? 420 : 160);
  scene.add(dust.p);
  // Partikel aura naik dari panggung
  const auraP = (() => {
    const n = 60;
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n);
    for (let i = 0; i < n; i++) seed[i] = Math.random();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.PointsMaterial({ size: 0.09, map: glowTex, color: auraColor, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending });
    disposables.push(g, m);
    return { p: new THREE.Points(g, m), seed, pos, m };
  })();
  stage.add(auraP.p);

  /* ---------------- Cahaya ---------------- */
  scene.add(new THREE.HemisphereLight('#a5e8ff', '#071426', 0.55));
  const key = new THREE.DirectionalLight('#fff3e6', 1.45);
  key.position.set(2.2, 5.5, 4.2);
  key.target.position.set(0, 1, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -2.2;
  key.shadow.camera.right = 2.2;
  key.shadow.camera.top = 3;
  key.shadow.camera.bottom = -1;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 14;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 5;
  scene.add(key, key.target);
  const rimL = new THREE.SpotLight(auraColor, 55, 14, 0.55, 0.7, 2);
  rimL.position.set(-2.8, 3.6, -2.6);
  rimL.target.position.set(0, 1.1, 0);
  scene.add(rimL, rimL.target);
  const rimR = new THREE.SpotLight('#8b7bff', 45, 14, 0.55, 0.7, 2);
  rimR.position.set(2.9, 3.4, -2.4);
  rimR.target.position.set(0, 1.1, 0);
  scene.add(rimR, rimR.target);
  const under = new THREE.PointLight(auraColor, 0.9, 2.6, 2);
  under.position.set(0, 0.32, 1.5);
  scene.add(under);
  const fill = new THREE.PointLight('#cde7ff', 7, 12, 2);
  fill.position.set(-1.8, 2.2, 3.6);
  scene.add(fill);

  /* ---------------- Hero ---------------- */
  // Setiap hero di panggung punya "slot" dengan nilai kemunculan x (0 = hilang,
  // 1 = tampil penuh) yang digerakkan pegas. Ganti hero cepat berkali-kali pun
  // aman: hero yang sedang menghilang bisa berbalik muncul tanpa lompatan, dan
  // ukuran selalu dihitung ulang dari x sehingga tidak ada hero yang tertinggal kecil.
  type Slot = { rig: HeroRig; x: number; v: number; target: 0 | 1 };
  const heroes = new Map<string, HeroRig>();
  const slots = new Map<string, Slot>();
  let current: HeroRig | null = null;
  const getRig = (id: string) => {
    let r = heroes.get(id);
    if (!r) {
      r = createHero(heroOf(id));
      heroes.set(id, r);
    }
    return r;
  };
  const heroHolder = new THREE.Group();
  heroHolder.position.y = 0.26;
  scene.add(heroHolder);
  let fx = 0; // energi efek cahaya (1 = baru saja ganti)
  let burstAge = 9;
  const applySlot = (sl: Slot) => {
    const c = Math.max(0, sl.x);
    const u = Math.min(1, c);
    const over = c - 1; // >0 saat melampaui (mendarat), <0 sedikit saat memantul
    const root = sl.rig.root;
    const squash = u >= 1 ? over : 0;
    const sxz = Math.max(0.001, Math.pow(u, 1.5)) * (1 + squash * 0.9);
    const sy = (0.6 + 0.4 * u) * (1 - squash * 0.55);
    root.scale.set(sxz, sy, sxz);
    root.position.set(0, (1 - u) * 0.55, 0);
    root.rotation.set(0, (1 - u) * 2.2, 0);
    root.visible = c > 0.003;
  };
  function setHero(id: string, animate = true) {
    if (current?.def.id === id && slots.get(id)?.target === 1) return;
    slots.forEach((sl, k) => {
      if (k !== id) sl.target = 0;
    });
    const rig = getRig(id);
    let sl = slots.get(id);
    if (!sl) {
      sl = { rig, x: animate ? 0 : 1, v: 0, target: 1 };
      slots.set(id, sl);
      heroHolder.add(rig.root);
    }
    sl.target = 1;
    applySlot(sl);
    current = rig;
    if (animate) {
      rig.enter();
      fx = 1;
      burstAge = 0;
    }
  }
  const stepSlots = (t: number, dt: number) => {
    slots.forEach((sl, id) => {
      // Muncul: pegas agak kenyal (memantul sedikit). Menghilang: cepat tanpa pantul.
      const w = sl.target ? 12 : 19;
      const z = sl.target ? 0.52 : 1;
      const h = dt / 3;
      for (let i = 0; i < 3; i++) {
        const a = -w * w * (sl.x - sl.target) - 2 * z * w * sl.v;
        sl.v += a * h;
        sl.x += sl.v * h;
      }
      if (sl.target === 0 && sl.x <= 0.015) {
        heroHolder.remove(sl.rig.root);
        sl.rig.root.scale.set(1, 1, 1);
        sl.rig.root.position.set(0, 0, 0);
        sl.rig.root.rotation.set(0, 0, 0);
        sl.rig.root.visible = true;
        slots.delete(id);
        return;
      }
      if (sl.target === 1 && Math.abs(sl.x - 1) < 0.0005 && Math.abs(sl.v) < 0.002) {
        sl.x = 1;
        sl.v = 0;
      }
      sl.rig.update(t, dt, look);
      applySlot(sl);
    });
  };

  /* ---------------- Post-processing ---------------- */
  let quality: Quality = opts.quality;
  let pixelScale = opts.pixelScale;
  let composer: EffectComposer | null = null;
  let bloom: UnrealBloomPass | null = null;
  let autoScale = 1;
  let paused = false;
  const buildComposer = () => {
    composer?.dispose();
    composer = null;
    bloom = null;
    if (quality === 'high') {
      // MSAA 4× pada target render agar tepi model halus meski memakai bloom
      composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
      composer.addPass(new RenderPass(scene, camera));
      bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.45, 1.7);
      composer.addPass(bloom);
      composer.addPass(new OutputPass());
    }
    renderer.shadowMap.enabled = quality === 'high';
    dust.p.visible = true;
    resize();
  };

  let w = 0;
  let h = 0;
  function resize() {
    const parent = canvas.parentElement!;
    w = parent.clientWidth || 960;
    h = parent.clientHeight || 540;
    const dpr = Math.min(window.devicePixelRatio || 1, quality === 'high' ? 1.75 : 1.25);
    const pr = Math.max(0.5, Math.min(2.4, dpr * pixelScale * autoScale));
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    composer?.setPixelRatio(pr);
    composer?.setSize(w, h);
    camera.aspect = w / h;
    // Lensa sedikit lebih lebar pada layar yang kurang lebar agar hero tetap utuh
    camera.fov = w / h < 1.6 ? 34 : 30;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(canvas.parentElement!);

  /* ---------------- Input ---------------- */
  const look = { x: 0, y: 0 };
  const onMove = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    look.x = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
    look.y = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
  };
  window.addEventListener('pointermove', onMove);
  const ray = new THREE.Raycaster();
  /* Dansa funk Brasil: klik karakter untuk mulai, klik lagi untuk berhenti */
  let dancer: HeroRig | null = null;
  const stopDancing = () => {
    if (dancer?.dancing()) dancer.stopDance();
    dancer = null;
    stopDanceBeat();
  };
  const toggleDance = () => {
    if (!current) return false;
    if (current.dancing()) {
      stopDancing();
      return false;
    }
    startDanceBeat(DANCE_BEATS);
    // ikuti jam audio agar gerakan pas dengan irama; tanpa suara pakai jam sendiri
    const start = performance.now() / 1000 + 0.06;
    const beatClock = () => danceBeatPos() ?? (performance.now() / 1000 - start) * (DANCE_BPM / 60);
    current.dance(DANCE_BPM, DANCE_BEATS, beatClock);
    dancer = current;
    return true;
  };
  const onDown = (e: PointerEvent) => {
    if (!current || !slots.has(current.def.id)) return;
    const r = canvas.getBoundingClientRect();
    const p = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(p, camera);
    if (ray.intersectObject(current.root, true).length) opts.onHeroTap?.(toggleDance());
  };
  canvas.addEventListener('pointerdown', onDown);

  /* ---------------- Loop ---------------- */
  let clock = 0;
  let last = performance.now();
  let raf = 0;
  let ecgAcc = 0;
  let waveAt = 4;
  const tmp = new THREE.Vector3();
  // Penyesuaian otomatis untuk perangkat lambat
  let perfN = 0;
  let perfSum = 0;
  let perfLevel = 0;
  let frames = 0;
  const loop = () => {
    raf = requestAnimationFrame(loop);
    const nowMs = performance.now();
    const raw = nowMs - last;
    const dt = Math.min(0.05, raw / 1000);
    last = nowMs;
    if (document.hidden || paused) return;
    frames++;
    if (perfLevel < 2 && frames > 40 && raw < 400) {
      perfN++;
      perfSum += raw;
      if (perfN >= 75) {
        if (perfSum / perfN > 38) {
          perfLevel++;
          if (perfLevel === 1 && quality === 'high') {
            composer?.dispose();
            composer = null;
            autoScale = 0.85;
          } else autoScale = 0.65;
          resize();
        }
        perfN = 0;
        perfSum = 0;
      }
    }
    clock += dt;
    const t = clock;

    // Kamera parallax
    tmp.set(camBase.x + look.x * 0.35, camBase.y - look.y * 0.12, camBase.z);
    camera.position.lerp(tmp, Math.min(1, dt * 2.5));
    camera.lookAt(target);

    ring1.rotation.z = t * 0.25;
    ring2.rotation.z = -t * 0.12;
    dashTex.offset.x = t * 0.03;
    edge.material.opacity = 0.75 + Math.sin(t * 2.4) * 0.2;
    pool.material.opacity = 0.28 + Math.sin(t * 1.6) * 0.06;
    dna.rotation.y = t * 0.35;
    crossM.material.opacity = 0.75 + Math.sin(t * 1.3) * 0.2;
    floaters.forEach((f, i) => {
      f.rotation.x += dt * (0.2 + i * 0.05);
      f.rotation.y += dt * 0.3;
      f.position.y += Math.sin(t * 0.8 + i) * dt * 0.08;
    });
    const dp = dust.p.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < dp.count; i++) {
      let y = dp.getY(i) + dust.spd[i] * dt;
      if (y > 7) y = 0;
      dp.setY(i, y);
    }
    dp.needsUpdate = true;
    for (let i = 0; i < auraP.seed.length; i++) {
      const s = auraP.seed[i];
      const k = (t * (0.18 + s * 0.2) + s) % 1;
      const a = s * Math.PI * 2 + t * 0.3;
      const r = 0.6 + s * 0.45;
      auraP.pos[i * 3] = Math.cos(a) * r;
      auraP.pos[i * 3 + 1] = 0.25 + k * 2.8;
      auraP.pos[i * 3 + 2] = Math.sin(a) * r;
    }
    (auraP.p.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    auraP.m.opacity = 0.9;

    ecgAcc += dt * 160;
    if (ecgAcc >= 1) {
      drawEcg(Math.floor(ecgAcc));
      ecgAcc %= 1;
    }

    stepSlots(t, dt);
    if (dancer && !dancer.dancing()) dancer = null;
    // Panggung berdenyut mengikuti ketukan saat karakter berdansa
    const db = dancer ? danceBeatPos() : null;
    const pulseK = db != null && db > 0 && db < DANCE_BEATS - 1 ? Math.pow(1 - (db % 1), 3) : 0;
    rimL.intensity = 55 + pulseK * 70;
    under.intensity = 0.9 + pulseK * 1.6;
    if (current?.dancing()) waveAt = Math.max(waveAt, t + 4);
    if (current && !current.dancing() && t > waveAt && slots.get(current.def.id)?.x === 1) {
      current.wave();
      waveAt = t + 9 + Math.random() * 6;
    }
    // Efek cahaya ganti hero
    if (fx > 0) fx = Math.max(0, fx - dt * 2.4);
    const fe = fx * fx;
    flashMat.opacity = 0.7 * fe;
    flash.scale.set(0.55 + (1 - fx) * 0.7, 1, 0.55 + (1 - fx) * 0.7);
    flash.visible = fe > 0.002;
    beamMat.opacity = 0.1 + 0.35 * fe;
    if (burstAge < 1) {
      burstAge += dt;
      const k = Math.min(1, burstAge / 0.6);
      burst.scale.setScalar(1 + k * 1.9);
      burstMat.opacity = 0.9 * (1 - k) * (1 - k);
      burst.visible = k < 1;
    } else burst.visible = false;
    // Warna aura berpindah halus ke warna hero baru
    if (!auraColor.equals(auraTarget)) {
      auraColor.lerp(auraTarget, Math.min(1, dt * 5));
      if (Math.abs(auraColor.r - auraTarget.r) + Math.abs(auraColor.g - auraTarget.g) + Math.abs(auraColor.b - auraTarget.b) < 0.004) auraColor.copy(auraTarget);
      paintAura();
    }

    if (composer) composer.render(dt);
    else renderer.render(scene, camera);
  };

  const paintAura = () => {
    auraMats.forEach((m) => m.color.copy(auraColor));
    auraP.m.color.copy(auraColor);
    rimL.color.copy(auraColor);
    under.color.copy(auraColor);
  };
  setHero(opts.hero, false);
  buildComposer();
  drawEcg(512);
  raf = requestAnimationFrame(loop);

  return {
    setPaused: (b) => {
      if (b) stopDancing();
      paused = b;
      last = performance.now();
    },
    setHero: (id) => {
      stopDancing();
      setHero(id, true);
      waveAt = clock + 1.2;
    },
    greet: () => current?.wave(),
    cheer: () => current?.cheer(),
    setQuality(q) {
      if (q === quality) return;
      quality = q;
      buildComposer();
    },
    setPixelScale(s) {
      pixelScale = s;
      resize();
    },
    setAura(color) {
      auraTarget.set(color);
    },
    dispose() {
      stopDancing();
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
      heroes.forEach((r) => r.dispose());
      composer?.dispose();
      disposables.forEach((d) => d.dispose());
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh && m.geometry) m.geometry.dispose();
      });
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

export const ALL_HERO_IDS = HEROES.map((h) => h.id);
