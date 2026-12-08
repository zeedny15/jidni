// Pemetaan "konsep soal" -> nama variabel pada dataset aktif.
// Dataset simulasi sudah cocok; untuk file .sav/.csv asli, pemetaan ditebak otomatis dan bisa diubah di Dataset Library.
import { Dataset } from '../data/types';

export type RoleKey = 'hospsize' | 'gender' | 'diabetes' | 'obesity' | 'age' | 'active' | 'smoker' | 'cost' | 'glucose';

export const ROLE_INFO: Record<'stroke' | 'diabetes', { role: RoleKey; label: string; kind: 'cat' | 'num'; hint: RegExp[] }[]> = {
  stroke: [
    { role: 'hospsize', label: 'Hospital size', kind: 'cat', hint: [/hosp.*size/i, /size/i, /hosp/i] },
    { role: 'gender', label: 'Gender', kind: 'cat', hint: [/^gender$/i, /gender|sex|jenis.?kel/i] },
    { role: 'diabetes', label: 'Diabetes', kind: 'cat', hint: [/diab/i, /\bdm\b/i] },
    { role: 'obesity', label: 'Obesity', kind: 'cat', hint: [/obes/i] },
    { role: 'age', label: 'Age', kind: 'num', hint: [/^age$/i, /^age(?!cat)/i, /usia|umur/i] },
    { role: 'active', label: 'Physical activity', kind: 'cat', hint: [/activ/i, /exerc|physical|aktiv/i] },
    { role: 'smoker', label: 'Smokers', kind: 'cat', hint: [/smok/i, /rokok/i] },
    { role: 'cost', label: 'Cost (total treatment)', kind: 'num', hint: [/^cost$/i, /cost|biaya/i] },
  ],
  diabetes: [
    { role: 'glucose', label: 'Glucose', kind: 'num', hint: [/^glucose$/i, /gluc|gula/i] },
    { role: 'cost', label: 'Cost', kind: 'num', hint: [/^cost$/i, /cost|biaya/i] },
    { role: 'age', label: 'Age / Usia', kind: 'num', hint: [/^age$/i, /^age(?!cat)/i, /usia|umur/i] },
  ],
};

export type RoleMap = Partial<Record<RoleKey, string>>;

export function guessRoles(ds: Dataset, which: 'stroke' | 'diabetes'): RoleMap {
  const out: RoleMap = {};
  for (const r of ROLE_INFO[which]) {
    for (const re of r.hint) {
      const v = ds.variables.find((x) => re.test(x.name)) ?? ds.variables.find((x) => re.test(x.label));
      if (v) { out[r.role] = v.name; break; }
    }
  }
  return out;
}
