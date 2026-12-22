import type { Lesson } from "../types";
export const gas: Omit<Lesson, "minutes"> = {
  id: "pertukaran-gas", module: "pertukaran-gas", title: "Difusi, transpor gas, dan V/Q",
  objectives: ["Menghitung tekanan parsial O₂ alveolar", "Menjelaskan hukum Fick dan faktor yang membatasi difusi", "Membaca kurva disosiasi oksihemoglobin dan efek Bohr", "Menjelaskan transpor CO₂ dan efek Haldane", "Membedakan V/Q rendah, V/Q tinggi, pintas, dan ruang rugi", "Menyebutkan lima penyebab hipoksemia"],
  intro: ["Gas berpindah karena perbedaan tekanan parsial. Tidak ada pompa O₂ di alveolus. Yang ada hanyalah luas permukaan sekitar 70 sampai 130 m², dinding setipis 0,3–0,6 mikrometer, dan darah yang selalu diperbarui.", "Difusi jarang menjadi masalah utama saat istirahat. Penyebab hipoksemia tersering justru ketidakcocokan antara udara dan darah: sebagian alveolus mendapat darah tetapi kurang udara, sebagian lain sebaliknya."],
  concepts: [
    { formula: { name: "Persamaan gas alveolar", eq: "PAO₂ = FiO₂ × (Patm − 47) − PaCO₂ ÷ R", where: ["Patm: 760 mmHg di permukaan laut", "47 mmHg: tekanan uap air pada 37 °C", "R: rasio pertukaran respirasi, sekitar 0,8"], note: "Udara ruang: 0,21 × 713 − 40 ÷ 0,8 ≈ 100 mmHg." } },
    { formula: { name: "Hukum Fick", eq: "V̇gas = (A ÷ T) × D × (P₁ − P₂)", where: ["A: luas permukaan", "T: tebal membran", "D: konstanta difusi, sebanding dengan kelarutan dan berbanding terbalik dengan akar berat molekul"], note: "CO₂ berdifusi sekitar 20 kali lebih mudah daripada O₂ karena jauh lebih larut." } },
    { table: { cap: "Tekanan parsial normal di permukaan laut (mmHg)", head: ["Tempat", "PO₂", "PCO₂"], rows: [["Udara atmosfer", "159", "0,3"], ["Alveolus", "100–104", "40"], ["Darah vena campuran", "40", "45–46"], ["Darah arteri", "95 (80–100)", "40 (35–45)"]] } },
  ],
  detail: [
    { h: "Oksigen dalam darah" },
    { formula: { name: "Kandungan O₂ arteri", eq: "CaO₂ = 1,34 × Hb × SaO₂ + 0,003 × PaO₂", where: ["Hb dalam g/dL, SaO₂ sebagai pecahan", "Hasil dalam mL O₂ per dL darah"], note: "Hb 15 g/dL dan SaO₂ 97% menghasilkan sekitar 20 mL/dL. O₂ terlarut hanya 0,3 mL/dL." } },
    { p: "Kurva disosiasi berbentuk sigmoid karena ikatan satu O₂ mempermudah ikatan berikutnya. Bagian datar di atas 60 mmHg melindungi saturasi saat PaO₂ sedikit turun. Bagian curam memudahkan pelepasan O₂ di jaringan. P₅₀ normal sekitar 27 mmHg." },
    { table: { cap: "Pergeseran kurva", head: ["Arah", "Penyebab", "Akibat"], rows: [["Ke kanan", "H⁺ naik, CO₂ naik (Bohr), suhu naik, 2,3-BPG naik", "Afinitas turun, O₂ lebih mudah dilepas"], ["Ke kiri", "Alkalosis, hipotermia, HbF, karbon monoksida, methemoglobin", "Afinitas naik, O₂ sulit dilepas"]] } },
    { h: "Karbon dioksida dalam darah" },
    { p: "Sekitar 70% CO₂ diangkut sebagai bikarbonat setelah karbonat anhidrase di eritrosit mengubahnya, sekitar 20–25% terikat hemoglobin sebagai karbamino, dan sisanya terlarut. **Efek Haldane**: hemoglobin yang melepas O₂ mengikat CO₂ dan H⁺ lebih banyak. Di paru terjadi kebalikannya." },
    { h: "Rasio ventilasi-perfusi" },
    { table: { cap: "Rentang V/Q", head: ["Keadaan", "V/Q", "Gas alveolus", "Contoh"], rows: [["Pintas (*shunt*)", "0", "Mendekati darah vena", "Pneumonia, ARDS, atelektasis"], ["V/Q rendah", "< 0,8", "PO₂ turun, PCO₂ sedikit naik", "Asma, PPOK"], ["Normal", "± 0,8", "PO₂ 100, PCO₂ 40", "Paru sehat"], ["V/Q tinggi", "> 0,8", "PO₂ naik, PCO₂ turun", "Apeks paru, emfisema"], ["Ruang rugi alveolar", "Tak hingga", "Mendekati udara inspirasi", "Emboli paru"]] } },
  ],
  mechanism: [
    { flow: ["Udara mengisi alveolus", "O₂ larut dan menembus membran", "O₂ masuk plasma lalu eritrosit", "Hemoglobin mengikat O₂", "CO₂ berdifusi balik ke alveolus", "CO₂ keluar saat ekspirasi"], cap: "Urutan pertukaran gas, dapat diputar per langkah di laboratorium" },
    { p: "Eritrosit berada di kapiler sekitar 0,75 detik, dan keseimbangan O₂ tercapai dalam 0,25 detik. Cadangan ini membuat gangguan difusi baru tampak saat latihan, ketika waktu transit memendek." },
    { formula: { name: "Persamaan pintas", eq: "Q̇s ÷ Q̇t = (CcO₂ − CaO₂) ÷ (CcO₂ − CvO₂)", where: ["CcO₂: kandungan O₂ kapiler akhir", "CaO₂: arteri", "CvO₂: vena campuran"], note: "Normal di bawah 5%." } },
    { formula: { name: "Ruang rugi fisiologis (Bohr-Enghoff)", eq: "VD ÷ VT = (PaCO₂ − PĒCO₂) ÷ PaCO₂", where: ["PĒCO₂: tekanan CO₂ rata-rata udara ekspirasi"], note: "Normal sekitar 0,2–0,35. Ruang rugi fisiologis adalah gabungan ruang rugi anatomis dan alveolar." } },
  ],
  structures: [{ label: "Alveolus", href: "/anatomi?s=alveolus" }, { label: "Sakus alveolaris", href: "/anatomi?s=sakus-alveolaris" }, { label: "Vena pulmonalis", href: "/anatomi?s=vena-pulmonalis" }, { label: "Trunkus pulmonalis", href: "/anatomi?s=trunkus-pulmonalis" }],
  visual: { text: "Ikuti molekul O₂ dan CO₂ langkah demi langkah, lalu pilih kondisi V/Q. Jumlah molekul dan kecepatannya diperbesar agar dapat dilihat. Angka tekanan dan saturasi dihitung dari persamaan di atas.", links: [{ label: "Buka laboratorium gas", href: "/pertukaran-gas" }, { label: "Simulasi pintas", href: "/pertukaran-gas?k=vq&v=pintas" }, { label: "Simulasi ruang rugi", href: "/pertukaran-gas?k=vq&v=rugi" }] },
  clinical: [
    { table: { cap: "Lima penyebab hipoksemia", head: ["Penyebab", "Gradien A-a", "Respons terhadap O₂", "Contoh"], rows: [["Hipoventilasi", "Normal", "Baik", "Opioid, kelemahan otot"], ["PO₂ inspirasi rendah", "Normal", "Baik", "Ketinggian"], ["V/Q tidak seimbang", "Naik", "Baik", "Asma, PPOK, emboli"], ["Pintas", "Naik", "Buruk", "ARDS, atelektasis"], ["Gangguan difusi", "Naik, terutama saat latihan", "Baik", "Fibrosis paru"]] } },
    { note: "Oksimeter nadi tidak membedakan karboksihemoglobin dari oksihemoglobin. Pada keracunan CO, SpO₂ dapat tampak normal padahal kandungan O₂ sangat rendah.", tone: "warn" },
  ],
  takeaways: ["Difusi ditentukan luas, tebal, kelarutan, dan beda tekanan.", "Kandungan O₂ lebih ditentukan hemoglobin dan saturasi daripada PaO₂.", "V/Q tidak seimbang adalah penyebab hipoksemia tersering.", "Pintas tidak membaik dengan O₂ tambahan karena darahnya tidak bertemu udara.", "Gradien A-a memisahkan hipoventilasi murni dari penyakit paru."],
  refs: ["west", "guyton", "westpath", "sever", "westzone"],
};
export const ventilator: Omit<Lesson, "minutes"> = {
  id: "ventilasi-mekanik", module: "ventilator", title: "Dasar ventilasi mekanik",
  objectives: ["Menjelaskan persamaan gerak sistem pernapasan", "Membedakan tekanan puncak, plateau, dan *driving pressure*", "Membandingkan VC, PC, SIMV, PSV, CPAP, dan BiPAP", "Mengenali auto-PEEP dari kurva aliran", "Menjelaskan prinsip ventilasi protektif paru pada ARDS"],
  intro: ["Ventilator membantu atau menggantikan kerja otot napas dengan mendorong udara bertekanan positif. Alat ini tidak menyembuhkan paru. Tugasnya adalah memberi waktu, sambil mencegah kerusakan tambahan.", "Semua layar ventilator menampilkan tiga hal yang sama: tekanan, aliran, dan volume terhadap waktu. Bila Anda memahami hubungan ketiganya, sebagian besar masalah dapat dikenali dari bentuk gelombang sebelum membaca angka."],
  concepts: [
    { formula: { name: "Persamaan gerak", eq: "Paw + Pmus = V ÷ C + R × V̇ + PEEP", where: ["Paw: tekanan jalan napas dari ventilator", "Pmus: tekanan otot pasien", "V ÷ C: beban elastis", "R × V̇: beban resistif"], note: "Ventilator hanya dapat mengendalikan volume (aliran) atau tekanan. Yang satu diatur, yang lain mengikuti mekanika paru." } },
    { table: { cap: "Tekanan yang perlu dibedakan", head: ["Tekanan", "Diukur saat", "Mencerminkan"], rows: [["Puncak (PIP)", "Akhir inspirasi, udara mengalir", "Resistensi dan compliance"], ["Plateau (Pplat)", "Jeda akhir inspirasi, aliran nol", "Tekanan alveolus"], ["Driving pressure", "Pplat − PEEP total", "Regangan pada paru yang masih terbuka"], ["Auto-PEEP", "Jeda akhir ekspirasi", "Udara yang belum keluar"]] } },
  ],
  detail: [
    { h: "Mode ventilasi" },
    { table: { head: ["Mode", "Yang diatur", "Pemicu", "Catatan"], rows: [["Volume Control (VC)", "TV dan aliran", "Waktu atau pasien", "Volume terjamin, tekanan berubah bila paru memburuk"], ["Pressure Control (PC)", "Tekanan dan waktu inspirasi", "Waktu atau pasien", "Aliran melambat, volume berubah sesuai mekanika"], ["SIMV", "Napas wajib ditambah napas spontan", "Keduanya", "Tidak mempercepat penyapihan dibanding PSV"], ["Pressure Support (PSV)", "Tekanan bantuan", "Pasien", "Berakhir saat aliran turun ke persentase tertentu dari puncak"], ["CPAP", "Satu tekanan tetap", "Pasien", "Menjaga alveolus terbuka, tidak memberi bantuan inspirasi"], ["BiPAP", "IPAP dan EPAP", "Pasien, dengan cadangan", "Umumnya noninvasif lewat masker"]] } },
    { h: "Pengaturan awal" },
    { p: "TV dihitung dari **berat badan prediksi**, bukan berat sebenarnya, karena ukuran paru mengikuti tinggi badan." },
    { formula: { name: "Berat badan prediksi (kg)", eq: "Pria 50 + 0,91 × (TB − 152,4) · Wanita 45,5 + 0,91 × (TB − 152,4)", where: ["TB: tinggi badan (cm)"], note: "Rumus yang dipakai pada percobaan ARDSNet." } },
    { table: { cap: "Pengaturan dan dampaknya", head: ["Ingin mengubah", "Atur", "Perhatikan"], rows: [["PaCO₂", "Laju napas dan TV", "Auto-PEEP, tekanan plateau"], ["Oksigenasi", "FiO₂ dan PEEP", "Hemodinamik, toksisitas O₂"], ["Waktu ekspirasi", "Turunkan laju napas, pendekkan Ti", "PaCO₂ akan naik"], ["Kerja napas", "Tekanan bantuan, sensitivitas", "Usaha yang tidak memicu"]] } },
  ],
  mechanism: [
    { h: "Auto-PEEP" },
    { p: "Waktu yang dibutuhkan paru untuk kosong ditentukan **konstanta waktu**, yaitu R × C. Setelah satu konstanta waktu, 63% volume keluar, dan setelah tiga konstanta 95% keluar. Pada PPOK, R dan C sama-sama besar sehingga pengosongan lambat. Bila napas berikutnya datang terlalu cepat, udara terperangkap." },
    { flow: ["R × C besar atau laju napas tinggi", "Aliran ekspirasi belum nol", "Volume dan tekanan akhir ekspirasi naik", "Pasien sulit memicu, aliran balik vena turun", "Hipotensi dan usaha yang sia-sia"], cap: "Auto-PEEP dan akibatnya" },
    { h: "Cedera paru akibat ventilator" },
    { ul: ["**Volutrauma**: alveolus teregang berlebihan.", "**Barotrauma**: tekanan tinggi menyebabkan kebocoran udara.", "**Atelektrauma**: alveolus berulang kali kolaps dan terbuka.", "**Biotrauma**: pelepasan mediator radang ke sirkulasi."] },
  ],
  structures: [{ label: "Trakea", href: "/anatomi?s=trakea" }, { label: "Alveolus", href: "/anatomi?s=alveolus" }, { label: "Diafragma", href: "/anatomi?s=diafragma" }],
  visual: { text: "Simulator menghitung gelombang dari persamaan gerak satu kompartemen. Ubah satu pengaturan pada satu waktu, lalu amati bentuk gelombangnya. Pengendali katup, kebocoran, dan pelembap pada alat asli tidak dimodelkan.", links: [{ label: "Buka simulator ventilator", href: "/ventilator" }, { label: "Kasus ARDS", href: "/ventilator?k=ards" }, { label: "Kasus PPOK", href: "/ventilator?k=ppok" }] },
  clinical: [
    { p: "Pada ARDS, bagian paru yang masih terbuka kecil (*baby lung*). ARDSNet tahun 2000 menunjukkan TV 6 mL/kg berat prediksi menurunkan mortalitas dibanding 12 mL/kg (31% berbanding 39,8%). Pedoman ATS 2024 dan ESICM 2023 tetap menganjurkan TV rendah 4–8 mL/kg dan plateau di bawah 30 cmH₂O. Posisi tengkurap dianjurkan pada ARDS berat." },
    { table: { cap: "Membaca alarm tekanan tinggi", head: ["PIP", "Pplat", "Pikirkan"], rows: [["Naik", "Tetap", "Resistensi: sekret, bronkospasme, selang tertekuk"], ["Naik", "Naik", "Compliance: pneumotoraks, edema, atelektasis, masuk ke satu bronkus"]] } },
    { mnemonic: { word: "DOPE", items: [["D", "*Displacement*: selang bergeser"], ["O", "*Obstruction*: selang tersumbat"], ["P", "*Pneumothorax*"], ["E", "*Equipment*: gangguan alat"]], note: "Untuk pasien terintubasi yang memburuk mendadak. Lepaskan dari ventilator dan ventilasi dengan bag sambil mencari penyebab." } },
    { note: "Simulator ini hanya untuk belajar. Jangan memakainya untuk menentukan pengaturan ventilator pasien, dan jangan menghubungkannya dengan alat medis.", tone: "warn" },
  ],
  takeaways: ["Tekanan = beban elastis + beban resistif + PEEP.", "Selisih PIP dan plateau menunjukkan resistensi, plateau menunjukkan compliance.", "Pada obstruksi, beri waktu ekspirasi. Pada ARDS, batasi volume dan tekanan.", "Aliran ekspirasi yang belum kembali ke nol berarti auto-PEEP.", "TV dihitung dari berat badan prediksi."],
  refs: ["ardsnet", "amato", "atsards", "esicm", "westpath"],
};
