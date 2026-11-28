# METLIT JIDNI — SPSS Interactive Learning Simulator

Simulator IBM SPSS Statistics berbasis web untuk mahasiswa kedokteran yang belajar biostatistik dari nol,
dibangun dari seluruh materi e-book **METLIT JIDNI — Biostatistik & Pengolahan Data dengan IBM SPSS (Blok HIS & CVS)**.

> **Semua dataset = SIMULASI.** Angka bukan hasil penelitian nyata dan tidak boleh dikutip sebagai temuan klinis.
> Antarmuka meniru alur kerja IBM SPSS Statistics untuk tujuan edukasi (bukan produk IBM).

## Cara membuka

| Cara | Langkah |
|---|---|
| **Tanpa instalasi** | Buka `../spss/index.html` (satu berkas, bisa diklik dua kali / dibuka offline). |
| **Mode pengembangan** | `cd spss-simulator && npm install && npm run dev` → buka alamat yang ditampilkan (default http://localhost:5173). |
| **Build produksi** | `npm run build` → folder `dist/` (multi-file, `base: ./`, siap di-host di GitHub Pages/hosting statis). |
| **Build satu berkas** | `npm run build:single` → menulis ulang `../spss/index.html`. |
| **Unit test** | `npm test` (48 uji: engine vs angka e-book, engine vs SciPy/statsmodels, runner, konten). |

Membutuhkan Node.js ≥ 18. Progres belajar, dataset, dan output tersimpan otomatis di browser (localStorage).

## Fitur

**SPSS Simulator** (tampilan desktop ala IBM SPSS Statistics for Windows)
- Menu bar lengkap & berfungsi: File · Edit · View · Data · Transform · Analyze · Graphs · Utilities · Extensions · Window · Help.
- Toolbar (Open, Save, Print, Recall dialog, Undo/Redo, Go to Case/Variable, Find, Insert Cases/Variable, Split, Weight, Select, Value Labels).
- **Data View**: grid virtual, edit sel langsung (Enter/Tab/panah, F2), copy–paste dari/ke Excel, klik kanan (Sort, Insert, Clear), label nilai, baris terfilter dicoret, kolom `var` kosong otomatis menjadi variabel baru.
- **Variable View**: Name, Type, Width, Decimals, Label, Values, Missing, Columns, Align, Measure, Role — perubahan langsung tercermin di Data View; validasi nama variabel ala SPSS.
- **Data**: Sort Cases, Select Cases (If/Random/Range, filter atau delete), Split File, Weight Cases, Merge Files (Add Cases/Variables), Identify Duplicate Cases.
- **Transform**: Compute Variable (parser ekspresi + fungsi MEAN, SUM, SQRT, LN, RND, …; If…), Recode into Same/Different Variables (Old and New Values: value, range, LOWEST/HIGHEST, ELSE, SYSMIS), Automatic Recode.
- **File**: New, Open/Import (CSV, Excel .xlsx/.xls, proyek `.jidni.json`), Save proyek, Export (Excel, CSV, output HTML), Print. Undo/Redo 100 langkah.
- **Dialog analisis** menyerupai SPSS: daftar variabel + tombol panah + kotak target, sub-dialog (Statistics…, Options…, Define Groups…, Post Hoc…, Categorical…, Plots…), tombol **OK · Paste · Reset · Cancel · Help**. *Paste* menulis sintaks SPSS ke Syntax Editor dan dapat dijalankan ulang (▶ Run).
- **Output Viewer**: outline tree, pivot table bergaya SPSS (dapat dipilih, Copy ke Word/Excel, Export CSV/HTML, Delete), grafik SVG (histogram + kurva normal, Normal/Detrended Q-Q, P-P, boxplot dengan outlier, scatter + fit line, bar, pie, means plot), catatan Weight/Filter/Split.
- **Interpretation Assistant**: dari output aktual — angka yang dibaca, letaknya di tabel, maknanya, perbandingan dengan α, keputusan H0, kesimpulan, contoh kalimat laporan ilmiah, dan peringatan (mis. normalitas tidak cukup dari p saja).
- Format angka: koma/titik desimal, nol di depan, p sangat kecil ditampilkan **<0,001** (bukan 0,000), α 0,05/0,01/0,10.

**Analisis (Analyze)** — dihitung oleh statistical engine pada data pengguna (tidak ada hasil statis):

| Kelompok | Prosedur |
|---|---|
| Descriptive Statistics | Frequencies (statistik + tabel + bar/pie/histogram), Descriptives (+ Z-score), Explore (Descriptives, 5% trimmed mean, IQR, skewness/kurtosis + SE, Tests of Normality K-S Lilliefors & Shapiro-Wilk, histogram, Q-Q, boxplot; Factor List), Crosstabs, Q-Q Plots |
| Compare Means | Means, One-Sample T, Independent-Samples T (+ Levene), Paired-Samples T, One-Way ANOVA (Levene, Welch, Post Hoc Tukey/Bonferroni/LSD/Scheffe/Games-Howell, means plot) |
| Nonparametric (Legacy) | Chi-square GOF, 1-Sample K-S, Mann-Whitney U (Asymp. + Exact Sig.), Kruskal-Wallis H (+ pairwise Mann-Whitney Bonferroni), Wilcoxon, Sign, McNemar, Friedman |
| Crosstabs | Pearson χ², Continuity Correction, Likelihood Ratio, Fisher's Exact (2×2), Linear-by-Linear, expected count & footnote, Phi/Cramér's V, Risk Estimate (OR & RR + CI 95%) |
| Correlate | Pearson, Spearman, Kendall's tau-b, point-biserial, Partial (+ zero-order) |
| Regression | Linear (Model Summary, ANOVA, Coefficients, Beta, CI, Tolerance/VIF, Durbin-Watson, residual plots, Save PRE/RES), Binary Logistic (Omnibus, −2LL, Cox & Snell, Nagelkerke, Hosmer-Lemeshow, Classification Table, Exp(B) + CI, Categorical First/Last) |
| Scale | Reliability Analysis: Cronbach's Alpha (+ standardized), Item/Scale statistics, Inter-item correlations, Item-Total Statistics |
| Power Analysis | Besar sampel Bab 13: Slovin, estimasi proporsi, estimasi rerata, beda dua rerata, beda dua proporsi, koreksi drop-out |

**Belajar**
- **Tutorial Center** — 22 tutorial klik-demi-klik yang terhubung ke simulator: tombol target disorot, penunjuk animasi, kartu penjelasan, tips & kesalahan umum, progress bar, Next/Previous, **auto-lanjut** saat langkah benar dilakukan (diperiksa dari state simulator).
- **Learning Materials** — 15 bab mengikuti struktur e-book (tujuan, "penjelasan paling sederhana", teori, analogi, tabel, kasus kedokteran, Variable View, dataset latihan, langkah klik, **output yang dihitung langsung**, interpretasi, kalimat laporan, kesalahan umum, ringkasan, kuis + pembahasan, checklist).
- **Practice Lab** — 15 praktikum Beginner/Intermediate/Advanced; sistem memeriksa variabel yang dibuat, data yang dimasukkan, uji yang dipilih (memberi feedback bila salah uji), pengaturan dialog (mis. Weight Cases, Collinearity), dan jawaban interpretasi yang kuncinya dihitung engine.
- **Case Library** — dataset simulasi A–M, R, data mentah & bersih Bab 15 (+ satu dataset latihan Recode tambahan, diberi label).
- **CBT & OSPE** — bank soal pilihan ganda (soal CBT Metpen 2025 dari e-book, kuis tiap bab, pemilihan uji, OR/RR, membaca output) dengan timer, navigasi, tanda ragu, pembahasan; 6 stasiun OSPE berisi tabel output aktual.
- **Progress & Scores**, **Settings** (Edit → Options).

## Arsitektur & keputusan teknis

Prompt merekomendasikan backend Python (FastAPI + SciPy). Aplikasi ini memilih **statistical engine TypeScript yang berjalan di browser** agar:
1. dapat dibuka **offline** sebagai satu berkas HTML atau di-host statis (GitHub Pages) tanpa server;
2. setiap klik OK langsung menghitung ulang dari data pengguna tanpa latensi jaringan.

Ketepatan dijaga dengan **validasi dua lapis**: (a) terhadap seluruh angka output e-book, (b) terhadap SciPy/statsmodels pada data acak (`tests/ref/make_scipy_ref.py` menghasilkan fixture; Python hanya dipakai saat pengujian).

```
spss-simulator/
  src/engine/        distribusi (t, F, χ², normal, studentized range), deskriptif, normalitas (Shapiro-Wilk Royston/AS R94,
                     K-S Lilliefors Dallal-Wilkinson), uji beda, nonparametrik, crosstabs/Fisher, korelasi, OLS, logistik (IRLS),
                     reliabilitas, besar sampel
  src/data/          model dataset & variabel, parser ekspresi, transformasi (compute, recode, sort, select, merge…), impor/ekspor, Case Library
  src/analysis/      spesifikasi analisis, runner → pivot table/grafik + Interpretation Assistant, generator sintaks SPSS
  src/ui/            shell SPSS (menu, toolbar, grid, dialog), Output Viewer, tutorial overlay, halaman belajar
  src/content/       materi 15 bab, skrip tutorial, praktikum, bank CBT/OSPE, teks Help dialog
  tests/             uji engine vs e-book & SciPy, runner, integritas konten
```

Stack: React 18 + TypeScript, Vite, Tailwind CSS, Zustand (state + undo/redo), SheetJS (Excel), Vitest, Playwright (uji UI).

## Validasi terhadap e-book (contoh)

| Bab | Analisis | Engine = e-book |
|---|---|---|
| 3 | Frequencies IMT (A) | mean 24,62; SD 2,924; variance 8,549 |
| 4 | Shapiro-Wilk / K-S (A) | IMT W 0,951 p 0,659; CRP W 0,773 p 0,005; K-S CRP 0,269 p 0,017; 0,200* |
| 6 | Independent t (B) | Levene F 0,797 p 0,384; t 2,758 p 0,013; Welch df 16,735 |
| 6 | Paired t (C) | −1,210; t −15,218; CI −1,390 s.d. −1,030 |
| 6 | ANOVA + Tukey (D) | F 5,776 p 0,014; A–C p 0,010 (CI 7,624–57,042) |
| 6 | Mann-Whitney / Wilcoxon / KW | U 8, Z −2,521, exact 0,010; Z −2,293 p 0,022; H 9,088 p 0,011 |
| 7 | Chi-square / Fisher | χ² 9,890; Yates 8,615; LR 10,134; OR 0,250 (0,103–0,607); Fisher 0,119 |
| 8 | Regresi (A, R) | R² 0,615; B 1,918; Adj R² 0,807; VIF 1,254/1,335/1,248 |
| 9 | Logistik (J) | −2LL 85,368; Nagelkerke 0,161; Exp(B) 4,500 (1,618–12,512) |
| 10–11 | Validitas/Reliabilitas (K) | α 0,852 (std 0,860); P5 r −0,010, α if deleted 0,942 |
| 12 | Korelasi | Pearson 0,784; Spearman −0,970; tau-b 0,682 p 0,012; partial 0,846 df 12 |
| 13 | Besar sampel | 223, 286, 81, 62, 36, 93, 112 |

## Keterbatasan yang diketahui

- Berkas `.sav` biner SPSS belum dapat dibaca di browser — ekspor dari SPSS ke Excel/CSV lalu impor.
- Repeated-measures ANOVA, Two-way ANOVA, dan analisis faktor tidak termasuk (di luar cakupan latihan e-book; Statistics Coach mengarahkan ke Friedman).
- Exact test tersedia untuk Fisher 2×2 dan Mann-Whitney (tanpa koreksi ties, seperti SPSS); tabel lebih besar memakai uji asimptotik.
- Weight Cases memakai frequency weights (bobot pecahan dibulatkan, diberi peringatan).
- Signifikansi K-S memakai aproksimasi Dallal-Wilkinson (sama dengan SPSS); e-book menyebut nilai K-S-nya dari simulasi, hasilnya sama hingga 3 desimal.
