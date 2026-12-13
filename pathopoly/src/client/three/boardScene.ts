/**
 * Papan permainan 3D PATHOPOLY (tampilan isometrik bergaya meja permainan).
 * Menampilkan 40 petak dengan model organ 3D, pion karakter 3D yang melompat petak demi
 * petak, dadu fisik yang dilempar, penanda kepemilikan, Modul Pemahaman, Sertifikat
 * Kompetensi, serta efek mendarat/membeli. Adegan ini HANYA visual: seluruh aturan tetap
 * di engine; React mengirim potret keadaan (snapshot) setiap kali state berubah.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { BOARD, BOARD_SIZE, type Square } from '../../engine/board';
import { GROUPS } from '../../engine/data';
import { heroOf } from '../lib/heroes';
import { createHero, type HeroRig } from './hero';
import { Palette, buildSquareModel, type ModelAnim } from './organs';
import { canvasTexture, clamp01, easeInOutSine, easeOutBack, easeOutCubic, ensureFonts, glowTexture, roundRect } from './util';

export type Quality = 'high' | 'low';

export interface BoardPlayer {
  id: string;
  pawn: string;
  color: string;
  pos: number;
  bankrupt: boolean;
  inIsolation: boolean;
}
export interface BoardProp {
  ownerColor: string | null;
  modules: number;
  certificate: boolean;
  mortgaged: boolean;
}
export interface BoardSnapshot {
  players: BoardPlayer[];
  active: string | null;
  props: (BoardProp | null)[];
  highlight: number | null;
}
export interface Region {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface BoardView {
  sync(s: BoardSnapshot): void;
  roll(dice: [number, number], fast: boolean): void;
  showDice(dice: [number, number] | null): void;
  land(square: number, color: string): void;
  stamp(square: number, color: string): void;
  cheer(playerId: string): void;
  celebrate(squares: number[], color: string): void;
  setRegion(r: Region): void;
  setLowPower(b: boolean): void;
  setPixelScale(s: number): void;
  /** 1 = seluruh papan; >1 = perbesar & ikuti pion */
  setZoom(z: number): void;
  getZoom(): number;
  /** Kamera sinematik: mendekat ke pion yang sedang berjalan */
  setCinematic(on: boolean): void;
  /** Titik layar (relatif kanvas) untuk pusat papan */
  centerOnScreen(): { x: number; y: number; scale: number };
  dispose(): void;
}

/* ---------------- Geometri papan ---------------- */
const W = 1; // lebar petak biasa
const D = 1.6; // kedalaman petak = sisi petak sudut
const L = 9 * W + 2 * D; // 12.2
const HALF = L / 2;
const TILE_H = 0.14;
const TOP = TILE_H; // tinggi permukaan petak
const INNER_Y = 0.05;
const FONT = '"Exo 2 Variable", "Exo 2", "Plus Jakarta Sans Variable", system-ui, sans-serif';

type Side = 'bottom' | 'left' | 'top' | 'right' | 'corner';
function cell(i: number): { col: number; row: number; side: Side } {
  if (i === 0) return { col: 11, row: 11, side: 'corner' };
  if (i < 10) return { col: 11 - i, row: 11, side: 'bottom' };
  if (i === 10) return { col: 1, row: 11, side: 'corner' };
  if (i < 20) return { col: 1, row: 11 - (i - 10), side: 'left' };
  if (i === 20) return { col: 1, row: 1, side: 'corner' };
  if (i < 30) return { col: 1 + (i - 20), row: 1, side: 'top' };
  if (i === 30) return { col: 11, row: 1, side: 'corner' };
  return { col: 11, row: 1 + (i - 30), side: 'right' };
}
const kStart = (k: number) => (k === 1 ? 0 : k === 11 ? D + 9 : D + (k - 2));
const kSize = (k: number) => (k === 1 || k === 11 ? D : W);

/** Arah kamera di bidang tanah (menuju penonton) & arah kanan layar */
const TOWARD = new THREE.Vector3(1, 0, 1).normalize();
const SCREEN_R = new THREE.Vector3(1, 0, -1).normalize();

interface TileInfo {
  sq: Square;
  side: Side;
  c: THREE.Vector3; // pusat permukaan atas
  sx: number;
  sz: number;
  /** sumbu tekstur u (garis dasar teks) & v (atas teks) */
  u: THREE.Vector3;
  v: THREE.Vector3;
  /** sisi dalam (pita warna) ada di +u */
  innerAtRight: boolean;
  /** sisi jauh dari kamera ada di +u */
  farAtRight: boolean;
  /** posisi model & area pion (dunia) */
  model: THREE.Vector3;
  pawn: THREE.Vector3;
  band: THREE.Vector3 | null;
}

function tileInfo(sq: Square): TileInfo {
  const { col, row, side } = cell(sq.index);
  const x = -HALF + kStart(col) + kSize(col) / 2;
  const z = -HALF + kStart(row) + kSize(row) / 2;
  const c = new THREE.Vector3(x, TOP, z);
  if (side === 'corner') {
    const u = new THREE.Vector3(1, 0, 0);
    const v = new THREE.Vector3(0, 0, -1);
    return { sq, side, c, sx: D, sz: D, u, v, innerAtRight: false, farAtRight: false, model: c.clone().addScaledVector(TOWARD, -0.32), pawn: c.clone().addScaledVector(TOWARD, 0.36), band: null };
  }
  const horiz = side === 'bottom' || side === 'top';
  const u = horiz ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(1, 0, 0);
  const v = horiz ? new THREE.Vector3(-1, 0, 0) : new THREE.Vector3(0, 0, -1);
  const innerAtRight = side === 'bottom' || side === 'left';
  const farAtRight = horiz; // u = −z menjauh dari kamera; u = +x mendekat
  const farSign = farAtRight ? 1 : -1;
  const bandNear = innerAtRight !== farAtRight;
  const oModel = farSign * (bandNear ? 0.34 : 0.22);
  const oPawn = -farSign * (bandNear ? 0.26 : 0.4);
  const oBand = (innerAtRight ? 1 : -1) * 0.71;
  return {
    sq,
    side,
    c,
    sx: horiz ? W : D,
    sz: horiz ? D : W,
    u,
    v,
    innerAtRight,
    farAtRight,
    model: c.clone().addScaledVector(u, oModel),
    pawn: c.clone().addScaledVector(u, oPawn),
    band: c.clone().addScaledVector(u, oBand),
  };
}
const TILES = BOARD.map(tileInfo);

/* ---------------- Tekstur ---------------- */
const pastel = (hex: string, k = 0.8) => '#' + new THREE.Color(hex).lerp(new THREE.Color('#ffffff'), k).getHexString();
const TYPE_TINT: Record<string, string> = {
  lab: '#dff1ff',
  facility: '#e6e8ff',
  clinical: '#dcf7e8',
  chance: '#dde9ff',
  fee: '#ffe3e3',
};
const TYPE_ACCENT: Record<string, string> = {
  lab: '#0284c7',
  facility: '#4f46e5',
  clinical: '#059669',
  chance: '#2563eb',
  fee: '#dc2626',
};

