import { expect, it } from 'vitest';
import { generateDiabetes, generateStroke } from '../src/data/generate';
import { guessRoles } from '../src/content/roles';
import { allBlanks } from '../src/analysis/answers';

it('kunci 1–60 lengkap untuk data simulasi default', () => {
  const s = generateStroke(), d = generateDiabetes();
  const { blanks, errors } = allBlanks(s, guessRoles(s, 'stroke'), d, guessRoles(d, 'diabetes'));
  expect(errors).toEqual([]);
  expect(blanks.map((b) => b.no)).toEqual(Array.from({ length: 60 }, (_, i) => i + 1));
  if (process.env.SHOW) blanks.forEach((b) => console.log(b.no, b.label, '=>', b.answer, b.note ?? ''));
});

it('pola data stabil di banyak seed', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const s = generateStroke(seed), d = generateDiabetes(seed);
    const { blanks, errors } = allBlanks(s, guessRoles(s, 'stroke'), d, guessRoles(d, 'diabetes'));
    expect(errors).toEqual([]);
    if (process.env.SHOW) console.log(seed, [16, 23, 30, 37, 43, 48, 55, 60].map((n) => blanks[n - 1].answer).join(' | '), [15, 22, 29, 36].map((n) => blanks[n - 1].answer).join(' '));
  }
});

it('varian "normal" memberi jalur parametrik', () => {
  let t = 0, p = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const s = generateStroke(seed, 200, 'normal'), d = generateDiabetes(seed, 150, 'normal');
    const { blanks } = allBlanks(s, guessRoles(s, 'stroke'), d, guessRoles(d, 'diabetes'));
    if (blanks[42].answer.includes('T-Test')) t++;
    if (blanks[54].answer.includes('Pearson')) p++;
  }
  if (process.env.SHOW) console.log('ttest', t, 'pearson', p);
  expect(t).toBeGreaterThan(8); expect(p).toBeGreaterThan(8);
});
