// Generator DATA SIMULASI. Bukan isi database asli stroke_valid.sav / diabetes_cost.
// Pola hubungan sengaja dirancang (lihat komentar) agar hasil analisis masuk akal secara klinis.
import { logistic, rng } from '../lib/rng';
import { Cell, Dataset, makeVar } from './types';

const YESNO = { '1': 'Yes', '2': 'No' };
export const DEFAULT_SEED = { stroke: 20241, diabetes: 20252 };

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

export type Shape = 'skewed' | 'normal';

export function generateStroke(seed = DEFAULT_SEED.stroke, n = 200, shape: Shape = 'skewed'): Dataset {
  const r = rng(seed);
  const variables = [
    makeVar({ name: 'patid', label: 'Patient ID', width: 8, columns: 7, role: 'none' }),
    makeVar({ name: 'hospsize', label: 'Hospital size', values: { '1': 'Small', '2': 'Medium', '3': 'Large' }, measure: 'ordinal' }),
    makeVar({ name: 'gender', label: 'Gender', values: { '1': 'Male', '2': 'Female' }, measure: 'nominal' }),
    makeVar({ name: 'age', label: 'Age (years)', measure: 'scale' }),
    makeVar({ name: 'smoker', label: 'Smokers', values: YESNO, measure: 'nominal' }),
    makeVar({ name: 'active', label: 'Physical activity', values: YESNO, measure: 'nominal' }),
    makeVar({ name: 'diabetic', label: 'Diabetes', values: YESNO, measure: 'nominal' }),
    makeVar({ name: 'bp', label: 'Hypertension', values: YESNO, measure: 'nominal' }),
    makeVar({ name: 'obesity', label: 'Obesity', values: YESNO, measure: 'nominal', role: 'target' }),
    makeVar({ name: 'los', label: 'Length of stay (days)', measure: 'scale' }),
    makeVar({ name: 'cost', label: 'Total treatment cost (USD)', width: 10, decimals: 0, columns: 10, measure: 'scale' }),
  ];
  const rows: Cell[][] = [];
  for (let i = 0; i < n; i++) {
    const hospsize = r.pick([1, 2, 3], [0.27, 0.43, 0.3]);
    const male = r.bern(0.53);
    const gender = male ? 1 : 2;
    // Perokok: lebih banyak pada laki-laki
    const smoke = r.bern(logistic(-0.9 + 0.8 * male));
    // Usia: perokok rata-rata ~5 tahun lebih muda (distribusi mendekati normal)
    const age = Math.round(clamp(r.normal(70 - 5 * smoke, 9.5), 38, 96));
    // Aktivitas fisik menurun dengan usia
    const act = r.bern(logistic(-0.1 - 0.035 * (age - 68)));
    const dm = r.bern(logistic(-1.15 + 0.025 * (age - 68) + 0.5 * (1 - act)));
    const bp = r.bern(logistic(0.3 + 0.03 * (age - 68) + 0.4 * dm));
    // Obesitas: kuat terkait inaktivitas, sedang terkait DM, lemah terkait merokok, ~tidak terkait gender
    const ob = r.bern(logistic(-1.55 + 1.15 * (1 - act) + 0.75 * dm + 0.3 * smoke + 0.05 * (1 - male)));
    const los = Math.max(1, Math.round(Math.exp(r.normal(1.9 + 0.15 * dm + 0.006 * (age - 68), 0.45))));
    // Biaya: miring ke kanan (lognormal), lebih tinggi pada DM & RS besar
    const lc = 9.45 + 0.32 * dm + 0.08 * (hospsize - 2) + 0.005 * (age - 68) + 0.05 * los;
    let cost: number | null = shape === 'skewed'
      ? Math.round(Math.exp(r.normal(lc, 0.42)) / 10) * 10
      : Math.round(Math.max(1500, r.normal(16000 + 5200 * dm + 900 * (hospsize - 2) + 60 * (age - 68), 3800)) / 10) * 10;
    if (r.next() < 0.015) cost = null; // beberapa sel kosong (system-missing) seperti data rekam medis nyata
    rows.push([i + 1, hospsize, gender, age, smoke ? 1 : 2, act ? 1 : 2, dm ? 1 : 2, bp ? 1 : 2, ob ? 1 : 2, los, cost]);
  }
  return {
    key: 'stroke', fileName: 'stroke_valid.sav', simulated: true, seed, variables, rows,
    note: 'DATA SIMULASI — dibuat oleh SPSS Master Lab untuk latihan. Bukan isi file stroke_valid.sav asli dari IBM SPSS.',
  };
}

