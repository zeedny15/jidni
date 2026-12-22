/** FFT radix-2 di tempat dan spektrogram STFT (jendela Hann) untuk layar suara paru. */
export function fft(re: Float32Array, im: Float32Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const a = (-2 * Math.PI) / len, wr = Math.cos(a), wi = Math.sin(a);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const p = i + k, q = p + len / 2, xr = re[q] * cr - im[q] * ci, xi = re[q] * ci + im[q] * cr;
        re[q] = re[p] - xr; im[q] = im[p] - xi; re[p] += xr; im[p] += xi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}
export interface Spec { w: number; h: number; fmax: number; data: Uint8ClampedArray }
/** Mengembalikan matriks intensitas 0–255 (baris 0 = frekuensi tertinggi), rentang dinamis `range` dB. */
export function spectrogram(x: Float32Array, rate: number, fmax = 2000, cols = 560, range = 58): Spec {
  const N = rate > 16000 ? 1024 : 512, step = Math.max(1, Math.round(rate / (fmax * 2.6))), y = new Float32Array(Math.floor(x.length / step));
  for (let i = 0; i < y.length; i++) { let s = 0; for (let k = 0; k < step; k++) s += x[i * step + k]; y[i] = s / step; }
  const r = rate / step, n = N >= 1024 ? 512 : 256, bins = Math.min(n / 2, Math.floor((fmax / r) * n)), out = new Float32Array(cols * bins), re = new Float32Array(n), im = new Float32Array(n), win = Float32Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1)));
  for (let c = 0; c < cols; c++) {
    const o = Math.floor((c / (cols - 1)) * Math.max(0, y.length - n));
    for (let i = 0; i < n; i++) { re[i] = (y[o + i] ?? 0) * win[i]; im[i] = 0; }
    fft(re, im);
    for (let b = 0; b < bins; b++) { const d = 10 * Math.log10(re[b] * re[b] + im[b] * im[b] + 1e-12); out[b * cols + c] = d; }
  }
  const max = Float32Array.from(out).sort()[Math.floor(out.length * 0.9985)];
  const data = new Uint8ClampedArray(cols * bins);
  for (let b = 0; b < bins; b++) for (let c = 0; c < cols; c++) data[(bins - 1 - b) * cols + c] = ((out[b * cols + c] - (max - range)) / range) * 255;
  return { w: cols, h: bins, fmax, data };
}
