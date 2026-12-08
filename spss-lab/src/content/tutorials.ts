// Tutorial klik-demi-klik. Setiap langkah menjawab: Apa yang diklik? Mengapa? Bagaimana membaca hasilnya?
import type { Dataset } from '../data/types';
import { RoleKey, RoleMap } from './roles';
import { bivariate, correlation, fmtNormP, need, normInfo, soal1, twoGroup } from '../analysis/answers';
import { getVar, listwise, vlab } from '../analysis/procedures';
import { id, idPshort } from '../analysis/output';

export interface Snapshot {
  active: string; view: string; dialog: { name: string } | null; dialogMemory: Record<string, any>; dataTab: string; valueLabels: boolean;
}
export interface Step {
  target?: string | string[];
  click: string; // APA yang diklik
  why?: string; // MENGAPA
  read?: string; // BAGAIMANA membaca
  kind?: 'action' | 'read' | 'quiz';
  check?: (payload: any) => boolean;
  autoDone?: (s: Snapshot) => boolean;
  quiz?: { q: string; options: string[]; correct: number; explain: string };
}
export interface Tutorial {
  id: string; soal: 'soal1' | 'soal2' | 'soal3' | 'soal4'; dataset: 'stroke' | 'diabetes';
  title: string; blanks: string; summary: string;
  build: (ctx: { ds: Dataset; roles: RoleMap }) => Step[];
}

const mem = (s: Snapshot, d: string) => (s.dialogMemory[d] ?? {}) as Record<string, any>;
const has = (s: Snapshot, d: string, list: string, v: string) => ((mem(s, d)[list] ?? []) as string[]).includes(v);

// ------------------------------------------------------------ pembentuk langkah
function openData(key: 'stroke' | 'diabetes', file: string): Step {
  return {
    target: `taskbar:${key}`,
    click: `Buka Data Editor untuk **${file}** (klik tab "${file}" di taskbar bawah, atau menu Window → ${file}).`,
    why: 'Analisis SPSS selalu dijalankan pada dataset yang AKTIF. Soal ini memakai ' + file + ', jadi pastikan file itu yang terbuka — kalau salah file, angka yang keluar juga salah.',
    autoDone: (s) => s.active === key && s.view === 'data',
  };
}

function menu(path: string[], why: string, dlg: string): Step[] {
  return path.map((p, i) => {
    const full = path.slice(0, i + 1).join('/');
    const last = i === path.length - 1;
    return {
      target: `menu:${full}`,
      click: i === 0 ? `Klik menu **${p}** di menu bar.` : last ? `Klik **${p}**` : `Arahkan/klik submenu **${p}** ▸`,
      why: i === 0 ? why : last ? 'Kotak dialog prosedur akan terbuka.' : undefined,
      autoDone: last ? (s) => s.dialog?.name === dlg : undefined,
    } as Step;
  });
}

function move(d: string, list: string, listLabel: string, v: string, label: string, why: string): Step[] {
  return [
    {
      target: `${d}:src:${v}`,
      click: `Di daftar variabel kiri, klik **${label}** [${v}].`,
      why,
      autoDone: (s) => mem(s, d).sel === v || has(s, d, list, v),
    },
    {
      target: `${d}:move:${list}`,
      click: `Klik tombol panah ➜ di samping kotak **${listLabel}**.`,
      why: `Variabel ${label} masuk ke kotak ${listLabel}.`,
      autoDone: (s) => has(s, d, list, v),
    },
  ];
}

const chk = (d: string, key: string, label: string, why: string, on = true): Step => ({
  target: `${d}:chk:${key}`,
  click: on ? `Centang ☑ **${label}**.` : `Pastikan **${label}** TIDAK dicentang.`,
  why,
  autoDone: (s) => !!mem(s, d)[key] === on,
});

const sub = (d: string, btn: string, subName: string, why: string): Step => ({
  target: `${d}:btn:${btn}`,
  click: `Klik tombol **${btn}…** di sisi kanan dialog.`,
  why,
  autoDone: (s) => mem(s, d).sub === subName,
});
const cont = (d: string): Step => ({
  target: `${d}:btn:Continue`, click: 'Klik **Continue** untuk kembali ke dialog utama.', why: 'Pilihan di sub-dialog disimpan.',
  autoDone: (s) => !mem(s, d).sub,
});
const ok = (d: string, why = 'SPSS menghitung analisis dan membuka Output Viewer.'): Step => ({ target: `${d}:btn:OK`, click: 'Klik **OK**.', why });
const read = (title: string, click: string, readTxt: string): Step => ({ kind: 'read', target: `out:${title}`, click, read: readTxt });