export function generateDiabetes(seed = DEFAULT_SEED.diabetes, n = 150, shape: Shape = 'skewed'): Dataset {
  const r = rng(seed);
  const variables = [
    makeVar({ name: 'id', label: 'Patient ID', columns: 6, role: 'none' }),
    makeVar({ name: 'age', label: 'Age (years)', measure: 'scale' }),
    makeVar({ name: 'gender', label: 'Gender', values: { '1': 'Male', '2': 'Female' }, measure: 'nominal' }),
    makeVar({ name: 'bmi', label: 'Body mass index (kg/m2)', decimals: 1, measure: 'scale' }),
    makeVar({ name: 'duration', label: 'Duration of diabetes (years)', measure: 'scale' }),
    makeVar({ name: 'glucose', label: 'Fasting blood glucose (mg/dL)', measure: 'scale' }),
    makeVar({ name: 'glucose_fu', label: 'Fasting glucose at 3-month follow-up (mg/dL)', columns: 10, measure: 'scale' }),
    makeVar({ name: 'cost', label: 'Annual treatment cost (USD)', width: 10, columns: 10, measure: 'scale', role: 'target' }),
  ];
  const rows: Cell[][] = [];
  for (let i = 0; i < n; i++) {
    const age = Math.round(clamp(r.normal(56, 10.5), 25, 88));
    const male = r.bern(0.48);
    const bmi = Math.round(clamp(r.normal(27.5, 4.3), 17, 45) * 10) / 10;
    const duration = Math.max(0, Math.round(r.normal(0.18 * (age - 30), 3.5)));
    // Glukosa puasa: miring ke kanan (lognormal) — sengaja tidak normal
    const glucose = shape === 'skewed'
      ? Math.round(clamp(Math.exp(r.normal(5.0 + 0.012 * (bmi - 27.5) + 0.006 * duration, 0.3)), 75, 480))
      : Math.round(clamp(r.normal(155 + 1.6 * (bmi - 27.5) + 0.8 * duration, 32), 75, 480));
    const glucoseFu = Math.round(clamp(glucose - r.normal(14 + 0.08 * (glucose - 150), 18), 70, 450));
    // Biaya: naik bersama glukosa (sedang) & usia (lemah), miring ke kanan
    const cost = shape === 'skewed'
      ? Math.round(Math.exp(r.normal(7.55 + 0.0042 * (glucose - 150) + 0.0065 * (age - 56) + 0.012 * duration, 0.36)) / 5) * 5
      : Math.round(Math.max(300, r.normal(2100 + 9.5 * (glucose - 155) + 14 * (age - 56) + 20 * duration, 520)) / 5) * 5;
    rows.push([i + 1, age, male ? 1 : 2, bmi, duration, glucose, glucoseFu, cost]);
  }
  return {
    key: 'diabetes', fileName: 'diabetes_cost.sav', simulated: true, seed, variables, rows,
    note: 'DATA SIMULASI — dibuat oleh SPSS Master Lab untuk latihan. Bukan isi file diabetes_cost asli dari IBM SPSS.',
  };
}

export function generate(key: 'stroke' | 'diabetes', seed?: number, n?: number, shape: Shape = 'skewed'): Dataset {
  const d = key === 'stroke' ? generateStroke(seed, n, shape) : generateDiabetes(seed, n, shape);
  if (shape === 'normal') d.note += ' Varian distribusi: mendekati normal.';
  return d;
}
