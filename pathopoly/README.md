# PATHOPOLY — *Learn Pathophysiology Through Play*

Permainan papan edukasi kedokteran digital untuk **2–6 pemain**, diadaptasi dari konsep Monopoli dan
dibangun langsung dari proposal **PKM-K PATHOPOLY** (FK UPN "Veteran" Jawa Timur). Pemain berkeliling
papan 40 petak, menguasai **22 penyakit** dari **8 kelompok sistem organ**, dan menjawab **22 kartu kasus
klinis** patofisiologi untuk berhak membeli penyakit atau memotong sewa.

- **Pass-and-play** — satu perangkat dipakai bergiliran (tanpa server, tersimpan otomatis di browser).
- **Online multiplayer** — tiap pemain di perangkatnya sendiri lewat **kode room 5 karakter**; semua
  aturan divalidasi di server dan disinkronkan real-time.
- Tampilan **game landscape 16:9** (laptop, tablet, ponsel mendatar); ponsel tegak diminta memutar perangkat.
- Bahasa Indonesia, tanpa login, tanpa instalasi.

**Main sekarang:** https://zeedny15.github.io/jidni/pathopoly/ (GitHub Pages — mode satu perangkat; mode online
aktif setelah server multiplayer di-deploy, lihat [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)).

| Dokumen | Isi |
| --- | --- |
| [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) | Langkah publikasi ke internet (Render, Railway/Fly, Vercel, GitHub Pages) + environment variables |
| [`docs/ATURAN.md`](docs/ATURAN.md) | Pemetaan setiap aturan proposal → kode → test, dan daftar interpretasi untuk detail yang tidak dirinci proposal |
| [`docs/ARSITEKTUR.md`](docs/ARSITEKTUR.md) | Struktur aplikasi, alur data, protokol real-time, keamanan |

---

## Fitur

**Isi permainan (100% dari proposal)**
- 40 petak: 22 penyakit · 4 laboratorium · 2 fasilitas · 3 kasus klinis · 3 kesempatan · 2 biaya · 4 sudut
  (Mulai, Ruang Isolasi, Ruang Istirahat Jaga, Masuk Isolasi).
- 22 penyakit dengan harga, ringkasan patofisiologi (Tabel 2.1), tabel sewa, modul, sertifikat, dan gadai.
- 22 kartu kasus klinis — vignette, pertanyaan, dan kunci jawaban **verbatim** dari Tabel 2.2.
- 10 kartu kesempatan persis seperti proposal, tumpukan diacak otomatis.
- Ekonomi lengkap: 1.500 koin awal, bonus Mulai 200, sewa 10%/20%/+20% per modul/150% sertifikat,
  biaya modul per kelompok, pembangunan merata, gadai 50% & tebus +10%, kebangkrutan, isolasi, dadu kembar.
- Mode **Standar** (pemain terakhir bertahan) dan **Singkat** (waktu habis → total kekayaan; seri → jawaban benar terbanyak).

**Antarmuka bergaya game**
- Layar pemuatan (aset, potret hero 3D) → "Ketuk untuk mulai" → **lobby 3D**: karakter dokter 3D di tengah
  dengan animasi idle, lambaian, dan efek cahaya di bangsal rumah sakit futuristik (three.js, bloom, partikel).
  Kiri: Profil · Koleksi · Inventaris · Statistik. Kanan: **MAIN** · Multiplayer · Room · Peringkat · Setelan.
  Bawah: avatar, nama, level & XP, MedCoin.
- Karakter = tim PATHOPOLY: **dr. Kaka, Sp.BS** (bedah saraf), **dr. Zeedni, Sp.OT** (ortopedi),
  **dr. Bagas, M.Kes**, **Romy, Mahasiswa FK**, **Rangga, Maba culun** (kemeja putih dimasukkan ke celana
  hitam bersabuk, kacamata, ransel pink, rambut disisir ke kanan), ditambah satu karakter fiktif
  **Prof. Patho, Mentor** agar cukup untuk 6 pemain. Karakter sekaligus menjadi pion 3D di papan, dan nama
  pemain bawaan mengikuti nama karakter (bisa diganti).
- Profil lokal: level/XP, MedCoin, lencana, aura hero yang dapat dibeli, statistik per sistem organ, papan
  peringkat perangkat. XP & MedCoin hanya kosmetik, **tidak memengaruhi aturan permainan**.
