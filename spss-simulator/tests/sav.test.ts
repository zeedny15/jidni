// Uji pembaca/penulis .sav: membaca berkas buatan pyreadstat dan round-trip tulis→baca.
import { describe, expect, it } from 'vitest';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { readSav, writeSav } from '../src/data/sav';
import { loadCase } from '../src/data/datasets';

describe('SPSS .sav', () => {
  it('membaca berkas pyreadstat (label, value labels, missing, string, nama panjang)', () => {
    const ds = readSav(readFileSync('tests/fixtures/pyreadstat.sav'), 'pyreadstat.sav');
    expect(ds.variables.map((v) => v.name)).toEqual(['id', 'jenis_kelamin_responden', 'skor', 'nama']);
    const [, jk, skor, nama] = ds.variables;
    expect(jk.label).toBe('Jenis kelamin responden');
    expect(jk.values).toEqual([{ value: 1, label: 'Laki-laki' }, { value: 2, label: 'Perempuan' }]);
    expect(jk.measure).toBe('nominal');
    expect(skor.missing.type).toBe('discrete');
    expect(skor.missing.values).toEqual([99]);
    expect(nama.type).toBe('string');
    expect(ds.rows.map((r) => r[skor.id])).toEqual([12.5, null, 7.25, 99, 15]);
    expect(ds.rows.map((r) => r[nama.id])).toEqual(['Budi', 'Siti Aminah', '', 'Rahmat Hidayat Saputra Wibowo', 'Ani']);
    expect(ds.source).toContain('Uji pembaca SAV');
  });
  it('round-trip tulis → baca mempertahankan kamus & data', () => {
    const A = loadCase('X1');
    const back = readSav(writeSav(A), 'x1.sav');
    expect(back.variables.map((v) => [v.name, v.type, v.label, v.measure])).toEqual(A.variables.map((v) => [v.name, v.type, v.label, v.measure]));
    expect(back.variables[2].values).toEqual(A.variables[2].values);
    A.variables.forEach((v, j) => A.rows.forEach((r, i) => expect(back.rows[i][back.variables[j].id]).toEqual(r[v.id])));
    mkdirSync('tests/out', { recursive: true });
    writeFileSync('tests/out/x1.sav', writeSav(A));
    writeFileSync('tests/out/x4.sav', writeSav(loadCase('X4')));
    const raw = readSav(writeSav(A, false));
    expect(raw.rows).toHaveLength(A.rows.length);
    const X4 = loadCase('X4');
    const b4 = readSav(writeSav(X4));
    X4.variables.forEach((v, j) => X4.rows.forEach((r, i) => expect(b4.rows[i][b4.variables[j].id]).toEqual(r[v.id])));
  });
});

import { zipSingle } from '../src/data/io';
describe('ZIP pembungkus', () => {
  it('membuat zip valid berisi .sav', () => {
    mkdirSync('tests/out', { recursive: true });
    writeFileSync('tests/out/x1.zip', zipSingle('x1.sav', writeSav(loadCase('X1'))));
  });
});
