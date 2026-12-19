// Pose awal (A) dan akhir (B) tiap gerakan untuk manekin prosedural.
// Arah segmen ditulis dalam kerangka tubuh (root): +X = kiri tubuh, +Y = kepala, +Z = depan dada.
// Rotasi root: -90 = telentang (dada menghadap atas), +90 = telungkup.

export type V3 = [number, number, number]
export interface Pose {
  rootX: number        // derajat
  rootZ?: number       // guling ke samping (side plank)
  spine: number        // tekuk badan ke depan (derajat)
  shrug: number        // 0..1 bahu naik
  uL: V3; fL: V3; uR: V3; fR: V3   // lengan atas & bawah kiri/kanan
  tL: V3; sL: V3; tR: V3; sR: V3   // paha & tulang kering
  ftL: V3; ftR: V3                 // telapak kaki
}

const STAND: Pose = {
  rootX: 0, spine: 0, shrug: 0,
  uL: [0.12, -1, 0], fL: [0.1, -1, 0.06], uR: [-0.12, -1, 0], fR: [-0.1, -1, 0.06],
  tL: [0.06, -1, 0], sL: [0.04, -1, 0], tR: [-0.06, -1, 0], sR: [-0.04, -1, 0],
  ftL: [0.1, -0.05, 1], ftR: [-0.1, -0.05, 1]
}
const mirror = (v: V3): V3 => [-v[0], v[1], v[2]]
/** Lengan simetris: tulis untuk sisi kiri, kanan dicerminkan. */
const arms = (u: V3, f: V3) => ({ uL: u, fL: f, uR: mirror(u), fR: mirror(f) })
const legs = (t: V3, s: V3) => ({ tL: t, sL: s, tR: mirror(t), sR: mirror(s) })
const P = (p: Partial<Pose>): Pose => ({ ...STAND, ...p })

const SUPINE_LEGS = { ...legs([0.12, -0.6, 0.8], [0.1, -0.35, -0.94]), ftL: [0.05, -1, 0.1] as V3, ftR: [-0.05, -1, 0.1] as V3 }
const SEATED_LEGS = { ...legs([0.16, -0.05, 1], [0.08, -1, 0.02]) }

export interface MoveAnim {
  a: Pose
  b: Pose
  dumbbell: 'none' | 'both' | 'right' | 'goblet'
  bench?: 'seat' | 'support'
  floor?: boolean          // pose di lantai (kamera rendah)
  hold?: boolean           // gerakan statis (plank)
  fast?: boolean           // gerakan pemanasan berirama (siklus cepat)
  lobby?: boolean          // pose lobby (tahan lama, kamera dekat)
}

