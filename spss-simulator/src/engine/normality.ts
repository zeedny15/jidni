import { pnorm, qnorm } from './distributions';
import { mean, sd, sorted } from './descriptives';

export interface ShapiroResult {
  W: number;
  p: number;
  n: number;
}

function poly(c: number[], x: number): number {
  let r = 0;
  for (let i = c.length - 1; i >= 0; i--) r = r * x + c[i];
  return r;
}

/** Shapiro-Wilk W (algoritma Royston 1995, AS R94) — sama dengan SPSS & SciPy. n = 3..5000 */
export function shapiroWilk(raw: number[]): ShapiroResult {
  const x = sorted(raw);
  const n = x.length;
  if (n < 3) return { W: NaN, p: NaN, n };
  const range = x[n - 1] - x[0];
  if (range === 0) return { W: NaN, p: NaN, n };
  const nn2 = Math.floor(n / 2);
  const a = new Array(n + 1).fill(0); // 1-based, a[1..nn2]
  const small = 1e-19;
  if (n === 3) {
    a[1] = Math.SQRT1_2;
  } else {
    const an25 = n + 0.25;
    const m: number[] = new Array(nn2 + 1).fill(0);
    let summ2 = 0;
    for (let i = 1; i <= nn2; i++) {
      m[i] = qnorm((i - 0.375) / an25);
      summ2 += m[i] * m[i];
    }
    summ2 *= 2;
    const ssumm2 = Math.sqrt(summ2);
    const rsn = 1 / Math.sqrt(n);
    const a1 = poly([0, 0.221157, -0.147981, -2.07119, 4.434685, -2.706056], rsn) - m[1] / ssumm2;
    let i1: number, fac: number;
    if (n > 5) {
      i1 = 3;
      const a2 = -m[2] / ssumm2 + poly([0, 0.042981, -0.293762, -1.752461, 5.682633, -3.582633], rsn);
      fac = Math.sqrt((summ2 - 2 * m[1] * m[1] - 2 * m[2] * m[2]) / (1 - 2 * a1 * a1 - 2 * a2 * a2));
      a[2] = a2;
    } else {
      i1 = 2;
      fac = Math.sqrt((summ2 - 2 * m[1] * m[1]) / (1 - 2 * a1 * a1));
    }
    a[1] = a1;
    for (let i = i1; i <= nn2; i++) a[i] = -m[i] / fac;
  }
  // W statistic (koefisien a di sini bertanda: a_i untuk pasangan (x_{n+1-i} - x_i))
  const xx = x.map((v) => v / range);
  let ssq = 0;
  const mx = mean(xx);
  for (const v of xx) ssq += (v - mx) * (v - mx);
  let num = 0;
  for (let i = 1; i <= nn2; i++) {
    const ai = Math.abs(a[i]);
    num += ai * (xx[n - i] - xx[i - 1]);
  }
  let W = (num * num) / ssq;
  if (W > 1) W = 1;
  const w1 = 1 - W;
  if (n === 3) {
    const pi6 = 6 / Math.PI;
    const stqr = Math.PI / 3;
    let p = pi6 * (Math.asin(Math.sqrt(W)) - stqr);
    if (p < 0) p = 0;
    return { W, p: Math.min(1, p), n };
  }
  const xxn = Math.log(n);
  let m: number, s: number, z: number;
  if (n <= 11) {
    const gamma = poly([-2.273, 0.459], n);
    if (Math.log(w1) >= gamma) return { W, p: small, n };
    const y = -Math.log(gamma - Math.log(w1));
    m = poly([0.544, -0.39978, 0.025054, -6.714e-4], n);
    s = Math.exp(poly([1.3822, -0.77857, 0.062767, -0.0020322], n));
    z = (y - m) / s;
  } else {
    m = poly([-1.5861, -0.31082, -0.083751, 0.0038915], xxn);
    s = Math.exp(poly([-0.4803, -0.082676, 0.0030302], xxn));
    z = (Math.log(w1) - m) / s;
  }
  const p = 1 - pnorm(z);
  return { W, p, n };
}

export interface KSResult {
  D: number;
  p: number;
  /** true bila p adalah batas bawah (SPSS menampilkan 0,200*) */
  lowerBound: boolean;
  n: number;
  dPos: number;
  dNeg: number;
}

/** Kolmogorov-Smirnov dengan koreksi Lilliefors (aproksimasi Dallal-Wilkinson seperti SPSS). */
export function lillieforsKS(raw: number[]): KSResult {
  const x = sorted(raw);
  const n = x.length;
  const m = mean(x);
  const s = sd(x);
  let dPos = 0;
  let dNeg = 0;
  for (let i = 0; i < n; i++) {
    const F = pnorm((x[i] - m) / s);
    // gunakan posisi akhir nilai kembar
    let j = i;
    while (j + 1 < n && x[j + 1] === x[i]) j++;
    dPos = Math.max(dPos, (j + 1) / n - F);
    dNeg = Math.max(dNeg, F - i / n);
    i = j;
  }
  const D = Math.max(dPos, dNeg);
  let Kd = D;
  let nd = n;
  if (n > 100) {
    Kd = D * Math.pow(n / 100, 0.49);
    nd = 100;
  }
  let p = Math.exp(
    -7.01256 * Kd * Kd * (nd + 2.78019) + 2.99587 * Kd * Math.sqrt(nd + 2.78019) - 0.122119 + 0.974598 / Math.sqrt(nd) + 1.67997 / nd,
  );
  if (p > 0.1) {
    const KK = (Math.sqrt(n) - 0.01 + 0.85 / Math.sqrt(n)) * D;
    if (KK <= 0.302) p = 1;
    else if (KK <= 0.5) p = 2.76773 - 19.828315 * KK + 80.709644 * KK ** 2 - 138.55152 * KK ** 3 + 81.218052 * KK ** 4;
    else if (KK <= 0.9) p = -4.901232 + 40.662806 * KK - 97.490286 * KK ** 2 + 94.029866 * KK ** 3 - 32.355711 * KK ** 4;
    else if (KK <= 1.31) p = 6.198765 - 19.558097 * KK + 23.186922 * KK ** 2 - 12.234627 * KK ** 3 + 2.423045 * KK ** 4;
    else p = 0;
  }
  p = Math.max(0, Math.min(1, p));
  if (p > 0.2) return { D, p: 0.2, lowerBound: true, n, dPos, dNeg: -dNeg };
  return { D, p, lowerBound: false, n, dPos, dNeg: -dNeg };
}

/** Titik Q-Q plot normal (rumus Blom, default SPSS). */
export function qqPoints(raw: number[]): { observed: number; expected: number; expectedZ: number }[] {
  const x = sorted(raw);
  const n = x.length;
  const m = mean(x);
  const s = sd(x);
  // rank rata-rata untuk ties
  const out: { observed: number; expected: number; expectedZ: number }[] = [];
  let i = 0;
  while (i < n) {
    let j = i;
    while (j + 1 < n && x[j + 1] === x[i]) j++;
    const r = (i + j + 2) / 2;
    const z = qnorm((r - 0.375) / (n + 0.25));
    for (let k = i; k <= j; k++) out.push({ observed: x[k], expectedZ: z, expected: m + z * s });
    i = j + 1;
  }
  return out;
}
