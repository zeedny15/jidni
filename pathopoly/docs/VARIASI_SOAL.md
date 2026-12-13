# Variasi soal kartu kasus klinis

Dokumen ini dibuat otomatis dari `src/engine/data.ts` dan `src/engine/caseVariants.ts` untuk ditinjau tim.

- Kartu tetap **22, satu per penyakit** (sesuai proposal). Setiap kartu punya **5 variasi soal** bertopik penyakit yang sama.
- **Variasi 1** = teks Tabel 2.2 proposal, tidak diubah.
- **Variasi 2–5** = soal tambahan, **bukan dari proposal** — mohon diperiksa kebenaran isinya oleh tim/dosen pembimbing.
- Dalam permainan, variasi keluar secara acak tanpa pengulangan sampai kelimanya terpakai, lalu diacak ulang.
- Untuk mengubah soal: edit `src/engine/caseVariants.ts` (variasi 2–5), lalu jalankan `npm run docs:variasi` untuk membuat ulang dokumen ini.

## 1. Infark Miokard Akut — Kelompok 1 (Kardiovaskular)

**Variasi 1 (Tabel 2.2 proposal)**

- Kasus: Pria 58 tahun datang dengan nyeri dada seperti tertindih lebih dari 30 menit, keringat dingin, dan EKG menunjukkan elevasi segmen ST.
- Pertanyaan: Apa mekanisme dasarnya?
- Kunci jawaban: Ruptur plak aterosklerotik memicu trombus yang menyumbat arteri koroner sehingga terjadi nekrosis miokard.

**Variasi 2**

- Kasus: Pria 60 tahun datang 4 jam setelah nyeri dada hebat; kadar troponin I meningkat tajam.
- Pertanyaan: Mengapa troponin meningkat?
- Kunci jawaban: Kardiomiosit yang nekrosis kehilangan integritas membran sehingga troponin, protein kontraktil yang spesifik jantung, bocor ke sirkulasi.

**Variasi 3**

- Kasus: Dalam satu jam pertama setelah serangan infark miokard, pasien tiba-tiba kolaps dengan fibrilasi ventrikel.
- Pertanyaan: Mengapa aritmia mudah terjadi pada fase awal infark?
- Kunci jawaban: Iskemia mengganggu pompa ion dan menaikkan kalium ekstrasel sehingga miokard di sekitar infark tidak stabil secara listrik (re-entry dan otomatisitas abnormal).

**Variasi 4**

- Kasus: Pasien infark miokard anterior luas menjadi hipotensi, akral dingin, dan produksi urine sangat sedikit.
- Pertanyaan: Apa mekanismenya?
- Kunci jawaban: Syok kardiogenik: nekrosis miokard yang luas menurunkan kontraktilitas ventrikel kiri sehingga curah jantung dan perfusi organ turun drastis.

**Variasi 5**

- Kasus: Pria 62 tahun perokok dengan dislipidemia dan hipertensi memiliki plak aterosklerotik di arteri koroner.
- Pertanyaan: Bagaimana plak tersebut terbentuk?
- Kunci jawaban: Cedera endotel membuat LDL masuk ke intima dan teroksidasi, lalu ditelan makrofag menjadi sel busa; sel otot polos bermigrasi membentuk tudung fibrosa di atas inti lemak.

## 2. Gagal Jantung — Kelompok 1 (Kardiovaskular)

**Variasi 1 (Tabel 2.2 proposal)**

- Kasus: Pasien sesak saat berbaring, kedua tungkai bengkak, dan tekanan vena jugularis meningkat.
- Pertanyaan: Mengapa terjadi retensi cairan?
- Kunci jawaban: Curah jantung turun sehingga sistem renin-angiotensin-aldosteron aktif dan natrium serta air tertahan.

**Variasi 2**

- Kasus: Pasien gagal jantung kiri terbangun malam hari karena sesak dan harus duduk; terdengar ronki basah di kedua basal paru.
- Pertanyaan: Mengapa pasien sesak?
- Kunci jawaban: Tekanan pengisian ventrikel kiri yang tinggi diteruskan ke atrium kiri dan vena pulmonal sehingga terjadi kongesti dan edema paru; saat berbaring aliran balik vena bertambah.

**Variasi 3**

- Kasus: Pasien gagal jantung kronis diberi penghambat ACE untuk memperbaiki prognosis.
- Pertanyaan: Mengapa aktivasi neurohormonal merugikan dalam jangka panjang?
- Kunci jawaban: Angiotensin II, aldosteron, dan katekolamin menambah beban jantung serta memicu remodeling dan fibrosis miokard sehingga fungsi jantung makin menurun.

**Variasi 4**

- Kasus: Pasien dengan riwayat gagal jantung kiri bertahun-tahun kini mengalami hati membesar, asites, dan edema tungkai.
- Pertanyaan: Mengapa keluhan ini muncul?
- Kunci jawaban: Gagal jantung kiri menaikkan tekanan arteri pulmonal sehingga ventrikel kanan terbebani dan ikut gagal; bendungan vena sistemik menimbulkan hepatomegali, asites, dan edema.

**Variasi 5**

- Kasus: Pasien hipertensi lama dengan dinding ventrikel kiri tebal dan fraksi ejeksi normal mengeluh sesak saat beraktivitas.
- Pertanyaan: Apa mekanismenya?
- Kunci jawaban: Gagal jantung dengan fraksi ejeksi terjaga: ventrikel yang kaku sulit berelaksasi sehingga pengisian diastolik terganggu dan tekanan pengisian meningkat.

## 3. Asma — Kelompok 2 (Respirasi)

**Variasi 1 (Tabel 2.2 proposal)**

- Kasus: Anak batuk dan mengi pada malam hari setelah terpapar debu, membaik dengan salbutamol.
- Pertanyaan: Mengapa saluran napas menyempit?
- Kunci jawaban: Alergen memicu inflamasi, kontraksi otot polos bronkus, edema mukosa, dan sekresi mukus yang reversibel.

**Variasi 2**