export const ANIMS: Record<string, MoveAnim> = {
  // lobby: berdiri santai → pose double biceps
  lobby: {
    dumbbell: 'none', lobby: true,
    a: P({ ...arms([0.2, -1, 0.02], [0.16, -1, 0.1]) }),
    b: P({ shrug: 0.2, ...arms([1, 0.12, 0.12], [-0.25, 1, 0.2]) })
  },
  'warm-jumping-jack': {
    dumbbell: 'none', fast: true,
    a: P({}),
    b: P({ ...arms([0.75, 0.66, 0.05], [0.35, 1, 0.05]), ...legs([0.3, -1, 0.02], [0.12, -1, 0]), ftL: [0.35, -0.05, 1], ftR: [-0.35, -0.05, 1] })
  },
  'warm-arm-circles': {
    dumbbell: 'none', fast: true,
    a: P({ ...arms([1, -0.25, 0.35], [1, -0.2, 0.35]) }),
    b: P({ ...arms([1, 0.3, -0.3], [1, 0.35, -0.3]) })
  },
  'warm-bw-squat': {
    dumbbell: 'none',
    a: P({ ...arms([0.12, -0.1, 1], [0.1, -0.05, 1]), ...legs([0.18, -1, 0.02], [0.18, -1, 0]), ftL: [0.3, -0.05, 1], ftR: [-0.3, -0.05, 1] }),
    b: P({ spine: 28, ...arms([0.12, 0.15, 1], [0.1, 0.2, 1]), ...legs([0.32, -0.25, 0.9], [0.12, -0.95, -0.32]), ftL: [0.3, -0.05, 1], ftR: [-0.3, -0.05, 1] })
  },
  'warm-hip-hinge': {
    dumbbell: 'none',
    a: P({ ...arms([0.08, -1, 0.14], [0.06, -1, 0.14]) }),
    b: P({ spine: 70, ...arms([0.06, -1, 0.02], [0.05, -1, 0]), ...legs([0.07, -1, 0.22], [0.05, -1, -0.06]) })
  },
  'floor-press': {
    dumbbell: 'both', floor: true,
    a: P({ rootX: -90, ...SUPINE_LEGS, ...arms([0.75, -0.35, -0.05], [0.05, 0, 1]) }),
    b: P({ rootX: -90, ...SUPINE_LEGS, ...arms([0.18, 0.12, 1], [0.08, 0.1, 1]) })
  },
  'chest-fly': {
    dumbbell: 'both', floor: true,
    a: P({ rootX: -90, ...SUPINE_LEGS, ...arms([1, 0, 0.12], [0.85, 0, 0.5]) }),
    b: P({ rootX: -90, ...SUPINE_LEGS, ...arms([0.16, 0, 1], [-0.05, 0, 1]) })
  },
  pullover: {
    dumbbell: 'right', floor: true,
    a: P({ rootX: -90, ...SUPINE_LEGS, ...arms([0.12, 0, 1], [-0.08, 0.1, 1]) }),
    b: P({ rootX: -90, ...SUPINE_LEGS, ...arms([0.14, 1, 0.35], [-0.06, 1, 0.25]) })
  },
  'reverse-crunch': {
    dumbbell: 'none', floor: true,
    a: P({ rootX: -90, ...arms([0.22, -1, -0.15], [0.2, -1, -0.15]), ...legs([0.08, 0, 1], [0.06, -1, 0]), ftL: [0, -1, 0.3], ftR: [0, -1, 0.3] }),
    b: P({ rootX: -110, spine: 20, ...arms([0.22, -1, -0.4], [0.2, -1, -0.4]), ...legs([0.08, 0.65, 0.75], [0.06, -0.25, 0.97]), ftL: [0, -1, 0.3], ftR: [0, -1, 0.3] })
  },
  plank: {
    dumbbell: 'none', floor: true, hold: true,
    a: P({ rootX: 90, ...arms([0.12, 0.02, 1], [0.02, 1, 0.08]), ...legs([0.06, -1, 0], [0.04, -1, 0]), ftL: [0, -0.2, 1], ftR: [0, -0.2, 1] }),
    b: P({ rootX: 90, spine: 3, ...arms([0.12, 0.02, 1], [0.02, 1, 0.08]), ...legs([0.06, -1, 0], [0.04, -1, 0]), ftL: [0, -0.2, 1], ftR: [0, -0.2, 1] })
  },
  'one-arm-row': {
    dumbbell: 'right', bench: 'support',
    a: P({ spine: 72, uL: [0.1, -0.8, 0.55], fL: [0.08, -0.85, 0.5], uR: [-0.08, -1, 0.08], fR: [-0.06, -1, 0.06],
      tL: [0.12, -0.85, 0.45], sL: [0.1, -1, -0.15], tR: [-0.14, -1, -0.12], sR: [-0.12, -1, -0.1] }),
    b: P({ spine: 72, uL: [0.1, -0.8, 0.55], fL: [0.08, -0.85, 0.5], uR: [-0.12, 0.35, -0.93], fR: [-0.04, -1, 0.05],
      tL: [0.12, -0.85, 0.45], sL: [0.1, -1, -0.15], tR: [-0.14, -1, -0.12], sR: [-0.12, -1, -0.1] })
  },
  'shoulder-press': {
    dumbbell: 'both',
    a: P({ ...arms([1, -0.05, 0.15], [0.05, 1, 0.08]) }),
    b: P({ ...arms([0.32, 1, 0.05], [0.12, 1, 0]) })
  },
  'arnold-press': {
    dumbbell: 'both',
    a: P({ ...arms([0.18, -0.65, 0.75], [-0.1, 1, 0.12]) }),
    b: P({ ...arms([0.32, 1, 0.05], [0.12, 1, 0]) })
  },
  'lateral-raise': {
    dumbbell: 'both',
    a: P({ ...arms([0.28, -1, 0.1], [0.32, -1, 0.18]) }),
    b: P({ ...arms([1, -0.05, 0.1], [1, -0.08, 0.28]) })
  },
  'hammer-curl': {
    dumbbell: 'both',
    a: P({ ...arms([0.1, -1, 0.02], [0.1, -1, 0.06]) }),
    b: P({ ...arms([0.1, -1, 0.12], [0.06, 0.65, 0.76]) })
  },
  'overhead-triceps': {
    dumbbell: 'right',
    a: P({ ...arms([0.18, 1, 0.05], [-0.25, -0.75, -0.6]) }),
    b: P({ ...arms([0.18, 1, 0.05], [-0.1, 1, 0.05]) })
  },
  'goblet-squat': {
    dumbbell: 'goblet',
    a: P({ ...arms([0.25, -0.55, 0.65], [-0.45, 0.8, 0.3]), ...legs([0.18, -1, 0.02], [0.18, -1, 0]), ftL: [0.3, -0.05, 1], ftR: [-0.3, -0.05, 1] }),
    b: P({ spine: 28, ...arms([0.25, -0.55, 0.65], [-0.45, 0.8, 0.3]), ...legs([0.32, -0.25, 0.9], [0.12, -0.95, -0.32]), ftL: [0.3, -0.05, 1], ftR: [-0.3, -0.05, 1] })
  },
  rdl: {
    dumbbell: 'both',
    a: P({ ...arms([0.08, -1, 0.14], [0.06, -1, 0.14]) }),
    b: P({ spine: 75, ...arms([0.06, -1, 0.02], [0.05, -1, 0]), ...legs([0.07, -1, 0.22], [0.05, -1, -0.06]) })
  },
  'reverse-lunge': {
    dumbbell: 'both',
    a: P({}),
    b: P({ tL: [0.1, -0.35, 0.95], sL: [0.08, -1, -0.02], tR: [-0.1, -0.75, -0.65], sR: [-0.06, -0.18, -1], ftR: [0, -0.9, 0.45] })
  },
  'calf-raise': {
    dumbbell: 'both',
    a: P({}),
    b: P({ ftL: [0.1, -0.78, 0.62], ftR: [-0.1, -0.78, 0.62] })
  },
  'bent-over-row': {
    dumbbell: 'both',
    a: P({ spine: 50, ...arms([0.12, -1, 0.1], [0.1, -1, 0.06]), ...legs([0.07, -1, 0.2], [0.06, -1, -0.08]) }),
    b: P({ spine: 50, ...arms([0.3, -0.15, -1], [0.08, -1, 0.04]), ...legs([0.07, -1, 0.2], [0.06, -1, -0.08]) })
  },
  'reverse-fly': {
    dumbbell: 'both',
    a: P({ spine: 68, ...arms([0.1, -1, 0.08], [0.12, -1, 0.12]), ...legs([0.07, -1, 0.2], [0.06, -1, -0.08]) }),
    b: P({ spine: 68, ...arms([1, 0.05, 0.12], [1, -0.05, 0.25]), ...legs([0.07, -1, 0.2], [0.06, -1, -0.08]) })
  },
  'concentration-curl': {
    dumbbell: 'right', bench: 'seat',
    a: P({ spine: 35, ...SEATED_LEGS, uL: [0.12, -0.55, 0.8], fL: [0.02, -0.4, 1], uR: [0.15, -1, 0.35], fR: [0.05, -1, 0.1] }),
    b: P({ spine: 35, ...SEATED_LEGS, uL: [0.12, -0.55, 0.8], fL: [0.02, -0.4, 1], uR: [0.15, -1, 0.35], fR: [0.12, 0.75, -0.3] })
  },
  shrugs: {
    dumbbell: 'both',
    a: P({}),
    b: P({ shrug: 1 })
  },
  'single-leg-rdl': {
    dumbbell: 'right',
    a: P({ tR: [-0.06, -1, -0.05], sR: [-0.05, -0.6, -0.8] }),
    b: P({ spine: 78, uR: [-0.04, -1, 0.02], fR: [-0.03, -1, 0], uL: [0.4, -0.9, 0.1], fL: [0.4, -0.9, 0.1], tL: [0.07, -1, 0.2], sL: [0.05, -1, -0.06], tR: [-0.05, 0.05, -1], sR: [-0.05, 0.05, -1], ftR: [0, -1, 0.1] })
  },
  'single-leg-calf': {
    dumbbell: 'right',
    a: P({ uL: [1, -0.15, 0.25], fL: [1, 0.05, 0.4], tR: [-0.05, -1, 0.05], sR: [-0.05, -0.3, -0.95] }),
    b: P({ uL: [1, -0.15, 0.25], fL: [1, 0.05, 0.4], tR: [-0.05, -1, 0.05], sR: [-0.05, -0.3, -0.95], ftL: [0.1, -0.8, 0.6] })
  }
}
ANIMS['goblet-squat-tempo'] = ANIMS['goblet-squat']

