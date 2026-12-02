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
- **Data**: Define Variable Properties (pindai nilai unik → label & measure), Sort Cases, Select Cases (If/Random/Range, filter atau delete), Split File, Weight Cases, Merge Files (Add Cases/Variables), Identify Duplicate Cases, Transpose, Aggregate (tambah variabel atau dataset baru).
- **Transform**: Compute Variable (parser ekspresi + fungsi MEAN, MEDIAN, SUM, SD, SQRT, LN, RND, CDF.NORMAL, IDF.NORMAL, CDF.T, SIG.CHISQ, RV.NORMAL, UPCASE, SUBSTR, CONCAT, …; If…), Count Values within Cases, Recode into Same/Different Variables (Old and New Values: value, range, LOWEST/HIGHEST, ELSE, SYSMIS), Automatic Recode, Visual Binning (equal percentiles/width, mean±SD, histogram + garis potong), Rank Cases (Rank, Percent, Fractional, Ntiles, Normal Blom, Savage; ties Mean/Low/High/Sequential; By), Replace Missing Values (series mean, mean/median titik terdekat, linear interpolation, trend).
- **File**: New, Open/Import (**SPSS `.sav`**, CSV, Excel .xlsx/.xls, proyek `.jidni.json`, sintaks `.sps`), **Save As `.sav`** (dapat dibuka di IBM SPSS Statistics: label variabel, value labels, missing values, measure, nama panjang, kompresi bytecode, UTF-8), Save Project, Save Syntax, Export (SPSS .sav, Excel, CSV, output HTML), Print. Undo/Redo 100 langkah.
- **Syntax Editor yang benar-benar dijalankan**: ketik atau Paste sintaks SPSS lalu **Run All / Run Selection** (Ctrl+R). Interpreter mendukung ±50 perintah — seluruh prosedur Analyze/Graphs di bawah serta COMPUTE, IF, RECODE…INTO, COUNT, RANK, AUTORECODE, RMV, AGGREGATE, SORT CASES, SELECT IF, FILTER, WEIGHT, SPLIT FILE, VARIABLE LABELS, VALUE LABELS, MISSING VALUES, VARIABLE LEVEL, FORMATS, RENAME/DELETE VARIABLES, komentar `*`, `ALL` dan `a TO d`. Log per baris (✔/✖) tampil di editor dan Output Viewer. Help → Command Syntax Reference.
- **Window**: beberapa dataset terbuka bersamaan (DataSet Switch/Close). **View**: Status Bar, Toolbars, Grid Lines, Value Labels, Variables in output (Labels/Names/Both).
- **Dialog analisis** menyerupai SPSS: daftar variabel + tombol panah + kotak target, sub-dialog (Statistics…, Options…, Define Groups…, Post Hoc…, Categorical…, Plots…), tombol **OK · Paste · Reset · Cancel · Help**. *Paste* menulis sintaks SPSS ke Syntax Editor dan dapat dijalankan ulang (▶ Run).
- **Output Viewer**: outline tree yang dapat dilipat (⊞/⊟) dengan ikon mata (Hide/Show item), pivot table bergaya SPSS (Copy ke Word/Excel, Export CSV/HTML, **Pivot → Transpose Rows and Columns**, edit judul, Insert New Text, Delete), grafik SVG (histogram + kurva normal, Normal/Detrended Q-Q, P-P, boxplot dengan outlier, scatter + fit line, bar/clustered bar, line multi-garis, error bar 95% CI, pie, means/profile plot, kurva survival dengan tanda sensor, kurva ROC + diagonal, scree plot, curve fit), catatan Weight/Filter/Split.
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
| **Reports** *(tambahan di luar materi)* | Codebook, Case Summaries (daftar kasus + statistik per kelompok) |
| **General Linear Model** *(tambahan)* | Univariate (two-/three-way ANOVA & ANCOVA, Type III SS, Levene, partial η², parameter estimates, EM means, post hoc Tukey/Bonferroni/LSD, profile plot); Repeated Measures (within + between, Multivariate Tests Pillai/Wilks/Hotelling/Roy, Mauchly, Greenhouse-Geisser/Huynh-Feldt/Lower-bound, within contrasts, pairwise Bonferroni) |
| **Crosstabs lanjutan** *(tambahan)* | Gamma, Somers' d, Kendall tau-b/tau-c (+ ASE), Eta, Cohen's Kappa, Layer + Cochran-Mantel-Haenszel (Breslow-Day, Tarone, MH common OR + CI) |
| **Regression lanjutan** *(tambahan)* | Linear Stepwise/Forward/Backward (R² change, Excluded Variables), Logistic Forward LR/Backward LR, Curve Estimation 10 model |
| **Classify / Dimension Reduction** *(tambahan)* | K-Means Cluster (pusat awal/akhir, iteration history, ANOVA, simpan QCL_1), Factor (PCA/PAF, KMO & Bartlett, anti-image, communalities, total variance explained, scree plot, Varimax Kaiser normalization, sort & suppress) |
| **Survival & ROC** *(tambahan)* | Kaplan-Meier (survival table, mean/median + CI, kuartil, Log Rank/Breslow/Tarone-Ware, plot), Cox Regression (Breslow ties, omnibus, HR + CI, survival at mean), ROC Curve (AUC nonparametrik + SE/CI, koordinat, Youden) |
| **Nonparametric tambahan** | Binomial, Runs, Kendall's W, Cochran's Q |
| **Graphs** | Chart Builder (galeri 8 jenis), Legacy: Bar, Clustered Bar, Line, Pie, Boxplot, Error Bar, Histogram, Scatter/Dot |