- Kasus: Pasien asma alergi kembali sesak dan mengi 6 jam setelah paparan alergen, padahal sempat membaik.
- Pertanyaan: Apa yang terjadi?
- Kunci jawaban: Reaksi fase lambat: eosinofil, sel Th2, dan mediator inflamasi (leukotrien, sitokin) masuk ke saluran napas sehingga inflamasi dan obstruksi muncul kembali.

**Variasi 3**

- Kasus: Penderita asma alergi memiliki kadar IgE total tinggi dan eosinofilia darah.
- Pertanyaan: Apa peran sel Th2 pada asma alergi?
- Kunci jawaban: Sitokin Th2 berperan utama: IL-4 memicu produksi IgE, IL-5 mengaktifkan eosinofil, dan IL-13 meningkatkan sekresi mukus serta hiperreaktivitas saluran napas.

**Variasi 4**

- Kasus: Pasien asma tidak terkontrol selama bertahun-tahun; kini obstruksinya tidak lagi pulih penuh setelah bronkodilator.
- Pertanyaan: Mengapa obstruksi menjadi menetap?
- Kunci jawaban: Remodeling saluran napas akibat inflamasi kronis: penebalan membran basal, hipertrofi otot polos, hiperplasia sel goblet, dan fibrosis subepitel.

**Variasi 5**

- Kasus: Penderita asma dengan polip hidung mengalami serangan mengi setelah minum aspirin.
- Pertanyaan: Bagaimana mekanismenya?
- Kunci jawaban: Penghambatan COX mengalihkan asam arakidonat ke jalur lipoksigenase sehingga leukotrien yang bersifat bronkokonstriktor meningkat.

## 4. PPOK — Kelompok 2 (Respirasi)

**Variasi 1 (Tabel 2.2 proposal)**

- Kasus: Perokok 55 tahun batuk berdahak kronis dan sesak, rasio VEP1/KVP kurang dari 0,7 setelah bronkodilator.
- Pertanyaan: Apa sifat obstruksinya?
- Kunci jawaban: Menetap atau tidak sepenuhnya reversibel akibat bronkitis kronis dan emfisema.

**Variasi 2**

- Kasus: Perokok berat dengan dada berbentuk tong dan foto toraks menunjukkan hiperinflasi paru.
- Pertanyaan: Mengapa dinding alveolus rusak?
- Kunci jawaban: Ketidakseimbangan protease-antiprotease: asap rokok menarik neutrofil dan makrofag yang melepas elastase, sementara oksidan menginaktivasi α1-antitripsin.

**Variasi 3**

- Kasus: Pria 35 tahun bukan perokok menderita emfisema di basal paru disertai gangguan hati.
- Pertanyaan: Apa penyebabnya?
- Kunci jawaban: Defisiensi α1-antitripsin bawaan sehingga elastase neutrofil tidak terhambat dan merusak alveolus (emfisema panasinar); protein abnormal juga menumpuk di hati.

**Variasi 4**

- Kasus: Pasien PPOK lanjut tampak sianosis dengan edema tungkai dan hati membesar.
- Pertanyaan: Mengapa terjadi gagal jantung kanan?
- Kunci jawaban: Hipoksia alveolar kronis menyebabkan vasokonstriksi arteri pulmonal dan hipertensi pulmonal sehingga ventrikel kanan membesar lalu gagal (kor pulmonal).

**Variasi 5**

- Kasus: Pasien PPOK sesak berat dengan ekspirasi memanjang; analisis gas darah menunjukkan PaCO₂ tinggi.
- Pertanyaan: Mengapa CO₂ tertahan?
- Kunci jawaban: Obstruksi dan hilangnya elastisitas paru menyebabkan udara terperangkap dan ketidaksesuaian ventilasi-perfusi sehingga ventilasi alveolar tidak cukup membuang CO₂.

## 5. Pneumonia — Kelompok 2 (Respirasi)

**Variasi 1 (Tabel 2.2 proposal)**

- Kasus: Pasien demam, batuk berdahak, ronki, dan foto toraks menunjukkan infiltrat.
- Pertanyaan: Mengapa terjadi hipoksemia?
- Kunci jawaban: Alveoli terisi eksudat sehingga difusi gas terganggu dan terjadi ketidaksesuaian ventilasi-perfusi.

**Variasi 2**

- Kasus: Pemuda demam tinggi mendadak, menggigil, dan batuk berdahak warna karat; foto toraks menunjukkan konsolidasi satu lobus.
- Pertanyaan: Apa yang terjadi di alveolus?
- Kunci jawaban: Bakteri (tersering Streptococcus pneumoniae) memicu inflamasi; alveolus terisi eksudat neutrofil, fibrin, dan eritrosit sehingga terjadi konsolidasi (hepatisasi merah lalu kelabu).

**Variasi 3**

- Kasus: Pasien pascastroke dengan gangguan menelan mengalami pneumonia di lobus kanan bawah.
- Pertanyaan: Mengapa pneumonia terjadi di lokasi tersebut?
- Kunci jawaban: Pneumonia aspirasi: refleks menelan dan batuk terganggu sehingga isi orofaring masuk ke paru; bronkus kanan lebih lebar dan lurus sehingga aspirat mudah masuk ke paru kanan.

**Variasi 4**

- Kasus: Pasien pneumonia berat menjadi hipotensi, laktat darah meningkat, dan kesadaran menurun.
- Pertanyaan: Apa mekanismenya?
- Kunci jawaban: Sepsis: respons inflamasi sistemik dengan sitokin berlebih menyebabkan vasodilatasi, kebocoran kapiler, dan gangguan perfusi jaringan.

**Variasi 5**

- Kasus: Pasien pneumonia mengeluh nyeri dada tajam setiap kali menarik napas dalam.
- Pertanyaan: Mengapa nyeri timbul?
- Kunci jawaban: Peradangan menjalar ke pleura; pleura parietal yang kaya serabut saraf nyeri teriritasi saat bergesekan selama bernapas (pleuritis).

