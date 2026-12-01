// Analisis survival: Kaplan-Meier (Greenwood), uji Log Rank / Breslow / Tarone-Ware, dan regresi Cox (Breslow ties).
import { pchisqUpper, qnorm } from './distributions';
import { inverse, matvec } from './matrix';

export interface KMStep { time: number; event: boolean; surv: number | null; se: number | null; cumEvents: number; atRisk: number }
export interface KMResult {
  n: number;
  events: number;
  censored: number;
  table: KMStep[];
  curve: { time: number; surv: number }[];
  censorPts: { time: number; surv: number }[];
  mean: { est: number; se: number; low: number; high: number; limited: boolean };
  median: { est: number | null; se: number | null; low: number | null; high: number | null };
  quartiles: { p25: number | null; p50: number | null; p75: number | null };
}

/** Kaplan-Meier untuk satu kelompok. status true = event. */
export function kaplanMeier(time: number[], status: boolean[], ci = 0.95): KMResult {
  const idx = time.map((_, i) => i).sort((a, b) => time[a] - time[b] || (status[a] === status[b] ? 0 : status[a] ? -1 : 1));
  const n = time.length;
  let S = 1, greenSum = 0, cumEvents = 0;
  const table: KMStep[] = [];
  const curve = [{ time: 0, surv: 1 }];
  const censorPts: { time: number; surv: number }[] = [];
  const eventTimes: { t: number; d: number; nr: number; S: number }[] = [];
  let i = 0;
  while (i < n) {
    const t = time[idx[i]];
    let j = i, d = 0, c = 0;
    while (j < n && time[idx[j]] === t) { if (status[idx[j]]) d++; else c++; j++; }
    const nr = n - i;
    if (d > 0) {
      S *= 1 - d / nr;
      if (nr - d > 0) greenSum += d / (nr * (nr - d));
      eventTimes.push({ t, d, nr, S });
      curve.push({ time: t, surv: S });
    }
    // baris tabel per kasus (seperti SPSS): estimasi hanya pada baris event terakhir di waktu itu
    let evSeen = 0;
    for (let k = i; k < j; k++) {
      const ev = status[idx[k]];
      if (ev) { cumEvents++; evSeen++; }
      const lastEvent = ev && evSeen === d;
      table.push({ time: t, event: ev, surv: lastEvent ? S : null, se: lastEvent ? S * Math.sqrt(greenSum) : null, cumEvents, atRisk: n - k - 1 });
    }
    for (let k = 0; k < c; k++) censorPts.push({ time: t, surv: S });
    i = j;
  }
  const z = qnorm(1 - (1 - ci) / 2);
  // Mean (dibatasi waktu terbesar)
  const tmax = time[idx[n - 1]];
  const limited = !status[idx[n - 1]];
  let area = 0, prevT = 0, prevS = 1;
  for (const e of eventTimes) { area += prevS * (e.t - prevT); prevT = e.t; prevS = e.S; }
  area += prevS * (tmax - prevT);
  // Var(mean) = Σ A_i² d_i / (n_i (n_i − d_i)), A_i = area setelah t_i
  let v = 0;
  eventTimes.forEach((e, k) => {
    let A = 0;
    let pt = e.t, ps = e.S;
    for (let m = k + 1; m < eventTimes.length; m++) { A += ps * (eventTimes[m].t - pt); pt = eventTimes[m].t; ps = eventTimes[m].S; }
    A += ps * (tmax - pt);
    if (e.nr - e.d > 0) v += (A * A * e.d) / (e.nr * (e.nr - e.d));
  });
  const seMean = Math.sqrt(v);
  const quant = (q: number) => { const hit = eventTimes.find((e) => e.S <= 1 - q + 1e-12); return hit ? hit.t : null; };
  const med = quant(0.5);
  let medSe: number | null = null;
  if (med !== null) {
    const Sm = eventTimes.find((e) => e.t === med)!;
    let g = 0;
    for (const e of eventTimes) { if (e.t > med) break; if (e.nr - e.d > 0) g += e.d / (e.nr * (e.nr - e.d)); }
    const seS = Sm.S * Math.sqrt(g);
    const up = [...eventTimes].reverse().find((e) => e.S >= 0.55);
    const lo = eventTimes.find((e) => e.S <= 0.45);
    const u = up ? up.t : 0, uS = up ? up.S : 1;
    if (lo && lo.t > u) { const f = (uS - lo.S) / (lo.t - u); medSe = f > 0 ? seS / f : null; }
  }
  return {
    n, events: status.filter(Boolean).length, censored: status.filter((s) => !s).length, table, curve, censorPts,
    mean: { est: area, se: seMean, low: area - z * seMean, high: area + z * seMean, limited },
    median: { est: med, se: medSe, low: med !== null && medSe !== null ? med - z * medSe : null, high: med !== null && medSe !== null ? med + z * medSe : null },
    quartiles: { p25: quant(0.25), p50: med, p75: quant(0.75) },
  };
}

