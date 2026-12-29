# JARVIS

**Just A Rather Very Intelligent System.** Sistem operasi AI pribadi untuk belajar: JARVIS membaca dokumen Anda sampai habis, menjelaskannya seperti dosen yang baik, menguji pemahaman Anda, dan menghubungkan gagasan antar dokumen. Antarmuka, suara, dan materi berbahasa Indonesia; bahasa Inggris tersedia di Pengaturan.

## Buka lewat GitHub (bisa dari HP)

**[▶ Buka JARVIS](https://codespaces.new/zeedny15/jidni/tree/jarvis?quickstart=1)**

1. Ketuk link di atas, masuk ke GitHub, lalu pilih **Create codespace** (atau **Resume**).
2. Tunggu. Pertama kali bisa beberapa menit.
3. JARVIS terbuka di tab baru. Bila tidak, buka tab **Ports**, lalu ketuk ikon bola dunia pada port **3000**.
4. Buat nama dan kata sandi, lalu masukkan [kunci Gemini gratis](https://aistudio.google.com/apikey).

Untuk memperbarui, buka Terminal di Codespace lalu jalankan `bash .devcontainer/mulai.sh perbarui`. Akun, kunci, dan dokumen tetap ada.

Codespace berhenti sendiri bila lama tidak dipakai; buka link yang sama untuk menyalakannya lagi. Kuota gratisnya terbatas per bulan, dan data ikut terhapus bila Codespace dihapus. Biarkan port 3000 tetap **private**.

## Mulai

JARVIS berjalan di komputer Anda, lalu bisa dibuka dari HP dan tablet lewat [Tailscale](https://tailscale.com) (gratis untuk pribadi). Tidak perlu menyewa server.

### 1. Di komputer (sekali saja)

1. Pasang [Node.js](https://nodejs.org/id/download) versi LTS (22 atau lebih baru).
2. Pasang [Tailscale](https://tailscale.com/download), lalu masuk, misalnya dengan akun Google.
3. Taruh folder JARVIS di luar OneDrive atau iCloud, misalnya `C:\JARVIS`. Sinkronisasi bisa merusak datanya.
4. Buka **Mulai JARVIS**:
   - **Windows:** klik dua kali `Mulai JARVIS.bat`. Bila muncul “Windows protected your PC”, pilih *More info* → *Run anyway*.
   - **Mac:** buka Terminal, ketik `bash ` (dengan spasi), seret `Mulai JARVIS.command` ke jendela itu, lalu tekan Enter.

Pertama kali perlu beberapa menit untuk memasang komponen. Bila Tailscale meminta izin membuat alamat HTTPS, setujui di halaman yang terbuka. Nama komputer Anda lalu tercatat di daftar sertifikat publik; isi JARVIS tidak.

Saat JARVIS terbuka: buat nama dan kata sandi, lalu masukkan kunci Gemini gratis ([buat di sini](https://aistudio.google.com/apikey)). Kunci boleh dilewati; membaca dokumen, OCR, dan pencarian tetap bekerja tanpanya.

### 2. Di HP dan tablet

1. Pasang aplikasi **Tailscale** dari App Store atau Play Store, lalu masuk dengan akun yang sama.
2. Pindai kode QR di jendela **Mulai JARVIS**, atau di JARVIS: **Pengaturan → HP dan tablet**.
3. Masuk dengan kata sandi JARVIS, lalu pilih **Tambahkan ke Layar Utama** di menu peramban.

Dokumen, materi, dan percakapan sama di semua perangkat. Alamatnya hanya terbuka di perangkat yang masuk ke akun Tailscale Anda.

### Supaya selalu bisa dibuka dari HP

Komputer adalah mesinnya: HP dan tablet hanya bisa membuka JARVIS selama komputer menyala, tersambung ke internet, dan jendela **Mulai JARVIS** terbuka. Di Windows, atur **Settings → System → Power** agar komputer tidak tidur saat dicolok listrik.

| Yang terlihat di HP | Artinya |
| --- | --- |
| Alamat tidak ditemukan | Tailscale di HP belum tersambung, atau komputer mati atau tidur |
| Error 502 | Komputer menyala, tetapi **Mulai JARVIS** belum dibuka |

Untuk berhenti membagikan alamatnya: `tailscale serve --https=443 off`.

### Tanpa peluncur

```bash
npm install
npm run build
npm start          # buka http://localhost:3000
```

Cara ini juga menerima sambungan dari jaringan sekitar. **Orang pertama yang membuka JARVIS menjadi pemiliknya**, jadi buka segera setelah dipasang di server.

Untuk pengembangan: `npm run dev`.

### Dengan Docker

```bash
docker compose up -d --build
```

Data tersimpan di volume `jarvis-data`.

## Yang bisa dilakukan

| Bagian | Isi |
| --- | --- |
| **Pusat Kendali** | Perintah teks dan suara, sepuluh tindakan cepat, aktivitas AI, dokumen dan percakapan terakhir, proyek, kemajuan belajar, saran |
| **Kecerdasan PDF** | PDF, DOCX, PPTX, TXT, dan gambar. Teks, OCR Indonesia dan Inggris, tabel, judul bab, gambar asli beserta halamannya |
| **Studio Belajar** | Rangkuman komprehensif, naskah belajar naratif, pemahaman mendalam, persiapan ujian, revisi satu halaman, modul 13 bagian, kartu hafalan (jadwal FSRS), kuis, peta pikiran. Bisa disunting, disusun ulang, diberi catatan, disimpan per versi, dan diekspor ke PDF, DOCX, Markdown, HTML |
| **Asisten** | Percakapan yang mengutip nama dokumen dan halaman, serta paham apa yang sedang Anda buka atau pilih |
| **Peta Pengetahuan** | Konsep dari semua dokumen, hubungannya, halaman sumbernya, dan penjelasan mengapa dua konsep berhubungan |
| **Pustaka dan Proyek** | Semua dokumen, materi, catatan, dan percakapan, dengan pencarian makna |
| **Kendali Suara** | Bicara, dengar jawaban, sela kapan saja |

### Contoh perintah suara

“JARVIS, buka dokumen terakhir” · “rangkum PDF ini” · “jelaskan bagian ini” · “bacakan rangkuman” · “buatkan 20 soal” · “lanjutkan pembahasan sebelumnya” · “buka halaman lima” · “mode gelap” · “berhenti”

Pintasan: `Ctrl/⌘ K` membuka bilah perintah.

### Otomatis dan semi-otomatis

Di **Pengaturan → Alur kerja dokumen** pilih langkah yang berjalan sendiri setelah unggah. Pada mode semi-otomatis JARVIS berhenti setelah membaca dan sebelum menulis, dan hanya membuat materi yang Anda setujui.

Bagian yang sudah Anda sunting tidak pernah ditimpa tanpa izin, dan isi sebelumnya selalu tersimpan sebagai versi.

### Gambar asli dan ilustrasi

Gambar dari dokumen diberi tanda **Gambar asli · hal. N**. Diagram yang digambar JARVIS diberi tanda **Ilustrasi buatan JARVIS**. JARVIS hanya bisa menampilkan gambar yang benar-benar diekstrak dari dokumen; rujukan ke gambar atau halaman yang tidak ada dibuang sebelum disimpan.

### Bidang ilmu

JARVIS tidak terikat pada satu topik: susunan materi mengikuti dokumen yang diunggah. Untuk kedokteran, instruksinya memberi setiap sistem organ kedalaman yang sama dan meminta penjelasan mengalir dari struktur normal, fisiologi, patologi, gejala dan tanda, pemeriksaan, sampai prinsip terapi.

Sistem pernapasan mendapat perhatian tambahan: dokumen contoh 8 halaman (struktur, fisiologi, patologi, dan penyakit), pencarian yang mengenali padanan istilah (sesak napas dan dispnea, PPOK dan COPD, VEP₁ dan FEV₁), serta uji khusus untuk bab, tabel, gambar, notasi gas darah, dan pencariannya.

Mutu penjelasan tetap bergantung pada model AI yang dipakai dan dokumen Anda. Periksa kembali dosis, nilai rujukan, dan tata laksana dengan buku ajar atau pedoman terbaru.

## Layanan yang dipakai

| Layanan | Untuk | Wajib? |
| --- | --- | --- |
| **Gemini** (Google) | Merangkum, menulis, menjawab, menjelaskan gambar | Untuk fitur AI: Gemini **atau** Claude. Ada paket gratis |
| **Claude** (Anthropic) | Sama seperti di atas | Opsional, berbayar sesuai pemakaian |
| **Suara peramban** | Mendengar dan bicara | Bawaan, gratis. Pengenal ucapan ada di Chrome, Edge, dan Safari |
| **OpenAI** atau **ElevenLabs** | Suara yang lebih alami dan pengenalan ucapan di semua peramban | Opsional |
| **Model pencarian lokal** | Pencarian makna. Diunduh sekali (130 MB) dari `huggingface.co` dan `*.cdn.hf.co` | Otomatis. Bila tidak terjangkau, JARVIS memakai pencarian kata |
| **Voyage AI** | Pencarian makna lewat layanan | Opsional |

Status setiap layanan terlihat di **Pengaturan**. Kunci diuji sebelum disimpan, dienkripsi di server, dan tidak pernah dikirim ke peramban.

Catatan tentang Gemini gratis:

- Kunci dibuat dengan akun Google, tanpa kartu. Google bisa meminta verifikasi lewat HP, dan mensyaratkan pengguna berusia 18 tahun ke atas.
- Jumlah pemakaian per hari dibatasi Google per model. Bila satu model habis, JARVIS pindah sendiri ke model gratis berikutnya. Bila semuanya habis, lanjutkan setelah kuota diisi ulang.
- Google boleh memakai dan meninjau isi yang dikirim lewat paket gratis untuk mengembangkan produknya. Jangan unggah data pasien atau dokumen rahasia.
- JARVIS tidak pernah berpindah dari Gemini ke Claude yang berbayar selama kunci Gemini terpasang dan model Gemini dipilih.

Catatan tentang Claude:

- Tanpa kunci Gemini, model bawaan adalah Claude Opus 5.6, yang mewajibkan Anthropic menyimpan data permintaan selama 30 hari. Sonnet 5.6 dan Haiku 5.5 bisa dipilih di Pengaturan dan lebih murah.
- Pada Opus dan Sonnet, bila model utama menolak sebuah permintaan, Anthropic dapat mengalihkannya ke model cadangan (`fallbacks`).
- Isi dokumen dikirim ke Anthropic saat fitur AI dipakai. OCR berjalan di server Anda sendiri.

## Konfigurasi

Salin `.env.example` menjadi `.env.local`. Semua nilainya opsional.

- **Basis data**: bawaannya PostgreSQL tertanam (PGlite) di folder `data`. Untuk PostgreSQL sendiri atau Supabase, isi `DATABASE_URL`; ekstensi `vector` harus tersedia.
- **Penyimpanan berkas**: bawaannya folder `data`. Isi `S3_*` untuk Supabase Storage, Cloudflare R2, atau S3.
- **Di balik proxy**: jalankan dengan `NODE_USE_ENV_PROXY=1` agar Node memakai `HTTPS_PROXY`. Bila server tidak boleh mengunduh, salin folder model dan isi `JARVIS_EMBEDDINGS_PATH`.
- **Cadangan data**: hentikan JARVIS, lalu salin folder `data`. Folder itu juga berisi kunci enkripsi, jadi simpan dengan aman.
- **Mikrofon** hanya diizinkan peramban lewat HTTPS atau `localhost`. Di server, pasang di belakang proxy HTTPS yang meneruskan `X-Forwarded-Proto` dan `X-Forwarded-Host`.
- JARVIS dirancang untuk **satu pemilik dan satu proses server**, bukan untuk platform serverless: pemrosesan dokumen berjalan di latar belakang.

## Susunan kode

```
src/app            halaman dan rute API
src/components     antarmuka
src/client         keadaan, suara, dan pemanggil API di peramban
src/lib            tipe dan logika yang dipakai kedua sisi
src/server/ai          instruksi, alat, pembuatan materi, percakapan
src/server/documents   ekstraksi PDF/DOCX/PPTX/gambar, OCR, tata letak
src/server/knowledge   pemotongan teks, embedding, pencarian, grafik konsep
src/server/pipeline    antrean dan tahap pemrosesan
src/server/{auth,db,storage,voice,export}
```

## Pengujian

```bash
npm test             # uji unit
npm run lint && npm run typecheck
npm run build && npm run test:e2e    # uji lewat peramban (perlu Playwright)
```

Uji pencarian makna hanya berjalan bila modelnya ada: `JARVIS_EMBEDDINGS_PATH=data/models npm test`.

Uji memakai tiruan protokol Claude dan Gemini (`tests/stub`) dengan jawaban tetap. Jadi uji membuktikan bahwa alur, penyimpanan, kutipan, dan antarmuka bekerja, bukan mutu tulisan AI.

## Lisensi pihak ketiga

Data OCR Tesseract (Apache 2.0), huruf IBM Plex, STIX Two, Mona Sans, dan Literata (SIL OFL). Gambar pada dokumen contoh berasal dari *Gray's Anatomy* edisi 1918 (domain publik).
