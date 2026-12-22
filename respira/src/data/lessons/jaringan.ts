import type { Lesson } from "../types";
export const histopatologi: Omit<Lesson, "minutes"> = {
  id: "jaringan-paru", module: "histopatologi", title: "Histologi dan patologi jaringan paru",
  objectives: ["Membedakan trakea, bronkus, bronkiolus, dan alveolus secara mikroskopis", "Menyebutkan sel penyusun dinding alveolus dan fungsinya", "Mengenali pola jejas: radang jalan napas, destruksi septum, eksudat, granuloma, fibrosis, dan neoplasma", "Menjelaskan perubahan morfologi menurut waktu pada pneumonia dan ARDS", "Menghubungkan pola jaringan dengan gambaran klinis dan radiologi"],
  intro: ["Jaringan paru punya cara terbatas untuk bereaksi. Jalan napas dapat menebal, menghasilkan mukus, atau kehilangan otot polos. Alveolus dapat terisi, robek, atau digantikan jaringan ikat. Karena jumlah pola ini sedikit, cara terbaik belajar histopatologi adalah mengenali polanya lebih dulu, baru menyebut penyakitnya.", "Mulailah selalu dari pembesaran kecil. Tentukan ruang udaranya masih terbuka atau tidak, lalu lihat dindingnya, baru periksa selnya."],
  concepts: [
    { table: { cap: "Dari trakea ke alveolus", head: ["Bagian", "Epitel", "Kartilago", "Kelenjar dan sel goblet", "Otot polos"], rows: [["Trakea", "Bertingkat silindris bersilia", "Cincin C", "Banyak", "Di celah posterior"], ["Bronkus", "Bertingkat silindris bersilia", "Lempeng", "Banyak", "Lapisan melingkar"], ["Bronkiolus", "Silindris rendah sampai kuboid", "Tidak ada", "Sel club, goblet sangat jarang", "Relatif paling tebal"], ["Bronkiolus respiratorius", "Kuboid, diselingi alveolus", "Tidak ada", "Sel club", "Tipis"], ["Alveolus", "Skuamosa (tipe I) dan kuboid (tipe II)", "Tidak ada", "Tidak ada", "Tidak ada"]] } },
    { table: { cap: "Sel alveolus", head: ["Sel", "Ciri", "Fungsi"], rows: [["Pneumosit tipe I", "Sangat pipih, menutup ± 95% permukaan", "Difusi gas"], ["Pneumosit tipe II", "Kuboid, badan lamelar", "Surfaktan dan pembaruan tipe I"], ["Makrofag alveolar", "Bebas di lumen", "Fagositosis debu dan kuman"], ["Endotel kapiler", "Tanpa lubang (*nonfenestrated*)", "Sawar dan pertukaran gas"]] } },
  ],
  detail: [
    { h: "Enam pola yang perlu dikenali" },
    { table: { head: ["Pola", "Yang terlihat", "Contoh"], rows: [["Radang jalan napas kronik", "Hiperplasia kelenjar atau goblet, otot menebal, sel radang", "Asma, bronkitis kronik"], ["Destruksi septum", "Ruang udara besar, septum putus dan menggantung", "Emfisema"], ["Eksudat dalam alveolus", "Neutrofil, fibrin, dan eritrosit mengisi lumen", "Pneumonia bakteri"], ["Granuloma", "Histiosit epiteloid, sel Langhans, nekrosis kaseosa", "Tuberkulosis"], ["Penebalan interstisium", "Kolagen, limfosit, fokus fibroblas", "ILD, fibrosis paru"], ["Pertumbuhan tidak teratur", "Atipia, mitosis, invasi stroma", "Karsinoma"]] } },
    { h: "Pneumonia lobaris menurut waktu" },
    { table: { head: ["Tahap", "Perkiraan waktu", "Mikroskopis"], rows: [["Kongesti", "Hari 1–2", "Kapiler penuh, cairan dan sedikit neutrofil"], ["Hepatisasi merah", "Hari 2–4", "Eritrosit, neutrofil, dan fibrin mengisi alveolus"], ["Hepatisasi kelabu", "Hari 4–8", "Eritrosit lisis, fibrin dan neutrofil tersisa"], ["Resolusi", "Setelah hari ke-8", "Makrofag membersihkan eksudat, septum utuh"]], cap: "Pada pasien yang diobati, tahap ini sering terpotong" } },
  ],
  mechanism: [
    { h: "Diffuse alveolar damage pada ARDS" },
    { flow: ["Jejas endotel dan pneumosit tipe I", "Cairan kaya protein bocor", "Membran hialin (fase eksudatif, hari 1–7)", "Proliferasi pneumosit tipe II dan fibroblas", "Resolusi atau fibrosis"], cap: "Tiga fase dapat tumpang tindih" },
    { h: "Emfisema dan ketidakseimbangan protease" },
    { p: "Asap rokok mengundang neutrofil dan makrofag yang mengeluarkan elastase, sekaligus menonaktifkan alfa-1 antitripsin. Elastin hilang dan septum robek. Bentuk **sentriasinar** di lobus atas berkaitan dengan rokok. Bentuk **panasinar** di lobus bawah berkaitan dengan defisiensi alfa-1 antitripsin." },
    { formula: { name: "Indeks Reid", eq: "Tebal lapisan kelenjar ÷ jarak epitel ke perikondrium", where: ["Normal di bawah 0,4", "Naik pada bronkitis kronik"], note: "Diukur pada bronkus yang memiliki kartilago, tanpa menghitung epitel dan kartilago." } },
  ],
  structures: [{ label: "Bronkus lobaris", href: "/anatomi?s=bronkus-lobaris" }, { label: "Bronkiolus terminalis", href: "/anatomi?s=bronkiolus-terminalis" }, { label: "Alveolus", href: "/anatomi?s=alveolus" }, { label: "Pleura viseral", href: "/anatomi?s=pleura-viseral" }],
  visual: { text: "Atlas memakai preparat digital asli dari GTEx dan TCGA. Dua gambar, yaitu trakea dan granuloma tuberkulosis, adalah ilustrasi yang diberi label karena belum ada preparat berlisensi terbuka yang dapat disertakan.", links: [{ label: "Buka atlas", href: "/histopatologi" }, { label: "Emfisema", href: "/histopatologi?i=emfisema" }, { label: "ARDS", href: "/histopatologi?i=ards" }, { label: "Adenokarsinoma", href: "/histopatologi?i=adenokarsinoma" }] },
  clinical: [
    { p: "Pada kanker paru, jenis histologi menentukan terapi. **Adenokarsinoma** umumnya perifer, TTF-1 dan napsin A positif, dan diuji untuk perubahan gen seperti EGFR dan ALK. **Karsinoma sel skuamosa** cenderung sentral dengan mutiara keratin dan jembatan antarsel, serta p40 positif. **Karsinoma sel kecil** berinti rapat dan cepat menyebar." },
    { p: "Diagnosis ILD jarang ditegakkan dari jaringan saja. Pola UIP pada HRCT dengan konteks yang sesuai dapat mencukupi tanpa biopsi, dan keputusan sebaiknya diambil bersama ahli paru, radiologi, dan patologi." },
  ],
  takeaways: ["Baca pola dulu, baru nama penyakit.", "Kartilago menandai bronkus, dan bronkiolus tidak memilikinya.", "Emfisema merusak septum tanpa fibrosis yang nyata.", "Granuloma kaseosa sangat mendukung TB, tetapi tetap perlu bukti kuman.", "Membran hialin adalah tanda utama fase eksudatif ARDS."],
  refs: ["robbins", "junqueira", "whotumor", "ipf"],
};
export const farmakologi: Omit<Lesson, "minutes"> = {
  id: "obat-respirasi", module: "farmakologi", title: "Farmakologi sistem respirasi",
  objectives: ["Mengelompokkan obat respirasi menurut sasaran kerjanya", "Menjelaskan jalur Gs-cAMP dan Gq-IP₃ pada otot polos bronkus", "Membedakan obat pelega dan pengendali", "Menjelaskan prinsip pemberian lewat inhalasi", "Menyebutkan efek samping utama dan cara mengurangi risikonya"],
  intro: ["Tonus bronkus ditentukan tarik-menarik dua jalur. Asetilkolin dan leukotrien menaikkan Ca²⁺ melalui Gq, sedangkan adrenalin dan agonis β₂ menaikkan cAMP melalui Gs. Sebagian besar bronkodilator bekerja di salah satu jalur itu.", "Namun melebarkan bronkus tidak sama dengan mengobati asma. Pada asma, sumber masalahnya adalah peradangan. Itulah alasan kortikosteroid inhalasi menjadi inti terapi dan pemakaian pelega saja tidak lagi dianjurkan."],
  concepts: [
    { table: { cap: "Golongan utama", head: ["Golongan", "Sasaran", "Efek utama", "Contoh"], rows: [["Agonis β₂", "Reseptor β₂ (Gs)", "Relaksasi otot polos", "[[/farmakologi?o=salbutamol|Salbutamol]], [[/farmakologi?o=formoterol|formoterol]]"], ["Antimuskarinik", "Reseptor M₃ (Gq)", "Menghambat tonus vagal", "[[/farmakologi?o=ipratropium|Ipratropium]], [[/farmakologi?o=tiotropium|tiotropium]]"], ["Kortikosteroid", "Reseptor glukokortikoid", "Menekan gen peradangan", "[[/farmakologi?o=budesonide|Budesonid]]"], ["Antagonis leukotrien", "CysLT₁", "Mengurangi konstriksi dan edema", "[[/farmakologi?o=montelukast|Montelukast]]"], ["Metilxantin", "Fosfodiesterase, adenosin", "Bronkodilatasi lemah", "[[/farmakologi?o=teofilin|Teofilin]]"], ["Mukolitik", "Jembatan disulfida musin", "Mengencerkan mukus", "[[/farmakologi?o=asetilsistein|Asetilsistein]]"]] } },
    { map: { center: "Tonus bronkus", nodes: [{ t: "Melebarkan", items: ["Agonis β₂ → cAMP", "Teofilin → cAMP bertahan"] }, { t: "Mencegah penyempitan", items: ["Antimuskarinik → M₃", "Montelukast → CysLT₁"] }, { t: "Mengurangi peradangan", items: ["Kortikosteroid inhalasi", "Antibodi monoklonal pada asma berat"] }, { t: "Membersihkan jalan napas", items: ["Mukolitik", "Batuk dan silia"] }] } },
  ],
  detail: [
    { h: "Pemberian inhalasi" },
    { p: "Inhalasi memberi kadar tinggi di jalan napas dengan dosis kecil. Partikel berukuran 1–5 µm paling baik mencapai bronkus dan bronkiolus. Partikel lebih besar tertinggal di orofaring lalu tertelan, sedangkan partikel di bawah 1 µm sebagian ikut terhembus keluar." },
    { table: { cap: "Memilih alat", head: ["Alat", "Cara menghirup", "Kelebihan", "Kendala"], rows: [["Aerosol dosis terukur (pMDI)", "Pelan dan dalam", "Cepat, portabel", "Butuh koordinasi, terbantu spacer"], ["Serbuk kering (DPI)", "Kuat dan dalam", "Tanpa koordinasi tekan-hirup", "Butuh aliran inspirasi cukup"], ["Kabut halus (SMI)", "Pelan dan dalam", "Deposisi paru tinggi", "Perlu persiapan alat"], ["Nebulizer", "Napas biasa", "Untuk pasien yang sulit bekerja sama", "Lama, risiko aerosol infeksius"]] } },
    { h: "Pelega dan pengendali" },
    { table: { head: ["Peran", "Tujuan", "Obat"], rows: [["Pelega", "Mengatasi gejala dalam hitungan menit", "ICS-formoterol dosis rendah, ICS-SABA, atau SABA"], ["Pengendali", "Menurunkan peradangan dan eksaserbasi", "ICS, ICS-LABA, LAMA, montelukast"]] } },
  ],
  mechanism: [
    { flow: ["Salbutamol", "Reseptor β₂", "Gs", "Adenilil siklase", "cAMP naik", "PKA aktif", "Ca²⁺ turun, MLCK terhambat", "Otot polos relaksasi"], cap: "Jalur agonis β₂, dapat diputar sebagai animasi 3D" },
    { flow: ["Kortikosteroid", "Reseptor glukokortikoid di sitoplasma", "Masuk inti", "HDAC2 direkrut, NF-κB dihambat", "Sitokin turun dalam jam sampai hari"], cap: "Jalur kortikosteroid, menjelaskan mengapa efeknya tidak seketika" },
    { p: "Kedua golongan saling menguatkan. Kortikosteroid menambah jumlah reseptor β₂ dan mengurangi desensitisasi, sedangkan agonis β₂ membantu reseptor glukokortikoid masuk ke inti. Inilah dasar kombinasi ICS-LABA." },
  ],
  structures: [{ label: "Bronkus segmentalis", href: "/anatomi?s=bronkus-segmentalis" }, { label: "Bronkiolus", href: "/anatomi?s=bronkiolus" }, { label: "Bronkiolus terminalis", href: "/anatomi?s=bronkiolus-terminalis" }],
  visual: { text: "Setiap obat memiliki animasi molekuler per langkah. Untuk obat jalan napas, Anda juga dapat membandingkan bronkiolus sebelum dan sesudah obat menurut waktu. Struktur molekul disederhanakan.", links: [{ label: "Animasi salbutamol", href: "/farmakologi?o=salbutamol" }, { label: "Animasi kortikosteroid", href: "/farmakologi?o=budesonide" }, { label: "Animasi rifampisin", href: "/farmakologi?o=rifampisin" }] },
  clinical: [
    { h: "Asma menurut GINA 2026" },
    { p: "Jalur 1 yang diutamakan memakai **ICS-formoterol dosis rendah** sebagai pelega pada semua langkah, ditambah pemakaian rutin mulai langkah 3. Jalur 2 memakai SABA atau ICS-SABA sebagai pelega dengan pengendali yang mengandung ICS. Terapi SABA saja tanpa ICS tidak lagi dianjurkan." },
    { h: "PPOK menurut GOLD 2027" },
    { table: { head: ["Kelompok", "Ciri", "Terapi awal"], rows: [["A", "Gejala ringan, tanpa eksaserbasi", "LAMA"], ["B", "Gejala lebih berat, tanpa eksaserbasi", "LABA + LAMA"], ["E", "Satu atau lebih eksaserbasi sedang atau berat per tahun", "LABA + LAMA, pertimbangkan + ICS bila eosinofil ≥ 300 sel/µL"]] } },
    { note: "Sebelum menaikkan dosis, periksa dulu teknik inhalasi dan kepatuhan. Keduanya adalah penyebab umum gejala yang tidak terkendali.", tone: "warn" },
  ],
  takeaways: ["Agonis β₂ menaikkan cAMP, antimuskarinik menghentikan Gq-IP₃.", "Peradangan asma harus diobati dengan ICS, bukan pelega saja.", "Formoterol cepat dan panjang, salmeterol panjang tetapi lambat.", "Teofilin efektif lemah dengan jendela terapi sempit.", "Teknik inhalasi menentukan apakah obat sampai ke paru."],
  refs: ["gina", "gold", "katzung", "goodman", "billington", "barnessteroid", "barnestheo"],
};
