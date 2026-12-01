// Aljabar linear tambahan: eigen simetris (Jacobi), determinan, OLS umum.
import { Matrix, inverse, matmul, transpose } from './matrix';

/** Dekomposisi eigen matriks simetris (Jacobi). Nilai eigen terurut menurun; kolom vektor = vektor eigen. */
export function eigenSym(A0: Matrix): { values: number[]; vectors: Matrix } {
  const n = A0.length;
  const A = A0.map((r) => [...r]);
  const V: Matrix = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
  for (let sweep = 0; sweep < 100; sweep++) {
    let off = 0;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += A[i][j] * A[i][j];
    if (off < 1e-22) break;
    for (let p = 0; p < n; p++)
      for (let q = p + 1; q < n; q++) {
        if (Math.abs(A[p][q]) < 1e-300) continue;
        const theta = (A[q][q] - A[p][p]) / (2 * A[p][q]);
        const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
        const c = 1 / Math.sqrt(t * t + 1), s = t * c;
        for (let k = 0; k < n; k++) {
          const akp = A[k][p], akq = A[k][q];
          A[k][p] = c * akp - s * akq;
          A[k][q] = s * akp + c * akq;
        }
        for (let k = 0; k < n; k++) {
          const apk = A[p][k], aqk = A[q][k];
          A[p][k] = c * apk - s * aqk;
          A[q][k] = s * apk + c * aqk;
        }
        for (let k = 0; k < n; k++) {
          const vkp = V[k][p], vkq = V[k][q];
          V[k][p] = c * vkp - s * vkq;
          V[k][q] = s * vkp + c * vkq;
        }
      }
  }
  const idx = A.map((_, i) => i).sort((a, b) => A[b][b] - A[a][a]);
  return { values: idx.map((i) => A[i][i]), vectors: V.map((row) => idx.map((i) => row[i])) };
}

export function det(M: Matrix): number {
  const n = M.length;
  const A = M.map((r) => [...r]);
  let d = 1;
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    if (Math.abs(A[p][c]) < 1e-300) return 0;
    if (p !== c) { [A[p], A[c]] = [A[c], A[p]]; d = -d; }
    d *= A[c][c];
    for (let r = c + 1; r < n; r++) {
      const f = A[r][c] / A[c][c];
      for (let k = c; k < n; k++) A[r][k] -= f * A[c][k];
    }
  }
  return d;
}

export const trace = (M: Matrix) => M.reduce((s, r, i) => s + r[i], 0);
export const identity = (n: number): Matrix => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));

/** OLS multivariat: Y (n×m), X (n×p) → B, residual SSCP, (X'X)^-1. */
export function olsMulti(X: Matrix, Y: Matrix) {
  const Xt = transpose(X);
  const XtXi = inverse(matmul(Xt, X));
  const B = matmul(XtXi, matmul(Xt, Y));
  const R = Y.map((row, i) => row.map((y, j) => y - X[i].reduce((s, x, k) => s + x * B[k][j], 0)));
  const E = matmul(transpose(R), R);
  return { B, E, XtXi, R };
}

/** SSE regresi univariat (untuk Type III dengan pembanding model). */
export function sse(X: Matrix, y: number[]): number {
  if (!X[0]?.length) return y.reduce((s, v) => s + v * v, 0);
  const { E } = olsMulti(X, y.map((v) => [v]));
  return E[0][0];
}

/** Kontras polinomial ortonormal (seperti SPSS POLYNOMIAL) untuk k level berjarak sama: k×(k−1). */
export function polyContrasts(k: number): Matrix {
  const x = Array.from({ length: k }, (_, i) => i + 1);
  const cols: number[][] = [];
  const basis: number[][] = [new Array(k).fill(1)];
  for (let d = 1; d < k; d++) {
    let v = x.map((xi) => Math.pow(xi, d));
    for (const b of basis) {
      const proj = v.reduce((s, vi, i) => s + vi * b[i], 0) / b.reduce((s, bi) => s + bi * bi, 0);
      v = v.map((vi, i) => vi - proj * b[i]);
    }
    basis.push(v);
    const norm = Math.sqrt(v.reduce((s, vi) => s + vi * vi, 0));
    cols.push(v.map((vi) => vi / norm));
  }
  return x.map((_, i) => cols.map((c) => c[i]));
}