## 6. Diabetes Melitus Tipe 2 — Kelompok 3 (Endokrin dan Metabolik)

**Variasi 1 (Tabel 2.2 proposal)**

- Kasus: Wanita obesitas mengeluh sering haus dan sering buang air kecil, glukosa darah puasa 180 mg/dL.
- Pertanyaan: Apa defek utamanya?
- Kunci jawaban: Resistensi insulin dan sekresi insulin sel beta yang tidak memadai. Poliuria terjadi akibat diuresis osmotik.

**Variasi 2**

- Kasus: Pasien diabetes melitus tipe 2 lama mengeluh kesemutan dan baal di kedua kaki seperti memakai kaus kaki.
- Pertanyaan: Mengapa saraf tepi rusak?
- Kunci jawaban: Hiperglikemia kronis merusak saraf melalui jalur poliol (sorbitol), pembentukan produk akhir glikasi (AGE), stres oksidatif, dan gangguan mikrovaskular.

**Variasi 3**

- Kasus: Pasien diabetes melitus tipe 2 memiliki HbA1c 10%.
- Pertanyaan: Mengapa HbA1c mencerminkan kontrol glukosa 2–3 bulan terakhir?
- Kunci jawaban: Glukosa terikat secara nonenzimatik (glikasi) pada hemoglobin sebanding dengan kadar glukosa darah, dan eritrosit hidup sekitar 120 hari.

**Variasi 4**

- Kasus: Lansia dengan diabetes melitus tipe 2 datang sangat dehidrasi dengan glukosa 900 mg/dL tanpa ketoasidosis.
- Pertanyaan: Mengapa tidak terjadi ketosis?
- Kunci jawaban: Status hiperglikemik hiperosmolar: insulin yang tersisa masih cukup menekan lipolisis dan ketogenesis, tetapi tidak cukup mencegah hiperglikemia berat dan diuresis osmotik.

**Variasi 5**

- Kasus: Pasien diabetes melitus tipe 2 selama 15 tahun kini memiliki albumin dalam urine dan fungsi ginjal menurun.
- Pertanyaan: Bagaimana ginjal rusak?
- Kunci jawaban: Nefropati diabetik: hiperglikemia menimbulkan hiperfiltrasi, penebalan membran basal glomerulus, dan ekspansi mesangium (glomerulosklerosis) sehingga albumin bocor.

## 7. Hipertiroidisme Graves — Kelompok 3 (Endokrin dan Metabolik)

**Variasi 1 (Tabel 2.2 proposal)**

- Kasus: Wanita 30 tahun berat badan turun, berdebar, tremor, dan mata menonjol; TSH rendah.
- Pertanyaan: Apa penyebabnya?
- Kunci jawaban: Autoantibodi mengikat reseptor TSH sehingga hormon tiroid berlebih, dan TSH turun akibat umpan balik negatif.

**Variasi 2**

- Kasus: Pasien hipertiroidisme Graves memiliki mata menonjol dan sulit menutup kelopak mata.
- Pertanyaan: Mengapa terjadi oftalmopati?
- Kunci jawaban: Autoantibodi juga mengaktifkan fibroblas orbita yang mengekspresikan reseptor TSH, sehingga terjadi inflamasi, penumpukan glikosaminoglikan, serta pembengkakan otot ekstraokular dan lemak orbita.

**Variasi 3**

- Kasus: Pasien Graves berdebar-debar, tangan gemetar, dan tekanan nadi melebar.
- Pertanyaan: Mengapa gejalanya menyerupai stimulasi simpatis?
- Kunci jawaban: Hormon tiroid menambah jumlah dan kepekaan reseptor β-adrenergik serta meningkatkan metabolisme, sehingga jantung dan saraf lebih responsif terhadap katekolamin.

**Variasi 4**

- Kasus: Pasien Graves mengeluh berat badan turun padahal nafsu makan meningkat, dan selalu merasa kepanasan.
- Pertanyaan: Mengapa demikian?
- Kunci jawaban: Hormon tiroid meningkatkan laju metabolisme basal, aktivitas Na⁺/K⁺-ATPase, dan termogenesis sehingga pemakaian energi dan produksi panas melebihi asupan.

**Variasi 5**

- Kasus: Pasien Graves memiliki kelenjar tiroid membesar difus dan terdengar bruit pada auskultasi.
- Pertanyaan: Mengapa kelenjar tiroid membesar?
- Kunci jawaban: Antibodi perangsang reseptor TSH (TRAb) memicu pertumbuhan sel folikel (hiperplasia) dan meningkatkan vaskularisasi kelenjar.

## 8. Sindrom Cushing — Kelompok 3 (Endokrin dan Metabolik)

**Variasi 1 (Tabel 2.2 proposal)**

- Kasus: Pasien berwajah bulat dengan striae ungu, hipertensi, dan hiperglikemia setelah lama memakai prednisolon.
- Pertanyaan: Apa penyebabnya?
- Kunci jawaban: Kelebihan glukokortikoid (paling sering akibat obat) yang meningkatkan glukoneogenesis dan katabolisme protein.

**Variasi 2**

- Kasus: Pasien dengan gambaran sindrom Cushing tanpa riwayat obat steroid memiliki kadar ACTH tinggi; MRI menunjukkan adenoma hipofisis.
- Pertanyaan: Apa mekanismenya?
- Kunci jawaban: Penyakit Cushing: adenoma hipofisis menyekresi ACTH berlebih sehingga korteks adrenal terus terangsang memproduksi kortisol.

**Variasi 3**

- Kasus: Pasien sindrom Cushing mengeluh kulitnya mudah memar dan luka sukar sembuh.
- Pertanyaan: Mengapa demikian?
- Kunci jawaban: Kortisol berlebih meningkatkan katabolisme protein dan menghambat sintesis kolagen sehingga kulit dan dinding pembuluh darah rapuh serta penyembuhan luka terganggu.

**Variasi 4**

