# Geng Wimaya

Game 3D open-world di kampus UPN "Veteran" Jawa Timur, Surabaya. Buatan penggemar, bukan situs resmi kampus. Dibuat dengan Three.js, Rapier, dan Vite.

**Yang sudah ada:** peta kampus saat matahari terbenam, tujuh karakter 3D yang bertarung bersama, enam senjata, delapan kekuatan, satu jurus khas per tokoh, mode raksasa dan armor, lima jenis musuh fiksi, misi, dan kerusakan (kawah, lubang dinding, kebakaran, pohon tumbang, gedung runtuh).
**Yang belum:** siklus siang-malam.

## Menjalankan

Butuh Node.js 20.19 atau lebih baru.

```bash
cd game
npm install
npm run dev      # buka alamat yang tampil di terminal
```

Versi jadi: `npm run build`, lalu `npm run preview`. Untuk situs publik pakai `npm run build:publik`: hasilnya di `dist-publik/`, tanpa model dan foto teman.

Model dan foto karakter **tidak ada di repo ini** karena repo ini publik. Tanpa folder `public/orang/` game tetap jalan, tetapi tokohnya memakai manekin. Dengan folder itu, halaman `/perbandingan.html` menampilkan foto asli di samping model 3D-nya.

## Kontrol

| Tombol | Fungsi |
| --- | --- |
| W A S D | berjalan |
| Shift | lari, atau terbang cepat |
| Spasi | lompat, atau naik saat terbang |
| Klik kiri | senjata aktif, tahan untuk terus menyerang (busur: tahan lalu lepas) |
| Tab, ` | berganti senjata: laser mata, pedang energi, blaster, busur, palu petir, peluncur roket |
| Q | laser mata, dengan senjata apa pun |
| Klik kanan, E | bom, tahan lebih lama supaya ledakannya besar |
| 1 sampai 7 | berganti tokoh |
| Z, X, V | es, api, perisai |
| T, G | teleport ke titik bidik, super cepat |
| B | jurus khas tokoh |
| U, I | mode raksasa, mode armor |
| F | terbang atau mendarat |
| C | turun saat terbang |
| R | memulihkan kampus yang rusak |
| Tetikus, roda | melihat, jarak kamera |
| M | peta kampus dan pindah tempat |
| L | tampilkan atau sembunyikan label |
| H | bantuan |

Di layar sentuh: lingkaran kiri untuk berjalan, geser layar untuk melihat, tombol kanan untuk aksi (geser jari di tombol Serang untuk membidik), dan deretan bawah untuk kekuatan.

## Misi

1. Datangi 19 gedung bernama di kampus.
2. Kumpulkan 24 kristal wimaya: satu di depan tiap gedung dan lima di atap gedung tertinggi. Kristal memulihkan nyawa dan energi.
3. Setelah 12 kristal, bos Raksasa Karat muncul di Lapangan Menara Wimaya.

Kemajuan misi tersimpan di peramban. Tombol untuk mengulang dari awal dan mematikan musuh ada di jendela Kontrol (H, atau Menu di ponsel). Serangan geng tidak melukai sesama anggota.

## Lobi dan keahlian

Permainan dibuka di lobi. Tiap tokoh punya senjata andalan, jurus khas, dan keahlian sendiri (diatur di `src/inti/tokoh.js`). Tombol "Ganti tokoh" mengembalikan geng ke lobi. Tombol N mematikan atau menyalakan suara.

## Peta

- 1 unit = 1 meter. Titik nol di bujur 112.7886, lintang -7.3337. Sumbu x ke timur, sumbu z ke selatan.
- `src/data/kampus.json` dihasilkan oleh `tools/peta/ambil_data.py`, `tools/peta/olah.py`, lalu `tools/peta/status_web.py` (Python; daftar paket ada di awal berkas).
- Gedung yang ada fotonya dimodelkan di `src/dunia/gedung/`. Gedung kampus tanpa foto hanya berdinding polos: tapak, tinggi, dan warna atapnya dari data. Daftarnya di [DAFTAR_FOTO_KURANG.md](DAFTAR_FOTO_KURANG.md).
- Rumah di luar kampus memakai jendela dan atap genteng umum, bukan bentuk aslinya.

## Susunan kode

| Folder | Isi |
| --- | --- |
| `src/dunia/` | gedung, tanah, pohon, langit, bahan |
| `src/inti/` | cahaya, efek layar, fisika, kamera, masukan, karakter |
| `src/aksi/` | pertempuran: senjata, kekuatan, musuh, misi, laser, bom, api, kawah, runtuhan, suara |
| `src/ui/` | HUD, peta, label |

## Warga kampus dan kendaraan
Tubuh mahasiswa di `public/warga/` dirakit dari MakeHuman (aset CC0) dengan wajah acak, bukan wajah siapa pun. Pose dan geraknya direkam sekali saat memuat, lalu semua orang digambar bersama lewat *instancing* (`src/warga/`). Motor dan mobil dirakit dari kode tanpa merek apa pun, dan berjalan di jaringan jalan OpenStreetMap dengan lajur kiri.

## Musik

Musik di `public/musik/` digubah untuk permainan ini dan dirender dari contoh suara bebas: VSCO 2 Community Edition dan Versilian Community Sample Library (CC0), serta FluidR3 GM (MIT). Suara lain disintesis langsung di peramban.

## Sumber data

© kontributor OpenStreetMap (ODbL) lewat Overture Maps, Google Open Buildings 2.5D Temporal (CC BY 4.0), Meta/WRI Canopy Height (CC BY 4.0), Copernicus Sentinel-2. Tekstur kulit kayu dan daun dari ez-tree (MIT). Rangka tubuh dasar karakter dari MakeHuman (CC0).