function lbl(ds: Dataset, name: string) { return vlab(getVar(ds, name).v); }

// ------------------------------------------------------------ tutorial
function crossTut(role: RoleKey, nos: string): Tutorial {
  const names: Record<string, string> = { gender: 'Gender', active: 'Physical activity', smoker: 'Smokers', diabetes: 'Diabetes' };
  return {
    id: `soal2-${role}`, soal: 'soal2', dataset: 'stroke', title: `Soal 2 — ${names[role]} × Obesity (Crosstabs, Chi-Square, OR)`, blanks: nos,
    summary: `Analyze → Descriptive Statistics → Crosstabs: ${names[role]} (Row) × Obesity (Column), Statistics: Chi-square + Risk, Cells: Observed + Expected + Row %.`,
    build: ({ ds, roles }) => {
      const f = need(roles, role), o = need(roles, 'obesity');
      const b = bivariate(ds, roles, role);
      const quizOpts = ['Pearson Chi-Square (baris pertama)', 'Continuity Correction', "Fisher's Exact Test", 'Likelihood Ratio'];
      return [
        openData('stroke', 'stroke_valid.sav'),
        ...menu(['Analyze', 'Descriptive Statistics', 'Crosstabs...'], 'Hubungan dua variabel KATEGORIK dianalisis dengan tabel silang (Crosstabs). Di dalam Crosstabs ada uji Chi-Square dan Odds Ratio.', 'crosstabs'),
        ...move('xt', 'rows', 'Row(s)', f, lbl(ds, f), 'Letakkan FAKTOR RISIKO (paparan) di baris. Dengan begitu OR di tabel Risk Estimate dibaca sebagai "odds obesitas pada kelompok baris pertama dibanding baris kedua".'),
        ...move('xt', 'cols', 'Column(s)', o, lbl(ds, o), 'Letakkan OUTCOME (Obesity) di kolom — sama seperti susunan tabel di PPT (kolom Yes | No).'),
        sub('xt', 'Statistics', 'statistics', 'Uji statistik tidak otomatis keluar; harus diminta lewat sub-dialog Statistics.'),
        chk('xt', 'chisq', 'Chi-square', 'Menghasilkan tabel "Chi-Square Tests" berisi Pearson Chi-Square, Continuity Correction, dan Fisher\'s Exact Test → sumber NILAI p.'),
        chk('xt', 'risk', 'Risk', 'Menghasilkan tabel "Risk Estimate" berisi Odds Ratio beserta Confidence Interval 95% (hanya untuk tabel 2×2).'),
        cont('xt'),
        sub('xt', 'Cells', 'cells', 'Mengatur isi setiap sel tabel silang.'),
        chk('xt', 'observed', 'Observed', 'Jumlah pasien sebenarnya (n) — inilah angka yang diisi ke tabel PPT.'),
        chk('xt', 'expected', 'Expected', 'Untuk mengecek syarat Chi-Square: tidak boleh ada expected count < 5 pada tabel 2×2.'),
        chk('xt', 'row', 'Row (Percentages)', 'Persentase per baris = proporsi obesitas di tiap kelompok faktor risiko; memudahkan membandingkan kelompok.'),
        cont('xt'),
        ok('xt'),
        read(`${b.factorLabel} * ${b.outcomeLabel} Crosstabulation`, 'Lihat tabel **Crosstabulation**.', `Baca baris **Count**. ${b.factorLabel} ${b.rowLabels[0]}: Obesity ${b.colLabels[0]} = ${b.cells[0][0]}, ${b.colLabels[1]} = ${b.cells[0][1]}. ${b.factorLabel} ${b.rowLabels[1]}: ${b.colLabels[0]} = ${b.cells[1][0]}, ${b.colLabels[1]} = ${b.cells[1][1]}. Angka ini mengisi nomor ${nos.split('–')[0]} dst.`),
        read('Chi-Square Tests', 'Lihat catatan kaki **a.** di bawah tabel Chi-Square Tests.', `"${b.cellsLt5} cells have expected count less than 5. The minimum expected count is ${b.minExpected.toFixed(2)}." ${b.cellsLt5 === 0 ? 'Tidak ada sel expected < 5 → syarat Chi-Square TERPENUHI.' : 'Ada sel expected < 5 → syarat Chi-Square TIDAK terpenuhi pada tabel 2×2.'}`),
        {
          kind: 'quiz', click: 'Pertanyaan cek pemahaman', quiz: {
            q: `Berdasarkan expected count tadi, baris mana yang dipakai untuk nilai p hubungan ${b.factorLabel}–Obesity?`,
            options: quizOpts, correct: b.useFisher ? 2 : 0,
            explain: b.useFisher
              ? `Ada sel expected < 5 → gunakan Fisher's Exact Test, Exact Sig. (2-sided) = ${idPshort(b.pFisher)}.`
              : `Semua expected ≥ 5 → gunakan Pearson Chi-Square, Asymp. Sig. (2-sided) = ${idPshort(b.pPearson)}. (Sebagian dosen meminta Continuity Correction untuk 2×2: p = ${idPshort(b.pYates)}. Ikuti konvensi dosenmu.)`,
          },
        },
        read('Risk Estimate', 'Lihat tabel **Risk Estimate**, baris pertama "Odds Ratio for …".', b.spss.or
          ? `OR = ${id(b.spss.or.or, 3)} (IK 95% ${id(b.spss.or.lo, 3)}–${id(b.spss.or.hi, 3)}). Artinya odds ${b.outcomeLabel} = ${b.spss.colOrder[0]} pada kelompok ${b.spss.rowOrder[0]} ${b.spss.or.or > 1 ? 'lebih tinggi' : 'lebih rendah'} ${id(b.spss.or.or, 2)} kali dibanding ${b.spss.rowOrder[1]}. CI ${b.spss.or.lo <= 1 && b.spss.or.hi >= 1 ? 'MENCAKUP 1 → tidak bermakna' : 'TIDAK mencakup 1 → bermakna'}. Abaikan baris "For cohort" (itu Relative Risk untuk studi kohort).`
          : 'OR tidak dapat dihitung karena ada sel bernilai 0.'),
      ];
    },
  };
}

