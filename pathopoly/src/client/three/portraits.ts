/**
 * Merender potret (kepala) dan figur penuh setiap hero satu kali menjadi gambar,
 * dipakai sebagai avatar, pion di papan, dan kartu pilih hero.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createHero } from './hero';
import { HEROES } from '../lib/heroes';

export async function renderPortraits(onProgress?: (done: number, total: number) => void): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = pmrem.fromScene(room, 0.04).texture;
  scene.environment = env;
  scene.environmentIntensity = 0.7;
  scene.add(new THREE.HemisphereLight('#e0f7ff', '#24324a', 1.1));
  const key = new THREE.DirectionalLight('#fff4e8', 2.6);
  key.position.set(1.6, 3, 3.2);
  scene.add(key);
  const rim = new THREE.DirectionalLight('#7ff7e6', 2.2);
  rim.position.set(-2.5, 2.5, -2);
  scene.add(rim);
  const rim2 = new THREE.DirectionalLight('#a78bfa', 1.6);
  rim2.position.set(2.5, 2, -2);
  scene.add(rim2);

  const shots = [
    { suffix: '', w: 256, h: 256, fov: 26, pos: [0.04, 1.58, 3.2], look: [0, 1.52, 0], yaw: 0.3, prop: false },
    { suffix: ':full', w: 300, h: 420, fov: 28, pos: [0.28, 1.18, 4.9], look: [0.28, 1.08, 0], yaw: 0.26, prop: true },
  ] as const;
  const total = HEROES.length * shots.length;
  let done = 0;
  for (const def of HEROES) {
    const rig = createHero(def);
    scene.add(rig.root);
    for (const s of shots) {
      renderer.setSize(s.w, s.h, false);
      const cam = new THREE.PerspectiveCamera(s.fov, s.w / s.h, 0.1, 20);
      cam.position.set(s.pos[0], s.pos[1], s.pos[2]);
      cam.lookAt(s.look[0], s.look[1], s.look[2]);
      rig.update(0.4, 0.016, { x: 0.15, y: -0.1 });
      rig.root.rotation.y = s.yaw;
      rig.setPropVisible(s.prop);
      renderer.render(scene, cam);
      out[def.id + s.suffix] = canvas.toDataURL('image/webp', 0.9);
      if (!out[def.id + s.suffix].startsWith('data:image/webp')) out[def.id + s.suffix] = canvas.toDataURL('image/png');
      onProgress?.(++done, total);
      // beri kesempatan UI memperbarui progres
      await new Promise((r) => setTimeout(r, 0));
    }
    scene.remove(rig.root);
    rig.dispose();
  }
  env.dispose();
  pmrem.dispose();
  room.dispose();
  renderer.dispose();
  renderer.forceContextLoss();
  return out;
}