- Layar persiapan bergaya *draft* (pilih hero tiap pemain) → intro **VS** → permainan.
- Saat bermain: **papan 3D isometrik** di tengah, panel pemain & koin di kiri, potret hero yang sedang giliran, umpan aktivitas,
  laci Aset/Riwayat/Transaksi/Statistik, dan tombol aksi besar di kanan bawah (zona ibu jari; Spasi/Enter di
  keyboard).

**Pengalaman bermain**
- **Papan 3D** (three.js) bergaya permainan papan isometrik: 40 petak dengan **model organ/penyakit 3D**
  di setiap petak (jantung berdetak, paru, ginjal, otak, nyamuk DBD, tulang, dll.), laboratorium, fasilitas,
  ambulans "Masuk Isolasi", ruang isolasi kaca, dan tempat tidur jaga. Kepemilikan ditandai warna pemain,
  Modul Pemahaman berupa buku, Sertifikat Kompetensi berupa medali emas, petak gadai bergaris.
- Kamera **mengikuti pion yang berjalan** lalu kembali ke tampilan seluruh papan; cubit/scroll untuk zoom,
  geser untuk menggeser papan, tombol 🔍 untuk perbesar. Semua petak bisa diketuk untuk melihat kartunya.
- **Dadu fisik 3D** yang dilempar ke tengah papan dan memantul sebelum berhenti; pion karakter melompat
  **petak demi petak**; saat berhenti muncul gelombang cahaya, bunyi, dan banner sesuai jenis petak.
- Tanpa WebGL (atau Setelan → Papan 3D dimatikan) dipakai papan 2D dengan ilustrasi organ dari
  Servier Medical Art (CC BY 4.0). Perangkat lambat otomatis menurunkan efek (bloom, bayangan, resolusi).
- Kartu kasus dengan animasi *flip* dalam tata letak dua kolom (kartu ↔ jawaban).
- Penguji (pemain di sebelah kiri) melihat kunci jawaban dan menilai **Benar/Salah**; tersedia juga mode
  **pilihan ganda** otomatis. Pemain bisa mengetik jawaban atau menjawab lisan.
- Efek beli (stempel), bayar sewa, koin masuk/keluar, notifikasi benar/salah, perayaan saat menguasai
  satu kelompok organ atau mendapat Sertifikat Kompetensi (confetti + fanfare).
- Dashboard aset, daftar kepemilikan, statistik jawaban, riwayat aktivitas, riwayat transaksi.
- Timer permainan, jeda/lanjut, efek suara & musik latar (dapat diatur volumenya), mode animasi cepat.
- Musik latar bisa dipilih di Setelan: aransemen piano **Mars Bela Negara** (cipt. Dharma Oratmangun; lihat `tools/music/README.md`) atau tema instrumental orisinal PATHOPOLY.
- Tutorial interaktif 8 langkah untuk pemain baru; Panduan & Koleksi kartu di lobby.
- Layar hasil akhir: podium hero, ranking, rincian kekayaan, akurasi jawaban, hadiah XP/MedCoin, main lagi.

---

## Menjalankan secara lokal

Prasyarat: **Node.js ≥ 20.19** (disarankan 22 LTS).

```bash
cd pathopoly
npm install
npm run dev          # server :3001 + Vite :5173 → buka http://localhost:5173
```

Mode produksi (satu proses menyajikan frontend + Socket.IO):

```bash
npm run build
npm start            # buka http://localhost:3001
```

Untuk mencoba multiplayer di beberapa perangkat dalam satu Wi-Fi, buka `http://<IP-laptop>:3001`
dari ponsel (mode produksi), lalu buat room di satu perangkat dan gabung dengan kodenya di perangkat lain.

### Skrip npm

| Skrip | Fungsi |
| --- | --- |
| `npm run dev` | Server (tsx watch) + Vite dev server dengan proxy Socket.IO |
| `npm run build` | Build frontend ke `dist/client` dan bundle server ke `dist/server/index.js` |
| `npm start` | Jalankan server produksi (menyajikan `dist/client`) |
| `npm run build:preview` | Build statis tanpa server (hanya pass-and-play) ke `dist/preview`, untuk pratinjau/hosting statis |
| `npm test` | Seluruh test (Vitest): data, engine, simulasi, server multiplayer |
| `npm run typecheck` | Pemeriksaan TypeScript |

### Environment variables

