# Aturan PATHOPOLY — pemetaan proposal → aplikasi

Sumber utama: proposal PKM-K PATHOPOLY, bagian 2.2 (komponen, Tabel 2.1 penyakit, Tabel 2.2 kasus klinis,
Tabel 2.3 kartu kesempatan, Tabel 2.4 harga/sewa/modul/sertifikat, dan "Mekanisme Cara Bermain").
Seluruh angka dan teks kartu dimasukkan apa adanya ke [`src/engine/data.ts`](../src/engine/data.ts);
tata letak papan ada di [`src/engine/board.ts`](../src/engine/board.ts); aturan di
[`src/engine/engine.ts`](../src/engine/engine.ts).

## 1. Aturan yang diimplementasikan persis seperti proposal

| Aturan proposal | Implementasi | Diuji di |
| --- | --- | --- |
| 2–6 pemain, 1.500 koin, pion di Mulai | `createGame` | engine: *Persiapan permainan* |
| Kartu kasus klinis & kesempatan diacak, ditumpuk terpisah | `shuffle` saat `createGame` | engine, simulasi |
| Lemparan dadu tertinggi memulai, lalu searah jarum jam | stage `initialRoll`, seri dilempar ulang | engine |
| Dua dadu, maju sesuai total | `ROLL` → `moveForward` → `landOn` | engine |
| Lewat/berhenti di Mulai +200 | `moveForward` | engine |
| Penyakit belum dimiliki: tarik kartu kasus penyakit itu; benar → boleh beli; salah → tidak boleh beli giliran itu; penguji membacakan kunci | `question` (purpose `buy`) → `buyOffer` | engine, server |
| Penyakit milik lawan: bayar sewa; boleh jawab kartu; benar → sewa dipotong separuh, salah → penuh | `rentOffer` → `RENT_ANSWER` / `RENT_PAY_FULL` | engine |
| Lab & fasilitas dibeli **tanpa soal**; lab 200, fasilitas 150 | `buyOffer` langsung | engine |
| Sewa lab 25/50/100/200 | `labRent` | engine, data |
| Sewa fasilitas 4× / 10× mata dadu | `facilityRent` | engine |
| Petak Kasus Klinis: kartu teratas tumpukan; benar +50, salah −25 | `question` (purpose `clinical`) | engine |
| Kesempatan: tarik & jalankan langsung (10 kartu) | `drawChance` | engine (10 test, satu per kartu) |
| Biaya Praktikum 200, Biaya Ujian 100 | `landOn` | engine |
| Ruang Istirahat Jaga: tidak ada apa-apa | `landOn` | engine |
| Masuk isolasi: petak Masuk Isolasi, kartu, kembar 3× berturut-turut | `sendToIsolation` | engine |
| Keluar isolasi: bayar 50, kartu Bebas Isolasi, jawab benar, dadu kembar; maks. 3 giliran | `ISO_PAY`, `ISO_USE_CARD`, `ISO_ANSWER`, `ROLL` | engine (7 test) |
| Sewa dasar 10%; kuasai kelompok → 20%; +20% per modul; 4 modul = 100%; sertifikat 150% | `diseaseRent` | engine, data (vs Tabel 2.4) |
| Biaya modul 50/50/100/100/150/150/200/200 | `GROUPS[g].moduleCost` | engine, data |
| 4 modul ditukar sertifikat tanpa biaya | `CERTIFY` | engine |
| Pembangunan merata dalam satu kelompok | validasi `BUILD`/`SELL_BUILDING` | engine |
| 32 token modul, 12 token sertifikat (komponen fisik) | `RULES.moduleTokens/certificateTokens` | engine, simulasi |
| Gadai 50% harga beli; tergadai tidak menghasilkan sewa; tebus = gadai + 10% | `MORTGAGE`, `UNMORTGAGE`, `rentFor` | engine |
| Bangkrut bila tak mampu bayar walau semua aset digadai/dijual; aset ke penagih atau bank | fase `debt` → `DECLARE_BANKRUPTCY` (hanya bila nilai likuidasi < utang) | engine |
| Mode standar: pemain terakhir menang | `finishGame` (dipanggil saat tersisa satu pemain) | engine, simulasi |
| Mode singkat (±45 menit): waktu habis → total kekayaan = koin + harga petak + modul + sertifikat; seri → jawaban benar terbanyak | `computeRankings`, `wealthOf` | engine |

## 2. Detail yang tidak dirinci proposal — interpretasi yang dipakai

Detail berikut tidak dijelaskan di proposal. Agar tidak mengarang aturan baru, aplikasi memakai ketentuan
paling netral (umumnya mengikuti Monopoli klasik yang menjadi dasar konsep PATHOPOLY) dan semuanya
dijelaskan juga di halaman **Cara Bermain → Catatan implementasi digital**.

1. **Urutan 40 petak di papan.** Proposal menyebut komposisi petak (22/4/2/3/3/2/4) dan empat sudut, tetapi
   tidak urutannya. Gambar 2.1 adalah ilustrasi buatan AI yang berisi penyakit lain (mis. Hipertensi,
   Leukemia, Migraine) sehingga tidak dipakai sebagai acuan. Urutan mengikuti pola papan Monopoli klasik:
   harga naik searah jarum jam (Kelompok 1 dekat Mulai, Kelompok 8 sebelum Mulai), lab di tengah tiap sisi,
   sudut: Mulai (0) → Ruang Isolasi (10) → Ruang Istirahat Jaga (20) → Masuk Isolasi (30).