- Kasus: Pasien sindrom Cushing memiliki lemak menumpuk di wajah, punggung atas, dan perut, tetapi lengan dan tungkainya kurus.
- Pertanyaan: Mengapa distribusi tubuh berubah?
- Kunci jawaban: Kortisol menyebabkan redistribusi lemak ke sentral tubuh, sedangkan katabolisme protein mengecilkan otot ekstremitas.

**Variasi 5**

- Kasus: Pasien yang lama memakai prednisolon dosis tinggi menghentikan obat mendadak, lalu menjadi sangat lemas dan hipotensi.
- Pertanyaan: Mengapa hal ini terjadi?
- Kunci jawaban: Steroid eksogen menekan sumbu hipotalamus-hipofisis-adrenal sehingga adrenal atrofi dan tidak mampu memproduksi kortisol saat obat dihentikan (insufisiensi adrenal).

## 9. Hepatitis B — Kelompok 4 (Gastrointestinal dan Hati)

**Variasi 1 (Tabel 2.2 proposal)**

- Kasus: Pasien ikterik dengan ALT meningkat dan HBsAg positif.
- Pertanyaan: Apa penyebab utama kerusakan hepatosit?
- Kunci jawaban: Respons imun sel T sitotoksik terhadap hepatosit yang terinfeksi, bukan efek sitopatik virus semata.

**Variasi 2**

- Kasus: Bayi lahir dari ibu HBsAg positif dan tidak mendapat imunisasi; bayi ini berisiko besar menjadi pembawa kronis.
- Pertanyaan: Mengapa infeksi pada bayi lebih sering menjadi kronis?
- Kunci jawaban: Sistem imun bayi belum matang dan cenderung toleran terhadap antigen virus sehingga virus tidak dibersihkan (sekitar 90% menjadi kronis).

**Variasi 3**

- Kasus: Pasien hepatitis B kronis selama puluhan tahun kini didiagnosis karsinoma hepatoseluler.
- Pertanyaan: Bagaimana virus memicu kanker hati?
- Kunci jawaban: Inflamasi kronis dan regenerasi hepatosit berulang menimbulkan mutasi; DNA virus dapat berintegrasi ke genom inang dan protein HBx mengganggu kontrol siklus sel.

**Variasi 4**

- Kasus: Pasien hepatitis B akut tampak kuning dan urinenya berwarna gelap seperti teh.
- Pertanyaan: Mengapa urine berwarna gelap?
- Kunci jawaban: Kerusakan hepatosit dan kolestasis intrahepatik membuat bilirubin terkonjugasi yang larut air masuk ke darah lalu dikeluarkan melalui urine.

**Variasi 5**

- Kasus: Hasil serologi seorang mahasiswa: HBsAg negatif, anti-HBs positif, dan anti-HBc negatif.
- Pertanyaan: Apa arti hasil ini?
- Kunci jawaban: Kekebalan dari vaksinasi: anti-HBs terbentuk terhadap antigen permukaan dari vaksin, sedangkan anti-HBc negatif menandakan belum pernah terinfeksi.

## 10. Sirosis Hati — Kelompok 4 (Gastrointestinal dan Hati)

**Variasi 1 (Tabel 2.2 proposal)**

- Kasus: Peminum alkohol kronis mengalami perut membesar berisi cairan dan varises esofagus.
- Pertanyaan: Mengapa timbul asites?
- Kunci jawaban: Hipertensi portal, penurunan albumin yang menurunkan tekanan onkotik, dan retensi natrium oleh aktivasi renin-angiotensin-aldosteron.

**Variasi 2**

- Kasus: Pasien sirosis hati muntah darah segar dalam jumlah banyak.
- Pertanyaan: Mengapa terbentuk varises esofagus?
- Kunci jawaban: Hipertensi portal mengalihkan darah melalui kolateral portosistemik di esofagus distal sehingga vena melebar, berdinding tipis, dan mudah pecah.

**Variasi 3**

- Kasus: Pasien sirosis menjadi bingung, mengantuk, dan tangannya bergetar mengepak (flapping tremor).
- Pertanyaan: Mengapa kesadaran terganggu?
- Kunci jawaban: Ensefalopati hepatik: hati gagal mendetoksifikasi amonia dan zat toksik dari usus, dan pirau portosistemik membawa zat tersebut langsung ke otak.

**Variasi 4**

- Kasus: Pasien sirosis mudah memar dan gusinya berdarah; waktu protrombin memanjang.
- Pertanyaan: Mengapa terjadi gangguan pembekuan?
- Kunci jawaban: Hati gagal menyintesis faktor pembekuan (II, VII, IX, X), ditambah trombositopenia akibat hipersplenisme.

**Variasi 5**

- Kasus: Biopsi hati seorang peminum alkohol menahun menunjukkan jaringan ikat luas dan nodul-nodul.
- Pertanyaan: Bagaimana sirosis terbentuk?
- Kunci jawaban: Cedera hepatosit berulang mengaktifkan sel stelata hati menjadi miofibroblas penghasil kolagen; fibrosis dan nodul regenerasi merusak arsitektur hati.

## 11. Ulkus Peptikum — Kelompok 4 (Gastrointestinal dan Hati)

**Variasi 1 (Tabel 2.2 proposal)**

- Kasus: Pasien nyeri ulu hati dan tinja hitam setelah lama memakai obat antiinflamasi nonsteroid.
- Pertanyaan: Bagaimana mukosa lambung rusak?
- Kunci jawaban: Penghambatan COX-1 menurunkan prostaglandin sehingga mukus dan bikarbonat berkurang dan mukosa rentan terhadap asam.

**Variasi 2**

- Kasus: Pasien nyeri ulu hati yang berkurang setelah makan; tes napas urea positif.
- Pertanyaan: Bagaimana Helicobacter pylori menyebabkan ulkus?
- Kunci jawaban: Urease H. pylori menghasilkan amonia yang melindungi bakteri dan merusak sel; inflamasi dan peningkatan sekresi asam melemahkan pertahanan mukosa, terutama di duodenum.

**Variasi 3**