function wrap(g: CanvasRenderingContext2D, text: string, maxW: number) {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (g.measureText(t).width <= maxW || !cur) cur = t;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function fitText(g: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number, size: number, weight = 800) {
  for (let s = size; s >= 16; s -= 2) {
    g.font = `${weight} ${s}px ${FONT}`;
    const lines = wrap(g, text, maxW);
    if (lines.length <= maxLines && lines.every((l) => g.measureText(l).width <= maxW)) return { lines, size: s };
  }
  g.font = `${weight} 16px ${FONT}`;
  return { lines: wrap(g, text, maxW).slice(0, maxLines), size: 16 };
}

function coinIcon(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  gr.addColorStop(0, '#fff3b0');
  gr.addColorStop(0.6, '#f5b83d');
  gr.addColorStop(1, '#c47f0e');
  g.fillStyle = gr;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#a3650a';
  g.lineWidth = r * 0.16;
  g.beginPath();
  g.arc(x, y, r * 0.66, 0, Math.PI * 2);
  g.stroke();
}

const CW = 400;
const CH = 250;
/** Gambar muka atas satu petak biasa ke dalam sel atlas */
function drawTile(g: CanvasRenderingContext2D, t: TileInfo) {
  const sq = t.sq;
  const group = sq.group ? GROUPS[sq.group] : null;
  const accent = group?.color ?? TYPE_ACCENT[sq.type] ?? '#0f766e';
  const bg = group ? pastel(group.color, 0.82) : TYPE_TINT[sq.type] ?? '#f4f1ea';
  const grd = g.createLinearGradient(0, 0, CW, CH);
  grd.addColorStop(0, bg);
  grd.addColorStop(1, pastel(accent, 0.9));
  g.fillStyle = grd;
  g.fillRect(0, 0, CW, CH);
  // tekstur kertas halus
  g.globalAlpha = 0.05;
  for (let i = 0; i < 140; i++) {
    g.fillStyle = i % 2 ? '#000' : '#fff';
    g.fillRect((i * 97) % CW, (i * 53) % CH, 2, 2);
  }
  g.globalAlpha = 1;
  const px = (o: number) => ((o + D / 2) / D) * CW;
  const farSign = t.farAtRight ? 1 : -1;
  const bandNear = t.innerAtRight !== t.farAtRight;
  // alas lembut di bawah model
  const oModel = farSign * (bandNear ? 0.34 : 0.22);
  const mx = px(oModel);
  const rg = g.createRadialGradient(mx, CH / 2, 10, mx, CH / 2, 96);
  rg.addColorStop(0, 'rgba(255,255,255,0.85)');
  rg.addColorStop(0.7, 'rgba(255,255,255,0.25)');
  rg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, CW, CH);
  g.strokeStyle = accent;
  g.globalAlpha = 0.35;
  g.lineWidth = 3;
  g.setLineDash([8, 7]);
  g.beginPath();
  g.ellipse(mx, CH / 2, 74, 86, 0, 0, Math.PI * 2);
  g.stroke();
  g.setLineDash([]);
  g.globalAlpha = 1;
  // pita warna kelompok (sisi dalam)
  const bx0 = t.innerAtRight ? px(0.62) : 0;
  const bx1 = t.innerAtRight ? CW : px(-0.62);
  const bandG = g.createLinearGradient(bx0, 0, bx1, 0);
  bandG.addColorStop(0, accent);
  bandG.addColorStop(1, '#' + new THREE.Color(accent).multiplyScalar(0.8).getHexString());
  g.fillStyle = bandG;
  g.fillRect(bx0, 0, bx1 - bx0, CH);
  // area teks: separuh dekat kamera
  let t0 = t.farAtRight ? px(-0.78) : px(0.04);
  let t1 = t.farAtRight ? px(-0.04) : px(0.78);
  if (bandNear) {
    if (t.innerAtRight) t1 = Math.min(t1, bx0 - 6);
    else t0 = Math.max(t0, bx1 + 6);
  }
  const tw = t1 - t0 - 10;
  const cx = (t0 + t1) / 2;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const name = sq.type === 'disease' ? sq.short : sq.name;
  const { lines, size } = fitText(g, name, tw, 3, 38);
  const hasPrice = sq.price != null || sq.fee != null;
  const blockH = lines.length * size * 1.02 + (hasPrice ? 52 : 0);
  let y = CH / 2 - blockH / 2 + size * 0.55;
  g.fillStyle = '#0b2034';
  for (const l of lines) {
    g.fillText(l, cx, y);
    y += size * 1.02;
  }
  if (hasPrice) {
    const val = sq.price ?? sq.fee!;
    const txt = sq.fee != null ? `−${val}` : String(val);
    g.font = `900 36px ${FONT}`;
    const w = g.measureText(txt).width;
    const py = y + 20;
    if (sq.fee == null) {
      coinIcon(g, cx - w / 2 - 4, py, 15);
      g.fillStyle = '#7c4a03';
      g.fillText(txt, cx + 14, py);
    } else {
      g.fillStyle = '#b91c1c';
      g.fillText(txt, cx, py);
    }
  }
  // garis tepi
  g.strokeStyle = 'rgba(11,32,52,0.22)';
  g.lineWidth = 4;
  g.strokeRect(2, 2, CW - 4, CH - 4);
}

const CORNER_THEME: Record<string, { bg: [string, string]; fg: string; title: string; sub: string }> = {
  start: { bg: ['#2dd4bf', '#0f766e'], fg: '#ffffff', title: 'MULAI', sub: '+200 koin' },
  isolation: { bg: ['#fde68a', '#f59e0b'], fg: '#451a03', title: 'RUANG ISOLASI', sub: 'Hanya berkunjung' },
  rest: { bg: ['#bbf7d0', '#4ade80'], fg: '#052e16', title: 'ISTIRAHAT JAGA', sub: 'Bebas biaya' },
  goToIsolation: { bg: ['#f87171', '#b91c1c'], fg: '#ffffff', title: 'MASUK ISOLASI', sub: 'Langsung isolasi' },
};

function cornerTexture(sq: Square, sinPhi: number, aniso: number) {
  const th = CORNER_THEME[sq.type];
  const tex = canvasTexture(512, 512, (g) => {
    const grd = g.createLinearGradient(0, 0, 512, 512);
    grd.addColorStop(0, th.bg[0]);
    grd.addColorStop(1, th.bg[1]);
    g.fillStyle = grd;
    g.fillRect(0, 0, 512, 512);
    if (sq.type === 'isolation' || sq.type === 'goToIsolation') {
      g.globalAlpha = 0.16;
      g.fillStyle = '#111827';
      for (let i = -512; i < 1024; i += 56) {
        g.beginPath();
        g.moveTo(i, 0);
        g.lineTo(i + 28, 0);
        g.lineTo(i + 28 + 512, 512);
        g.lineTo(i + 512, 512);
        g.closePath();
        g.fill();
      }
      g.globalAlpha = 1;
    }
    g.save();
    g.translate(256, 256);
    g.rotate(-Math.PI / 4);
    g.scale(1, 1 / sinPhi);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = th.fg;
    g.shadowColor = 'rgba(0,0,0,0.25)';
    g.shadowBlur = 6;
    const { lines, size } = fitText(g, th.title, 330, 2, 64, 900);
    let y = 70 + (lines.length === 1 ? 10 : 0);
    for (const l of lines) {
      g.fillText(l, 0, y);
      y += size * 1.0;
    }
    g.font = `700 30px ${FONT}`;
    g.globalAlpha = 0.9;
    g.fillText(th.sub, 0, y + 6);
    g.restore();
    if (sq.type === 'start') {
      // panah besar arah jalan (ke kiri bawah = petak berikutnya)
      g.save();
      g.translate(256, 256);
      g.fillStyle = 'rgba(255,255,255,0.28)';
      g.beginPath();
      g.moveTo(-200, 0);
      g.lineTo(-90, -80);
      g.lineTo(-90, -34);
      g.lineTo(60, -34);
      g.lineTo(60, 34);
      g.lineTo(-90, 34);
      g.lineTo(-90, 80);
      g.closePath();
      g.fill();
      g.restore();
    }
    g.strokeStyle = 'rgba(0,0,0,0.25)';
    g.lineWidth = 8;
    g.strokeRect(4, 4, 504, 504);
  });
  tex.anisotropy = aniso;
  return tex;
}

function centerTexture(sinPhi: number, aniso: number) {
  const S = 1024;
  const tex = canvasTexture(S, S, (g) => {
    const rg = g.createRadialGradient(S / 2, S / 2, 40, S / 2, S / 2, S * 0.72);
    rg.addColorStop(0, '#13506a');
    rg.addColorStop(0.55, '#0b3047');
    rg.addColorStop(1, '#061a2b');
    g.fillStyle = rg;
    g.fillRect(0, 0, S, S);
    // pola heksagon
    g.strokeStyle = 'rgba(94,234,212,0.09)';
    g.lineWidth = 2;
    const r = 34;
    for (let yy = 0; yy < S + r; yy += r * 1.5) {
      for (let xx = 0; xx < S + r; xx += r * Math.sqrt(3)) {
        const ox = xx + ((Math.round(yy / (r * 1.5)) % 2) * r * Math.sqrt(3)) / 2;
        g.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (Math.PI / 3) * k + Math.PI / 6;
          const X = ox + Math.cos(a) * r * 0.92;
          const Y = yy + Math.sin(a) * r * 0.92;
          if (k) g.lineTo(X, Y);
          else g.moveTo(X, Y);
        }
        g.closePath();
        g.stroke();
      }
    }
    g.save();
    g.translate(S / 2, S / 2);
    g.rotate(-Math.PI / 4);
    g.scale(1, 1 / sinPhi);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    // cincin baki dadu
    g.strokeStyle = 'rgba(94,234,212,0.35)';
    g.lineWidth = 6;
    g.setLineDash([22, 14]);
    g.beginPath();
    g.ellipse(0, 10, 250, 175, 0, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);
    // logo tanda air
    g.font = `900 italic 150px ${FONT}`;
    g.fillStyle = 'rgba(255,255,255,0.1)';
    g.fillText('PATHOPOLY', 0, 10);
    // EKG
    g.strokeStyle = 'rgba(45,212,191,0.55)';
    g.lineWidth = 5;
    g.shadowColor = '#2dd4bf';
    g.shadowBlur = 14;
    g.beginPath();
    const y0 = 245;
    g.moveTo(-420, y0);
    g.lineTo(-90, y0);
    g.lineTo(-60, y0 - 70);
    g.lineTo(-25, y0 + 80);
    g.lineTo(5, y0 - 30);
    g.lineTo(30, y0);
    g.lineTo(420, y0);
    g.stroke();
    g.shadowBlur = 0;
    g.font = `700 34px ${FONT}`;
    g.fillStyle = 'rgba(153,246,228,0.55)';
    g.fillText('LEARN PATHOPHYSIOLOGY THROUGH PLAY', 0, -255);
    g.restore();
  });
  tex.anisotropy = aniso;
  return tex;
}

function frameTexture() {
  return canvasTexture(256, 256, (g) => {
    g.clearRect(0, 0, 256, 256);
    g.strokeStyle = '#ffffff';
    g.shadowColor = '#ffffff';
    g.shadowBlur = 18;
    g.lineWidth = 16;
    roundRect(g, 18, 18, 220, 220, 26);
    g.stroke();
  });
}

