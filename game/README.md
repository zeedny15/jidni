# Geng Wimaya

Game 3D open-world di kampus UPN "Veteran" Jawa Timur, Surabaya. Buatan penggemar, bukan situs resmi kampus. Dibuat dengan Three.js, Rapier, dan Vite.

**Yang sudah ada:** peta kampus saat matahari terbenam, tujuh karakter 3D, laser mata, bom, dan kerusakan (kawah, lubang dinding, kebakaran, pohon tumbang, gedung runtuh).
**Yang belum:** teman AI yang ikut bertarung, senjata dan kekuatan lain, musuh, misi, dan siklus siang-malam.

## Menjalankan

Butuh Node.js 20.19 atau lebih baru.

```bash
cd game
npm install
npm run dev      # buka alamat yang tampil di terminal
```

Versi jadi: `npm run build`, lalu `npm run preview`. Isi folder `dist/` bisa ditaruh di hosting statis mana pun.

Model dan foto karakter **tidak ada di repo ini** karena repo ini publik. Tanpa folder `public/orang/` game tetap jalan, tetapi tokohnya memakai manekin. Dengan folder itu, halaman `/perbandingan.html` menampilkan foto asli di samping model 3D-nya.

## Kontrol

| Tombol | Fungsi |
| --- | --- |
| W A S D | berjalan |
| Shift | lari, atau terbang cepat |
| Spasi | lompat, atau naik saat terbang |
| Klik kiri, Q | laser mata, tahan untuk terus menembak |
| Klik kanan, E | bom, tahan lebih lama supaya ledakannya besar |
| 1 sampai 7 | berganti tokoh |
| F | terbang atau mendarat |
| C | turun saat terbang |
| R | memulihkan kampus yang rusak |
| Tetikus, roda | melihat, jarak kamera |
| M | peta kampus dan pindah tempat |
| L | tampilkan atau sembunyikan label |
| H | bantuan |

Di layar sentuh: lingkaran kiri untuk berjalan, geser layar untuk melihat, tombol kanan untuk aksi.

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
| `src/aksi/` | laser, bom, partikel, api, kawah, runtuhan, suara |
| `src/ui/` | HUD, peta, label |

## Sumber data

© kontributor OpenStreetMap (ODbL) lewat Overture Maps, Google Open Buildings 2.5D Temporal (CC BY 4.0), Meta/WRI Canopy Height (CC BY 4.0), Copernicus Sentinel-2. Tekstur kulit kayu dan daun dari ez-tree (MIT). Rangka tubuh dasar karakter dari MakeHuman (CC0).