- Kasus: Pasien ulkus peptikum mendadak nyeri perut hebat dengan perut keras seperti papan; foto toraks tegak menunjukkan udara bebas di bawah diafragma.
- Pertanyaan: Apa yang terjadi?
- Kunci jawaban: Perforasi: ulkus menembus seluruh dinding lambung atau duodenum sehingga isi lambung dan udara masuk ke rongga peritoneum dan menimbulkan peritonitis.

**Variasi 4**

- Kasus: Pasien dengan ulkus berulang di duodenum dan jejunum disertai diare; kadar gastrin serum sangat tinggi.
- Pertanyaan: Apa penyebabnya?
- Kunci jawaban: Sindrom Zollinger-Ellison: tumor penghasil gastrin (gastrinoma) merangsang sekresi asam lambung secara berlebihan.

**Variasi 5**

- Kasus: Pasien dengan ulkus dekat pilorus selama bertahun-tahun kini sering muntah makanan yang dimakan sehari sebelumnya.
- Pertanyaan: Mengapa terjadi muntah?
- Kunci jawaban: Edema dan jaringan parut (fibrosis) dari ulkus kronis menyempitkan saluran keluar lambung sehingga terjadi obstruksi.

## 12. Penyakit Ginjal Kronis — Kelompok 5 (Ginjal)

**Variasi 1 (Tabel 2.2 proposal)**

- Kasus: Penderita hipertensi lama dengan kreatinin tinggi dan Hb rendah.
- Pertanyaan: Mengapa timbul anemia?
- Kunci jawaban: Ginjal yang rusak memproduksi lebih sedikit eritropoietin.

**Variasi 2**

- Kasus: Pasien penyakit ginjal kronis stadium lanjut memiliki fosfat darah tinggi, kalsium rendah, dan PTH meningkat.
- Pertanyaan: Mengapa demikian?
- Kunci jawaban: Ginjal gagal membuang fosfat dan mengaktifkan vitamin D (kalsitriol) sehingga kalsium turun dan kelenjar paratiroid terangsang (hiperparatiroidisme sekunder).

**Variasi 3**

- Kasus: Pasien penyakit ginjal kronis bernapas cepat dan dalam; analisis gas darah menunjukkan asidosis metabolik.
- Pertanyaan: Mengapa terjadi asidosis?
- Kunci jawaban: Ginjal yang rusak gagal mengekskresikan asam (ion H⁺ dan amonium) dan gagal membentuk kembali bikarbonat.

**Variasi 4**

- Kasus: Pasien penyakit ginjal kronis memiliki kalium darah 6,8 mmol/L dan gelombang T tinggi pada EKG.
- Pertanyaan: Mengapa kalium meningkat?
- Kunci jawaban: Laju filtrasi glomerulus yang turun mengurangi ekskresi kalium, diperberat asidosis yang menggeser kalium dari dalam sel ke cairan ekstrasel.

**Variasi 5**

- Kasus: Pasien penyakit ginjal kronis dengan ureum sangat tinggi mengeluh mual dan gatal; terdengar gesekan perikard.
- Pertanyaan: Apa penyebab keluhan tersebut?
- Kunci jawaban: Sindrom uremia: toksin uremik yang tidak dapat diekskresikan ginjal menumpuk dan memengaruhi banyak organ, termasuk menyebabkan perikarditis uremik.

## 13. Sindrom Nefrotik — Kelompok 5 (Ginjal)

**Variasi 1 (Tabel 2.2 proposal)**

- Kasus: Anak bengkak di sekitar mata, urine berbusa, protein urine masif, albumin rendah.
- Pertanyaan: Bagaimana edema terjadi?
- Kunci jawaban: Hilangnya albumin menurunkan tekanan onkotik sehingga cairan keluar ke interstisial, disertai retensi natrium.

**Variasi 2**

- Kasus: Anak dengan sindrom nefrotik memiliki kadar kolesterol darah sangat tinggi.
- Pertanyaan: Mengapa terjadi hiperlipidemia?
- Kunci jawaban: Hati meningkatkan sintesis lipoprotein sebagai respons terhadap tekanan onkotik yang turun, sementara katabolisme lipoprotein berkurang.

**Variasi 3**

- Kasus: Pasien sindrom nefrotik mendadak nyeri pinggang dan kencing berdarah; ditemukan trombosis vena renalis.
- Pertanyaan: Mengapa mudah terjadi trombosis?
- Kunci jawaban: Keadaan hiperkoagulasi: antikoagulan seperti antitrombin III hilang melalui urine, sementara hati meningkatkan produksi fibrinogen dan faktor pembekuan.

**Variasi 4**

- Kasus: Anak 4 tahun dengan sindrom nefrotik; glomerulus tampak normal pada mikroskop cahaya.
- Pertanyaan: Kelainan apa yang mendasarinya?
- Kunci jawaban: Penyakit kelainan minimal: mikroskop elektron menunjukkan fusi tonjolan kaki podosit sehingga sawar filtrasi bocor terhadap albumin; umumnya responsif terhadap kortikosteroid.

**Variasi 5**

- Kasus: Anak dengan sindrom nefrotik berulang kali mengalami infeksi bakteri berat.
- Pertanyaan: Mengapa mudah terinfeksi?
- Kunci jawaban: Imunoglobulin (IgG) dan faktor komplemen hilang melalui urine sehingga pertahanan terhadap bakteri, terutama bakteri berkapsul, menurun.

## 14. Batu Saluran Kemih — Kelompok 5 (Ginjal)

**Variasi 1 (Tabel 2.2 proposal)**

- Kasus: Pasien nyeri kolik pinggang menjalar ke selangkangan dan buang air kecil berdarah.
- Pertanyaan: Bagaimana batu terbentuk?
- Kunci jawaban: Urine jenuh kalsium oksalat dengan volume sedikit sehingga kristal mengendap dan tumbuh; sumbatan menimbulkan kolik.

**Variasi 2**