**Belajar**
- **Tutorial Center** — 22 tutorial klik-demi-klik yang terhubung ke simulator: tombol target disorot, penunjuk animasi, kartu penjelasan, tips & kesalahan umum, progress bar, Next/Previous, **auto-lanjut** saat langkah benar dilakukan (diperiksa dari state simulator).
- **Learning Materials** — 15 bab mengikuti struktur e-book (tujuan, "penjelasan paling sederhana", teori, analogi, tabel, kasus kedokteran, Variable View, dataset latihan, langkah klik, **output yang dihitung langsung**, interpretasi, kalimat laporan, kesalahan umum, ringkasan, kuis + pembahasan, checklist).
- **Practice Lab** — 15 praktikum Beginner/Intermediate/Advanced; sistem memeriksa variabel yang dibuat, data yang dimasukkan, uji yang dipilih (memberi feedback bila salah uji), pengaturan dialog (mis. Weight Cases, Collinearity), dan jawaban interpretasi yang kuncinya dihitung engine.
- **Materi Tutorial SPSS** — laman materi untuk Simulasi 1–10: penjelasan paling sederhana, analogi, konsep penting, tabel memilih uji, langkah klik, cara membaca output, output contoh yang dihitung langsung, kalimat laporan, kesalahan umum, kuis, dan tanda selesai. **Setiap contoh punya tombol 🎯 Mulai klik-demi-klik** (25 tutorial interaktif, termasuk tutorial baru Two-way ANOVA, Repeated Measures, Analisis Faktor, Kaplan-Meier, Cox, ROC). `node e2e/tutorials.cjs` menjalankan semua tutorial itu otomatis sampai selesai.
- **Tutorial SPSS (Simulasi Utama)** — tombol utama di lobi; dataset dikelompokkan per jenis analisis: Simulasi 1 Persiapan data · 2 Univariat · 3 Bivariat uji beda · 4 Bivariat kategorik · 5 Bivariat korelasi · 6 Multivariat regresi · 7 Multivariat ANOVA faktorial & repeated measures · 8 Validitas, reliabilitas & faktor · 9 Survival · 10 Uji diagnostik. Isi: dataset simulasi A–M, R, data mentah & bersih Bab 15, plus dataset latihan tambahan berlabel SIMULASI: X1 (Recode), X2 (survival), X3 (uji diagnostik/ROC), X4 (kuesioner 8 butir untuk analisis faktor), X5 (Hb 3 kali pengukuran, repeated measures), X6 (faktorial diet × jenis kelamin).
- **CBT & OSPE** — bank soal pilihan ganda (soal CBT Metpen 2025 dari e-book, kuis tiap bab, pemilihan uji, OR/RR, membaca output) dengan timer, navigasi, tanda ragu, pembahasan; 6 stasiun OSPE berisi tabel output aktual.
- **Progress & Scores**, **Settings** (Edit → Options).

## Arsitektur & keputusan teknis

Prompt merekomendasikan backend Python (FastAPI + SciPy). Aplikasi ini memilih **statistical engine TypeScript yang berjalan di browser** agar:
1. dapat dibuka **offline** sebagai satu berkas HTML atau di-host statis (GitHub Pages) tanpa server;
2. setiap klik OK langsung menghitung ulang dari data pengguna tanpa latensi jaringan.

Ketepatan dijaga dengan **validasi berlapis**: (a) terhadap seluruh angka output e-book, (b) terhadap SciPy/statsmodels pada data acak (`tests/ref/make_scipy_ref.py`), (c) prosedur lanjutan terhadap statsmodels/scikit-learn/factor_analyzer (`tests/ref/make_ref2.py`), (d) pembaca/penulis `.sav` terhadap pyreadstat (`tests/ref/make_sav.py`). Python hanya dipakai saat pengujian. Total 74 unit test + uji UI Playwright (60 dialog, alur menu Kaplan-Meier, Syntax Editor, unduhan .sav).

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

- `.sav` terkompresi ZSAV ($FL3) dan string > 255 karakter belum didukung; berkas .sav biasa (bytecode/tanpa kompresi) didukung baca & tulis.
- Syntax Editor mendukung subset sintaks SPSS (lihat Help → Command Syntax Reference); macro, LOOP/DO IF, MATRIX, dan OMS tidak didukung.
- GLM Univariate mendukung hingga 3 fixed factor (desain penuh); Repeated Measures satu faktor dalam-subjek + satu faktor antar-subjek. Rotasi faktor: Varimax (tanpa Promax/Oblimin). K-Means memakai pemilihan pusat awal ala SPSS; hasil dapat berbeda bila urutan kasus berbeda.
- Statistik GLM/survival/ROC/faktor divalidasi terhadap statsmodels, scikit-learn, dan factor_analyzer (`tests/ref/make_ref2.py`); Hotelling's Trace memakai aproksimasi F SPSS (Pillai-Samson).
- Exact test tersedia untuk Fisher 2×2 dan Mann-Whitney (tanpa koreksi ties, seperti SPSS); tabel lebih besar memakai uji asimptotik.
- Weight Cases memakai frequency weights (bobot pecahan dibulatkan, diberi peringatan).
- Signifikansi K-S memakai aproksimasi Dallal-Wilkinson (sama dengan SPSS); e-book menyebut nilai K-S-nya dari simulasi, hasilnya sama hingga 3 desimal.
