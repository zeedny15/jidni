// Mengecek apakah analisis yang dibutuhkan sudah dijalankan pada data terbaru (agar jawaban tidak dibocorkan sebelum proses).
import type { OutputBlock } from '../analysis/output';
import { RoleMap } from './roles';

export interface Part { key: string; label: string; blanks: number[]; reqs: { label: string; met: boolean }[]; tutorial: string }

export function parts(outputs: OutputBlock[], versions: Record<string, number>, sr: RoleMap, dr: RoleMap): Part[] {
  const cur = (k: string) => outputs.filter((o) => o.datasetKey === k && o.dataVersion === versions[k]);
  const S = cur('stroke'), D = cur('diabetes');
  const freqHas = (v?: string) => !!v && S.some((o) => o.proc === 'frequencies' && (o.meta.vars as string[]).includes(v));
  const expl = (list: OutputBlock[], deps: (string | undefined)[], factor: string | null) =>
    deps.every(Boolean) && list.some((o) => o.proc === 'explore' && deps.every((d) => (o.meta.deps as string[]).includes(d!)) && (o.meta.factor ?? null) === factor);
  const explN = (list: OutputBlock[], deps: (string | undefined)[], factor: string | null) =>
    deps.every(Boolean) && list.some((o) => o.proc === 'explore' && !!o.meta.normality && deps.every((d) => (o.meta.deps as string[]).includes(d!)) && (o.meta.factor ?? null) === factor);
  const cross = (r?: string, c?: string) => !!r && !!c && S.some((o) => o.proc === 'crosstabs' && (o.meta.pairs as any[]).some((p) => p.row === r && p.col === c && p.chisq && p.risk));
  const two = (t?: string, g?: string) => !!t && !!g && S.some((o) => (o.proc === 'ttest' || o.proc === 'mannwhitney') && (o.meta.tests as string[]).includes(t) && o.meta.group === g);
  const corr = (x?: string, y?: string) => !!x && !!y && D.some((o) => o.proc === 'correlations' && (o.meta.vars as string[]).includes(x) && (o.meta.vars as string[]).includes(y));
  const ageDesc = !!sr.age && (expl(S, [sr.age], null) || S.some((o) => o.proc === 'descriptives' && (o.meta.vars as string[]).includes(sr.age!)));

  return [
    { key: 's1a', label: 'Soal 1 — n (%) variabel kategorik', blanks: [1, 2, 3, 4, 5, 6, 7, 8, 9], tutorial: 'soal1-freq', reqs: [{ label: `Frequencies: ${[sr.hospsize, sr.gender, sr.diabetes, sr.obesity].join(', ')}`, met: [sr.hospsize, sr.gender, sr.diabetes, sr.obesity].every(freqHas) }] },
    { key: 's1b', label: 'Soal 1 — Age', blanks: [10], tutorial: 'soal1-age', reqs: [{ label: `Explore ${sr.age} + normalitas`, met: !!sr.age && explN(S, [sr.age], null) }, { label: 'Statistik deskriptif Age', met: ageDesc }] },
    ...(['gender', 'active', 'smoker', 'diabetes'] as const).map((r, i) => ({
      key: `s2${r}`, label: `Soal 2 — ${['Gender', 'Physical activity', 'Smokers', 'Diabetes'][i]} × Obesity`, blanks: Array.from({ length: 7 }, (_, k) => 11 + i * 7 + k),
      tutorial: `soal2-${r}`, reqs: [{ label: `Crosstabs ${sr[r]} × ${sr.obesity} + Chi-square + Risk`, met: cross(sr[r], sr.obesity) }],
    })),
    { key: 's3a', label: 'Soal 3 — Cost menurut Diabetes', blanks: [41, 42, 43, 44, 45], tutorial: 'soal3-cost', reqs: [{ label: `Explore ${sr.cost} by ${sr.diabetes} + normalitas`, met: explN(S, [sr.cost], sr.diabetes ?? null) }, { label: 'T-Test atau Mann-Whitney', met: two(sr.cost, sr.diabetes) }] },
    { key: 's3b', label: 'Soal 3 — Age menurut Smokers', blanks: [46, 47, 48, 49, 50], tutorial: 'soal3-age', reqs: [{ label: `Explore ${sr.age} by ${sr.smoker} + normalitas`, met: explN(S, [sr.age], sr.smoker ?? null) }, { label: 'T-Test atau Mann-Whitney', met: two(sr.age, sr.smoker) }] },
    { key: 's4a', label: 'Soal 4 — Glucose & Cost', blanks: [51, 52, 53, 54, 55], tutorial: 'soal4-glucose', reqs: [{ label: `Explore ${dr.glucose} & ${dr.cost} + normalitas`, met: explN(D, [dr.glucose, dr.cost], null) }, { label: 'Correlate → Bivariate', met: corr(dr.glucose, dr.cost) }] },
    { key: 's4b', label: 'Soal 4 — Usia & Cost', blanks: [56, 57, 58, 59, 60], tutorial: 'soal4-age', reqs: [{ label: `Explore ${dr.age} & ${dr.cost} + normalitas`, met: explN(D, [dr.age, dr.cost], null) }, { label: 'Correlate → Bivariate', met: corr(dr.age, dr.cost) }] },
  ];
}

export const partReady = (p: Part) => p.reqs.every((r) => r.met);
