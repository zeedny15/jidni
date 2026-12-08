import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { readSav } from '../src/lib/sav';

for (const f of ['u.sav', 'c.sav']) it(`baca ${f}`, () => {
  const b = readFileSync(new URL(`./${f}`, import.meta.url));
  const ds = readSav(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), f);
  expect(ds.variables.map((v) => v.name)).toEqual(['patid', 'gender', 'age', 'name', 'cost']);
  const g = ds.variables[1];
  expect(g.label).toBe('Gender'); expect(g.values).toEqual({ '1': 'Male', '2': 'Female' }); expect(g.measure).toBe('nominal');
  expect(ds.variables[2].missing).toEqual([80]);
  expect(ds.rows.length).toBe(5);
  expect(ds.rows[0]).toEqual([1, 1, 55.5, 'Ani', 12000.25]);
  expect(ds.rows[2][3]).toBe('Citra Lestari');
  expect(ds.rows[1][4]).toBeNull(); expect(ds.rows[4][1]).toBeNull();
});
