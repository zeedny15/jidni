# Pemasangan

Semua halaman dibuat saat build. Aplikasi tidak memerlukan fungsi server.

## Vercel

1. Impor repositori, lalu atur **Root Directory** ke `respira`.
2. Biarkan perintah build bawaan (`next build`).
3. Isi variabel lingkungan bila diperlukan, lalu pasang.

## Server Node

```bash
npm ci
npm run build
PORT=3000 npm run start
```

Letakkan di belakang proksi dengan HTTPS dan kompresi. Berkas `.glb` sudah dikompresi dengan Meshopt.

## Situs statis

```bash
npm run build:static
```

Unggah isi folder `out/` ke layanan berkas statis mana pun. Bila alamatnya berada di subfolder, sertakan awalannya:

```bash
NEXT_PUBLIC_BASE_PATH=/respira npm run build:static
```

Header keamanan di `next.config.ts` hanya berlaku pada server Node atau Vercel. Untuk situs statis, atur header lewat layanan yang dipakai.

## GitHub Pages

GitHub Pages mengabaikan folder berawalan garis bawah, sedangkan Next.js memakai `_next`. Tambahkan berkas `.nojekyll`.

```bash
NEXT_PUBLIC_BASE_PATH=/<repositori>/respira npm run build:static
touch out/.nojekyll
```

Repositori ini sudah menerbitkan KardioBelajar dari cabang `gh-pages`. Bila Respi Jidni akan ditambahkan di sana, salin isi `out/` ke folder `respira/` pada cabang itu dan letakkan `.nojekyll` di akarnya. Jangan mengganti isi cabang.

## Pemakaian komersial

```bash
NEXT_PUBLIC_HIDE_NC=1 npm run build:static
node scripts/hapus-nc.mjs out          # tambahkan --lihat untuk memeriksa daftarnya dahulu
```

Variabel tersebut menyembunyikan media nonkomersial dari antarmuka, dan skripnya menghapus berkasnya dari hasil build. Untuk server Node, jalankan skrip pada salinan folder `public`.

## Ukuran dan kinerja

Aset publik sekitar 33 MB, tetapi dimuat per halaman. Setiap model anatomi memiliki versi ringan untuk ponsel. Kualitas grafis dipilih otomatis dan dapat diubah di Pengaturan.
