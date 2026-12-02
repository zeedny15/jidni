// Setiap contoh di Materi Tutorial SPSS harus berjalan tanpa error pada datasetnya.
import { describe, expect, it } from 'vitest';
import { SIM_LESSONS } from '../src/content/simLessons';
import { SIM_GROUPS, loadCase } from '../src/data/datasets';
import { runAnalysis } from '../src/analysis/run';
import { DEFAULT_FORMAT } from '../src/analysis/output';

describe('Materi Tutorial SPSS', () => {
  it('satu materi untuk setiap kelompok simulasi', () => {
    expect(SIM_LESSONS.map((l) => l.key)).toEqual(SIM_GROUPS.map((g) => g.key));
    for (const l of SIM_LESSONS) { expect(l.kuis.length).toBeGreaterThanOrEqual(3); l.kuis.forEach((q) => expect(q.answer).toBeLessThan(q.options.length)); }
  });
  for (const l of SIM_LESSONS) for (const ex of l.contoh) it(`${l.key}: ${ex.title}`, () => {
    let ds = loadCase(ex.caseId);
    const id = (n: string) => ds.variables.find((v) => v.name.toLowerCase() === n.toLowerCase())!.id;
    if (ex.prepare) ds = ex.prepare(ds, id);
    const g = runAnalysis(ex.spec(id), ds, DEFAULT_FORMAT).group;
    expect(g.items.filter((i) => i.kind === 'text' && (i.title === 'Error' || i.level === 'warning'))).toEqual([]);
    expect(g.items.some((i) => i.kind === 'table')).toBe(true);
    expect(g.interp.length).toBeGreaterThan(0);
  });
});