- Kasus: Pasien dengan infeksi saluran kemih berulang oleh Proteus memiliki batu ginjal besar bercabang (staghorn).
- Pertanyaan: Bagaimana batu ini terbentuk?
- Kunci jawaban: Bakteri penghasil urease memecah urea menjadi amonia sehingga urine menjadi basa dan terbentuk batu struvit (magnesium amonium fosfat).

**Variasi 3**

- Kasus: Pasien gout dengan hiperurisemia memiliki batu ginjal yang tidak tampak pada foto polos abdomen.
- Pertanyaan: Mengapa terbentuk batu asam urat?
- Kunci jawaban: Ekskresi asam urat yang tinggi dalam urine yang asam membuat asam urat tidak larut dan mengkristal; batu asam urat bersifat radiolusen.

**Variasi 4**

- Kasus: Batu ureter menyumbat aliran urine; USG menunjukkan ginjal kiri membesar dengan pelvis dan kaliks melebar.
- Pertanyaan: Apa yang terjadi?
- Kunci jawaban: Hidronefrosis: urine terbendung di atas sumbatan sehingga pelvis dan kaliks melebar; bila berlangsung lama, tekanan merusak parenkim ginjal.

**Variasi 5**

- Kasus: Pasien dengan hiperparatiroidisme primer mengalami batu kalsium berulang.
- Pertanyaan: Mengapa batu terbentuk?
- Kunci jawaban: PTH berlebih meningkatkan resorpsi tulang dan penyerapan kalsium di usus (melalui kalsitriol) sehingga terjadi hiperkalsiuria dan kalsium mengendap menjadi batu.

## 15. Stroke Iskemik — Kelompok 6 (Saraf)

**Variasi 1 (Tabel 2.2 proposal)**

- Kasus: Pasien mendadak lemah separuh tubuh dan bicara pelo; CT scan tanpa perdarahan.
- Pertanyaan: Apa mekanismenya?
- Kunci jawaban: Trombus atau emboli menyumbat arteri otak sehingga terjadi infark; daerah penumbra masih dapat diselamatkan.

**Variasi 2**

- Kasus: Pasien dengan fibrilasi atrium mendadak tidak bisa bicara dan lemah separuh tubuh kanan.
- Pertanyaan: Dari mana sumber sumbatannya?
- Kunci jawaban: Kardioemboli: darah statis di atrium kiri (terutama aurikel) yang tidak berkontraksi teratur membentuk trombus yang lepas dan menyumbat arteri otak.

**Variasi 3**

- Kasus: Pasien stroke iskemik tiba di rumah sakit 2 jam setelah onset dan segera diberi trombolisis.
- Pertanyaan: Mengapa terapi harus secepat mungkin?
- Kunci jawaban: Neuron di daerah penumbra masih hidup tetapi tidak berfungsi; reperfusi cepat menyelamatkannya sebelum berubah menjadi infark permanen.

**Variasi 4**

- Kasus: Pasien stroke mengalami kelemahan dan gangguan rasa raba yang jauh lebih berat di tungkai kanan dibanding lengan kanan.
- Pertanyaan: Arteri mana yang tersumbat?
- Kunci jawaban: Arteri serebri anterior kiri, yang memperdarahi korteks motorik dan sensorik bagian medial untuk tungkai sisi kontralateral.

**Variasi 5**

- Kasus: Pada hari kedua setelah stroke iskemik luas, pasien makin mengantuk karena otaknya membengkak.
- Pertanyaan: Mengapa neuron iskemik membengkak dan mati?
- Kunci jawaban: Iskemia menghentikan produksi ATP sehingga pompa Na⁺/K⁺ gagal dan sel membengkak (edema sitotoksik); glutamat berlebih memicu masuknya kalsium yang merusak sel (eksitotoksisitas).

## 16. Epilepsi — Kelompok 6 (Saraf)

**Variasi 1 (Tabel 2.2 proposal)**

- Kasus: Pasien mengalami kejang tonik-klonik berulang tanpa demam.
- Pertanyaan: Apa dasar kejang?
- Kunci jawaban: Ketidakseimbangan eksitasi (glutamat) dan inhibisi (GABA) yang memicu letupan sinkron neuron.

**Variasi 2**

- Kasus: Anak 7 tahun sering bengong beberapa detik dengan kelopak mata berkedip, tanpa jatuh; EEG menunjukkan gelombang paku-ombak 3 Hz.
- Pertanyaan: Apa mekanismenya?
- Kunci jawaban: Kejang absans: osilasi abnormal sirkuit talamokortikal yang diperantarai kanal kalsium tipe T pada neuron talamus.

**Variasi 3**

- Kasus: Kejang pasien berawal dari kedutan jari tangan kiri lalu menjalar ke seluruh lengan kiri.
- Pertanyaan: Mengapa kejang menjalar?
- Kunci jawaban: Kejang fokal berasal dari korteks motorik kanan; letupan listrik menyebar ke korteks di sekitarnya mengikuti peta homunkulus (Jacksonian march).

**Variasi 4**

- Kasus: Pasien kejang lebih dari 5 menit tanpa sadar di antara kejang.
- Pertanyaan: Mengapa status epileptikus berbahaya?
- Kunci jawaban: Kejang berkepanjangan melemahkan inhibisi GABA, meningkatkan kebutuhan metabolik otak, dan menimbulkan eksitotoksisitas serta hipoksia yang merusak neuron secara permanen.

**Variasi 5**

- Kasus: Pasien epilepsi diterapi dengan karbamazepin.
- Pertanyaan: Bagaimana obat ini mencegah kejang?
- Kunci jawaban: Menghambat kanal natrium bergerbang tegangan sehingga neuron tidak dapat melepaskan potensial aksi berulang dengan cepat.

## 17. Meningitis Bakterial — Kelompok 6 (Saraf)

**Variasi 1 (Tabel 2.2 proposal)**

- Kasus: Pasien demam, sakit kepala, kaku kuduk, dan kesadaran menurun.
- Pertanyaan: Mengapa tekanan intrakranial naik?
- Kunci jawaban: Inflamasi selaput otak dan edema serebral serta gangguan aliran dan penyerapan cairan serebrospinal.

