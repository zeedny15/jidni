import type { Lesson } from "../types";
export const suara: Omit<Lesson, "minutes"> = {
  id: "auskultasi-paru", module: "suara-paru", title: "Auskultasi dan suara paru",
  objectives: ["Menjelaskan asal bunyi napas normal", "Membedakan bunyi kontinu dan diskontinu", "Mengenali wheezing, ronki, ronki basah halus, ronki basah kasar, stridor, dan gesekan pleura", "Menghubungkan fase dan letak bunyi dengan kemungkinan kelainan", "Melakukan auskultasi dengan urutan yang benar"],
  intro: ["Bunyi paru berasal dari aliran turbulen dan getaran dinding saluran, lalu disaring oleh jaringan paru dan dinding dada. Paru yang berisi udara meredam nada tinggi. Paru yang padat justru menghantarkannya dengan baik. Prinsip sederhana ini menjelaskan mengapa suara bronkial terdengar di perifer pada pneumonia dan mengapa efusi membuat suara melemah.", "Kemampuan mengenali suara tumbuh dari latihan mendengar, bukan dari menghafal definisi. Gunakan pelajaran ini sebagai kerangka, lalu dengarkan rekamannya di laboratorium."],
  concepts: [
    { table: { cap: "Suara napas dasar", head: ["Suara", "Fase", "Nada", "Lokasi normal"], rows: [["Vesikular", "Inspirasi lebih panjang, ekspirasi lemah", "Rendah, lembut", "Sebagian besar lapang paru"], ["Bronkovesikular", "Inspirasi dan ekspirasi hampir sama", "Sedang", "Parasternal atas dan antara skapula"], ["Bronkial", "Ekspirasi lebih keras dan panjang, ada jeda", "Tinggi, seperti tiupan pipa", "Di atas trakea dan manubrium"]] } },
    { table: { cap: "Suara tambahan", head: ["Suara", "Sifat akustik", "Mekanisme"], rows: [["Wheezing", "Kontinu, lebih dari 80 ms, nada tinggi", "Dinding bronkus yang sempit bergetar oleh aliran"], ["Ronki", "Kontinu, nada rendah sekitar 150 Hz", "Sekret di saluran besar, sering hilang setelah batuk"], ["Ronki basah halus", "Diskontinu, ± 5 ms, ± 650 Hz", "Jalan napas kecil membuka mendadak saat inspirasi"], ["Ronki basah kasar", "Diskontinu, ± 15 ms, ± 350 Hz", "Gelembung udara melewati sekret"], ["Stridor", "Kontinu, di atas 500 Hz, terutama inspirasi", "Penyempitan laring atau trakea"], ["Gesekan pleura", "Kasar, dua fase, di bawah 350 Hz", "Dua lapis pleura yang meradang bergesekan"]] } },
  ],
  detail: [
    { h: "Teknik auskultasi" },
    { ol: ["Minta pasien duduk dan bernapas dalam lewat mulut terbuka.", "Letakkan diafragma stetoskop langsung pada kulit.", "Dengarkan satu siklus penuh di setiap titik.", "Bandingkan titik yang sama di kanan dan kiri sebelum pindah.", "Mulai dari apeks ke basis, lanjutkan ke samping, lalu ke punggung.", "Bila ada bunyi tambahan, minta pasien batuk dan dengarkan lagi."] },
    { h: "Membaca waktu kemunculan" },
    { p: "Ronki basah **akhir inspirasi** khas untuk fibrosis paru dan edema interstisial karena jalan napas perifer terbuka terlambat. Ronki basah **awal inspirasi** lebih sering pada bronkitis kronik dan PPOK. Wheezing **ekspirasi** menunjuk penyempitan di dalam toraks, sedangkan stridor **inspirasi** menunjuk penyempitan di luar toraks." },
    { note: "Istilah berbeda antarbuku. Respi Jidni memakai ronki basah untuk *crackles* dan ronki untuk *rhonchi*. Banyak sumber menyebut *crackles* sebagai krepitasi atau rales." },
  ],
  mechanism: [
    { flow: ["Aliran turbulen di saluran besar", "Getaran dinding saluran", "Penyaringan oleh parenkim", "Penyaringan oleh pleura dan dinding dada", "Stetoskop"], cap: "Perubahan di salah satu tahap mengubah apa yang terdengar" },
    { table: { cap: "Keadaan parenkim dan hantaran suara", head: ["Keadaan", "Suara napas", "Fremitus", "Perkusi"], rows: [["Konsolidasi dengan bronkus terbuka", "Bronkial, egofoni", "Naik", "Redup"], ["Efusi pleura", "Melemah atau hilang", "Turun", "Pekak"], ["Pneumotoraks", "Melemah atau hilang", "Turun", "Hipersonor"], ["Atelektasis dengan bronkus tersumbat", "Melemah atau hilang", "Turun", "Redup"], ["Emfisema", "Melemah merata", "Turun", "Hipersonor"]] } },
  ],
  structures: [{ label: "Trakea", href: "/anatomi?s=trakea" }, { label: "Bronkus segmentalis", href: "/anatomi?s=bronkus-segmentalis" }, { label: "Lobus medius", href: "/anatomi?s=lobus-medius" }, { label: "Lobus inferior kanan", href: "/anatomi?s=lobus-inferior-kanan" }, { label: "Pleura viseral", href: "/anatomi?s=pleura-viseral" }],
  visual: { text: "Laboratorium menampilkan gelombang dan spektrogram bersama suaranya. Wheezing tampak sebagai garis mendatar, ronki basah sebagai garis tegak yang tipis. Suara yang disintesis diberi label jelas dan tidak dipakai sebagai rekaman klinis.", links: [{ label: "Buka laboratorium suara", href: "/suara-paru" }, { label: "Wheezing", href: "/suara-paru?i=wheeze" }, { label: "Ronki basah halus", href: "/suara-paru?i=krepitasi-halus" }] },
  clinical: [
    { p: "Pada serangan asma berat, wheezing yang menghilang bukan tanda perbaikan. *Silent chest* berarti aliran sudah terlalu kecil untuk menggetarkan dinding bronkus, dan pasien membutuhkan tindakan segera." },
    { ul: ["**Wheezing menetap di satu tempat**: pikirkan sumbatan lokal seperti tumor atau benda asing.", "**Ronki basah halus seperti velcro di kedua basis**: curigai fibrosis paru dan lanjutkan dengan HRCT.", "**Stridor saat istirahat**: tanda jalan napas atas yang terancam."] },
    { note: "Auskultasi normal tidak menyingkirkan pneumonia, PPOK, atau emboli paru. Gabungkan dengan anamnesis, tanda vital, dan pencitraan.", tone: "warn" },
  ],
  takeaways: ["Tentukan dulu: kontinu atau diskontinu, lalu fase, nada, dan letaknya.", "Wheezing berasal dari dinding yang bergetar, ronki basah dari jalan napas yang membuka mendadak.", "Suara bronkial di perifer berarti jaringan padat dengan bronkus terbuka.", "Selalu bandingkan sisi kanan dan kiri.", "*Silent chest* pada asma adalah kegawatan."],
  refs: ["bohadana", "pasterkamp", "hflung", "westpath"],
};
export const radiologi: Omit<Lesson, "minutes"> = {
  id: "foto-toraks", module: "radiologi", title: "Membaca foto toraks",
  objectives: ["Menilai kelayakan foto sebelum menafsirkan", "Menerapkan pembacaan ABCDE secara urut", "Mengenali pola konsolidasi, efusi, pneumotoraks, atelektasis, dan edema", "Menjelaskan tanda siluet dan manfaatnya untuk menentukan lobus", "Menjelaskan kapan CT memberi informasi tambahan"],
  intro: ["Foto toraks adalah bayangan dua dimensi dari struktur tiga dimensi. Sinar-X melemah berbeda pada udara, lemak, jaringan lunak, dan tulang. Dua struktur hanya tampak terpisah bila kepadatannya berbeda dan berkas sinar menyinggung batasnya.", "Kesalahan paling sering bukan karena tidak tahu, melainkan karena berhenti mencari setelah menemukan satu kelainan. Urutan baca yang tetap melindungi Anda dari kesalahan itu."],
  concepts: [
    { table: { cap: "Kepadatan pada foto", head: ["Jaringan", "Tampak", "Contoh"], rows: [["Udara", "Hitam", "Paru, trakea, gelembung lambung"], ["Lemak", "Abu-abu gelap", "Jaringan subkutan"], ["Jaringan lunak dan cairan", "Abu-abu terang", "Jantung, pembuluh, efusi"], ["Tulang dan kalsium", "Putih", "Iga, granuloma terkalsifikasi"], ["Logam", "Putih terang", "Alat pacu jantung, klip"]] } },
    { mnemonic: { word: "RIPE", items: [["R", "**Rotasi**: ujung medial klavikula berjarak sama dari prosesus spinosus"], ["I", "**Inspirasi**: 5–7 iga depan atau 8–10 iga belakang terlihat di atas diafragma"], ["P", "**Proyeksi**: PA atau AP. Pada AP, jantung tampak lebih besar"], ["E", "**Eksposur**: vertebra di belakang jantung terlihat samar"]], note: "Periksa kelayakan sebelum menilai kelainan." } },
  ],
  detail: [
    { h: "Pembacaan ABCDE" },
    { table: { head: ["Langkah", "Yang dinilai", "Kelainan yang dicari"], rows: [["A, airway", "Trakea, karina, bronkus utama", "Pergeseran, penyempitan, benda asing"], ["B, breathing", "Kedua lapang paru, tepi pleura", "Konsolidasi, nodul, pneumotoraks, asimetri"], ["C, circulation", "Jantung, mediastinum, hilus, pembuluh", "Kardiomegali, hilus membesar, bendungan"], ["D, diaphragm", "Kubah, sudut kostofrenikus, udara bebas", "Efusi, elevasi, udara bebas di bawah diafragma"], ["E, everything else", "Tulang, jaringan lunak, alat, apeks, belakang jantung", "Fraktur, metastasis, posisi selang"]] } },
    { h: "Tanda siluet" },
    { p: "Batas jantung atau diafragma menghilang bila jaringan dengan kepadatan sama menempel padanya. Batas jantung **kanan** kabur menunjuk lobus medius, batas jantung **kiri** menunjuk lingula, dan **diafragma** menunjuk lobus inferior sisi itu." },
    { formula: { name: "Rasio kardiotoraks", eq: "CTR = lebar jantung maksimal ÷ lebar toraks dalam maksimal", where: ["Normal sampai 0,5 pada foto PA dewasa dengan inspirasi cukup"], note: "Tidak berlaku pada foto AP, telentang, atau inspirasi kurang." } },
    { h: "Pola paru" },
    { table: { head: ["Pola", "Ciri", "Pikirkan"], rows: [["Konsolidasi", "Putih merata, air bronchogram", "Pneumonia, perdarahan, edema, tumor"], ["Interstisial retikular", "Garis halus seperti jala", "ILD, edema interstisial"], ["Nodul atau massa", "Bulat, batas nyata; massa di atas 3 cm", "Karsinoma, granuloma, metastasis"], ["Kavitas", "Rongga berdinding", "TB, abses, karsinoma skuamosa"], ["Atelektasis", "Padat dengan volume berkurang", "Sumbat mukus, tumor, kompresi"]] } },
  ],
  mechanism: [
    { h: "Ke mana trakea bergeser" },
    { table: { cap: "Membaca satu hemitoraks putih dari posisi trakea", head: ["Posisi trakea", "Pikirkan"], rows: [["Tertarik ke sisi putih", "Atelektasis atau pascapneumonektomi"], ["Terdorong menjauhi sisi putih", "Efusi besar"], ["Tetap di tengah", "Konsolidasi luas, atau gabungan efusi dan kolaps"]] } },
    { p: "Cairan pleura berkumpul di tempat terendah. Pada posisi tegak, sekitar 200–300 mL dibutuhkan untuk menumpulkan sudut kostofrenikus di foto PA, sedangkan foto lateral sudah peka sekitar 50 mL. Pada foto telentang cairan menyebar ke belakang dan hanya tampak sebagai kabut merata." },
  ],
  structures: [{ label: "Karina", href: "/anatomi?s=karina" }, { label: "Hilus", href: "/anatomi?s=hilus" }, { label: "Fissura horizontalis", href: "/anatomi?s=fissura-horizontalis" }, { label: "Lobus medius", href: "/anatomi?s=lobus-medius" }, { label: "Rangka toraks", href: "/anatomi?s=rangka-toraks" }],
  visual: { text: "Setiap kasus memakai citra asli yang sudah dianonimkan. Atur kecerahan dan kontras, bandingkan dengan foto normal, dan tampilkan area kelainan setelah Anda mencoba menemukannya sendiri. CT dapat digulir per irisan dengan beberapa jendela.", links: [{ label: "Buka laboratorium radiologi", href: "/radiologi" }, { label: "Foto normal", href: "/radiologi?k=normal" }, { label: "Efusi pleura", href: "/radiologi?k=efusi" }, { label: "Pneumotoraks", href: "/radiologi?k=pneumotoraks" }] },
  clinical: [
    { note: "Pneumotoraks desak (*tension*) adalah diagnosis klinis. Jangan menunggu foto bila pasien hipotensi dengan distensi vena leher dan suara napas hilang di satu sisi.", tone: "warn" },
    { p: "CT dipilih bila foto tidak menjawab pertanyaan klinis: menilai ILD (HRCT irisan tipis), nodul, staging tumor, atau emboli paru (CT angiografi dengan kontras). Dosis radiasinya puluhan sampai ratusan kali foto toraks, sehingga indikasinya perlu jelas." },
    { p: "Empat tempat yang sering terlewat: apeks, belakang jantung, hilus, dan di bawah diafragma. Periksa kembali keempatnya sebelum selesai." },
  ],
  takeaways: ["Nilai kelayakan foto lebih dulu, lalu baca ABCDE dengan urutan tetap.", "Tanda siluet menunjukkan letak lobus tanpa foto lateral.", "Atelektasis menarik, efusi besar dan tension pneumotoraks mendorong.", "CTR hanya sahih pada foto PA yang layak.", "Foto normal tidak menyingkirkan emboli paru atau ILD dini."],
  refs: ["light", "fleischner", "berlin", "moore", "westpath"],
};