function twoGroupTut(id_: string, testRole: RoleKey, groupRole: RoleKey, nos: string): Tutorial {
  const tName = testRole === 'cost' ? 'Cost' : 'Age';
  const gName = groupRole === 'diabetes' ? 'Diabetes' : 'Smokers';
  return {
    id: id_, soal: 'soal3', dataset: 'stroke', title: `Soal 3 — ${tName} menurut ${gName} (normalitas → T-Test / Mann-Whitney)`, blanks: nos,
    summary: `Explore (uji normalitas per kelompok) → pilih uji → Independent-Samples T-Test atau Mann-Whitney U.`,
    build: ({ ds, roles }) => {
      const t = need(roles, testRole), g = need(roles, groupRole);
      const r = twoGroup(ds, roles, testRole, groupRole);
      const [ga, gb] = r.groups;
      const steps: Step[] = [
        openData('stroke', 'stroke_valid.sav'),
        {
          kind: 'read', click: 'Identifikasi variabel dulu (Variable View).',
          read: `${r.groupLabel} = KATEGORIK nominal, 2 kelompok independen (${ga.label} vs ${gb.label}). ${r.testLabel} = NUMERIK (Scale). Kombinasi "1 kategorik 2 kelompok + 1 numerik" → uji beda 2 mean independen: Independent T-Test (parametrik) ATAU Mann-Whitney (nonparametrik). Penentunya: normalitas data per kelompok.`,
        },
        ...menu(['Analyze', 'Descriptive Statistics', 'Explore...'], 'Explore memberi statistik deskriptif LENGKAP (mean, SD, median, IQR) dan uji normalitas per kelompok — syarat utama memilih uji.', 'explore'),
        ...move('exp', 'deps', 'Dependent List', t, lbl(ds, t), 'Variabel numerik yang akan diperiksa distribusinya.'),
        ...move('exp', 'factor', 'Factor List', g, lbl(ds, g), 'Dengan Factor, normalitas diuji TERPISAH untuk tiap kelompok — karena asumsi t-test berlaku per kelompok.'),
        sub('exp', 'Plots', 'plots', 'Uji normalitas ada di sub-dialog Plots.'),
        chk('exp', 'normality', 'Normality plots with tests', 'Menghasilkan tabel "Tests of Normality" (Kolmogorov-Smirnov & Shapiro-Wilk) + Normal Q-Q plot.'),
        chk('exp', 'histogram', 'Histogram', 'Melihat bentuk distribusi secara visual (simetris seperti lonceng atau miring).'),
        cont('exp'),
        ok('exp'),
        read('Tests of Normality', 'Lihat tabel **Tests of Normality**.', `Aturan praktis: n > 50 → baca Kolmogorov-Smirnov; n ≤ 50 → baca Shapiro-Wilk. Normal bila Sig. > 0,05.\n• ${ga.label} (n=${ga.norm.n}): ${ga.norm.test}, Sig. ${fmtNormP(ga.norm)} → ${ga.norm.normal ? 'NORMAL' : 'TIDAK normal'}.\n• ${gb.label} (n=${gb.norm.n}): ${gb.norm.test}, Sig. ${fmtNormP(gb.norm)} → ${gb.norm.normal ? 'NORMAL' : 'TIDAK normal'}.`),
        {
          kind: 'quiz', click: 'Tentukan uji statistik', quiz: {
            q: `Dengan hasil normalitas tersebut, uji apa yang tepat untuk membandingkan ${r.testLabel} antara ${r.groupLabel} ${ga.label} dan ${gb.label}?`,
            options: ['Independent-Samples T-Test', 'Paired-Samples T-Test', 'Mann-Whitney U', 'Chi-Square'],
            correct: r.chosen === 't' ? 0 : 2,
            explain: r.chosen === 't'
              ? 'Kedua kelompok berdistribusi normal → uji parametrik Independent-Samples T-Test. (Paired salah karena kelompok tidak berpasangan; Chi-Square untuk 2 variabel kategorik.)'
              : 'Minimal satu kelompok TIDAK normal → syarat t-test tidak terpenuhi → uji nonparametrik Mann-Whitney U (alternatif t-test independen). Paired salah karena kelompok tidak berpasangan.',
          },
        },
      ];
      if (r.chosen === 't') {
        steps.push(
          ...menu(['Analyze', 'Compare Means', 'Independent-Samples T Test...'], 'Membandingkan rerata 2 kelompok independen.', 'ttest'),
          ...move('tt', 'test', 'Test Variable(s)', t, lbl(ds, t), 'Variabel numerik yang dibandingkan reratanya.'),
          ...move('tt', 'group', 'Grouping Variable', g, lbl(ds, g), 'Variabel kategorik pembentuk kelompok.'),
          sub('tt', 'Define Groups', 'groups', 'SPSS perlu tahu KODE kedua kelompok (mis. 1 dan 2). Lihat kode di Variable View → Values.'),
          { target: 'tt:field:g1', click: `Isi **Group 1** dengan kode ${ga.code} (${ga.label}).`, why: 'Kelompok pertama.', autoDone: (s) => Number(mem(s, 'tt').g1) === ga.code },
          { target: 'tt:field:g2', click: `Isi **Group 2** dengan kode ${gb.code} (${gb.label}).`, why: 'Kelompok kedua.', autoDone: (s) => Number(mem(s, 'tt').g2) === gb.code },
          cont('tt'),
          ok('tt'),
          read('Group Statistics', 'Lihat tabel **Group Statistics**.', `Isi tabel PPT dengan Mean ± SD: ${ga.label} = ${r.present[0]}; ${gb.label} = ${r.present[1]}.`),
          read('Independent Samples Test', "Lihat kolom **Levene's Test** (Sig.) dulu.", `Levene Sig. = ${idPshort(r.tt.levene.p)} → ${r.leveneEqual ? 'varians SAMA (homogen) → baca baris ATAS "Equal variances assumed"' : 'varians BERBEDA → baca baris BAWAH "Equal variances not assumed"'}. Lalu kolom Sig. (2-tailed) = ${idPshort(r.p)} → ${r.p < 0.05 ? 'ada perbedaan bermakna' : 'tidak ada perbedaan bermakna'}.`),
        );
      } else {
        steps.push(
          ...menu(['Analyze', 'Nonparametric Tests', 'Legacy Dialogs', '2 Independent Samples...'], 'Uji Mann-Whitney ada di Nonparametric Tests → Legacy Dialogs → 2 Independent Samples.', 'mannwhitney'),
          ...move('mw', 'test', 'Test Variable List', t, lbl(ds, t), 'Variabel numerik yang dibandingkan.'),
          ...move('mw', 'group', 'Grouping Variable', g, lbl(ds, g), 'Variabel pembentuk kelompok.'),
          sub('mw', 'Define Groups', 'groups', 'Masukkan kode kedua kelompok.'),
          { target: 'mw:field:g1', click: `Isi **Group 1** = ${ga.code} (${ga.label}).`, autoDone: (s) => Number(mem(s, 'mw').g1) === ga.code },
          { target: 'mw:field:g2', click: `Isi **Group 2** = ${gb.code} (${gb.label}).`, autoDone: (s) => Number(mem(s, 'mw').g2) === gb.code },
          cont('mw'),
          chk('mw', 'mannwhitney', 'Mann-Whitney U (Test Type)', 'Jenis uji nonparametrik untuk 2 kelompok independen.'),
          ok('mw'),
          read('Ranks', 'Lihat tabel **Ranks**.', `Mean Rank ${ga.label} = ${r.mw.meanRank1.toFixed(2)}, ${gb.label} = ${r.mw.meanRank2.toFixed(2)}. Kelompok dengan Mean Rank lebih besar cenderung punya nilai ${r.testLabel} lebih tinggi.`),
          read('Test Statisticsᵃ', 'Lihat tabel **Test Statistics**, baris **Asymp. Sig. (2-tailed)**.', `p = ${idPshort(r.p)} → ${r.p < 0.05 ? 'ada perbedaan bermakna' : 'tidak ada perbedaan bermakna'}. Untuk tabel PPT, sajikan Median (min–max) dari tabel Descriptives di Explore: ${ga.label} = ${r.present[0]}; ${gb.label} = ${r.present[1]}.`),
        );
      }
      return steps;
    },
  };
}