**Variasi 2**

- Kasus: Cairan serebrospinal pasien meningitis bakterial tampak keruh dengan glukosa rendah, protein tinggi, dan banyak neutrofil.
- Pertanyaan: Mengapa glukosa cairan serebrospinal turun?
- Kunci jawaban: Bakteri dan neutrofil memakai glukosa, dan transpor glukosa melintasi sawar darah-otak terganggu akibat inflamasi.

**Variasi 3**

- Kasus: Remaja penderita meningitis mengalami ruam petekie yang cepat meluas dan syok.
- Pertanyaan: Bakteri apa penyebabnya dan mengapa terjadi syok?
- Kunci jawaban: Neisseria meningitidis; endotoksinnya memicu respons inflamasi sistemik, kerusakan endotel, dan koagulasi intravaskular diseminata.

**Variasi 4**

- Kasus: Saat leher pasien meningitis difleksikan, kedua pinggul dan lututnya ikut menekuk (tanda Brudzinski).
- Pertanyaan: Mengapa refleks ini muncul?
- Kunci jawaban: Meningen yang meradang teregang saat leher difleksikan sehingga timbul nyeri, dan tungkai menekuk secara refleks untuk mengurangi regangan pada meningen dan akar saraf.

**Variasi 5**

- Kasus: Anak yang sembuh dari meningitis pneumokokus mengalami gangguan pendengaran.
- Pertanyaan: Mengapa pendengaran terganggu?
- Kunci jawaban: Inflamasi menjalar ke telinga dalam melalui akuaduktus koklea sehingga sel rambut dan saraf koklea rusak (labirintitis).

## 18. Anemia Defisiensi Besi — Kelompok 7 (Hematologi dan Infeksi)

**Variasi 1 (Tabel 2.2 proposal)**

- Kasus: Remaja putri tampak pucat dan lemas, Hb 8 g/dL, MCV rendah.
- Pertanyaan: Apa mekanismenya?
- Kunci jawaban: Kekurangan besi menurunkan sintesis heme dan hemoglobin sehingga eritrosit mikrositik hipokrom.

**Variasi 2**

- Kasus: Wanita dengan menstruasi banyak memiliki ferritin serum rendah dan TIBC tinggi.
- Pertanyaan: Mengapa ferritin turun lebih dahulu?
- Kunci jawaban: Ferritin mencerminkan cadangan besi yang dipakai lebih dulu sebelum hemoglobin turun; transferin (TIBC) meningkat untuk menangkap lebih banyak besi.

**Variasi 3**

- Kasus: Pria 60 tahun menderita anemia defisiensi besi tanpa sumber perdarahan yang tampak.
- Pertanyaan: Apa yang harus dicurigai?
- Kunci jawaban: Perdarahan kronis tersembunyi dari saluran cerna, misalnya kanker kolorektal; pada pria dewasa defisiensi besi hampir selalu disebabkan kehilangan darah.

**Variasi 4**

- Kasus: Pasien anemia defisiensi besi mudah lelah dan jantung berdebar saat aktivitas ringan.
- Pertanyaan: Mengapa jantung berdebar?
- Kunci jawaban: Kapasitas angkut oksigen darah berkurang sehingga jantung mengompensasi dengan meningkatkan frekuensi dan curah jantung.

**Variasi 5**

- Kasus: Ibu hamil trimester ketiga menderita anemia mikrositik hipokrom.
- Pertanyaan: Mengapa kehamilan meningkatkan risiko defisiensi besi?
- Kunci jawaban: Kebutuhan besi meningkat untuk ekspansi massa eritrosit ibu serta pertumbuhan janin dan plasenta, melebihi asupan dan cadangan besi.

## 19. Tuberkulosis Paru — Kelompok 7 (Hematologi dan Infeksi)

**Variasi 1 (Tabel 2.2 proposal)**

- Kasus: Pasien batuk lebih dari 2 minggu, keringat malam, berat badan turun, BTA positif.
- Pertanyaan: Bagaimana lesi terbentuk?
- Kunci jawaban: Imunitas selular membentuk granuloma dengan nekrosis kaseosa untuk mengurung kuman yang bertahan di makrofag.

**Variasi 2**

- Kasus: Pasien tuberkulosis batuk darah; foto toraks menunjukkan kavitas di apeks paru.
- Pertanyaan: Mengapa lesi tuberkulosis reaktivasi menyukai apeks paru?
- Kunci jawaban: Tekanan oksigen di apeks paru paling tinggi sehingga Mycobacterium tuberculosis yang aerob tumbuh baik; aliran limfe di daerah ini juga lebih lambat.

**Variasi 3**

- Kasus: Pasien HIV dengan CD4 sangat rendah menderita tuberkulosis milier.
- Pertanyaan: Mengapa infeksi menyebar luas?
- Kunci jawaban: Sel T CD4 menghasilkan IFN-γ yang mengaktifkan makrofag untuk membunuh kuman dan membentuk granuloma; tanpa itu kuman tidak terkurung dan menyebar.

**Variasi 4**

- Kasus: Uji tuberkulin pada seorang perawat menimbulkan indurasi 15 mm setelah 48–72 jam.
- Pertanyaan: Apa mekanisme reaksinya?
- Kunci jawaban: Hipersensitivitas tipe IV (tipe lambat): sel T memori yang tersensitisasi mengenali antigen PPD dan merekrut makrofag ke tempat suntikan.

**Variasi 5**

- Kasus: Pasien tuberkulosis mengalami demam ringan sore hari, keringat malam, dan berat badan turun.
- Pertanyaan: Mengapa keluhan sistemik ini muncul?
- Kunci jawaban: Sitokin dari makrofag dan sel T (TNF-α, IL-1, IL-6) memicu demam dan katabolisme yang menyebabkan penurunan berat badan.

## 20. Demam Berdarah Dengue — Kelompok 7 (Hematologi dan Infeksi)

**Variasi 1 (Tabel 2.2 proposal)**

