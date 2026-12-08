// PRNG deterministik (mulberry32) agar dataset sampel selalu sama untuk seed yang sama.
export function rng(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  let spare: number | null = null;
  const normal = (mu = 0, s = 1) => {
    if (spare !== null) { const z = spare; spare = null; return mu + s * z; }
    let u = 0, v = 0;
    while (u === 0) u = next();
    v = next();
    const r = Math.sqrt(-2 * Math.log(u));
    spare = r * Math.sin(2 * Math.PI * v);
    return mu + s * r * Math.cos(2 * Math.PI * v);
  };
  const bern = (p: number) => (next() < p ? 1 : 0);
  const pick = <T,>(arr: T[], w?: number[]) => {
    if (!w) return arr[Math.floor(next() * arr.length)];
    const tot = w.reduce((a, b) => a + b, 0);
    let u = next() * tot;
    for (let i = 0; i < arr.length; i++) { u -= w[i]; if (u <= 0) return arr[i]; }
    return arr[arr.length - 1];
  };
  return { next, normal, bern, pick };
}

export const logistic = (x: number) => 1 / (1 + Math.exp(-x));
