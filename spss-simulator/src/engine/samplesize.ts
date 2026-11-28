// Rumus besar sampel sesuai Bab 13 METLIT JIDNI.
import { qnorm } from './distributions';

export const zAlpha = (alpha: number, twoSided = true) => qnorm(1 - (twoSided ? alpha / 2 : alpha));
export const zBeta = (power: number) => qnorm(power);

/** Pembulatan ke atas yang tahan galat floating (mis. 93,0000001 → 93). */
export const ceilSafe = (x: number) => Math.ceil(x - 1e-9);

export function slovin(N: number, e: number) {
  const raw = N / (1 + N * e * e);
  return { raw, n: ceilSafe(raw) };
}
export function proportionEstimate(P: number, d: number, Z = 1.96) {
  const raw = (Z * Z * P * (1 - P)) / (d * d);
  return { raw, n: ceilSafe(raw) };
}
export function meanEstimate(sigma: number, d: number, Z = 1.96) {
  const raw = Math.pow((Z * sigma) / d, 2);
  return { raw, n: ceilSafe(raw) };
}
export function twoMeans(sigma: number, delta: number, Za = 1.96, Zb = 0.84) {
  const raw = (2 * sigma * sigma * Math.pow(Za + Zb, 2)) / (delta * delta);
  return { raw, n: ceilSafe(raw), total: 2 * ceilSafe(raw) };
}
export function twoProportions(P1: number, P2: number, Za = 1.96, Zb = 0.84) {
  const P = (P1 + P2) / 2;
  const Q = 1 - P;
  const raw = Math.pow(Za * Math.sqrt(2 * P * Q) + Zb * Math.sqrt(P1 * (1 - P1) + P2 * (1 - P2)), 2) / Math.pow(P1 - P2, 2);
  return { raw, n: ceilSafe(raw), total: 2 * ceilSafe(raw) };
}
export function dropout(n: number, f: number) {
  const raw = n / (1 - f);
  return { raw, n: ceilSafe(raw) };
}
/** r tabel (kritis) untuk korelasi Pearson, dua sisi. */
export function rTable(n: number, alpha = 0.05): number {
  const df = n - 2;
  // t kritis → r = t / sqrt(df + t²)
  // gunakan qt via distributions (impor dinamis agar file ini tetap ringan)
  return rFromT(df, alpha);
}
import { qt } from './distributions';
function rFromT(df: number, alpha: number) {
  const t = qt(1 - alpha / 2, df);
  return t / Math.sqrt(df + t * t);
}
