# SPSS MASTER LAB — Kapita Selekta 2

Simulator latihan IBM SPSS Statistics untuk **Praktikum V SPSS Kapita Selekta 2** (soal nomor 1–60).
Bukan produk IBM dan tidak berafiliasi dengan IBM.

Online: https://zeedny15.github.io/jidni/spss/ (setelah branch di-deploy ke GitHub Pages) · Offline: `npm run build:single` → `dist-single/index.html`.

## Isi
| PPT | Materi | Prosedur di simulator |
|---|---|---|
| Soal 1 (no. 1–10) | Deskriptif: Hospital size, Gender, Diabetes, Obesity n(%), Age | Frequencies, Explore/Descriptives |
| Soal 2 (no. 11–40) | Gender/Physical activity/Smokers/Diabetes × Obesity, p, uji, OR + esai 39–40 | Crosstabs + Chi-square + Risk + Cells |
| Soal 3 (no. 41–50) | Cost × Diabetes, Age × Smokers + esai 43–45, 48–50 | Explore (normalitas) → Independent T-Test / Mann-Whitney |
| Soal 4 (no. 51–60) | Glucose–Cost, Usia–Cost (diabetes_cost) + esai 53–55, 58–60 | Explore (normalitas) → Correlate Bivariate (Pearson/Spearman) |

Fitur: menu bar SPSS klasik (File…Help), toolbar, Data View & Variable View yang bisa diedit (copy-paste, insert/hapus,
value labels, missing values, measure), dialog analisis yang meniru SPSS (termasuk sub-dialog), Output Viewer dengan
outline & tabel ala SPSS, histogram/Q-Q/boxplot, tutorial klik-demi-klik (Guided/Practice/Exam), Essay Answer Generator
(4 versi jawaban + Copy), Statistical Decision Guide, Dataset Library, Practice & Exam (lembar jawaban 1–60 dinilai otomatis).

## Data
Dataset bawaan adalah **DATA SIMULASI** (stroke_valid: 200 responden, diabetes_cost: 150 responden) dengan pola hubungan
yang dirancang — bukan isi file asli IBM. File `.sav` asli (tanpa kompresi / kompresi bytecode) maupun `.csv` dapat dibuka
lewat File → Open; pemetaan variabel soal dapat diatur di Dataset Library.

## Mesin statistik
`src/lib/stats.ts` + `src/lib/dist.ts`: deskriptif (persentil HAVERAGE seperti SPSS), Kolmogorov-Smirnov (Lilliefors),
Shapiro-Wilk (Royston), Chi-Square Pearson/Yates/LR/Linear-by-linear, Fisher exact, OR & RR + CI 95% (Woolf),
Levene, t-test (pooled & Welch), paired t, Mann-Whitney (koreksi ties), Pearson, Spearman.
Diuji terhadap `scipy.stats` (`tests/reference.json`).

## Pengembangan
```
npm install
npm run dev          # server pengembangan
npm test             # uji statistik, kunci 1–60, pembaca .sav
npm run build        # hasil ke ../spss (untuk GitHub Pages)
npm run build:single # satu file HTML mandiri di dist-single/
# Uji end-to-end (butuh Playwright + `npx vite preview --port 4173`):
node e2e/tutorials.e2e.cjs   # menjalankan ke-10 tutorial dengan klik nyata
node e2e/editor.e2e.cjs      # edit sel, copy-paste, impor .sav, compute, exam
```