function corrTut(id_: string, xRole: RoleKey, nos: string): Tutorial {
  const xName = xRole === 'glucose' ? 'Glucose' : 'Usia';
  return {
    id: id_, soal: 'soal4', dataset: 'diabetes', title: `Soal 4 — Korelasi ${xName} dengan Cost`, blanks: nos,
    summary: 'Explore (normalitas kedua variabel) → Analyze → Correlate → Bivariate (Pearson atau Spearman).',
    build: ({ ds, roles }) => {
      const x = need(roles, xRole), y = need(roles, 'cost');
      const c = correlation(ds, roles, xRole, 'cost');
      return [
        openData('diabetes', 'diabetes_cost.sav'),
        { kind: 'read', click: 'Identifikasi variabel.', read: `${c.xLabel} dan ${c.yLabel} sama-sama NUMERIK (Scale). Dua variabel numerik → analisis KORELASI. Pearson bila keduanya normal; Spearman bila minimal satu tidak normal (atau data ordinal).` },
        ...menu(['Analyze', 'Descriptive Statistics', 'Explore...'], 'Cek normalitas kedua variabel sebelum memilih Pearson/Spearman.', 'explore'),
        ...move('exp', 'deps', 'Dependent List', x, lbl(ds, x), 'Variabel pertama yang dicek normalitasnya.'),
        ...move('exp', 'deps', 'Dependent List', y, lbl(ds, y), 'Variabel kedua. Factor List dibiarkan KOSONG karena tidak ada kelompok.'),
        sub('exp', 'Plots', 'plots', 'Uji normalitas ada di Plots.'),
        chk('exp', 'normality', 'Normality plots with tests', 'Menghasilkan Tests of Normality.'),
        cont('exp'),
        ok('exp'),
        read('Tests of Normality', 'Lihat tabel **Tests of Normality**.', `n = ${c.n} (> 50) → baca Kolmogorov-Smirnov.\n• ${c.xLabel}: Sig. ${fmtNormP(c.xn)} → ${c.xn.normal ? 'normal' : 'TIDAK normal'}.\n• ${c.yLabel}: Sig. ${fmtNormP(c.yn)} → ${c.yn.normal ? 'normal' : 'TIDAK normal'}.\nUntuk tabel PPT: ${c.xLabel} = ${c.present[0]}; ${c.yLabel} = ${c.present[1]} (mean ± SD jika normal, median (min–max) jika tidak).`),
        {
          kind: 'quiz', click: 'Pilih jenis korelasi', quiz: {
            q: `Korelasi apa yang tepat untuk ${c.xLabel} dengan ${c.yLabel}?`,
            options: ['Pearson', 'Spearman', 'Chi-Square', 'Independent T-Test'], correct: c.method === 'Pearson' ? 0 : 1,
            explain: c.bothNormal ? 'Kedua variabel numerik dan berdistribusi normal → Pearson.' : 'Minimal satu variabel tidak normal → Spearman (berbasis ranking, tidak butuh asumsi normalitas).',
          },
        },
        ...menu(['Analyze', 'Correlate', 'Bivariate...'], 'Korelasi dua variabel numerik.', 'correlations'),
        ...move('cor', 'vars', 'Variables', x, lbl(ds, x), 'Variabel pertama.'),
        ...move('cor', 'vars', 'Variables', y, lbl(ds, y), 'Variabel kedua.'),
        chk('cor', 'pearson', 'Pearson', c.method === 'Pearson' ? 'Koefisien korelasi parametrik.' : 'Matikan Pearson karena data tidak normal (boleh dibiarkan untuk perbandingan, tapi yang DILAPORKAN Spearman).', c.method === 'Pearson'),
        chk('cor', 'spearman', 'Spearman', c.method === 'Spearman' ? 'Korelasi rank (nonparametrik).' : 'Tidak perlu untuk data normal.', c.method === 'Spearman'),
        { target: 'cor:radio:two', click: 'Pastikan Test of Significance = **Two-tailed**.', why: 'Hipotesis dua arah: kita tidak menentukan sebelumnya apakah korelasinya positif atau negatif.', autoDone: (s) => mem(s, 'cor').tails !== 'one' },
        chk('cor', 'flag', 'Flag significant correlations', 'Memberi tanda * (p<0,05) dan ** (p<0,01) pada koefisien yang bermakna.'),
        ok('cor'),
        read(c.method === 'Pearson' ? 'Correlations' : 'Correlations (Nonparametric)', 'Baca sel di perpotongan baris dan kolom kedua variabel.', `${c.method === 'Pearson' ? 'Pearson Correlation (r)' : "Spearman's rho"} = ${id(c.r, 3)}; Sig. (2-tailed) = ${idPshort(c.p)}; N = ${c.n}. Arah ${c.direction}, kekuatan ${c.strength}, ${c.p < 0.05 ? 'bermakna (p < 0,05)' : 'tidak bermakna (p ≥ 0,05)'}.`),
      ];
    },
  };
}

