import { describe, expect, it } from 'vitest';
import { CASE_VARIANTS, CHANCE_CARDS, CLINICAL_CASES, DISEASES, GROUPS, RULES, caseText, caseVariants } from '../src/engine/data';
import { BOARD, groupSquares } from '../src/engine/board';
import { rentTable } from '../src/engine/engine';

describe('Data sesuai proposal (Tabel 2.1–2.4)', () => {
  it('memiliki tepat 22 penyakit dengan harga sesuai Tabel 2.1', () => {
    const expected: [string, number, number][] = [
      ['Infark Miokard Akut', 1, 60], ['Gagal Jantung', 1, 60],
      ['Asma', 2, 100], ['Penyakit Paru Obstruktif Kronik (PPOK)', 2, 100], ['Pneumonia', 2, 120],
      ['Diabetes Melitus Tipe 2', 3, 140], ['Hipertiroidisme Graves', 3, 140], ['Sindrom Cushing', 3, 160],
      ['Hepatitis B', 4, 180], ['Sirosis Hati', 4, 180], ['Ulkus Peptikum', 4, 200],
      ['Penyakit Ginjal Kronis', 5, 220], ['Sindrom Nefrotik', 5, 220], ['Batu Saluran Kemih', 5, 240],
      ['Stroke Iskemik', 6, 260], ['Epilepsi', 6, 260], ['Meningitis Bakterial', 6, 280],
      ['Anemia Defisiensi Besi', 7, 300], ['Tuberkulosis Paru', 7, 300], ['Demam Berdarah Dengue', 7, 320],
      ['Artritis Reumatoid', 8, 350], ['Osteoporosis', 8, 400],
    ];
    expect(DISEASES).toHaveLength(22);
    expected.forEach(([name, group, price], i) => {
      expect(DISEASES[i].no).toBe(i + 1);
      expect(DISEASES[i].name).toBe(name);
      expect(DISEASES[i].group).toBe(group);
      expect(DISEASES[i].price).toBe(price);
      expect(DISEASES[i].summary.length).toBeGreaterThan(40);
    });
  });

  it('memiliki 8 kelompok sistem organ dengan biaya modul sesuai Tabel 2.4', () => {
    expect(Object.values(GROUPS).map((g) => [g.name, g.moduleCost])).toEqual([
      ['Kardiovaskular', 50], ['Respirasi', 50], ['Endokrin dan Metabolik', 100], ['Gastrointestinal dan Hati', 100],
      ['Ginjal', 150], ['Saraf', 150], ['Hematologi dan Infeksi', 200], ['Muskuloskeletal', 200],
    ]);
  });

  it('memiliki 22 kartu kasus klinis, satu untuk setiap penyakit, lengkap dengan kunci jawaban (Tabel 2.2)', () => {
    expect(CLINICAL_CASES).toHaveLength(22);
    const ids = new Set(CLINICAL_CASES.map((c) => c.diseaseId));
    expect(ids.size).toBe(22);
    for (const d of DISEASES) expect(ids.has(d.id)).toBe(true);
    for (const c of CLINICAL_CASES) {
      expect(c.vignette.length).toBeGreaterThan(20);
      expect(c.question.endsWith('?')).toBe(true);
      expect(c.answer.length).toBeGreaterThan(20);
    }
    const ima = CLINICAL_CASES[0];
    expect(ima.vignette).toBe('Pria 58 tahun datang dengan nyeri dada seperti tertindih lebih dari 30 menit, keringat dingin, dan EKG menunjukkan elevasi segmen ST.');
    expect(ima.question).toBe('Apa mekanisme dasarnya?');
    expect(ima.answer).toBe('Ruptur plak aterosklerotik memicu trombus yang menyumbat arteri koroner sehingga terjadi nekrosis miokard.');
  });

  it('setiap kartu kasus klinis punya 5 variasi soal; variasi 1 = teks Tabel 2.2', () => {
    expect(CASE_VARIANTS).toBe(5);
    const all = new Set<string>();
    for (const c of CLINICAL_CASES) {
      const vs = caseVariants(c.no);
      expect(vs).toHaveLength(5);
      expect(vs[0]).toEqual({ vignette: c.vignette, question: c.question, answer: c.answer, variant: 0 });
      vs.forEach((t, i) => {
        expect(t.variant).toBe(i);
        expect(t.vignette.length).toBeGreaterThan(20);
        expect(t.question.endsWith('?')).toBe(true);
        expect(t.answer.length).toBeGreaterThan(20);
        expect(all.has(t.vignette)).toBe(false);
        expect(all.has(t.answer)).toBe(false);
        all.add(t.vignette);
        all.add(t.answer);
      });
    }
    expect(all.size).toBe(22 * 5 * 2);
    // nilai di luar jangkauan jatuh ke teks proposal
    expect(caseText(1, 99).answer).toBe(CLINICAL_CASES[0].answer);
  });

  it('memiliki tepat 10 kartu kesempatan sesuai Tabel 2.3', () => {
    expect(CHANCE_CARDS).toHaveLength(10);
    expect(CHANCE_CARDS.map((c) => c.effect.kind)).toEqual([
      'collect', 'collect', 'skipTurn', 'advanceToStart', 'nearestLab', 'back', 'pay', 'collectFromEach', 'freeIsolation', 'goToIsolation',
    ]);
    expect(CHANCE_CARDS[0].effect).toEqual({ kind: 'collect', amount: 100 });
    expect(CHANCE_CARDS[1].effect).toEqual({ kind: 'collect', amount: 150 });
    expect(CHANCE_CARDS[3].effect).toEqual({ kind: 'advanceToStart', amount: 200 });
    expect(CHANCE_CARDS[5].effect).toEqual({ kind: 'back', steps: 3 });
    expect(CHANCE_CARDS[6].effect).toEqual({ kind: 'pay', amount: 50 });
    expect(CHANCE_CARDS[7].effect).toEqual({ kind: 'collectFromEach', amount: 20 });
  });

  it('papan terdiri atas tepat 40 petak dengan komposisi proposal', () => {
    expect(BOARD).toHaveLength(40);
    const count = (t: string) => BOARD.filter((b) => b.type === t).length;
    expect(count('disease')).toBe(22);
    expect(count('lab')).toBe(4);
    expect(count('facility')).toBe(2);
    expect(count('clinical')).toBe(3);
    expect(count('chance')).toBe(3);
    expect(count('fee')).toBe(2);
    expect([BOARD[0].name, BOARD[10].name, BOARD[20].name, BOARD[30].name]).toEqual(['Mulai', 'Ruang Isolasi', 'Ruang Istirahat Jaga', 'Masuk Isolasi']);
    expect(BOARD.filter((b) => b.type === 'lab').map((b) => [b.name, b.price])).toEqual([
      ['Lab Hematologi', 200], ['Lab Kimia Klinik', 200], ['Lab Mikrobiologi', 200], ['Lab Patologi Anatomi', 200],
    ]);
    expect(BOARD.filter((b) => b.type === 'facility').map((b) => [b.name, b.price])).toEqual([['Ruang Radiologi', 150], ['Apotek', 150]]);
    expect(BOARD.filter((b) => b.type === 'fee').map((b) => [b.name, b.fee]).sort()).toEqual([['Biaya Praktikum', 200], ['Biaya Ujian', 100]]);
    // Setiap penyakit muncul tepat sekali
    expect(new Set(BOARD.filter((b) => b.diseaseId).map((b) => b.diseaseId)).size).toBe(22);
    // Kelompok berurutan searah jarum jam dan harga tidak menurun
    const prices = BOARD.filter((b) => b.type === 'disease').map((b) => b.price!);
    expect([...prices].sort((a, b) => a - b)).toEqual(prices);
  });

  it('tabel sewa sesuai Tabel 2.4 (sewa dasar 10%, sewa set 20%, modul +20%, sertifikat 150%)', () => {
    for (const g of [1, 2, 3, 4, 5, 6, 7, 8] as const) {
      for (const i of groupSquares(g)) {
        const price = BOARD[i].price!;
        const t = rentTable(i);
        expect(t.base).toBe(price / 10);
        expect(t.set).toBe(price / 5);
        expect(t.modules[3]).toBe(price); // 4 modul = 100%
        expect(t.certificate).toBe(price * 1.5);
      }
    }
    // Contoh eksplisit Tabel 2.4: Kardiovaskular 60 → sewa dasar 6, sewa set 12
    const ima = rentTable(1);
    expect([ima.base, ima.set]).toEqual([6, 12]);
    const osteo = rentTable(39);
    expect([osteo.base, osteo.set]).toEqual([40, 80]);
    expect(RULES.startingCoins).toBe(1500);
  });
});