// Tambahan latihan perut
ANIMS.crunch = {
  dumbbell: 'none', floor: true,
  a: P({ rootX: -90, ...SUPINE_LEGS, ...arms([0.25, -1, 0.1], [0.22, -1, 0.15]) }),
  b: P({ rootX: -90, spine: 30, ...SUPINE_LEGS, ...arms([0.22, -0.8, 0.6], [0.2, -0.75, 0.62]) })
}
ANIMS['dead-bug'] = {
  dumbbell: 'none', floor: true,
  a: P({ rootX: -90, ...arms([0.12, 0, 1], [0.1, 0.05, 1]), ...legs([0.1, 0, 1], [0.08, -1, 0.02]), ftL: [0, -1, 0.3], ftR: [0, -1, 0.3] }),
  b: P({ rootX: -90, uL: [0.15, 1, 0.25], fL: [0.12, 1, 0.2], uR: [-0.12, 0, 1], fR: [-0.1, 0.05, 1],
    tL: [0.1, 0, 1], sL: [0.08, -1, 0.02], tR: [-0.08, -1, 0.2], sR: [-0.06, -1, 0.15], ftL: [0, -1, 0.3], ftR: [0, -0.3, 1] })
}
const SIDE: Partial<Pose> = { rootZ: 90, uR: [-1, 0.02, 0.05], fR: [-0.1, 0.02, 1], uL: [0.35, -1, 0.05], fL: [-0.3, -1, 0.2],
  tL: [0.02, -1, 0], sL: [0.02, -1, 0], tR: [-0.02, -1, 0.04], sR: [-0.02, -1, 0.04] }
ANIMS['side-plank'] = { dumbbell: 'none', floor: true, hold: true, a: P({ ...SIDE }), b: P({ ...SIDE, spine: 2 }) }