2. **Dadu kembar memberi lemparan tambahan.** Proposal menyebut "dadu kembar tiga kali berturut-turut",
   yang hanya mungkin bila kembar memberi lemparan lagi.
3. **Potongan sewa 50% dibulatkan ke atas** untuk sewa ganjil (mis. 35 → 18 koin).
4. **Penguji** = pemain aktif berikutnya searah jarum jam (proposal: "pemain di sebelah kiri"). Pada mode
   online, penguji menilai dari perangkatnya; pada pass-and-play, perangkat diserahkan ke penguji. Tersedia
   juga mode **pilihan ganda** (opsional, dipilih saat membuat permainan): kunci benar + 3 pengecoh yang
   diambil dari kunci kasus penyakit **kelompok sistem organ lain** (agar tidak ada pengecoh yang ikut
   benar), dinilai otomatis.
5. **Kartu kasus pada petak penyakit** adalah kartu milik penyakit itu (sesuai proposal); petak Kasus Klinis
   dan upaya keluar isolasi memakai kartu teratas tumpukan teracak, lalu kartu dikembalikan ke bawah.
6. **Isolasi:** satu upaya keluar per giliran (lempar kembar *atau* jawab kartu). Keluar karena kembar →
   langsung maju sesuai dadu tanpa lemparan tambahan. Keluar dengan bayar/kartu/jawaban benar → lalu
   melempar dadu seperti biasa. Gagal pada giliran ketiga → wajib bayar 50 koin lalu bergerak.
7. **Kartu Kesempatan:** kartu kembali ke bawah tumpukan setelah dipakai; Bebas Isolasi disimpan pemain
   hingga dipakai. "Lewati satu giliran" melewatkan giliran berikutnya. "Maju ke Mulai dan terima 200"
   memberi 200 satu kali. "Laboratorium terdekat" — bila belum dimiliki boleh dibeli; bila milik pemain
   lain bayar sewa lab normal. "Terima 20 dari setiap pemain" — pemain yang tak mampu masuk fase pelunasan.
8. **Menjual modul kembali ke bank** bernilai 50% biaya modul; sertifikat dijual sebagai 4 modul bila bank
   masih punya ≥4 token modul, bila tidak dijual utuh (4 × 50% biaya modul).
9. **Gadai** hanya bila kelompok tersebut tidak memiliki bangunan; **membangun** hanya bila tidak ada petak
   tergadai dalam kelompok.
10. **Nilai di mode singkat:** modul = biaya modul, sertifikat = nilai Tabel 2.4 (4 × biaya modul), petak
    tergadai = harga beli dikurangi nilai gadai (utang ke bank).
11. **Waktu habis** dicek di akhir giliran berjalan agar resolusi petak tidak terputus. Durasi mode singkat
    default 45 menit dan dapat diatur 15–120 menit.
12. **Kebangkrutan:** bangunan dijual ke bank lebih dulu, lalu koin, petak (tetap berstatus gadai bila
    tergadai), dan kartu Bebas Isolasi diserahkan ke penagih; bila penagih bank, petak kembali ke bank
    tanpa gadai dan kartu kembali ke tumpukan.
13. **Bank** dijalankan otomatis oleh aplikasi (proposal: satu pemain menjadi bank).

## 3. Tambahan atas permintaan tim (di luar proposal)

1. **Variasi soal kartu kasus klinis.** Jumlah kartu tetap **22, satu per penyakit** (sesuai proposal),
   tetapi setiap kartu memiliki **5 variasi soal** bertopik penyakit yang sama:
   - Variasi 1 = teks Tabel 2.2 proposal, tidak diubah (`CLINICAL_CASES` di `data.ts`).
   - Variasi 2–5 = soal tambahan di [`src/engine/caseVariants.ts`](../src/engine/caseVariants.ts) —
     **bukan dari proposal, perlu ditinjau tim**. Daftar lengkapnya untuk ditinjau ada di
     [`VARIASI_SOAL.md`](VARIASI_SOAL.md).
   - Setiap kali kartu dibuka (petak penyakit, petak Kasus Klinis, atau upaya keluar isolasi), variasi
     dipilih **acak tanpa pengulangan** sampai kelima variasi keluar, lalu diacak ulang; putaran baru tidak
     dibuka dengan soal yang baru saja keluar. Jadi pemain berikutnya yang membuka kartu yang sama
     mendapat soal berbeda. Pemilihan dilakukan di game engine (server pada mode online) — `pickVariant`.
   - Diuji di: data (*5 variasi per kartu*), engine (*Variasi soal kartu kasus klinis*).

Bila tim PATHOPOLY menetapkan ketentuan resmi yang berbeda untuk poin-poin di atas, sebagian besar cukup
diubah di `src/engine/data.ts` (konstanta `RULES`) atau satu fungsi di `src/engine/engine.ts`, lalu test
terkait diperbarui.