/** Uji perbandingan kurva survival antar kelompok. weight: 'logrank' | 'breslow' | 'tarone' */
export function survivalCompare(time: number[], status: boolean[], groups: number[], k: number, weight: 'logrank' | 'breslow' | 'tarone') {
  const times = [...new Set(time.filter((_, i) => status[i]))].sort((a, b) => a - b);
  const U = new Array(k).fill(0);
  const V = Array.from({ length: k }, () => new Array(k).fill(0));
  for (const t of times) {
    const nr = new Array(k).fill(0), d = new Array(k).fill(0);
    time.forEach((ti, i) => { if (ti >= t) nr[groups[i]]++; if (ti === t && status[i]) d[groups[i]]++; });
    const N = nr.reduce((a, b) => a + b, 0), D = d.reduce((a, b) => a + b, 0);
    if (N < 1) continue;
    const w = weight === 'logrank' ? 1 : weight === 'breslow' ? N : Math.sqrt(N);
    for (let a = 0; a < k; a++) {
      U[a] += w * (d[a] - (D * nr[a]) / N);
      if (N > 1) for (let b = 0; b < k; b++) V[a][b] += w * w * ((D * (N - D)) / (N - 1)) * ((nr[a] / N) * ((a === b ? 1 : 0) - nr[b] / N));
    }
  }
  const u = U.slice(0, k - 1);
  const Vr = V.slice(0, k - 1).map((r) => r.slice(0, k - 1));
  const Vi = inverse(Vr);
  const chi2 = u.reduce((s, ua, a) => s + ua * Vi[a].reduce((t, v, b) => t + v * u[b], 0), 0);
  return { chi2, df: k - 1, p: pchisqUpper(chi2, k - 1) };
}

export interface CoxResult {
  n: number;
  events: number;
  null2LL: number;
  model2LL: number;
  lrChi2: number;
  scoreChi2: number;
  df: number;
  pLR: number;
  pScore: number;
  coefs: { name: string; B: number; se: number; wald: number; p: number; expB: number; low: number; high: number }[];
  iterations: number;
  baseline: { time: number; cumHazard: number; surv: number }[];
  means: number[];
}

/** Regresi Cox proporsional (penanganan ties metode Breslow, seperti SPSS). */
export function coxRegression(time: number[], status: boolean[], X: number[][], names: string[], ci = 0.95): CoxResult {
  const n = time.length;
  const p = X[0]?.length ?? 0;
  const order = time.map((_, i) => i).sort((a, b) => time[b] - time[a]); // menurun (risk set kumulatif)
  const eventTimes = [...new Set(time.filter((_, i) => status[i]))].sort((a, b) => a - b);
  const loglik = (beta: number[]) => {
    let ll = 0;
    const grad = new Array(p).fill(0);
    const H = Array.from({ length: p }, () => new Array(p).fill(0));
    for (const t of eventTimes) {
      let s0 = 0;
      const s1 = new Array(p).fill(0);
      const s2 = Array.from({ length: p }, () => new Array(p).fill(0));
      let d = 0;
      const sumX = new Array(p).fill(0);
      for (let i = 0; i < n; i++) {
        if (time[i] < t) continue;
        const eta = X[i].reduce((s, x, j) => s + x * beta[j], 0);
        const r = Math.exp(eta);
        s0 += r;
        for (let a = 0; a < p; a++) { s1[a] += r * X[i][a]; for (let b = 0; b < p; b++) s2[a][b] += r * X[i][a] * X[i][b]; }
        if (time[i] === t && status[i]) { d++; ll += eta; for (let a = 0; a < p; a++) sumX[a] += X[i][a]; }
      }
      ll -= d * Math.log(s0);
      for (let a = 0; a < p; a++) {
        grad[a] += sumX[a] - (d * s1[a]) / s0;
        for (let b = 0; b < p; b++) H[a][b] += d * (s2[a][b] / s0 - (s1[a] * s1[b]) / (s0 * s0));
      }
    }
    return { ll, grad, H };
  };
  void order;
  let beta = new Array(p).fill(0);
  const l0 = loglik(beta);
  const scoreChi2 = p ? l0.grad.reduce((s, g, a) => s + g * matvec(inverse(l0.H), l0.grad)[a], 0) : 0;
  let it = 0, cur = l0;
  for (it = 1; it <= 30 && p; it++) {
    const step = matvec(inverse(cur.H), cur.grad);
    let nb = beta.map((b, j) => b + step[j]);
    let next = loglik(nb);
    let half = 0;
    while (next.ll < cur.ll - 1e-10 && half < 20) { nb = beta.map((b, j) => b + step[j] / Math.pow(2, ++half)); next = loglik(nb); }
    const change = Math.abs(next.ll - cur.ll);
    beta = nb; cur = next;
    if (change < 1e-10 && Math.max(...step.map(Math.abs)) < 1e-8) break;
  }
  const cov = p ? inverse(cur.H) : [];
  const z = qnorm(1 - (1 - ci) / 2);
  const coefs = beta.map((B, j) => {
    const se = Math.sqrt(cov[j][j]);
    const wald = (B / se) ** 2;
    return { name: names[j], B, se, wald, p: pchisqUpper(wald, 1), expB: Math.exp(B), low: Math.exp(B - z * se), high: Math.exp(B + z * se) };
  });
  // baseline cumulative hazard (Breslow) pada rata-rata kovariat (seperti SPSS)
  const means = Array.from({ length: p }, (_, j) => X.reduce((s, r) => s + r[j], 0) / n);
  let H0 = 0;
  const baseline = eventTimes.map((t) => {
    let s0 = 0, d = 0;
    for (let i = 0; i < n; i++) {
      if (time[i] >= t) s0 += Math.exp(X[i].reduce((s, x, j) => s + (x - means[j]) * beta[j], 0));
      if (time[i] === t && status[i]) d++;
    }
    H0 += d / s0;
    return { time: t, cumHazard: H0, surv: Math.exp(-H0) };
  });
  const lr = 2 * (cur.ll - l0.ll);
  return {
    n, events: status.filter(Boolean).length, null2LL: -2 * l0.ll, model2LL: -2 * cur.ll, lrChi2: lr, scoreChi2, df: p,
    pLR: pchisqUpper(lr, p), pScore: pchisqUpper(scoreChi2, p), coefs, iterations: it, baseline, means,
  };
}
