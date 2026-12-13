/**
 * VARIASI SOAL KARTU KASUS KLINIS
 *
 * Kartu tetap 22 (satu per penyakit, sesuai proposal). Atas permintaan tim, setiap kartu
 * memiliki 5 variasi soal bertopik penyakit yang sama:
 *   - Variasi 1 = teks Tabel 2.2 proposal (CLINICAL_CASES di data.ts), tidak diubah.
 *   - Variasi 2–5 = soal tambahan di bawah ini (BUKAN dari proposal) — perlu ditinjau tim.
 *
 * Gaya mengikuti Tabel 2.2: vignette singkat, satu pertanyaan mekanisme, kunci jawaban ringkas.
 */
export interface CaseText {
  vignette: string;
  question: string;
  answer: string;
}

const v = (vignette: string, question: string, answer: string): CaseText => ({ vignette, question, answer });

/** 4 variasi tambahan per penyakit (kunci = diseaseId) */
export const EXTRA_CASES: Record<string, CaseText[]> = {
  ima: [
    v(
      'Pria 60 tahun datang 4 jam setelah nyeri dada hebat; kadar troponin I meningkat tajam.',
      'Mengapa troponin meningkat?',
      'Kardiomiosit yang nekrosis kehilangan integritas membran sehingga troponin, protein kontraktil yang spesifik jantung, bocor ke sirkulasi.',
    ),
    v(
      'Dalam satu jam pertama setelah serangan infark miokard, pasien tiba-tiba kolaps dengan fibrilasi ventrikel.',
      'Mengapa aritmia mudah terjadi pada fase awal infark?',
      'Iskemia mengganggu pompa ion dan menaikkan kalium ekstrasel sehingga miokard di sekitar infark tidak stabil secara listrik (re-entry dan otomatisitas abnormal).',
    ),
    v(
      'Pasien infark miokard anterior luas menjadi hipotensi, akral dingin, dan produksi urine sangat sedikit.',
      'Apa mekanismenya?',
      'Syok kardiogenik: nekrosis miokard yang luas menurunkan kontraktilitas ventrikel kiri sehingga curah jantung dan perfusi organ turun drastis.',
    ),
    v(
      'Pria 62 tahun perokok dengan dislipidemia dan hipertensi memiliki plak aterosklerotik di arteri koroner.',
      'Bagaimana plak tersebut terbentuk?',
      'Cedera endotel membuat LDL masuk ke intima dan teroksidasi, lalu ditelan makrofag menjadi sel busa; sel otot polos bermigrasi membentuk tudung fibrosa di atas inti lemak.',
    ),
  ],
  'gagal-jantung': [
    v(
      'Pasien gagal jantung kiri terbangun malam hari karena sesak dan harus duduk; terdengar ronki basah di kedua basal paru.',
      'Mengapa pasien sesak?',
      'Tekanan pengisian ventrikel kiri yang tinggi diteruskan ke atrium kiri dan vena pulmonal sehingga terjadi kongesti dan edema paru; saat berbaring aliran balik vena bertambah.',
    ),
    v(
      'Pasien gagal jantung kronis diberi penghambat ACE untuk memperbaiki prognosis.',
      'Mengapa aktivasi neurohormonal merugikan dalam jangka panjang?',
      'Angiotensin II, aldosteron, dan katekolamin menambah beban jantung serta memicu remodeling dan fibrosis miokard sehingga fungsi jantung makin menurun.',
    ),
    v(
      'Pasien dengan riwayat gagal jantung kiri bertahun-tahun kini mengalami hati membesar, asites, dan edema tungkai.',
      'Mengapa keluhan ini muncul?',
      'Gagal jantung kiri menaikkan tekanan arteri pulmonal sehingga ventrikel kanan terbebani dan ikut gagal; bendungan vena sistemik menimbulkan hepatomegali, asites, dan edema.',
    ),
    v(
      'Pasien hipertensi lama dengan dinding ventrikel kiri tebal dan fraksi ejeksi normal mengeluh sesak saat beraktivitas.',
      'Apa mekanismenya?',
      'Gagal jantung dengan fraksi ejeksi terjaga: ventrikel yang kaku sulit berelaksasi sehingga pengisian diastolik terganggu dan tekanan pengisian meningkat.',
    ),
  ],
  asma: [
    v(
      'Pasien asma alergi kembali sesak dan mengi 6 jam setelah paparan alergen, padahal sempat membaik.',
      'Apa yang terjadi?',
      'Reaksi fase lambat: eosinofil, sel Th2, dan mediator inflamasi (leukotrien, sitokin) masuk ke saluran napas sehingga inflamasi dan obstruksi muncul kembali.',
    ),
    v(
      'Penderita asma alergi memiliki kadar IgE total tinggi dan eosinofilia darah.',
      'Apa peran sel Th2 pada asma alergi?',
      'Sitokin Th2 berperan utama: IL-4 memicu produksi IgE, IL-5 mengaktifkan eosinofil, dan IL-13 meningkatkan sekresi mukus serta hiperreaktivitas saluran napas.',
    ),
    v(
      'Pasien asma tidak terkontrol selama bertahun-tahun; kini obstruksinya tidak lagi pulih penuh setelah bronkodilator.',
      'Mengapa obstruksi menjadi menetap?',
      'Remodeling saluran napas akibat inflamasi kronis: penebalan membran basal, hipertrofi otot polos, hiperplasia sel goblet, dan fibrosis subepitel.',
    ),
    v(
      'Penderita asma dengan polip hidung mengalami serangan mengi setelah minum aspirin.',
      'Bagaimana mekanismenya?',
      'Penghambatan COX mengalihkan asam arakidonat ke jalur lipoksigenase sehingga leukotrien yang bersifat bronkokonstriktor meningkat.',
    ),
  ],
  ppok: [
    v(
      'Perokok berat dengan dada berbentuk tong dan foto toraks menunjukkan hiperinflasi paru.',
      'Mengapa dinding alveolus rusak?',
      'Ketidakseimbangan protease-antiprotease: asap rokok menarik neutrofil dan makrofag yang melepas elastase, sementara oksidan menginaktivasi α1-antitripsin.',
    ),
    v(
      'Pria 35 tahun bukan perokok menderita emfisema di basal paru disertai gangguan hati.',
      'Apa penyebabnya?',
      'Defisiensi α1-antitripsin bawaan sehingga elastase neutrofil tidak terhambat dan merusak alveolus (emfisema panasinar); protein abnormal juga menumpuk di hati.',
    ),
    v(
      'Pasien PPOK lanjut tampak sianosis dengan edema tungkai dan hati membesar.',
      'Mengapa terjadi gagal jantung kanan?',
      'Hipoksia alveolar kronis menyebabkan vasokonstriksi arteri pulmonal dan hipertensi pulmonal sehingga ventrikel kanan membesar lalu gagal (kor pulmonal).',
    ),
    v(
      'Pasien PPOK sesak berat dengan ekspirasi memanjang; analisis gas darah menunjukkan PaCO₂ tinggi.',
      'Mengapa CO₂ tertahan?',
      'Obstruksi dan hilangnya elastisitas paru menyebabkan udara terperangkap dan ketidaksesuaian ventilasi-perfusi sehingga ventilasi alveolar tidak cukup membuang CO₂.',
    ),
  ],
  pneumonia: [
    v(
      'Pemuda demam tinggi mendadak, menggigil, dan batuk berdahak warna karat; foto toraks menunjukkan konsolidasi satu lobus.',
      'Apa yang terjadi di alveolus?',
      'Bakteri (tersering Streptococcus pneumoniae) memicu inflamasi; alveolus terisi eksudat neutrofil, fibrin, dan eritrosit sehingga terjadi konsolidasi (hepatisasi merah lalu kelabu).',
    ),
    v(
      'Pasien pascastroke dengan gangguan menelan mengalami pneumonia di lobus kanan bawah.',
      'Mengapa pneumonia terjadi di lokasi tersebut?',
      'Pneumonia aspirasi: refleks menelan dan batuk terganggu sehingga isi orofaring masuk ke paru; bronkus kanan lebih lebar dan lurus sehingga aspirat mudah masuk ke paru kanan.',
    ),
    v(
      'Pasien pneumonia berat menjadi hipotensi, laktat darah meningkat, dan kesadaran menurun.',
      'Apa mekanismenya?',
      'Sepsis: respons inflamasi sistemik dengan sitokin berlebih menyebabkan vasodilatasi, kebocoran kapiler, dan gangguan perfusi jaringan.',
    ),
    v(
      'Pasien pneumonia mengeluh nyeri dada tajam setiap kali menarik napas dalam.',
      'Mengapa nyeri timbul?',
      'Peradangan menjalar ke pleura; pleura parietal yang kaya serabut saraf nyeri teriritasi saat bergesekan selama bernapas (pleuritis).',
    ),
  ],
  dm2: [
    v(
      'Pasien diabetes melitus tipe 2 lama mengeluh kesemutan dan baal di kedua kaki seperti memakai kaus kaki.',
      'Mengapa saraf tepi rusak?',
      'Hiperglikemia kronis merusak saraf melalui jalur poliol (sorbitol), pembentukan produk akhir glikasi (AGE), stres oksidatif, dan gangguan mikrovaskular.',
    ),
    v(
      'Pasien diabetes melitus tipe 2 memiliki HbA1c 10%.',
      'Mengapa HbA1c mencerminkan kontrol glukosa 2–3 bulan terakhir?',
      'Glukosa terikat secara nonenzimatik (glikasi) pada hemoglobin sebanding dengan kadar glukosa darah, dan eritrosit hidup sekitar 120 hari.',
    ),
    v(
      'Lansia dengan diabetes melitus tipe 2 datang sangat dehidrasi dengan glukosa 900 mg/dL tanpa ketoasidosis.',
      'Mengapa tidak terjadi ketosis?',
      'Status hiperglikemik hiperosmolar: insulin yang tersisa masih cukup menekan lipolisis dan ketogenesis, tetapi tidak cukup mencegah hiperglikemia berat dan diuresis osmotik.',
    ),
    v(
      'Pasien diabetes melitus tipe 2 selama 15 tahun kini memiliki albumin dalam urine dan fungsi ginjal menurun.',
      'Bagaimana ginjal rusak?',
      'Nefropati diabetik: hiperglikemia menimbulkan hiperfiltrasi, penebalan membran basal glomerulus, dan ekspansi mesangium (glomerulosklerosis) sehingga albumin bocor.',
    ),
  ],
  graves: [
    v(
      'Pasien hipertiroidisme Graves memiliki mata menonjol dan sulit menutup kelopak mata.',
      'Mengapa terjadi oftalmopati?',
      'Autoantibodi juga mengaktifkan fibroblas orbita yang mengekspresikan reseptor TSH, sehingga terjadi inflamasi, penumpukan glikosaminoglikan, serta pembengkakan otot ekstraokular dan lemak orbita.',
    ),
    v(
      'Pasien Graves berdebar-debar, tangan gemetar, dan tekanan nadi melebar.',
      'Mengapa gejalanya menyerupai stimulasi simpatis?',
      'Hormon tiroid menambah jumlah dan kepekaan reseptor β-adrenergik serta meningkatkan metabolisme, sehingga jantung dan saraf lebih responsif terhadap katekolamin.',
    ),
    v(
      'Pasien Graves mengeluh berat badan turun padahal nafsu makan meningkat, dan selalu merasa kepanasan.',
      'Mengapa demikian?',
      'Hormon tiroid meningkatkan laju metabolisme basal, aktivitas Na⁺/K⁺-ATPase, dan termogenesis sehingga pemakaian energi dan produksi panas melebihi asupan.',
    ),
    v(
      'Pasien Graves memiliki kelenjar tiroid membesar difus dan terdengar bruit pada auskultasi.',
      'Mengapa kelenjar tiroid membesar?',
      'Antibodi perangsang reseptor TSH (TRAb) memicu pertumbuhan sel folikel (hiperplasia) dan meningkatkan vaskularisasi kelenjar.',
    ),
  ],
  cushing: [
    v(
      'Pasien dengan gambaran sindrom Cushing tanpa riwayat obat steroid memiliki kadar ACTH tinggi; MRI menunjukkan adenoma hipofisis.',
      'Apa mekanismenya?',
      'Penyakit Cushing: adenoma hipofisis menyekresi ACTH berlebih sehingga korteks adrenal terus terangsang memproduksi kortisol.',
    ),
    v(
      'Pasien sindrom Cushing mengeluh kulitnya mudah memar dan luka sukar sembuh.',
      'Mengapa demikian?',
      'Kortisol berlebih meningkatkan katabolisme protein dan menghambat sintesis kolagen sehingga kulit dan dinding pembuluh darah rapuh serta penyembuhan luka terganggu.',
    ),
    v(
      'Pasien sindrom Cushing memiliki lemak menumpuk di wajah, punggung atas, dan perut, tetapi lengan dan tungkainya kurus.',
      'Mengapa distribusi tubuh berubah?',
      'Kortisol menyebabkan redistribusi lemak ke sentral tubuh, sedangkan katabolisme protein mengecilkan otot ekstremitas.',
    ),
    v(
      'Pasien yang lama memakai prednisolon dosis tinggi menghentikan obat mendadak, lalu menjadi sangat lemas dan hipotensi.',
      'Mengapa hal ini terjadi?',
      'Steroid eksogen menekan sumbu hipotalamus-hipofisis-adrenal sehingga adrenal atrofi dan tidak mampu memproduksi kortisol saat obat dihentikan (insufisiensi adrenal).',
    ),
  ],
  'hepatitis-b': [
    v(
      'Bayi lahir dari ibu HBsAg positif dan tidak mendapat imunisasi; bayi ini berisiko besar menjadi pembawa kronis.',
      'Mengapa infeksi pada bayi lebih sering menjadi kronis?',
      'Sistem imun bayi belum matang dan cenderung toleran terhadap antigen virus sehingga virus tidak dibersihkan (sekitar 90% menjadi kronis).',
    ),
    v(
      'Pasien hepatitis B kronis selama puluhan tahun kini didiagnosis karsinoma hepatoseluler.',
      'Bagaimana virus memicu kanker hati?',
      'Inflamasi kronis dan regenerasi hepatosit berulang menimbulkan mutasi; DNA virus dapat berintegrasi ke genom inang dan protein HBx mengganggu kontrol siklus sel.',
    ),
    v(
      'Pasien hepatitis B akut tampak kuning dan urinenya berwarna gelap seperti teh.',
      'Mengapa urine berwarna gelap?',
      'Kerusakan hepatosit dan kolestasis intrahepatik membuat bilirubin terkonjugasi yang larut air masuk ke darah lalu dikeluarkan melalui urine.',
    ),
    v(
      'Hasil serologi seorang mahasiswa: HBsAg negatif, anti-HBs positif, dan anti-HBc negatif.',
      'Apa arti hasil ini?',
      'Kekebalan dari vaksinasi: anti-HBs terbentuk terhadap antigen permukaan dari vaksin, sedangkan anti-HBc negatif menandakan belum pernah terinfeksi.',
    ),
  ],
  sirosis: [
    v(
      'Pasien sirosis hati muntah darah segar dalam jumlah banyak.',
      'Mengapa terbentuk varises esofagus?',
      'Hipertensi portal mengalihkan darah melalui kolateral portosistemik di esofagus distal sehingga vena melebar, berdinding tipis, dan mudah pecah.',
    ),
    v(
      'Pasien sirosis menjadi bingung, mengantuk, dan tangannya bergetar mengepak (flapping tremor).',
      'Mengapa kesadaran terganggu?',
      'Ensefalopati hepatik: hati gagal mendetoksifikasi amonia dan zat toksik dari usus, dan pirau portosistemik membawa zat tersebut langsung ke otak.',
    ),
    v(
      'Pasien sirosis mudah memar dan gusinya berdarah; waktu protrombin memanjang.',
      'Mengapa terjadi gangguan pembekuan?',
      'Hati gagal menyintesis faktor pembekuan (II, VII, IX, X), ditambah trombositopenia akibat hipersplenisme.',
    ),
    v(
      'Biopsi hati seorang peminum alkohol menahun menunjukkan jaringan ikat luas dan nodul-nodul.',
      'Bagaimana sirosis terbentuk?',
      'Cedera hepatosit berulang mengaktifkan sel stelata hati menjadi miofibroblas penghasil kolagen; fibrosis dan nodul regenerasi merusak arsitektur hati.',
    ),
  ],
  ulkus: [
    v(
      'Pasien nyeri ulu hati yang berkurang setelah makan; tes napas urea positif.',
      'Bagaimana Helicobacter pylori menyebabkan ulkus?',
      'Urease H. pylori menghasilkan amonia yang melindungi bakteri dan merusak sel; inflamasi dan peningkatan sekresi asam melemahkan pertahanan mukosa, terutama di duodenum.',
    ),
    v(
      'Pasien ulkus peptikum mendadak nyeri perut hebat dengan perut keras seperti papan; foto toraks tegak menunjukkan udara bebas di bawah diafragma.',
      'Apa yang terjadi?',
      'Perforasi: ulkus menembus seluruh dinding lambung atau duodenum sehingga isi lambung dan udara masuk ke rongga peritoneum dan menimbulkan peritonitis.',
    ),
    v(
      'Pasien dengan ulkus berulang di duodenum dan jejunum disertai diare; kadar gastrin serum sangat tinggi.',
      'Apa penyebabnya?',
      'Sindrom Zollinger-Ellison: tumor penghasil gastrin (gastrinoma) merangsang sekresi asam lambung secara berlebihan.',
    ),
    v(
      'Pasien dengan ulkus dekat pilorus selama bertahun-tahun kini sering muntah makanan yang dimakan sehari sebelumnya.',
      'Mengapa terjadi muntah?',
      'Edema dan jaringan parut (fibrosis) dari ulkus kronis menyempitkan saluran keluar lambung sehingga terjadi obstruksi.',
    ),
  ],
  pgk: [
    v(
      'Pasien penyakit ginjal kronis stadium lanjut memiliki fosfat darah tinggi, kalsium rendah, dan PTH meningkat.',
      'Mengapa demikian?',
      'Ginjal gagal membuang fosfat dan mengaktifkan vitamin D (kalsitriol) sehingga kalsium turun dan kelenjar paratiroid terangsang (hiperparatiroidisme sekunder).',
    ),
    v(
      'Pasien penyakit ginjal kronis bernapas cepat dan dalam; analisis gas darah menunjukkan asidosis metabolik.',
      'Mengapa terjadi asidosis?',
      'Ginjal yang rusak gagal mengekskresikan asam (ion H⁺ dan amonium) dan gagal membentuk kembali bikarbonat.',
    ),
    v(
      'Pasien penyakit ginjal kronis memiliki kalium darah 6,8 mmol/L dan gelombang T tinggi pada EKG.',
      'Mengapa kalium meningkat?',
      'Laju filtrasi glomerulus yang turun mengurangi ekskresi kalium, diperberat asidosis yang menggeser kalium dari dalam sel ke cairan ekstrasel.',
    ),
    v(
      'Pasien penyakit ginjal kronis dengan ureum sangat tinggi mengeluh mual dan gatal; terdengar gesekan perikard.',
      'Apa penyebab keluhan tersebut?',
      'Sindrom uremia: toksin uremik yang tidak dapat diekskresikan ginjal menumpuk dan memengaruhi banyak organ, termasuk menyebabkan perikarditis uremik.',
    ),
  ],
  nefrotik: [
    v(
      'Anak dengan sindrom nefrotik memiliki kadar kolesterol darah sangat tinggi.',
      'Mengapa terjadi hiperlipidemia?',
      'Hati meningkatkan sintesis lipoprotein sebagai respons terhadap tekanan onkotik yang turun, sementara katabolisme lipoprotein berkurang.',
    ),
    v(
      'Pasien sindrom nefrotik mendadak nyeri pinggang dan kencing berdarah; ditemukan trombosis vena renalis.',
      'Mengapa mudah terjadi trombosis?',
      'Keadaan hiperkoagulasi: antikoagulan seperti antitrombin III hilang melalui urine, sementara hati meningkatkan produksi fibrinogen dan faktor pembekuan.',
    ),
    v(
      'Anak 4 tahun dengan sindrom nefrotik; glomerulus tampak normal pada mikroskop cahaya.',
      'Kelainan apa yang mendasarinya?',
      'Penyakit kelainan minimal: mikroskop elektron menunjukkan fusi tonjolan kaki podosit sehingga sawar filtrasi bocor terhadap albumin; umumnya responsif terhadap kortikosteroid.',
    ),
    v(
      'Anak dengan sindrom nefrotik berulang kali mengalami infeksi bakteri berat.',
      'Mengapa mudah terinfeksi?',
      'Imunoglobulin (IgG) dan faktor komplemen hilang melalui urine sehingga pertahanan terhadap bakteri, terutama bakteri berkapsul, menurun.',
    ),
  ],
  bsk: [
    v(
      'Pasien dengan infeksi saluran kemih berulang oleh Proteus memiliki batu ginjal besar bercabang (staghorn).',
      'Bagaimana batu ini terbentuk?',
      'Bakteri penghasil urease memecah urea menjadi amonia sehingga urine menjadi basa dan terbentuk batu struvit (magnesium amonium fosfat).',
    ),
    v(
      'Pasien gout dengan hiperurisemia memiliki batu ginjal yang tidak tampak pada foto polos abdomen.',
      'Mengapa terbentuk batu asam urat?',
      'Ekskresi asam urat yang tinggi dalam urine yang asam membuat asam urat tidak larut dan mengkristal; batu asam urat bersifat radiolusen.',
    ),
    v(
      'Batu ureter menyumbat aliran urine; USG menunjukkan ginjal kiri membesar dengan pelvis dan kaliks melebar.',
      'Apa yang terjadi?',
      'Hidronefrosis: urine terbendung di atas sumbatan sehingga pelvis dan kaliks melebar; bila berlangsung lama, tekanan merusak parenkim ginjal.',
    ),
    v(
      'Pasien dengan hiperparatiroidisme primer mengalami batu kalsium berulang.',
      'Mengapa batu terbentuk?',
      'PTH berlebih meningkatkan resorpsi tulang dan penyerapan kalsium di usus (melalui kalsitriol) sehingga terjadi hiperkalsiuria dan kalsium mengendap menjadi batu.',
    ),
  ],
  stroke: [
    v(
      'Pasien dengan fibrilasi atrium mendadak tidak bisa bicara dan lemah separuh tubuh kanan.',
      'Dari mana sumber sumbatannya?',
      'Kardioemboli: darah statis di atrium kiri (terutama aurikel) yang tidak berkontraksi teratur membentuk trombus yang lepas dan menyumbat arteri otak.',
    ),
    v(
      'Pasien stroke iskemik tiba di rumah sakit 2 jam setelah onset dan segera diberi trombolisis.',
      'Mengapa terapi harus secepat mungkin?',
      'Neuron di daerah penumbra masih hidup tetapi tidak berfungsi; reperfusi cepat menyelamatkannya sebelum berubah menjadi infark permanen.',
    ),
    v(
      'Pasien stroke mengalami kelemahan dan gangguan rasa raba yang jauh lebih berat di tungkai kanan dibanding lengan kanan.',
      'Arteri mana yang tersumbat?',
      'Arteri serebri anterior kiri, yang memperdarahi korteks motorik dan sensorik bagian medial untuk tungkai sisi kontralateral.',
    ),
    v(
      'Pada hari kedua setelah stroke iskemik luas, pasien makin mengantuk karena otaknya membengkak.',
      'Mengapa neuron iskemik membengkak dan mati?',
      'Iskemia menghentikan produksi ATP sehingga pompa Na⁺/K⁺ gagal dan sel membengkak (edema sitotoksik); glutamat berlebih memicu masuknya kalsium yang merusak sel (eksitotoksisitas).',
    ),
  ],
  epilepsi: [
    v(
      'Anak 7 tahun sering bengong beberapa detik dengan kelopak mata berkedip, tanpa jatuh; EEG menunjukkan gelombang paku-ombak 3 Hz.',
      'Apa mekanismenya?',
      'Kejang absans: osilasi abnormal sirkuit talamokortikal yang diperantarai kanal kalsium tipe T pada neuron talamus.',
    ),
    v(
      'Kejang pasien berawal dari kedutan jari tangan kiri lalu menjalar ke seluruh lengan kiri.',
      'Mengapa kejang menjalar?',
      'Kejang fokal berasal dari korteks motorik kanan; letupan listrik menyebar ke korteks di sekitarnya mengikuti peta homunkulus (Jacksonian march).',
    ),
    v(
      'Pasien kejang lebih dari 5 menit tanpa sadar di antara kejang.',
      'Mengapa status epileptikus berbahaya?',
      'Kejang berkepanjangan melemahkan inhibisi GABA, meningkatkan kebutuhan metabolik otak, dan menimbulkan eksitotoksisitas serta hipoksia yang merusak neuron secara permanen.',
    ),
    v(
      'Pasien epilepsi diterapi dengan karbamazepin.',
      'Bagaimana obat ini mencegah kejang?',
      'Menghambat kanal natrium bergerbang tegangan sehingga neuron tidak dapat melepaskan potensial aksi berulang dengan cepat.',
    ),
  ],
  meningitis: [
    v(
      'Cairan serebrospinal pasien meningitis bakterial tampak keruh dengan glukosa rendah, protein tinggi, dan banyak neutrofil.',
      'Mengapa glukosa cairan serebrospinal turun?',
      'Bakteri dan neutrofil memakai glukosa, dan transpor glukosa melintasi sawar darah-otak terganggu akibat inflamasi.',
    ),
    v(
      'Remaja penderita meningitis mengalami ruam petekie yang cepat meluas dan syok.',
      'Bakteri apa penyebabnya dan mengapa terjadi syok?',
      'Neisseria meningitidis; endotoksinnya memicu respons inflamasi sistemik, kerusakan endotel, dan koagulasi intravaskular diseminata.',
    ),
    v(
      'Saat leher pasien meningitis difleksikan, kedua pinggul dan lututnya ikut menekuk (tanda Brudzinski).',
      'Mengapa refleks ini muncul?',
      'Meningen yang meradang teregang saat leher difleksikan sehingga timbul nyeri, dan tungkai menekuk secara refleks untuk mengurangi regangan pada meningen dan akar saraf.',
    ),
    v(
      'Anak yang sembuh dari meningitis pneumokokus mengalami gangguan pendengaran.',
      'Mengapa pendengaran terganggu?',
      'Inflamasi menjalar ke telinga dalam melalui akuaduktus koklea sehingga sel rambut dan saraf koklea rusak (labirintitis).',
    ),
  ],
  adb: [
    v(
      'Wanita dengan menstruasi banyak memiliki ferritin serum rendah dan TIBC tinggi.',
      'Mengapa ferritin turun lebih dahulu?',
      'Ferritin mencerminkan cadangan besi yang dipakai lebih dulu sebelum hemoglobin turun; transferin (TIBC) meningkat untuk menangkap lebih banyak besi.',
    ),
    v(
      'Pria 60 tahun menderita anemia defisiensi besi tanpa sumber perdarahan yang tampak.',
      'Apa yang harus dicurigai?',
      'Perdarahan kronis tersembunyi dari saluran cerna, misalnya kanker kolorektal; pada pria dewasa defisiensi besi hampir selalu disebabkan kehilangan darah.',
    ),
    v(
      'Pasien anemia defisiensi besi mudah lelah dan jantung berdebar saat aktivitas ringan.',
      'Mengapa jantung berdebar?',
      'Kapasitas angkut oksigen darah berkurang sehingga jantung mengompensasi dengan meningkatkan frekuensi dan curah jantung.',
    ),
    v(
      'Ibu hamil trimester ketiga menderita anemia mikrositik hipokrom.',
      'Mengapa kehamilan meningkatkan risiko defisiensi besi?',
      'Kebutuhan besi meningkat untuk ekspansi massa eritrosit ibu serta pertumbuhan janin dan plasenta, melebihi asupan dan cadangan besi.',
    ),
  ],
  tb: [
    v(
      'Pasien tuberkulosis batuk darah; foto toraks menunjukkan kavitas di apeks paru.',
      'Mengapa lesi tuberkulosis reaktivasi menyukai apeks paru?',
      'Tekanan oksigen di apeks paru paling tinggi sehingga Mycobacterium tuberculosis yang aerob tumbuh baik; aliran limfe di daerah ini juga lebih lambat.',
    ),
    v(
      'Pasien HIV dengan CD4 sangat rendah menderita tuberkulosis milier.',
      'Mengapa infeksi menyebar luas?',
      'Sel T CD4 menghasilkan IFN-γ yang mengaktifkan makrofag untuk membunuh kuman dan membentuk granuloma; tanpa itu kuman tidak terkurung dan menyebar.',
    ),
    v(
      'Uji tuberkulin pada seorang perawat menimbulkan indurasi 15 mm setelah 48–72 jam.',
      'Apa mekanisme reaksinya?',
      'Hipersensitivitas tipe IV (tipe lambat): sel T memori yang tersensitisasi mengenali antigen PPD dan merekrut makrofag ke tempat suntikan.',
    ),
    v(
      'Pasien tuberkulosis mengalami demam ringan sore hari, keringat malam, dan berat badan turun.',
      'Mengapa keluhan sistemik ini muncul?',
      'Sitokin dari makrofag dan sel T (TNF-α, IL-1, IL-6) memicu demam dan katabolisme yang menyebabkan penurunan berat badan.',
    ),
  ],
  dbd: [
    v(
      'Pasien demam dengue memiliki petekie dan uji torniket positif.',
      'Mengapa trombosit turun?',
      'Virus menekan produksi trombosit di sumsum tulang, sementara destruksi trombosit di perifer meningkat akibat mekanisme imun.',
    ),
    v(
      'Pasien yang pernah terinfeksi dengue serotipe 1 kini terinfeksi serotipe 2 dan jatuh syok.',
      'Mengapa infeksi kedua lebih berat?',
      'Antibody-dependent enhancement: antibodi dari infeksi pertama tidak menetralkan serotipe baru, justru membantu virus masuk ke monosit-makrofag sehingga replikasi dan pelepasan sitokin meningkat.',
    ),
    v(
      'Pada hari ke-5, demam pasien dengue turun, tetapi ia gelisah, akral dingin, dan nadinya lemah.',
      'Mengapa fase ini berbahaya?',
      'Fase kritis bertepatan dengan turunnya demam: kebocoran plasma mencapai puncak sehingga hipovolemia dan syok dapat terjadi.',
    ),
    v(
      'USG pasien demam berdarah dengue menunjukkan efusi pleura kanan dan asites.',
      'Mengapa cairan menumpuk di rongga tubuh?',
      'Permeabilitas kapiler meningkat akibat sitokin dan disfungsi endotel sehingga plasma bocor ke rongga pleura dan peritoneum.',
    ),
  ],
  ar: [
    v(
      'Pasien artritis reumatoid lama memiliki jari-jari yang bengkok ke arah kelingking (deviasi ulnar) dan deformitas leher angsa.',
      'Mengapa terjadi deformitas?',
      'Sinovitis kronis dan pannus merusak tulang rawan, tulang, tendon, dan ligamen sehingga sendi tidak stabil dan berubah bentuk.',
    ),
    v(
      'Pasien artritis reumatoid memiliki anemia ringan normositik dan laju endap darah tinggi.',
      'Mengapa terjadi anemia?',
      'Anemia penyakit kronis: IL-6 meningkatkan hepsidin yang menahan besi di makrofag dan menghambat penyerapan besi, serta sitokin menekan eritropoiesis.',
    ),
    v(
      'Sendi pasien artritis reumatoid membaik setelah diberi obat penghambat TNF-α.',
      'Mengapa TNF-α penting dalam penyakit ini?',
      'TNF-α memicu inflamasi sinovium, merangsang sitokin lain, mengaktifkan osteoklas, dan menginduksi enzim perusak tulang rawan.',
    ),
    v(
      'Pasien artritis reumatoid memiliki nodul di bawah kulit siku dan faktor reumatoid positif.',
      'Apa itu faktor reumatoid?',
      'Autoantibodi (umumnya IgM) terhadap bagian Fc dari IgG yang membentuk kompleks imun dan ikut memperberat inflamasi.',
    ),
  ],
  osteoporosis: [
    v(
      'Pasien yang memakai prednison dosis tinggi selama satu tahun mengalami patah tulang belakang.',
      'Mengapa kortikosteroid menyebabkan osteoporosis?',
      'Glukokortikoid menekan pembentukan tulang oleh osteoblas, meningkatkan resorpsi tulang, dan menurunkan penyerapan kalsium di usus.',
    ),
    v(
      'Lansia dengan osteoporosis tingginya berkurang dan punggungnya makin membungkuk (kifosis).',
      'Mengapa terjadi perubahan postur?',
      'Badan vertebra yang rapuh mengalami fraktur kompresi dan kolaps berbentuk baji, terutama di bagian depan.',
    ),
    v(
      'Wanita lansia jarang terpapar sinar matahari dan kurang mengonsumsi susu.',
      'Mengapa ia berisiko osteoporosis?',
      'Kekurangan vitamin D dan kalsium menurunkan penyerapan kalsium sehingga PTH meningkat dan kalsium diambil dari tulang (hiperparatiroidisme sekunder).',
    ),
    v(
      'Wanita 70 tahun dengan T-score −3,0 pada pemeriksaan DXA diberi bisfosfonat.',
      'Bagaimana obat ini bekerja?',
      'Bisfosfonat melekat pada hidroksiapatit tulang dan menghambat osteoklas sehingga resorpsi tulang berkurang.',
    ),
  ],
};