- Kasus: Pasien demam hari ke-4 dengan hematokrit naik dan trombosit 60.000/µL.
- Pertanyaan: Mengapa terjadi syok?
- Kunci jawaban: Peningkatan permeabilitas kapiler menyebabkan kebocoran plasma, hemokonsentrasi, dan hipovolemia.

**Variasi 2**

- Kasus: Pasien demam dengue memiliki petekie dan uji torniket positif.
- Pertanyaan: Mengapa trombosit turun?
- Kunci jawaban: Virus menekan produksi trombosit di sumsum tulang, sementara destruksi trombosit di perifer meningkat akibat mekanisme imun.

**Variasi 3**

- Kasus: Pasien yang pernah terinfeksi dengue serotipe 1 kini terinfeksi serotipe 2 dan jatuh syok.
- Pertanyaan: Mengapa infeksi kedua lebih berat?
- Kunci jawaban: Antibody-dependent enhancement: antibodi dari infeksi pertama tidak menetralkan serotipe baru, justru membantu virus masuk ke monosit-makrofag sehingga replikasi dan pelepasan sitokin meningkat.

**Variasi 4**

- Kasus: Pada hari ke-5, demam pasien dengue turun, tetapi ia gelisah, akral dingin, dan nadinya lemah.
- Pertanyaan: Mengapa fase ini berbahaya?
- Kunci jawaban: Fase kritis bertepatan dengan turunnya demam: kebocoran plasma mencapai puncak sehingga hipovolemia dan syok dapat terjadi.

**Variasi 5**

- Kasus: USG pasien demam berdarah dengue menunjukkan efusi pleura kanan dan asites.
- Pertanyaan: Mengapa cairan menumpuk di rongga tubuh?
- Kunci jawaban: Permeabilitas kapiler meningkat akibat sitokin dan disfungsi endotel sehingga plasma bocor ke rongga pleura dan peritoneum.

## 21. Artritis Reumatoid — Kelompok 8 (Muskuloskeletal)

**Variasi 1 (Tabel 2.2 proposal)**

- Kasus: Wanita 45 tahun dengan kaku dan nyeri sendi jari simetris lebih dari 1 jam pada pagi hari; anti-CCP positif.
- Pertanyaan: Apa mekanismenya?
- Kunci jawaban: Autoimun menyebabkan sinovitis dan pannus; sitokin TNF-α, IL-1, dan IL-6 merusak tulang rawan dan tulang.

**Variasi 2**

- Kasus: Pasien artritis reumatoid lama memiliki jari-jari yang bengkok ke arah kelingking (deviasi ulnar) dan deformitas leher angsa.
- Pertanyaan: Mengapa terjadi deformitas?
- Kunci jawaban: Sinovitis kronis dan pannus merusak tulang rawan, tulang, tendon, dan ligamen sehingga sendi tidak stabil dan berubah bentuk.

**Variasi 3**

- Kasus: Pasien artritis reumatoid memiliki anemia ringan normositik dan laju endap darah tinggi.
- Pertanyaan: Mengapa terjadi anemia?
- Kunci jawaban: Anemia penyakit kronis: IL-6 meningkatkan hepsidin yang menahan besi di makrofag dan menghambat penyerapan besi, serta sitokin menekan eritropoiesis.

**Variasi 4**

- Kasus: Sendi pasien artritis reumatoid membaik setelah diberi obat penghambat TNF-α.
- Pertanyaan: Mengapa TNF-α penting dalam penyakit ini?
- Kunci jawaban: TNF-α memicu inflamasi sinovium, merangsang sitokin lain, mengaktifkan osteoklas, dan menginduksi enzim perusak tulang rawan.

**Variasi 5**

- Kasus: Pasien artritis reumatoid memiliki nodul di bawah kulit siku dan faktor reumatoid positif.
- Pertanyaan: Apa itu faktor reumatoid?
- Kunci jawaban: Autoantibodi (umumnya IgM) terhadap bagian Fc dari IgG yang membentuk kompleks imun dan ikut memperberat inflamasi.

## 22. Osteoporosis — Kelompok 8 (Muskuloskeletal)

**Variasi 1 (Tabel 2.2 proposal)**

- Kasus: Wanita 65 tahun pascamenopause mengalami patah tulang belakang akibat jatuh ringan.
- Pertanyaan: Apa penyebabnya?
- Kunci jawaban: Defisiensi estrogen meningkatkan aktivitas osteoklas sehingga resorpsi tulang melebihi pembentukan.

**Variasi 2**

- Kasus: Pasien yang memakai prednison dosis tinggi selama satu tahun mengalami patah tulang belakang.
- Pertanyaan: Mengapa kortikosteroid menyebabkan osteoporosis?
- Kunci jawaban: Glukokortikoid menekan pembentukan tulang oleh osteoblas, meningkatkan resorpsi tulang, dan menurunkan penyerapan kalsium di usus.

**Variasi 3**

- Kasus: Lansia dengan osteoporosis tingginya berkurang dan punggungnya makin membungkuk (kifosis).
- Pertanyaan: Mengapa terjadi perubahan postur?
- Kunci jawaban: Badan vertebra yang rapuh mengalami fraktur kompresi dan kolaps berbentuk baji, terutama di bagian depan.

**Variasi 4**

- Kasus: Wanita lansia jarang terpapar sinar matahari dan kurang mengonsumsi susu.
- Pertanyaan: Mengapa ia berisiko osteoporosis?
- Kunci jawaban: Kekurangan vitamin D dan kalsium menurunkan penyerapan kalsium sehingga PTH meningkat dan kalsium diambil dari tulang (hiperparatiroidisme sekunder).

**Variasi 5**

- Kasus: Wanita 70 tahun dengan T-score −3,0 pada pemeriksaan DXA diberi bisfosfonat.
- Pertanyaan: Bagaimana obat ini bekerja?
- Kunci jawaban: Bisfosfonat melekat pada hidroksiapatit tulang dan menghambat osteoklas sehingga resorpsi tulang berkurang.
