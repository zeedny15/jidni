// FASE 1 — Bank soal lengkap hasil analisis 20 slide PPT "Praktikum V SPSS Kapita Selekta 2".
export const SLIDES: { no: number; text: string; soal?: 1 | 2 | 3 | 4; blanks?: string }[] = [
  { no: 1, text: 'Judul: Praktikum V SPSS' },
  { no: 2, text: 'Untuk ujian berikut gunakan database stroke_valid.sav. Caranya: Program File → IBM → SPSS → Statistics → 24 → Samples → English' },
  { no: 3, text: 'SOAL 1', soal: 1 },
  { no: 4, text: 'Deskriptif: apa yang seharusnya diisi dalam tabel deskriptif (Hospital size, Gender, Diabetes, Obesity n(%); Age)', soal: 1, blanks: '1–10' },
  { no: 5, text: 'SOAL 2', soal: 2 },
  { no: 6, text: 'Seorang peneliti ingin mengetahui hubungan gender, physical activity, smokers, diabetes dengan obesity. Isilah tabel berikut!', soal: 2 },
  { no: 7, text: 'Tabel Obesity Yes(n)/No(n), Nilai p, Uji, OR untuk Gender (Male/Female) dan Physical activity (Yes/No). "Lakukan uji bivariat untuk faktor risiko yang lain"', soal: 2, blanks: '11–24' },
  { no: 8, text: 'Tabel yang sama untuk Smokers (Yes/No) dan Diabetes (Yes/No)', soal: 2, blanks: '25–38' },
  { no: 9, text: '39. Tuliskan nilai OR dan nilai CI-nya hubungan antara physical activity dan obesity! 40. Apa maknanya?', soal: 2, blanks: '39–40' },
  { no: 10, text: 'SOAL 3', soal: 3 },
  { no: 11, text: 'Perbedaan Diabetes (kategorik) dengan biaya perawatan (numerik): Cost (total treatment) untuk Diabetes Yes / No', soal: 3, blanks: '41–42' },
  { no: 12, text: '43. Uji statistik apa yang sebaiknya digunakan? 44. Mengapa? 45. Berapa nilai p? Apa maknanya?', soal: 3, blanks: '43–45' },
  { no: 13, text: 'Riwayat merokok (kategorik) dengan Age (numerik): Age untuk Smokers Yes / No', soal: 3, blanks: '46–47' },
  { no: 14, text: '48. Uji apa yang sebaiknya digunakan? 49. Mengapa? 50. Berapa nilai p? Apa maknanya?', soal: 3, blanks: '48–50' },
  { no: 15, text: 'SOAL 4 — Gunakan file diabetes_cost (Program File → IBM → SPSS → Statistics → 24 → Samples → English)', soal: 4 },
  { no: 16, text: 'Korelasi kadar gula dengan Cost. Sajikan dalam tabel Variabel | Nilai: Glucose, Cost', soal: 4, blanks: '51–52' },
  { no: 17, text: '53. Nilai korelasi (r) glucose–cost? 54. Nilai p? Makna r dan p? 55. Uji apa dan mengapa?', soal: 4, blanks: '53–55' },
  { no: 18, text: 'Korelasi usia dengan Cost. Tabel Variabel | Nilai: Usia, Cost', soal: 4, blanks: '56–57' },
  { no: 19, text: '58. Nilai korelasi (r) usia–cost? 59. Nilai p? Makna r dan p? 60. Uji apa dan mengapa?', soal: 4, blanks: '58–60' },
  { no: 20, text: 'SELESAI' },
];

export const SOALS = [
  { id: 'soal1' as const, n: 1, title: 'Statistik Deskriptif', dataset: 'stroke_valid.sav', blanks: '1–10', tutorials: ['soal1-freq', 'soal1-age'], menu: 'Analyze → Descriptive Statistics → Frequencies / Explore' },
  { id: 'soal2' as const, n: 2, title: 'Analisis Bivariat & Odds Ratio', dataset: 'stroke_valid.sav', blanks: '11–40', tutorials: ['soal2-gender', 'soal2-active', 'soal2-smoker', 'soal2-diabetes'], menu: 'Analyze → Descriptive Statistics → Crosstabs (Chi-square, Risk)' },
  { id: 'soal3' as const, n: 3, title: 'Perbandingan Dua Kelompok', dataset: 'stroke_valid.sav', blanks: '41–50', tutorials: ['soal3-cost', 'soal3-age'], menu: 'Explore (normalitas) → Independent T-Test / Mann-Whitney' },
  { id: 'soal4' as const, n: 4, title: 'Analisis Korelasi', dataset: 'diabetes_cost', blanks: '51–60', tutorials: ['soal4-glucose', 'soal4-age'], menu: 'Explore (normalitas) → Correlate → Bivariate' },
];
