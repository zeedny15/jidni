export type Matrix = number[][];

export const zeros = (r: number, c: number): Matrix => Array.from({ length: r }, () => new Array(c).fill(0));
export const transpose = (A: Matrix): Matrix => A[0].map((_, j) => A.map((r) => r[j]));
export function matmul(A: Matrix, B: Matrix): Matrix {
  const r = A.length, c = B[0].length, k = B.length;
  const C = zeros(r, c);
  for (let i = 0; i < r; i++)
    for (let p = 0; p < k; p++) {
      const a = A[i][p];
      if (a === 0) continue;
      for (let j = 0; j < c; j++) C[i][j] += a * B[p][j];
    }
  return C;
}
export function matvec(A: Matrix, v: number[]): number[] {
  return A.map((r) => r.reduce((s, x, j) => s + x * v[j], 0));
}

/** Invers matriks (Gauss-Jordan dengan pivoting parsial). Melempar error bila singular. */
export function inverse(M: Matrix): Matrix {
  const n = M.length;
  const A = M.map((r, i) => [...r, ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))]);
  for (let col = 0; col < n; col++) {
    let piv = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(A[r][col]) > Math.abs(A[piv][col])) piv = r;
    if (Math.abs(A[piv][col]) < 1e-12) throw new Error('Matriks singular (kemungkinan multikolinearitas sempurna).');
    [A[col], A[piv]] = [A[piv], A[col]];
    const d = A[col][col];
    for (let j = 0; j < 2 * n; j++) A[col][j] /= d;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = A[r][col];
      if (f === 0) continue;
      for (let j = 0; j < 2 * n; j++) A[r][j] -= f * A[col][j];
    }
  }
  return A.map((r) => r.slice(n));
}