export const TUTORIALS: Tutorial[] = [
  {
    id: 'soal1-freq', soal: 'soal1', dataset: 'stroke', title: 'Soal 1 — Frekuensi variabel kategorik (Hospital size, Gender, Diabetes, Obesity)', blanks: '1–9',
    summary: 'Analyze → Descriptive Statistics → Frequencies: masukkan 4 variabel kategorik → OK. Baca kolom Frequency dan Valid Percent.',
    build: ({ ds, roles }) => {
      const vars: RoleKey[] = ['hospsize', 'gender', 'diabetes', 'obesity'];
      const s1 = soal1(ds, roles);
      return [
        openData('stroke', 'stroke_valid.sav'),
        { kind: 'read', target: 'tab:variable', click: 'Lihat Variable View (tab di kiri bawah) → kolom Measure & Values.', read: 'Hospital size, Gender, Diabetes, Obesity punya Values (kode → label) dan Measure Nominal/Ordinal = KATEGORIK → disajikan n (%). Age bertipe Scale = NUMERIK → disajikan mean ± SD atau median (min–max).' },
        ...menu(['Analyze', 'Descriptive Statistics', 'Frequencies...'], 'Frequencies menghitung jumlah (n) dan persentase (%) tiap kategori — persis yang diminta tabel "n (%)".', 'frequencies'),
        ...vars.flatMap((r) => { const v = need(roles, r); return move('freq', 'vars', 'Variable(s)', v, lbl(ds, v), 'Variabel kategorik yang ingin dihitung frekuensinya.'); }),
        chk('freq', 'table', 'Display frequency tables', 'Tabel frekuensi inilah sumber angka n dan %.'),
        ok('freq'),
        read(s1.labels.hospsize, `Lihat tabel **${s1.labels.hospsize}**.`, `Kolom Frequency = n, kolom Valid Percent = %. ${s1.hospsize.map((c) => `${c.label} = ${c.n} (${id(c.pct, 1)}%)`).join('; ')}. Gunakan Valid Percent (bukan Percent) bila ada data missing.`),
        read(s1.labels.obesity, 'Lakukan hal yang sama untuk Gender, Diabetes, Obesity.', `Gender: ${s1.gender.map((c) => `${c.label} ${c.n} (${id(c.pct, 1)}%)`).join(', ')}. Diabetes: ${s1.diabetes.map((c) => `${c.label} ${c.n} (${id(c.pct, 1)}%)`).join(', ')}. Obesity: ${s1.obesity.map((c) => `${c.label} ${c.n} (${id(c.pct, 1)}%)`).join(', ')}.`),
      ];
    },
  },
  {
    id: 'soal1-age', soal: 'soal1', dataset: 'stroke', title: 'Soal 1 — Deskriptif Age (variabel numerik)', blanks: '10',
    summary: 'Analyze → Descriptive Statistics → Explore: Age → Plots: Normality plots with tests → OK. Normal → mean ± SD; tidak normal → median (min–max).',
    build: ({ ds, roles }) => {
      const a = need(roles, 'age');
      const s1 = soal1(ds, roles);
      const n = normInfo(listwise(ds, [a]).map((r) => r[0]));
      return [
        openData('stroke', 'stroke_valid.sav'),
        ...menu(['Analyze', 'Descriptive Statistics', 'Explore...'], 'Untuk variabel numerik, kita butuh mean, SD, median, min, max SEKALIGUS uji normalitas untuk memutuskan cara penyajian.', 'explore'),
        ...move('exp', 'deps', 'Dependent List', a, lbl(ds, a), 'Variabel numerik yang dideskripsikan.'),
        sub('exp', 'Plots', 'plots', 'Mengaktifkan uji normalitas.'),
        chk('exp', 'normality', 'Normality plots with tests', 'Tabel Tests of Normality menentukan apakah Age disajikan mean ± SD atau median (min–max).'),
        chk('exp', 'histogram', 'Histogram', 'Visualisasi bentuk distribusi.'),
        cont('exp'),
        ok('exp'),
        read('Tests of Normality', 'Lihat **Tests of Normality**.', `n = ${n.n} > 50 → baca Kolmogorov-Smirnov: Sig. ${fmtNormP(n)} → ${n.normal ? 'NORMAL' : 'TIDAK normal'}.`),
        read('Descriptives', 'Lihat tabel **Descriptives**.', `Mean = ${id(s1.ageDesc.mean, 2)}, Std. Deviation = ${id(s1.ageDesc.sd, 2)}, Median = ${id(s1.ageDesc.median, 2)}, Minimum = ${s1.ageDesc.min}, Maximum = ${s1.ageDesc.max}, IQR = ${id(s1.ageDesc.iqr, 2)}. Jawaban nomor 10: **${s1.agePresent}** (${n.normal ? 'mean ± SD karena normal' : 'median (min–max) karena tidak normal'}).`),
      ];
    },
  },
  crossTut('gender', '11–17'),
  crossTut('active', '18–24'),
  crossTut('smoker', '25–31'),
  crossTut('diabetes', '32–38'),
  twoGroupTut('soal3-cost', 'cost', 'diabetes', '41–45'),
  twoGroupTut('soal3-age', 'age', 'smoker', '46–50'),
  corrTut('soal4-glucose', 'glucose', '51–55'),
  corrTut('soal4-age', 'age', '56–60'),
];
