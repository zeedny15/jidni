// Integritas konten: setiap lab materi, praktikum, OSPE, CBT, dan tutorial konsisten dengan engine & dataset.
import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../src/content/chapters';
import { PRACTICES } from '../src/content/practice';
import { cbtBank, ospeStations } from '../src/content/cbt';
import { TUTORIALS } from '../src/content/tutorials';
import { CASE_LIBRARY, loadCase } from '../src/data/datasets';
import { runAnalysis } from '../src/analysis/run';
import { DEFAULT_FORMAT } from '../src/analysis/output';

describe('Learning Materials', () => {
  it('15 bab lengkap dengan kuis valid', () => {
    expect(CHAPTERS.map((c) => c.n)).toEqual(Array.from({ length: 15 }, (_, i) => i + 1));
    for (const c of CHAPTERS) {
      expect(c.quiz.length).toBeGreaterThan(2);
      c.quiz.forEach((q) => expect(q.answer).toBeLessThan(q.options.length));
    }
  });
  it('setiap lab menjalankan analisis tanpa error pada dataset simulasinya', () => {
    for (const c of CHAPTERS) for (const s of c.sections) {
      if (!s.lab) continue;
      let ds = loadCase(s.lab.datasetId);
      if (s.lab.needsWeight) ds = { ...ds, weightVar: ds.variables.find((v) => v.name === s.lab!.needsWeight)!.id };
      const g = runAnalysis(s.lab.spec(ds), ds, DEFAULT_FORMAT).group;
      const errs = g.items.filter((i) => i.kind === 'text' && (i.title === 'Error' || i.level === 'warning'));
      expect(errs, `Bab ${c.n} ${s.id}: ${errs.map((e) => e.kind === 'text' && e.text).join(';')}`).toHaveLength(0);
      expect(g.items.some((i) => i.kind === 'table')).toBe(true);
      expect(g.interp.length).toBeGreaterThan(0);
    }
  });
});

describe('Practice Lab', () => {
  it('kunci jawaban numerik dapat dihitung & opsi valid', () => {
    for (const p of PRACTICES) {
      if (p.datasetId) expect(CASE_LIBRARY.some((c) => c.id === p.datasetId)).toBe(true);
      for (const t of p.tasks) {
        if (t.kind === 'num') expect(Number.isFinite(t.value!()), `${p.id}.${t.id}`).toBe(true);
        if (t.kind === 'mcq') expect(t.answer!).toBeLessThan(t.options!.length);
        if (t.kind === 'check') expect(typeof t.check).toBe('function');
      }
    }
  });
  it('nilai kunci sesuai e-book', () => {
    const val = (pid: string, tid: string) => PRACTICES.find((p) => p.id === pid)!.tasks.find((t) => t.id === tid)!.value!();
    expect(val('p-tind', 'p')).toBeCloseTo(0.013, 3);
    expect(val('p-chi', 'or')).toBeCloseTo(0.25, 3);
    expect(val('p-logit', 'or')).toBeCloseTo(4.5, 3);
    expect(val('p-rel', 'a')).toBeCloseTo(0.852, 3);
    expect(val('p-mlr', 'adj')).toBeCloseTo(0.807, 3);
  });
});

describe('CBT & OSPE', () => {
  it('bank soal valid', () => {
    const bank = cbtBank();
    expect(bank.length).toBeGreaterThan(60);
    bank.forEach((q) => expect(q.answer).toBeLessThan(q.options.length));
    expect(new Set(bank.map((b) => b.id)).size).toBe(bank.length);
  });
  it('stasiun OSPE berisi tabel output aktual', () => {
    const st = ospeStations();
    expect(st).toHaveLength(6);
    st.forEach((s) => { expect(s.table).toBeDefined(); expect(s.table.body.length).toBeGreaterThan(0); });
  });
});

describe('Tutorial', () => {
  it('setiap tutorial memakai dataset yang ada dan memiliki langkah', () => {
    const ids = new Set<string>();
    for (const t of TUTORIALS) {
      expect(ids.has(t.id)).toBe(false);
      ids.add(t.id);
      if (t.datasetId) expect(CASE_LIBRARY.some((c) => c.id === t.datasetId), t.id).toBe(true);
      expect(t.steps.length).toBeGreaterThan(3);
    }
    expect(TUTORIALS.length).toBeGreaterThanOrEqual(20);
  });
});

import { SIM_GROUPS, CASE_LIBRARY as CL } from '../src/data/datasets';
describe('Kelompok simulasi', () => {
  it('setiap dataset masuk tepat satu kelompok Simulasi 1..N', () => {
    const ids = SIM_GROUPS.flatMap((g) => g.ids);
    expect(new Set(ids).size).toBe(ids.length);
    expect([...ids].sort()).toEqual(CL.map((c) => c.id).sort());
    expect(SIM_GROUPS.map((g) => g.no)).toEqual(SIM_GROUPS.map((_, i) => i + 1));
  });
});