| Variabel | Lokasi | Keterangan |
| --- | --- | --- |
| `PORT` | server | Port HTTP (default `3001`; diisi otomatis oleh hosting) |
| `REDIS_URL` | server, **rahasia** | Redis untuk menyimpan room & state (direkomendasikan saat online) |
| `DATA_DIR` | server | Folder penyimpanan JSON (default `./data/rooms`), atau `memory` |
| `CORS_ORIGIN` | server | Origin frontend yang diizinkan bila frontend di domain lain (pisahkan koma) |
| `VITE_SERVER_URL` | frontend, **publik** | URL server bila frontend di-hosting terpisah (mis. Vercel). Hanya URL, bukan rahasia |

Contoh lengkap: [`.env.example`](.env.example). Tidak ada API key yang dibutuhkan frontend; nilai rahasia
(`REDIS_URL`) hanya dibaca server.

---

## Pengujian

```bash
npm test
```

72 test otomatis (±40 detik):

- **`tests/data.test.ts`** — 22 penyakit & harga, 8 kelompok & biaya modul, 22 kasus klinis cocok verbatim
  dengan Tabel 2.2, 10 kartu kesempatan, komposisi 40 petak, tabel sewa vs Tabel 2.4.
- **`tests/engine.test.ts`** — setiap aturan ekonomi & giliran: urutan main, gerak & bonus Mulai, dadu
  kembar/kembar tiga kali, beli setelah jawab benar, sewa + potongan 50%, sewa set/modul/sertifikat,
  pembangunan merata & batas token, lab & fasilitas, kasus klinis ±, biaya, istirahat, seluruh jalan keluar
  isolasi & batas 3 giliran, **10 kartu kesempatan satu per satu**, gadai/tebus, utang & kebangkrutan ke
  pemain/bank, pemenang mode standar & singkat (termasuk seri), jeda.
- **`tests/simulation.test.ts`** — ratusan permainan acak 2 & 6 pemain oleh bot sambil memeriksa invarian
  (koin tidak pernah negatif, uang kekal terhadap transaksi bank, token modul/sertifikat kekal, kepemilikan
  valid, modul hanya pada kelompok yang dikuasai) dan cakupan: **semua 40 petak, 10 kartu kesempatan,
  22 kasus klinis** benar-benar muncul.
- **`tests/server.test.ts`** — room via Socket.IO sungguhan: buat/gabung/penuh, hanya host memulai,
  aksi palsu atas nama pemain lain ditolak, aksi tak sah ditolak, sinkronisasi antar klien identik,
  urutan dek tersembunyi, reconnect dengan token, token palsu ditolak, sanitasi profil, room 6 pemain.

Uji end-to-end di browser (Playwright) juga dijalankan selama pengembangan: permainan pass-and-play 3
pemain di desktop & ponsel, serta permainan online 2 perangkat (laptop + ponsel) termasuk reload halaman
di tengah permainan — tanpa error konsol, dan kondisi permainan di kedua perangkat identik.

---

## Struktur singkat

```
pathopoly/
├─ src/engine/        Game engine murni TypeScript (tanpa UI) — data proposal, papan, aturan
├─ src/shared/        Tipe protokol klien ⇄ server
├─ src/client/        Aplikasi React (halaman, papan, kartu, efek, suara, jaringan)
├─ server/            Server Node + Express + Socket.IO (otoritatif) dan penyimpanan room
├─ tests/             Vitest: data, engine, simulasi, server
├─ docs/              Deployment, aturan & interpretasi, arsitektur
├─ Dockerfile         Image produksi
└─ vercel.json        Konfigurasi bila frontend di-hosting di Vercel
```

Detail: [`docs/ARSITEKTUR.md`](docs/ARSITEKTUR.md).

---

## Kredit

Konsep, aturan, data penyakit, kartu kasus klinis, dan kartu kesempatan: Tim PKM-K PATHOPOLY,
Fakultas Kedokteran UPN "Veteran" Jawa Timur. Aplikasi digital ini mengimplementasikan proposal tersebut.

Ilustrasi organ & penyakit: [Servier Medical Art](https://smart.servier.com) oleh Servier, lisensi
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) — dipotong, diperkecil, dan dikonversi ke WebP.
Rincian per gambar: [`src/client/assets/penyakit/CREDITS.md`](src/client/assets/penyakit/CREDITS.md) dan halaman
**Tentang** di aplikasi.