function mortgageTexture() {
  return canvasTexture(256, 256, (g) => {
    g.fillStyle = 'rgba(15,23,42,0.55)';
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(255,255,255,0.18)';
    g.lineWidth = 14;
    for (let i = -256; i < 512; i += 40) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i + 256, 256);
      g.stroke();
    }
    g.fillStyle = '#0f172a';
    roundRect(g, 38, 96, 180, 64, 14);
    g.fill();
    g.fillStyle = '#fbbf24';
    g.font = `900 46px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('GADAI', 128, 130);
  });
}

function pipTexture(n: number) {
  return canvasTexture(128, 128, (g) => {
    const grd = g.createRadialGradient(50, 40, 10, 64, 64, 96);
    grd.addColorStop(0, '#ffffff');
    grd.addColorStop(1, '#e7eef5');
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    const P: Record<number, [number, number][]> = {
      1: [[64, 64]],
      2: [[36, 36], [92, 92]],
      3: [[34, 34], [64, 64], [94, 94]],
      4: [[36, 36], [92, 36], [36, 92], [92, 92]],
      5: [[34, 34], [94, 34], [64, 64], [34, 94], [94, 94]],
      6: [[36, 30], [92, 30], [36, 64], [92, 64], [36, 98], [92, 98]],
    };
    for (const [x, y] of P[n]) {
      const r = n === 1 ? 17 : 11.5;
      const pg = g.createRadialGradient(x - 2, y - 3, 1, x, y, r);
      pg.addColorStop(0, n === 1 ? '#ff6b7a' : '#2a4a6b');
      pg.addColorStop(1, n === 1 ? '#c81e3a' : '#0b2034');
      g.fillStyle = pg;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
  });
}

/* ---------------- Adegan ---------------- */
interface Tween {
  t0: number;
  dur: number;
  update(p: number): void;
  done?(): void;
}

interface Pawn {
  id: string;
  rig: HeroRig;
  holder: THREE.Group;
  color: string;
  square: number;
  queue: { to: THREE.Vector3; square: number; dur: number; height: number; real: boolean }[];
  /** p = kemajuan lompatan 0..1 (dihitung per frame, bukan dari jam dinding) */
  hop: { from: THREE.Vector3; to: THREE.Vector3; p: number; dur: number; height: number; real: boolean } | null;
  /** waktu mendarat terakhir, untuk efek pegas saat menapak */
  landT: number;
  yaw: number;
  targetYaw: number;
  shadow: THREE.Mesh;
}

export async function createBoardScene(
  canvas: HTMLCanvasElement,
  opts: { quality: Quality; pixelScale: number; reducedMotion?: boolean; cinematic?: boolean; onTileClick: (i: number) => void; onZoom?: (z: number) => void },
): Promise<BoardView> {
  await ensureFonts([`800 40px "Exo 2 Variable"`, `900 40px "Exo 2 Variable"`, `italic 900 40px "Exo 2 Variable"`]);
  const quality = opts.quality;
  const lite = quality === 'low';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = !lite;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#05121f');
  scene.fog = new THREE.Fog('#05121f', 26, 60);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const envTex = pmrem.fromScene(room, 0.04).texture;
  room.dispose();
  scene.environment = envTex;
  scene.environmentIntensity = 0.35;

  const disposables: { dispose(): void }[] = [envTex, pmrem];
  const T = <X extends { dispose(): void }>(x: X) => (disposables.push(x), x);
  const P = new Palette(lite);
  disposables.push(P);

  const camera = new THREE.PerspectiveCamera(24, 16 / 9, 0.5, 120);
  let phi = (50 * Math.PI) / 180;

  /* ---------- Lingkungan ---------- */
  const floorTex = T(
    canvasTexture(1024, 1024, (g) => {
      const rg = g.createRadialGradient(512, 512, 30, 512, 512, 512);
      rg.addColorStop(0, '#0f3a4c');
      rg.addColorStop(0.5, '#082236');
      rg.addColorStop(1, '#05121f');
      g.fillStyle = rg;
      g.fillRect(0, 0, 1024, 1024);
      g.strokeStyle = 'rgba(94,234,212,0.12)';
      g.lineWidth = 1.5;
      for (let i = 0; i <= 32; i++) {
        g.beginPath();
        g.moveTo(i * 32, 0);
        g.lineTo(i * 32, 1024);
        g.stroke();
        g.beginPath();
        g.moveTo(0, i * 32);
        g.lineTo(1024, i * 32);
        g.stroke();
      }
      g.globalCompositeOperation = 'destination-in';
      const m = g.createRadialGradient(512, 512, 80, 512, 512, 512);
      m.addColorStop(0, 'rgba(0,0,0,1)');
      m.addColorStop(1, 'rgba(0,0,0,0.15)');
      g.fillStyle = m;
      g.fillRect(0, 0, 1024, 1024);
    }),
  );
  const floor = new THREE.Mesh(T(new THREE.PlaneGeometry(70, 70)), T(new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.9, metalness: 0.1 })));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.62;
  floor.receiveShadow = true;
  scene.add(floor);

  // Alas papan (meja hologram)
  const slabMat = T(new THREE.MeshStandardMaterial({ color: '#0c2236', metalness: 0.6, roughness: 0.35 }));
  const slab = new THREE.Mesh(T(new RoundedBoxGeometry(L + 0.7, 0.5, L + 0.7, 3, 0.18)), slabMat);
  slab.position.y = -0.25;
  slab.receiveShadow = true;
  slab.castShadow = true;
  scene.add(slab);
  const rimMat = T(new THREE.MeshStandardMaterial({ color: '#2dd4bf', emissive: '#2dd4bf', emissiveIntensity: lite ? 1.2 : 2.2 }));
  const rimGeo: THREE.BufferGeometry[] = [];
  for (const [x, z, sx, sz] of [
    [0, HALF + 0.36, L + 0.74, 0.04],
    [0, -HALF - 0.36, L + 0.74, 0.04],
    [HALF + 0.36, 0, 0.04, L + 0.74],
    [-HALF - 0.36, 0, 0.04, L + 0.74],
  ] as const) {
    const b = new THREE.BoxGeometry(sx, 0.035, sz);
    b.translate(x, -0.16, z);
    rimGeo.push(b);
  }
  const rim = new THREE.Mesh(T(mergeGeometries(rimGeo)!), rimMat);
  rimGeo.forEach((g) => g.dispose());
  scene.add(rim);
  const glowTex = T(glowTexture(128));
  const under = new THREE.Mesh(T(new THREE.PlaneGeometry(L * 2.1, L * 2.1)), T(new THREE.MeshBasicMaterial({ map: glowTex, color: '#14b8a6', transparent: true, opacity: 0.38, blending: THREE.AdditiveBlending, depthWrite: false })));
  under.rotation.x = -Math.PI / 2;
  under.position.y = -0.6;
  scene.add(under);

  // Bidang tengah
  const sinPhiTex = Math.sin((50 * Math.PI) / 180);
  const centerMat = T(new THREE.MeshStandardMaterial({ map: T(centerTexture(sinPhiTex, aniso)), roughness: 0.42, metalness: 0.25, emissive: '#ffffff', emissiveMap: null, emissiveIntensity: 0 }));
  const centerPlane = new THREE.Mesh(T(new THREE.PlaneGeometry(9 * W, 9 * W)), centerMat);
  centerPlane.rotation.x = -Math.PI / 2;
  centerPlane.position.y = INNER_Y;
  centerPlane.receiveShadow = true;
  scene.add(centerPlane);

  /* ---------- Petak ---------- */
  const tileGeos: THREE.BufferGeometry[] = [];
  const bandGeos: THREE.BufferGeometry[] = [];
  const bodyColor = new THREE.Color('#e9e3d6');
  for (const t of TILES) {
    const b = new RoundedBoxGeometry(t.sx - 0.06, TILE_H, t.sz - 0.06, 2, 0.035);
    b.deleteAttribute('uv');
    b.translate(t.c.x, TILE_H / 2, t.c.z);
    const col = new Float32Array(b.attributes.position.count * 3);
    const cc = t.side === 'corner' ? new THREE.Color(CORNER_THEME[t.sq.type].bg[1]) : bodyColor;
    for (let i = 0; i < col.length; i += 3) {
      col[i] = cc.r;
      col[i + 1] = cc.g;
      col[i + 2] = cc.b;
    }
    b.setAttribute('color', new THREE.BufferAttribute(col, 3));
    tileGeos.push(b);
    if (t.band) {
      const accent = new THREE.Color(t.sq.group ? GROUPS[t.sq.group].color : TYPE_ACCENT[t.sq.type] ?? '#0f766e');
      const horiz = t.side === 'bottom' || t.side === 'top';
      const bb = new RoundedBoxGeometry(horiz ? W - 0.1 : 0.2, 0.06, horiz ? 0.2 : W - 0.1, 2, 0.02);
      bb.deleteAttribute('uv');
      bb.translate(t.band.x, TOP + 0.025, t.band.z);
      const bc = new Float32Array(bb.attributes.position.count * 3);
      for (let i = 0; i < bc.length; i += 3) {
        bc[i] = accent.r;
        bc[i + 1] = accent.g;
        bc[i + 2] = accent.b;
      }
      bb.setAttribute('color', new THREE.BufferAttribute(bc, 3));
      bandGeos.push(bb);
    }
  }
  const tilesMesh = new THREE.Mesh(T(mergeGeometries(tileGeos)!), T(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.0 })));
  tileGeos.forEach((g) => g.dispose());
  tilesMesh.receiveShadow = true;
  tilesMesh.castShadow = true;
  scene.add(tilesMesh);
  const bandMesh = new THREE.Mesh(T(mergeGeometries(bandGeos)!), T(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.35, clearcoat: lite ? 0 : 0.8 })));
  bandGeos.forEach((g) => g.dispose());
  bandMesh.castShadow = true;
  bandMesh.receiveShadow = true;
  scene.add(bandMesh);

  // Atlas muka petak biasa (36 petak) — satu tekstur, satu draw call
  const regular = TILES.filter((t) => t.side !== 'corner');
  const COLS = 5;
  const atlasCanvasW = COLS * CW;
  const ROWS = Math.ceil(regular.length / COLS);
  const atlasTex = T(
    canvasTexture(atlasCanvasW, ROWS * CH, (g) => {
      regular.forEach((t, k) => {
        g.save();
        g.translate((k % COLS) * CW, Math.floor(k / COLS) * CH);
        g.beginPath();
        g.rect(0, 0, CW, CH);
        g.clip();
        drawTile(g, t);
        g.restore();
      });
    }),
  );
  atlasTex.anisotropy = aniso;
  const faceGeos: THREE.BufferGeometry[] = [];
  const basis = new THREE.Matrix4();
  regular.forEach((t, k) => {
    const pg = new THREE.PlaneGeometry(D - 0.07, W - 0.07);
    // UV ke sel atlas
    const uv = pg.attributes.uv as THREE.BufferAttribute;
    const c0 = (k % COLS) / COLS;
    const r0 = Math.floor(k / COLS) / ROWS;
    for (let i = 0; i < uv.count; i++) {
      const uu = uv.getX(i);
      const vv = uv.getY(i);
      uv.setXY(i, c0 + (0.004 + uu * 0.992) / COLS, 1 - (r0 + (0.004 + (1 - vv) * 0.992) / ROWS));
    }
    basis.makeBasis(t.u, t.v, new THREE.Vector3(0, 1, 0));
    pg.applyMatrix4(basis);
    pg.translate(t.c.x, TOP + 0.002, t.c.z);
    faceGeos.push(pg);
  });
  const faces = new THREE.Mesh(T(mergeGeometries(faceGeos)!), T(new THREE.MeshStandardMaterial({ map: atlasTex, roughness: 0.72, color: '#e8e8e8' })));
  faceGeos.forEach((g) => g.dispose());
  faces.receiveShadow = true;
  scene.add(faces);
  // Sudut
  for (const t of TILES.filter((x) => x.side === 'corner')) {
    const m = new THREE.Mesh(T(new THREE.PlaneGeometry(D - 0.07, D - 0.07)), T(new THREE.MeshStandardMaterial({ map: T(cornerTexture(t.sq, sinPhiTex, aniso)), roughness: 0.55 })));
    m.rotation.x = -Math.PI / 2;
    m.position.set(t.c.x, TOP + 0.002, t.c.z);
    m.receiveShadow = true;
    scene.add(m);
  }

  /* ---------- Model petak ---------- */
  const modelAnims: ModelAnim[] = [];
  const pickables: THREE.Object3D[] = [];
  const models: (THREE.Group | null)[] = [];
  for (const t of TILES) {
    const m = buildSquareModel(t.sq, P);
    if (!m) {
      models.push(null);
      continue;
    }
    const holder = new THREE.Group();
    holder.position.copy(t.model);
    holder.rotation.y = Math.PI / 4;
    const s = t.side === 'corner' ? 0.95 : 0.92;
    holder.scale.setScalar(s);
    holder.add(m.group);
    holder.userData.square = t.sq.index;
    scene.add(holder);
    models.push(holder);
    pickables.push(holder);
    modelAnims.push(...m.anims);
  }

  /* ---------- Dadu ---------- */
  const dieGeo = T(new RoundedBoxGeometry(0.72, 0.72, 0.72, 4, 0.13));
  const faceVal = [3, 4, 1, 6, 2, 5]; // +x −x +y −y +z −z
  const pipMats = faceVal.map((n) => T(new THREE.MeshPhysicalMaterial({ map: T(pipTexture(n)), roughness: 0.25, clearcoat: lite ? 0 : 1, clearcoatRoughness: 0.15 })));
  const NORMAL: Record<number, THREE.Vector3> = {
    1: new THREE.Vector3(0, 1, 0),
    6: new THREE.Vector3(0, -1, 0),
    2: new THREE.Vector3(0, 0, 1),
    5: new THREE.Vector3(0, 0, -1),
    3: new THREE.Vector3(1, 0, 0),
    4: new THREE.Vector3(-1, 0, 0),
  };
  const UP = new THREE.Vector3(0, 1, 0);
  const restOf = (k: number) => new THREE.Vector3().addScaledVector(SCREEN_R, k === 0 ? -0.62 : 0.62).addScaledVector(TOWARD, k === 0 ? 0.08 : -0.08).setY(INNER_Y + 0.36);
  const dice = [0, 1].map((k) => {
    const m = new THREE.Mesh(dieGeo, pipMats);
    m.castShadow = true;
    m.receiveShadow = true;
    m.position.copy(restOf(k));
    scene.add(m);
    return m;
  });
  const faceQuat = (v: number, yaw: number) => new THREE.Quaternion().setFromAxisAngle(UP, yaw).multiply(new THREE.Quaternion().setFromUnitVectors(NORMAL[v], UP));
  let diceRoll: { t0: number; dur: number; from: THREE.Vector3[]; axis: THREE.Vector3[]; spin: number[]; final: THREE.Quaternion[] } | null = null;
  const setDiceStatic = (vals: [number, number]) => {
    dice.forEach((d, k) => {
      d.quaternion.copy(faceQuat(vals[k], Math.PI / 4 + (k ? 0.18 : -0.14)));
      d.position.copy(restOf(k));
    });
  };
  setDiceStatic([5, 2]);
  const diceShadowMat = T(new THREE.MeshBasicMaterial({ map: glowTex, color: '#000000', transparent: true, opacity: 0.5, depthWrite: false }));
  const diceShadows = dice.map(() => {
    const s = new THREE.Mesh(T(new THREE.PlaneGeometry(1.2, 1.2)), diceShadowMat);
    s.rotation.x = -Math.PI / 2;
    s.position.y = INNER_Y + 0.005;
    s.visible = lite;
    scene.add(s);
    return s;
  });

  /* ---------- Cahaya ---------- */
  scene.add(new THREE.HemisphereLight('#cdf3ff', '#0a1a2a', 0.7));
  const key = new THREE.DirectionalLight('#fff4e6', 1.55);
  key.position.set(-6, 14, 9);
  key.target.position.set(0, 0, 0);
  key.castShadow = !lite;
  key.shadow.mapSize.set(2048, 2048);
  const sc = key.shadow.camera;
  sc.left = -10;
  sc.right = 10;
  sc.top = 10;
  sc.bottom = -10;
  sc.near = 2;
  sc.far = 40;
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 4;
  scene.add(key, key.target);
  const rimL = new THREE.DirectionalLight('#5eead4', 0.9);
  rimL.position.set(-8, 6, -10);
  scene.add(rimL);
  const fillL = new THREE.DirectionalLight('#a5b4fc', 0.45);
  fillL.position.set(10, 5, -4);
  scene.add(fillL);

  /* ---------- Partikel ---------- */
  const dustN = lite ? 70 : 180;
  const dustPos = new Float32Array(dustN * 3);
  const dustSpd = new Float32Array(dustN);
  for (let i = 0; i < dustN; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 30;
    dustPos[i * 3 + 1] = -0.5 + Math.random() * 7;
    dustPos[i * 3 + 2] = (Math.random() - 0.5) * 30;
    dustSpd[i] = 0.08 + Math.random() * 0.2;
  }
  const dustGeo = T(new THREE.BufferGeometry());
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, T(new THREE.PointsMaterial({ size: 0.09, map: glowTex, color: '#a5f3fc', transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })));
  scene.add(dust);

  /* ---------- Penanda kepemilikan ---------- */
  const frameTex = T(frameTexture());
  const mortTex = T(mortgageTexture());
  const tileOverlayGeo = (t: TileInfo, pad = 0.02) => {
    const g = new THREE.PlaneGeometry(t.sx - pad, t.sz - pad);
    g.rotateX(-Math.PI / 2);
    return g;
  };
  const ownGroups: (THREE.Group | null)[] = TILES.map(() => null);
  const ownKey: string[] = TILES.map(() => '');
  const discGeo = T(new THREE.CylinderGeometry(0.31, 0.34, 0.05, 40));
  const ringGeo = T(new THREE.TorusGeometry(0.335, 0.02, 8, 48));
  const bookGeo = T(new RoundedBoxGeometry(0.17, 0.1, 0.13, 2, 0.02));
  const pageGeo = T(new THREE.BoxGeometry(0.15, 0.07, 0.135));
  const pageMat = P.get('#f8fafc', { rough: 0.7, coat: 0 });
  const medalGeo = T(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 32));
  const goldMat = P.get('#f8c64a', { metal: 0.85, rough: 0.22, emissive: '#b7791f', ei: 0.35 });
  const ribbonMat = P.get('#dc2626', { rough: 0.5 });
  const starShape = new THREE.Shape();
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 + Math.PI / 2;
    const r = k % 2 ? 0.035 : 0.08;
    const X = Math.cos(a) * r;
    const Y = Math.sin(a) * r;
    if (k) starShape.lineTo(X, Y);
    else starShape.moveTo(X, Y);
  }
  starShape.closePath();
  const starGeo = T(new THREE.ExtrudeGeometry(starShape, { depth: 0.02, bevelEnabled: false }));
  const ownerMats = new Map<string, { flat: THREE.MeshStandardMaterial; glowM: THREE.MeshBasicMaterial; cover: THREE.Material }>();
  const ownerMat = (color: string) => {
    let m = ownerMats.get(color);
    if (!m) {
      m = {
        flat: T(new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.2, emissive: color, emissiveIntensity: 0.25 })),
        glowM: T(new THREE.MeshBasicMaterial({ map: frameTex, color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })),
        cover: P.get(color, { rough: 0.35 }),
      };
      ownerMats.set(color, m);
    }
    return m;
  };
  const mortMat = T(new THREE.MeshBasicMaterial({ map: mortTex, transparent: true, depthWrite: false }));

  function buildOwnership(i: number, p: BoardProp | null) {
    const key = p?.ownerColor ? `${p.ownerColor}|${p.modules}|${p.certificate}|${p.mortgaged}` : '';
    if (key === ownKey[i]) return false;
    const had = ownKey[i] !== '';
    ownKey[i] = key;
    const old = ownGroups[i];
    if (old) {
      scene.remove(old);
      old.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh && m.userData.ownGeo) m.geometry.dispose();
      });
      ownGroups[i] = null;
    }
    if (!p?.ownerColor) return had;
    const t = TILES[i];
    const g = new THREE.Group();
    const om = ownerMat(p.ownerColor);
    const fg = tileOverlayGeo(t, 0.0);
    const frame = new THREE.Mesh(fg, om.glowM);
    frame.userData.ownGeo = true;
    frame.position.set(t.c.x, TOP + 0.01, t.c.z);
    frame.renderOrder = 2;
    g.add(frame);
    const disc = new THREE.Mesh(discGeo, om.flat);
    disc.position.set(t.model.x, TOP + 0.025, t.model.z);
    disc.receiveShadow = true;
    g.add(disc);
    const ring = new THREE.Mesh(ringGeo, om.glowM.clone());
    (ring.material as THREE.MeshBasicMaterial).map = null;
    ring.userData.ownMat = true;
    ring.rotation.x = Math.PI / 2;
    ring.position.set(t.model.x, TOP + 0.05, t.model.z);
    g.add(ring);
    if (t.band && (p.modules > 0 || p.certificate)) {
      const along = t.v; // sepanjang lebar petak
      if (p.certificate) {
        const medal = new THREE.Group();
        medal.position.set(t.band.x, TOP + 0.22, t.band.z);
        medal.rotation.y = Math.PI / 4;
        const disc2 = new THREE.Mesh(medalGeo, goldMat);
        disc2.rotation.x = Math.PI / 2;
        disc2.castShadow = true;
        medal.add(disc2);
        const star = new THREE.Mesh(starGeo, ribbonMat);
        star.position.z = 0.02;
        medal.add(star);
        for (const s of [-1, 1]) {
          const rb = new THREE.Mesh(T(new THREE.BoxGeometry(0.05, 0.16, 0.01)), ribbonMat);
          rb.position.set(s * 0.04, -0.16, -0.01);
          rb.rotation.z = s * 0.25;
          medal.add(rb);
        }
        medal.userData.spin = true;
        g.add(medal);
      } else {
        for (let k = 0; k < p.modules; k++) {
          const off = (k - (p.modules - 1) / 2) * 0.2;
          const book = new THREE.Group();
          book.position.set(t.band.x, TOP + 0.11, t.band.z).addScaledVector(along, off);
          book.lookAt(book.position.clone().add(t.u));
          const b = new THREE.Mesh(bookGeo, om.cover);
          b.castShadow = true;
          book.add(b);
          const pg = new THREE.Mesh(pageGeo, pageMat);
          pg.position.x = 0.012;
          book.add(pg);
          g.add(book);
        }
      }
    }
    if (p.mortgaged) {
      const mo = new THREE.Mesh(tileOverlayGeo(t, 0.06), mortMat);
      mo.userData.ownGeo = true;
      mo.position.set(t.c.x, TOP + 0.015, t.c.z);
      mo.renderOrder = 3;
      g.add(mo);
    }
    scene.add(g);
    ownGroups[i] = g;
    return !had;
  }

  /* ---------- Sorotan petak ---------- */
  const hiMat = T(new THREE.MeshBasicMaterial({ map: frameTex, color: '#fbbf24', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  const hiMesh = new THREE.Mesh(T(new THREE.PlaneGeometry(1, 1)), hiMat);
  hiMesh.rotation.x = -Math.PI / 2;
  hiMesh.renderOrder = 4;
  hiMesh.visible = false;
  scene.add(hiMesh);
  const hoverMat = T(new THREE.MeshBasicMaterial({ map: frameTex, color: '#67e8f9', transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
  const hoverMesh = new THREE.Mesh(T(new THREE.PlaneGeometry(1, 1)), hoverMat);
  hoverMesh.rotation.x = -Math.PI / 2;
  hoverMesh.renderOrder = 4;
  hoverMesh.visible = false;
  scene.add(hoverMesh);
  const placeOverlay = (m: THREE.Mesh, i: number) => {
    const t = TILES[i];
    m.position.set(t.c.x, TOP + 0.02, t.c.z);
    m.scale.set(t.sx, t.sz, 1);
    m.visible = true;
  };
  let highlight: number | null = null;
  let hover: number | null = null;

  /* ---------- Efek ---------- */
  const tweens: Tween[] = [];
  let clock = 0;
  const addTween = (dur: number, update: (p: number) => void, done?: () => void) => tweens.push({ t0: clock, dur, update, done });
  const ringFxGeo = T(new THREE.RingGeometry(0.42, 0.5, 48));
  const beamTex = T(
    canvasTexture(8, 256, (g) => {
      const l = g.createLinearGradient(0, 0, 0, 256);
      l.addColorStop(0, 'rgba(255,255,255,0)');
      l.addColorStop(1, 'rgba(255,255,255,1)');
      g.fillStyle = l;
      g.fillRect(0, 0, 8, 256);
    }),
  );
  const beamGeo = T(new THREE.CylinderGeometry(0.5, 0.55, 4, 24, 1, true));
  beamGeo.translate(0, 2, 0);
  const sparkGeo = T(new THREE.BufferGeometry());

  function ringBurst(i: number, color: string, count = 2, scale = 1) {
    const t = TILES[i];
    for (let k = 0; k < count; k++) {
      const m = new THREE.Mesh(ringFxGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(t.c.x, TOP + 0.03, t.c.z);
      m.renderOrder = 5;
      m.visible = false;
      scene.add(m);
      const delay = k * 0.15;
      addTween(
        0.9 + delay,
        (p) => {
          const q = clamp01((p * (0.9 + delay) - delay) / 0.9);
          m.visible = q > 0;
          const s = (0.3 + easeOutCubic(q) * 1.9) * scale;
          m.scale.set(s, s, s);
          (m.material as THREE.MeshBasicMaterial).opacity = 0.95 * (1 - q);
        },
        () => {
          scene.remove(m);
          (m.material as THREE.Material).dispose();
        },
      );
    }
  }

  function beam(i: number, color: string, dur = 1.3, height = 1) {
    const t = TILES[i];
    const mat = new THREE.MeshBasicMaterial({ map: beamTex, color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const m = new THREE.Mesh(beamGeo, mat);
    m.position.set(t.model.x, TOP, t.model.z);
    m.scale.set(t.side === 'corner' ? 1.2 : 0.9, height, t.side === 'corner' ? 1.2 : 0.9);
    scene.add(m);
    addTween(
      dur,
      (p) => {
        mat.opacity = Math.sin(Math.min(1, p) * Math.PI) * 0.75;
        m.scale.y = height * (0.4 + easeOutCubic(p) * 0.8);
      },
      () => {
        scene.remove(m);
        mat.dispose();
      },
    );
    sparkle(t.model, color, 26);
  }

  function sparkle(at: THREE.Vector3, color: string, n: number) {
    const pos = new Float32Array(n * 3);
    const vel: THREE.Vector3[] = [];
    for (let k = 0; k < n; k++) {
      pos[k * 3] = at.x;
      pos[k * 3 + 1] = TOP + 0.2;
      pos[k * 3 + 2] = at.z;
      const a = Math.random() * Math.PI * 2;
      vel.push(new THREE.Vector3(Math.cos(a) * (0.4 + Math.random()), 1.6 + Math.random() * 2.2, Math.sin(a) * (0.4 + Math.random())));
    }
    const geo = sparkGeo.clone();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ size: 0.16, map: glowTex, color, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending });
    const pts = new THREE.Points(geo, mat);
    scene.add(pts);
    let last = 0;
    addTween(
      1.2,
      (p) => {
        const dt = (p - last) * 1.2;
        last = p;
        for (let k = 0; k < n; k++) {
          vel[k].y -= 4.5 * dt;
          pos[k * 3] += vel[k].x * dt;
          pos[k * 3 + 1] = Math.max(TOP + 0.05, pos[k * 3 + 1] + vel[k].y * dt);
          pos[k * 3 + 2] += vel[k].z * dt;
        }
        geo.attributes.position.needsUpdate = true;
        mat.opacity = 1 - p;
      },
      () => {
        scene.remove(pts);
        geo.dispose();
        mat.dispose();
      },
    );
  }

  /* ---------- Pion ---------- */
  const pawns = new Map<string, Pawn>();
  const blobMat = T(new THREE.MeshBasicMaterial({ map: glowTex, color: '#000000', transparent: true, opacity: 0.55, depthWrite: false }));
  const blobGeo = T(new THREE.PlaneGeometry(0.75, 0.75));
  const activeRingMat = T(new THREE.MeshBasicMaterial({ map: frameTex, color: '#ffffff', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  const activeRing = new THREE.Mesh(T(new THREE.RingGeometry(0.3, 0.4, 40)), T(new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })));
  void activeRingMat;
  activeRing.rotation.x = -Math.PI / 2;
  activeRing.renderOrder = 6;
  scene.add(activeRing);
  const arrowMat = T(new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.8, roughness: 0.3 }));
  const arrow = new THREE.Mesh(T(new THREE.ConeGeometry(0.11, 0.2, 4)), arrowMat);
  arrow.rotation.x = Math.PI;
  scene.add(arrow);
  let activeId: string | null = null;
  const PAWN_SCALE = 0.36;
  /** durasi & tinggi satu lompatan per petak */
  const HOP_DUR = 0.24;
  const HOP_HEIGHT = 0.46;

  function slotFor(i: number, k: number, n: number, inside: boolean) {
    const t = TILES[i];
    if (t.side === 'corner') {
      if (t.sq.type === 'isolation' && inside) {
        const base = t.model.clone();
        const off = (k - (n - 1) / 2) * 0.26;
        return base.addScaledVector(SCREEN_R, off).addScaledVector(TOWARD, ((k % 2) - 0.5) * 0.12).setY(TOP);
      }
      const base = t.pawn.clone();
      const off = (k - (n - 1) / 2) * 0.32;
      return base.addScaledVector(SCREEN_R, off).addScaledVector(TOWARD, n > 3 ? ((k % 2) - 0.5) * 0.22 : 0).setY(TOP);
    }
    const base = t.pawn.clone();
    if (n === 1) return base;
    const cols = Math.min(n, 3);
    const row = Math.floor(k / 3);
    const colI = k % 3;
    const inRow = Math.min(cols, n - row * 3);
    const off = (colI - (inRow - 1) / 2) * (inRow === 2 ? 0.36 : 0.3);
    const depth = n > 3 ? (row === 0 ? -0.14 : 0.14) * (t.farAtRight ? -1 : 1) : 0;
    return base.addScaledVector(t.v, off).addScaledVector(t.u, depth);
  }

  function ensurePawn(p: BoardPlayer) {
    let pw = pawns.get(p.id);
    if (pw && pw.rig.def.id !== p.pawn) {
      scene.remove(pw.holder);
      scene.remove(pw.shadow);
      pw.rig.dispose();
      pawns.delete(p.id);
      pw = undefined;
    }
    if (!pw) {
      const rig = createHero(heroOf(p.pawn), { lite: true });
      rig.root.scale.setScalar(PAWN_SCALE);
      const holder = new THREE.Group();
      holder.add(rig.root);
      scene.add(holder);
      const shadow = new THREE.Mesh(blobGeo, blobMat);
      shadow.rotation.x = -Math.PI / 2;
      shadow.visible = lite || perfLevel > 0;
      scene.add(shadow);
      pw = { id: p.id, rig, holder, color: p.color, square: -1, queue: [], hop: null, landT: -1, yaw: Math.PI / 4, targetYaw: Math.PI / 4, shadow };
      pawns.set(p.id, pw);
    }
    pw.color = p.color;
    return pw;
  }

  function sync(s: BoardSnapshot) {
    // Kepemilikan
    s.props.forEach((p, i) => {
      if (!BOARD[i]) return;
      const fresh = buildOwnership(i, p);
      if (fresh && p?.ownerColor) {
        const g = ownGroups[i];
        if (g) {
          g.scale.setScalar(0.001);
          addTween(0.5, (q) => g.scale.setScalar(Math.max(0.001, easeOutBack(q))));
          // skala dari pusat petak
          const c = TILES[i].c;
          g.position.set(c.x, 0, c.z);
          g.children.forEach((ch) => ch.position.sub(new THREE.Vector3(c.x, 0, c.z)));
        }
      }
    });
    // Pion
    const alive = new Set<string>();
    const bySquare = new Map<number, BoardPlayer[]>();
    for (const p of s.players) {
      if (p.bankrupt) continue;
      alive.add(p.id);
      const k = p.pos;
      if (!bySquare.has(k)) bySquare.set(k, []);
      bySquare.get(k)!.push(p);
    }
    for (const [id, pw] of pawns) {
      if (!alive.has(id)) {
        scene.remove(pw.holder);
        scene.remove(pw.shadow);
        pw.rig.dispose();
        pawns.delete(id);
      }
    }
    for (const [sqI, list] of bySquare) {
      const inside = list.filter((p) => p.inIsolation);
      const outside = list.filter((p) => !p.inIsolation || BOARD[sqI].type !== 'isolation');
      const place = (arr: BoardPlayer[], isInside: boolean) =>
        arr.forEach((p, k) => {
          const pw = ensurePawn(p);
          const target = slotFor(sqI, k, arr.length, isInside);
          moveTo(pw, sqI, target);
        });
      if (BOARD[sqI].type === 'isolation') {
        place(inside, true);
        place(
          outside.filter((p) => !p.inIsolation),
          false,
        );
      } else place(list, false);
    }
    activeId = s.active;
    highlight = s.highlight;
    if (highlight === null) hiMesh.visible = false;
    else placeOverlay(hiMesh, highlight);
  }

  function moveTo(pw: Pawn, square: number, target: THREE.Vector3) {
    const last = pw.queue.length ? pw.queue[pw.queue.length - 1] : null;
    const lastSquare = last ? last.square : pw.square;
    const lastPos = last ? last.to : pw.hop ? pw.hop.to : pw.holder.position;
    if (pw.square === -1) {
      pw.holder.position.copy(target);
      pw.square = square;
      return;
    }
    if (lastSquare === square) {
      if (lastPos.distanceTo(target) > 0.01) pw.queue.push({ to: target.clone(), square, dur: 0.28, height: 0.12, real: false });
      return;
    }
    const fwd = (((square - lastSquare) % BOARD_SIZE) + BOARD_SIZE) % BOARD_SIZE;
    const back = BOARD_SIZE - fwd;
    // satu petak = satu lompatan (durasi sama dengan jeda langkah di useEventPlayer)
    if (fwd === 1 || back === 1) pw.queue.push({ to: target.clone(), square, dur: opts.reducedMotion ? 0.08 : HOP_DUR, height: HOP_HEIGHT, real: true });
    else if (back <= 3) {
      // mundur beberapa petak (kartu kesempatan)
      for (let k = 1; k <= back; k++) {
        const sq = (lastSquare - k + BOARD_SIZE) % BOARD_SIZE;
        pw.queue.push({ to: k === back ? target.clone() : TILES[sq].pawn.clone(), square: sq, dur: HOP_DUR, height: HOP_HEIGHT * 0.85, real: true });
      }
    } else {
      // teleport/loncatan jauh
      pw.queue.push({ to: target.clone(), square, dur: opts.reducedMotion ? 0.2 : 0.7, height: 2.6, real: true });
    }
  }

  function updatePawns(t: number, dt: number) {
    let activePw: Pawn | null = null;
    for (const pw of pawns.values()) {
      if (!pw.hop && pw.queue.length) {
        const next = pw.queue.shift()!;
        // percepat hanya bila antrean benar-benar tertinggal jauh
        const speed = pw.queue.length > 3 ? 0.6 : 1;
        pw.hop = { from: pw.holder.position.clone(), to: next.to, p: 0, dur: next.dur * speed, height: next.height, real: next.real };
        pw.square = next.square;
        const dir = next.to.clone().sub(pw.holder.position);
        if (dir.lengthSq() > 0.0004) pw.targetYaw = Math.atan2(dir.x, dir.z);
      }
      let sy = 1;
      if (pw.hop) {
        // Kemajuan per frame dibatasi agar setiap lompatan tergambar minimal 4 frame,
        // sehingga tetap terlihat melompat walau HP sedang lambat (fps rendah).
        pw.hop.p = Math.min(1, pw.hop.p + Math.min(dt, pw.hop.dur / 4) / pw.hop.dur);
        const p = pw.hop.p;
        const arc = Math.sin(p * Math.PI);
        pw.holder.position.lerpVectors(pw.hop.from, pw.hop.to, p < 1 ? easeInOutSine(p) : 1);
        pw.holder.position.y = TOP + arc * pw.hop.height;
        // jongkok sebentar saat menolak, meregang di udara
        sy = 1 + arc * 0.1 - Math.max(0, 1 - p / 0.14) * 0.12;
        if (p >= 1) {
          pw.holder.position.copy(pw.hop.to);
          pw.hop = null;
          if (pw.queue.length === 0 || pw.queue[0].real) pw.landT = t;
          if (!pw.queue.length) pw.targetYaw = Math.PI / 4;
        }
      } else {
        pw.holder.position.y = TOP;
      }
      // pegas saat menapak petak
      if (!pw.hop && pw.landT >= 0) {
        const k = (t - pw.landT) / 0.16;
        if (k < 1) sy = 1 - Math.sin(k * Math.PI) * 0.14;
        else pw.landT = -1;
      }
      pw.rig.root.scale.set(PAWN_SCALE / Math.sqrt(sy), PAWN_SCALE * sy, PAWN_SCALE / Math.sqrt(sy));
      // putar menghadap arah
      let dy = pw.targetYaw - pw.yaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      pw.yaw += dy * Math.min(1, dt * 12);
      pw.holder.rotation.y = pw.yaw;
      pw.rig.update(t, dt, { x: 0, y: 0 });
      pw.shadow.position.set(pw.holder.position.x, TOP + 0.012, pw.holder.position.z);
      const h = pw.holder.position.y - TOP;
      pw.shadow.scale.setScalar(Math.max(0.4, 1 - h * 0.35));
      if (pw.id === activeId) activePw = pw;
    }
    if (activePw) {
      const col = new THREE.Color(activePw.color);
      (activeRing.material as THREE.MeshBasicMaterial).color.copy(col);
      arrowMat.color.copy(col);
      arrowMat.emissive.copy(col);
      activeRing.visible = true;
      arrow.visible = true;
      activeRing.position.set(activePw.holder.position.x, TOP + 0.03, activePw.holder.position.z);
      const pulse = 1 + Math.sin(t * 4) * 0.08;
      activeRing.scale.setScalar(pulse);
      arrow.position.set(activePw.holder.position.x, activePw.holder.position.y + 0.98 + Math.sin(t * 3) * 0.06, activePw.holder.position.z);
      arrow.rotation.y = t * 2;
    } else {
      activeRing.visible = false;
      arrow.visible = false;
    }
  }

  /* ---------- Kamera & pemasangan di layar ---------- */
  let cw = 1;
  let ch = 1;
  let region: Region = { x: 0, y: 0, w: 1, h: 1 };
  let pixelScale = opts.pixelScale;
  let composer: EffectComposer | null = null;
  const target = new THREE.Vector3(0, 0.1, 0);
  const samplePts: THREE.Vector3[] = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [-0.5, 0.2, 1.1]) samplePts.push(new THREE.Vector3(sx * (HALF + 0.35), y, sz * (HALF + 0.35)));
  let centerScreen = { x: 0, y: 0, scale: 1 };
  /* Kamera: hasil fit() = tampilan seluruh papan; zoom/ikuti pion dihitung per frame */
  const base = { d: 40, dir: new THREE.Vector3(0, 1, 0), boxOff: new THREE.Vector2(), regOff: new THREE.Vector2() };
  let userZoom = 1;
  let cineZoom = 1;
  let zoomCur = 1;
  let cinematic = opts.cinematic ?? !opts.reducedMotion;
  let rollOverviewUntil = -1;
  let cineHoldUntil = -1;
  let panned = false;
  const focusGoal = new THREE.Vector3(0, 0.1, 0);
  const focusCur = new THREE.Vector3(0, 0.1, 0);
  const camTarget = new THREE.Vector3();
  const MAX_ZOOM = 2.8;
  /* Penyesuaian kinerja otomatis (lihat degrade()) */
  let perfN = 0;
  let perfSum = 0;
  let perfLevel = 0;
  let autoScale = 1;
  let throttle = false;

  function fit() {
    camera.aspect = cw / ch;
    // sudut elevasi menyesuaikan rasio wilayah agar papan berlian mengisi ruang
    const ar = region.w / Math.max(1, region.h);
    phi = Math.max((38 * Math.PI) / 180, Math.min((56 * Math.PI) / 180, Math.asin(Math.min(1, 1.02 / ar))));
    const dir = new THREE.Vector3(TOWARD.x * Math.cos(phi), Math.sin(phi), TOWARD.z * Math.cos(phi)).normalize();
    camera.clearViewOffset();
    const v = new THREE.Vector3();
    let box = { x0: 0, x1: 0, y0: 0, y1: 0 };
    const measure = (d: number) => {
      camera.position.copy(target).addScaledVector(dir, d);
      camera.lookAt(target);
      camera.updateMatrixWorld();
      camera.updateProjectionMatrix();
      box = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 };
      for (const p of samplePts) {
        v.copy(p).project(camera);
        const X = ((v.x + 1) / 2) * cw;
        const Y = ((1 - v.y) / 2) * ch;
        box.x0 = Math.min(box.x0, X);
        box.x1 = Math.max(box.x1, X);
        box.y0 = Math.min(box.y0, Y);
        box.y1 = Math.max(box.y1, Y);
      }
      return box;
    };
    let lo = 5;
    let hi = 200;
    for (let k = 0; k < 30; k++) {
      const mid = (lo + hi) / 2;
      const m = measure(mid);
      if (m.x1 - m.x0 <= region.w * 0.985 && m.y1 - m.y0 <= region.h * 0.985) hi = mid;
      else lo = mid;
    }
    measure(hi);
    base.d = hi;
    base.dir.copy(dir);
    const cx = region.x + region.w / 2;
    const cy = region.y + region.h / 2;
    // geser proyeksi agar kotak batas papan berada tepat di tengah wilayah
    base.boxOff.set((box.x0 + box.x1) / 2 - cx, (box.y0 + box.y1) / 2 - cy);
    base.regOff.set(cw / 2 - cx, ch / 2 - cy);
    const fog = scene.fog as THREE.Fog;
    fog.near = hi + 4;
    fog.far = hi + 40;
    applyCamera(0, true);
  }

  /** Tingkat zoom sinematik: lebih dekat bila wilayah papan kecil (ponsel) */
  const cineLevel = () => (region.w < 760 ? 1.75 : region.w < 1000 ? 1.55 : 1.4);

  function applyCamera(dt: number, snap = false) {
    const goal = clock < rollOverviewUntil ? 1 : Math.max(userZoom, cinematic ? cineZoom : 1);
    const k1 = snap ? 1 : Math.min(1, dt * 3.2);
    zoomCur += (goal - zoomCur) * k1;
    if (Math.abs(goal - zoomCur) < 0.0005) zoomCur = goal;
    focusCur.lerp(focusGoal, snap ? 1 : Math.min(1, dt * 4.5));
    const kz = THREE.MathUtils.smoothstep(zoomCur, 1, 1.3);
    camTarget.copy(target).lerp(focusCur, kz);
    camera.position.copy(camTarget).addScaledVector(base.dir, base.d / zoomCur);
    camera.lookAt(camTarget);
    const ox = THREE.MathUtils.lerp(base.boxOff.x, base.regOff.x, kz);
    const oy = THREE.MathUtils.lerp(base.boxOff.y, base.regOff.y, kz);
    camera.setViewOffset(cw, ch, ox, oy, cw, ch);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const v = camTarget.clone().project(camera);
    const unit = new THREE.Vector3(1, 0, 0).add(camTarget).project(camera);
    centerScreen = { x: ((v.x + 1) / 2) * cw, y: ((1 - v.y) / 2) * ch, scale: Math.abs(unit.x - v.x) * cw * 0.5 };
  }

  /** Titik fokus: pion yang sedang berjalan, atau pion pemain aktif */
  function updateFocus() {
    let mover: Pawn | null = null;
    for (const pw of pawns.values()) if (!mover && (pw.hop?.real || pw.queue.some((q) => q.real))) mover = pw;
    const act = activeId ? pawns.get(activeId) ?? null : null;
    if (mover) {
      panned = false;
      cineZoom = cineLevel();
      cineHoldUntil = clock + 1.1;
    } else if (clock > cineHoldUntil) cineZoom = 1;
    const who = mover ?? act;
    if (who && !panned) {
      focusGoal.set(who.holder.position.x, TOP + 0.25, who.holder.position.z);
    }
    if (!who && !panned) focusGoal.copy(target);
  }

  function buildComposer() {
    composer?.dispose();
    composer = null;
    if (lite) return;
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.38, 0.45, 1.4));
    composer.addPass(new OutputPass());
  }

  function resize() {
    const parent = canvas.parentElement!;
    cw = parent.clientWidth || 960;
    ch = parent.clientHeight || 540;
    const dpr = Math.min(window.devicePixelRatio || 1, lite ? 1.25 : 1.75);
    const pr = Math.max(0.5, Math.min(2.5, dpr * pixelScale * autoScale));
    renderer.setPixelRatio(pr);
    renderer.setSize(cw, ch, false);
    composer?.setPixelRatio(pr);
    composer?.setSize(cw, ch);
    fit();
  }
  buildComposer();
  const ro = new ResizeObserver(resize);
  ro.observe(canvas.parentElement!);
  resize();

  /* ---------- Input ---------- */
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -TOP);
  const hitPt = new THREE.Vector3();
  function pick(e: PointerEvent): number | null {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(pickables, true);
    for (const h of hits) {
      let o: THREE.Object3D | null = h.object;
      while (o && o.userData.square === undefined) o = o.parent;
      if (o) return o.userData.square as number;
    }
    if (!ray.ray.intersectPlane(plane, hitPt)) return null;
    for (const t of TILES) {
      if (Math.abs(hitPt.x - t.c.x) <= t.sx / 2 && Math.abs(hitPt.z - t.c.z) <= t.sz / 2) return t.sq.index;
    }
    return null;
  }
  let down: { x: number; y: number; t: number } | null = null;
  const touches = new Map<number, { x: number; y: number }>();
  let pinch: { d: number; z: number } | null = null;
  let dragLast: { x: number; y: number } | null = null;
  let gestured = false;
  const dist2 = () => {
    const [a, b] = [...touches.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const setUserZoom = (z: number) => {
    userZoom = Math.max(1, Math.min(MAX_ZOOM, z));
    if (userZoom <= 1.001) {
      userZoom = 1;
      panned = false;
    }
    opts.onZoom?.(userZoom);
  };
  /** skala piksel kanvas → satuan dunia pada bidang papan */
  const worldPerPx = () => {
    const r = canvas.getBoundingClientRect();
    const d = base.d / zoomCur;
    return (2 * d * Math.tan((camera.fov * Math.PI) / 360)) / Math.max(1, r.height);
  };
  const onDown = (e: PointerEvent) => {
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* abaikan */
    }
    if (touches.size === 2) {
      pinch = { d: dist2(), z: userZoom };
      gestured = true;
      down = null;
      return;
    }
    gestured = false;
    down = { x: e.clientX, y: e.clientY, t: performance.now() };
    dragLast = { x: e.clientX, y: e.clientY };
  };
  const onUp = (e: PointerEvent) => {
    touches.delete(e.pointerId);
    if (touches.size < 2) pinch = null;
    if (touches.size === 0) dragLast = null;
    if (!down || gestured) {
      if (touches.size === 0) gestured = false;
      down = null;
      return;
    }
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    const quick = performance.now() - down.t < 600;
    down = null;
    if (moved > 10 || !quick) return;
    const i = pick(e);
    if (i !== null) {
      ringBurst(i, '#67e8f9', 1, 0.8);
      opts.onTileClick(i);
    }
  };
  const onMove = (e: PointerEvent) => {
    if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && touches.size >= 2) {
      setUserZoom((pinch.z * dist2()) / Math.max(1, pinch.d));
      return;
    }
    if (dragLast && touches.size === 1 && zoomCur > 1.05) {
      const dx = e.clientX - dragLast.x;
      const dy = e.clientY - dragLast.y;
      if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) gestured = true;
      if (gestured) {
        const w = worldPerPx();
        const sinP = Math.max(0.3, Math.sin(phi));
        focusGoal.addScaledVector(SCREEN_R, -dx * w).addScaledVector(TOWARD, -dy * w / sinP);
        focusGoal.x = Math.max(-HALF, Math.min(HALF, focusGoal.x));
        focusGoal.z = Math.max(-HALF, Math.min(HALF, focusGoal.z));
        focusCur.copy(focusGoal);
        panned = true;
        if (userZoom < zoomCur) userZoom = zoomCur;
      }
      dragLast = { x: e.clientX, y: e.clientY };
    }
    if (e.pointerType !== 'mouse' || touches.size > 0) return;
    const i = pick(e);
    if (i !== hover) {
      hover = i;
      if (i === null) hoverMesh.visible = false;
      else placeOverlay(hoverMesh, i);
      canvas.style.cursor = i === null ? 'default' : 'pointer';
    }
  };
  const onCancel = (e: PointerEvent) => {
    touches.delete(e.pointerId);
    if (touches.size < 2) pinch = null;
    down = null;
  };
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    setUserZoom(userZoom * Math.exp(-e.deltaY * 0.0018));
  };
  const onLeave = () => {
    hover = null;
    hoverMesh.visible = false;
  };
  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointercancel', onCancel);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerleave', onLeave);

  /* ---------- Loop ---------- */
  let raf = 0;
  let last = performance.now();
  let lowPower = false;
  let frame = 0;
  /* Penyesuaian otomatis: bila perangkat lambat, matikan bloom & bayangan lalu turunkan resolusi */
  function degrade() {
    perfLevel++;
    if (perfLevel === 1) {
      composer?.dispose();
      composer = null;
      if (key.castShadow) {
        key.castShadow = false;
        renderer.shadowMap.enabled = false;
        scene.traverse((o) => {
          const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
          if (m) (Array.isArray(m) ? m : [m]).forEach((x) => (x.needsUpdate = true));
        });
      }
      pawns.forEach((p) => (p.shadow.visible = true));
      diceShadows.forEach((d) => (d.visible = true));
      autoScale = 0.8;
    } else {
      autoScale = 0.62;
      throttle = true;
    }
    resize();
  }
  const loop = () => {
    raf = requestAnimationFrame(loop);
    const now = performance.now();
    const raw = now - last;
    // batas 0,1 dtk: perangkat lambat tetap sinkron dengan waktu nyata permainan
    const dt = Math.min(0.1, raw / 1000);
    last = now;
    if (document.hidden) return;
    if (perfLevel < 2 && frame > 40 && raw < 400) {
      perfN++;
      perfSum += raw;
      if (perfN >= 75) {
        if (perfSum / perfN > 38) degrade();
        perfN = 0;
        perfSum = 0;
      }
    }
    clock += dt;
    frame++;
    const camMoving = Math.abs(zoomCur - (clock < rollOverviewUntil ? 1 : Math.max(userZoom, cinematic ? cineZoom : 1))) > 0.001 || focusCur.distanceToSquared(focusGoal) > 1e-5;
    const busy = tweens.length > 0 || diceRoll !== null || camMoving || touches.size > 0 || [...pawns.values()].some((p) => p.hop || p.queue.length);
    if ((lowPower || throttle) && !busy && frame % (lowPower ? 3 : 2) !== 0) return;
    const t = clock;

    // tween efek
    for (let k = tweens.length - 1; k >= 0; k--) {
      const tw = tweens[k];
      const p = clamp01((t - tw.t0) / tw.dur);
      tw.update(p);
      if (p >= 1) {
        tweens.splice(k, 1);
        tw.done?.();
      }
    }

    // dadu
    if (diceRoll) {
      const p = clamp01((t - diceRoll.t0) / diceRoll.dur);
      dice.forEach((d, k) => {
        const rest = restOf(k);
        const e = easeOutCubic(p);
        d.position.lerpVectors(diceRoll!.from[k], rest, e);
        const A = 2.2 * (1 - p) ** 2;
        d.position.y = rest.y + A * Math.abs(Math.cos(Math.PI * 2.6 * p));
        const remain = diceRoll!.spin[k] * (1 - easeOutCubic(Math.min(1, p * 1.08)));
        d.quaternion.copy(new THREE.Quaternion().setFromAxisAngle(diceRoll!.axis[k], remain).multiply(diceRoll!.final[k]));
      });
      if (p >= 1) {
        dice.forEach((d, k) => {
          d.quaternion.copy(diceRoll!.final[k]);
          d.position.copy(restOf(k));
        });
        diceRoll = null;
      }
    }
    dice.forEach((d, k) => {
      const s = diceShadows[k];
      s.position.x = d.position.x;
      s.position.z = d.position.z;
      const h = d.position.y - (INNER_Y + 0.36);
      s.scale.setScalar(Math.max(0.35, 1 - h * 0.3));
    });

    // animasi model petak
    for (const a of modelAnims) {
      switch (a.kind) {
        case 'beat': {
          const c = (t * 1.1) % 1;
          const b = Math.exp(-((c - 0.1) ** 2) / 0.002) * 0.07 + Math.exp(-((c - 0.3) ** 2) / 0.003) * 0.04;
          a.obj.scale.setScalar(1 + b);
          break;
        }
        case 'spin':
          a.obj.rotation.y = t * 1.3;
          break;
        case 'bob':
          a.obj.position.y = (a.base ?? 0) + Math.sin(t * 2.2 + a.obj.id) * 0.04;
          break;
        case 'flap':
          a.obj.rotation.z = (a.obj.userData.side as number) * (0.4 + Math.sin(t * 46) * 0.45);
          break;
        case 'blink':
          a.mats?.forEach((m, k) => (m.emissiveIntensity = 0.2 + (Math.sin(t * 6 + k * Math.PI) > 0 ? 1.8 : 0)));
          break;
        default:
          break;
      }
    }
    // sertifikat berputar
    ownGroups.forEach((g) => g?.children.forEach((c) => c.userData.spin && (c.rotation.y = Math.PI / 4 + Math.sin(t * 1.5) * 0.5)));

    updatePawns(t, dt);
    updateFocus();
    applyCamera(dt);

    if (hiMesh.visible) hiMat.opacity = 0.65 + Math.sin(t * 9) * 0.3;
    const dp = dust.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < dustN; i++) {
      let y = dp.getY(i) + dustSpd[i] * dt;
      if (y > 7) y = -0.5;
      dp.setY(i, y);
    }
    dp.needsUpdate = true;
    rimMat.emissiveIntensity = (lite ? 1.2 : 2.0) + Math.sin(t * 1.6) * 0.4;

    if (composer) composer.render(dt);
    else renderer.render(scene, camera);
  };
  raf = requestAnimationFrame(loop);

  const view: BoardView = {
    sync,
    roll(vals, fast) {
      const dur = fast ? 0.25 : 1.0;
      const from = [0, 1].map((k) => new THREE.Vector3().addScaledVector(SCREEN_R, -2.6 + k * 0.5).addScaledVector(TOWARD, 2.2 + k * 0.4).setY(2.4));
      const axis = [0, 1].map((k) => new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5).add(SCREEN_R.clone().multiplyScalar(k ? 0.3 : -0.3)).normalize().applyAxisAngle(UP, Math.PI / 2));
      const spin = [0, 1].map(() => Math.PI * 2 * (2 + Math.random()) + Math.random() * Math.PI);
      const final = vals.map((v, k) => faceQuat(v, Math.PI / 4 + (Math.random() - 0.5) * 0.5 + (k ? 0.12 : -0.12)));
      diceRoll = { t0: clock, dur, from, axis, spin, final };
      rollOverviewUntil = clock + dur + 0.25;
      setTimeout(() => ringBurstCenter(), dur * 1000 * 0.2);
    },
    showDice(vals) {
      if (diceRoll) return;
      if (vals) setDiceStatic(vals);
    },
    land(square, color) {
      ringBurst(square, color, 2, TILES[square].side === 'corner' ? 1.4 : 1);
      sparkle(TILES[square].c, color, 14);
    },
    stamp(square, color) {
      beam(square, color);
      ringBurst(square, color, 3, 1.2);
    },
    cheer(id) {
      pawns.get(id)?.rig.cheer();
    },
    celebrate(squares, color) {
      squares.forEach((sq, k) => setTimeout(() => beam(sq, color, 1.6, 1.4), k * 180));
    },
    setRegion(r) {
      region = r;
      fit();
    },
    setLowPower(b) {
      lowPower = b;
    },
    setPixelScale(s) {
      pixelScale = s;
      resize();
    },
    centerOnScreen: () => centerScreen,
    setZoom(z) {
      panned = false;
      setUserZoom(z);
    },
    getZoom: () => userZoom,
    setCinematic(on) {
      cinematic = on;
    },
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('pointercancel', onCancel);
      canvas.removeEventListener('wheel', onWheel);
      pawns.forEach((p) => p.rig.dispose());
      composer?.dispose();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh && m.geometry) m.geometry.dispose();
      });
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };

  function ringBurstCenter() {
    const m = new THREE.Mesh(ringFxGeo, new THREE.MeshBasicMaterial({ color: '#5eead4', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(0, INNER_Y + 0.02, 0);
    scene.add(m);
    addTween(
      0.9,
      (p) => {
        m.scale.setScalar(1 + p * 4);
        (m.material as THREE.MeshBasicMaterial).opacity = 0.7 * (1 - p);
      },
      () => {
        scene.remove(m);
        (m.material as THREE.Material).dispose();
      },
    );
  }

  return view;
}
