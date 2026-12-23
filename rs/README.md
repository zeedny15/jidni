# JIDNI RS

Situs belajar 3D sistem respirasi: 9 adegan fisiologi, 20 penyakit (normal, sakit, setelah terapi), animasi cara kerja obat, 4 perbandingan, dan 100 soal kuis.

Online: https://zeedny15.github.io/jidni/rs/

Untuk belajar. Bukan acuan dosis pasien.

Isi medis diambil dari PDF JIDNI RS 0–4, kata per kata. Hal yang perlu diperiksa ulang oleh penulis materi ada di [`CATATAN-MEDIS.md`](CATATAN-MEDIS.md). Sumber dan lisensi model ada di [`ASSETS.md`](ASSETS.md) dan di halaman Kredit.

## Menjalankan

Butuh Node.js 22.

```bash
cd rs
npm install
npm run dev        # http://localhost:5173
```

## Memasang

```bash
npm run build      # hasilnya di dist/
npm run preview    # mencoba hasil build di http://localhost:4173
```

`dist/` berisi berkas statis saja: tanpa server, tanpa basis data, tanpa login. Unggah seluruh isinya ke hosting statis mana pun. Alamat aset relatif, jadi situs boleh ditaruh di subfolder, misalnya `/jidni/rs/`. Progres belajar disimpan di peramban masing-masing (`localStorage`).

Situs online diambil GitHub Pages dari folder `rs/` di branch `gh-pages`. Untuk memperbaruinya, ganti isi folder itu dengan isi `dist/` yang baru. Folder lain di branch itu milik proyek lain.

Untuk dibuka tanpa hosting sama sekali:

```bash
npm run build:satu # hasilnya satu berkas, dist-satu/JIDNI-RS.html
```

Berkas itu bisa dibuka langsung dengan klik dua kali dan tidak memerlukan internet.

## Memeriksa

| Perintah | Yang diperiksa |
|---|---|
| `npm run cek:isi` | Setiap teks, angka, dan dosis di `src/content/` dibandingkan dengan PDF asalnya. Taruh kelima PDF di `materi/`, lalu `pip install pdfplumber`. |
| `npm run cek:layar` | Teks dan angka yang benar-benar tampil di 6 bagian tiap penyakit dibandingkan dengan `src/content/`. Jalankan `npm run build && npm run preview` lebih dulu. Butuh Playwright. |
| `npm run cek:naskah` | Semua animasi, kuis, dan perbandingan: adegan, label, kamera, dan penunjuk teksnya harus ada. Jalankan `npm run dev` lebih dulu. Butuh Playwright. |

Resolusi 3D mengikuti piksel asli layar (paling tinggi 3× di HP, 2,5× di laptop). Bila gerakannya tersendat, bayangan dikurangi dulu, lalu resolusi, paling rendah 70%. Saat dijeda, resolusinya selalu penuh. Aturannya ada di `src/three/kualitas.ts`.

Tambahan pada alamat untuk mencoba: `?mutu=0`, `1`, atau `2` memaksa tingkat gambar dan mematikan penyesuaian itu, dan `?tanpa3d` menampilkan versi untuk peramban tanpa WebGL. Letakkan sebelum tanda `#`, contohnya `http://localhost:5173/?mutu=0#/penyakit/asma`.

## Susunan

| Folder | Isi |
|---|---|
| `src/content/` | Materi hasil ekstraksi PDF (tiap butir menyimpan PDF dan halamannya), soal kuis, kredit |
| `src/naskah/` | Urutan animasi tiap penyakit. Teksnya berupa penunjuk ke `src/content/`, tidak ditulis ulang |
| `src/set/` | Adegan 3D: dada, tenggorok, bronkus, epitel, alveolus, membran, sel, dan lainnya |
| `src/three/` | Mesin adegan: garis waktu, bahan, label, pemuat model, penyesuaian mutu |
| `src/halaman/`, `src/ui/` | Halaman dan komponen |
| `public/model/`, `public/tekstur/` | Model anatomi terkompresi dalam 3 tingkat detail, serta tekstur |
| `public/gambar/` | Gambar diam dari adegan, untuk kartu dan peramban tanpa WebGL |
| `scripts/` | Ekstraksi PDF, pengolahan model, dan pemeriksaan |

### Mengubah materi

Ganti PDF di `materi/`, jalankan `python3 scripts/ekstrak_pdf.py`, lalu `npm run cek:isi`. Bila adegan berubah, perbarui gambarnya dengan `node scripts/buat_gambar.mjs`.

### Membuat ulang model

Hanya perlu bila model sumbernya ingin diganti. `bash scripts/unduh_model.sh` mengunduh berkas mentah (sekitar 300 MB) dari sumber resminya, lalu `bash scripts/olah_semua.sh` mengolahnya. Kebutuhannya tertulis di awal kedua skrip.
