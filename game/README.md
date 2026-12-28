# Geng Wimaya

Game 3D open-world di kampus UPN "Veteran" Jawa Timur, Surabaya. Buatan penggemar, bukan situs resmi kampus. Dibuat dengan Three.js, Rapier, dan Vite.

**Yang sudah ada:** peta kampus saat matahari terbenam, delapan karakter 3D yang bertarung bersama, enam senjata, delapan kekuatan, satu jurus khas per tokoh, mode raksasa dan armor, lima jenis musuh fiksi, misi, kerusakan (kawah, lubang dinding, kebakaran, pohon tumbang, gedung runtuh), kampus yang ramai, motor dan mobil yang bisa dinaiki, kucing kampus, mode foto, balapan, petak umpet, dan main bareng online sampai tujuh orang.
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
| 1 sampai 8 | berganti tokoh |
| Z, X, V | es, api, perisai |
| T, G | teleport ke titik bidik, super cepat |
| B | jurus khas tokoh |
| U, I | mode raksasa, mode armor |
| F | terbang atau mendarat |
| C | turun saat terbang |
| R | memulihkan kampus yang rusak (kembali ke lintasan saat balapan) |
| Enter | naik atau turun dari motor dan mobil, menumpang kendaraan teman, atau mengelus kucing |
| J, K | klakson, memanggil kucing |
| O | mode main: balapan, petak umpet, main bareng |
| P | mode foto |
| Tetikus, roda | melihat, jarak kamera |
| M | peta kampus dan pindah tempat |
| L | tampilkan atau sembunyikan label |
| Y | mic obrolan suara, di ruang main bareng |
| H | bantuan |

Di layar sentuh: lingkaran kiri untuk berjalan, geser layar untuk melihat, tombol kanan untuk aksi (geser jari di tombol Serang untuk membidik), dan tombol petir untuk membuka deretan kekuatan, yang menutup sendiri setelah dipakai. Tombol Turun muncul saat terbang.

## Misi

1. Datangi 19 gedung bernama di kampus.
2. Kumpulkan 24 kristal wimaya: satu di depan tiap gedung dan lima di atap gedung tertinggi. Kristal memulihkan nyawa dan energi.
3. Setelah 12 kristal, bos Raksasa Karat muncul di Lapangan Menara Wimaya.

Kemajuan misi tersimpan di peramban. Tombol untuk mengulang dari awal dan mematikan musuh ada di jendela Kontrol (H, atau Menu di ponsel). Serangan geng tidak melukai sesama anggota.

## Mode main

- **Balapan motor**: dua putaran keliling kampus, sekitar 1,5 km. Catatan waktu terbaik disimpan di peramban.
- **Petak umpet**: satu orang jaga, yang lain sembunyi di sekitar Menara Wimaya. Menyentuh Pos sebelum tertangkap berarti selamat. Jongkok (C) supaya susah terlihat.
- **Mode foto**: semua tombol hilang, geng berpose, dan hasilnya bisa disimpan atau dikirim. Ketuk layar untuk memunculkan tombolnya lagi.

## Main bareng online

1. Buka **Main bareng** di lobi atau di mode main (O), lalu pilih **Buat ruang**.
2. Kirim link atau kode lima hurufnya. Tiap teman membuka link itu dari HP atau laptopnya sendiri, memilih karakter, lalu menekan Main.
3. Di kampus kalian menjelajah bersama. Buka mode main untuk memulai balapan, petak umpet, atau **saling serang** (KO terbanyak menang). Semua yang ada di kampus ikut; yang datang belakangan ikut ronde berikutnya.

Permainannya tersambung langsung antar perangkat lewat WebRTC (`src/jaring/`), tanpa server sendiri. Pertemuan pertamanya lewat penghubung umum yang gratis (PeerJS, relai Nostr, dan pelacak WebTorrent), dan kode ruang serta siapa yang masuk dienkripsi dengan kunci dari kode itu. PeerJS juga menerima data teknis sambungannya (alamat jaringan), seperti pada aplikasi PeerJS lain. Kalau pembuat ruang keluar, orang lain otomatis menggantikannya. Beberapa jaringan kantor atau kampus memblokir sambungan langsung; pakai paket data kalau begitu.

Saat balapan, posisi tiap teman dihitung maju sesuai jeda jaringannya, dan satu perangkat yang menentukan urutannya, jadi semua layar menampilkan peringkat yang sama.

**Obrolan suara**: ketuk ikon mic (atau tekan Y) di dalam ruang. Mic selalu mati sampai dinyalakan sendiri, dan peramban meminta izin dulu. Suaranya dikirim langsung antar perangkat dan terenkripsi (`src/jaring/obrolan.js`), dan permainan ini tidak merekamnya. Kalau dua jaringan tidak bisa tersambung langsung, suaranya lewat relai TURN umum, tetap terenkripsi. Teman yang mic-nya mati tetap mendengar, dan suara tiap teman bisa dibisukan di jendela Main bareng. Keluar dari ruang mematikan mic.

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
| `src/ui/` | HUD, peta, label, dialog |
| `src/mode/` | balapan, petak umpet, saling serang |
| `src/jaring/` | main bareng: ruang, sambungan, dan penyamaan keadaan |
| `src/warga/` | mahasiswa, kendaraan, kemudi, kucing |

## Warga kampus dan kendaraan
Rangkaian gambarnya (`src/inti/pasca.js`): gambar HDR → AO → pantulan layar untuk genangan → sinar matahari → partikel → pendar → kabur gerak dan warna film. Satu tingkat kualitas saja, tanpa pilihan. Genangan ditentukan rumus yang sama di shader jalan dan di `basah()` (`src/dunia/bahan.js`), jadi cipratan muncul tepat di tempat yang terlihat basah; alfa gambar utama di bawah 1 menandai permukaan basah. Bayangan melembut menurut jarak ke penghalangnya (`src/inti/cahaya.js`). Kabur gerak hanya aktif saat lari cepat, terbang, dan super speed (`gerakLayar` di `src/main.js`).

Tubuh mahasiswa di `public/warga/` dirakit dari MakeHuman (aset CC0) dengan wajah acak, bukan wajah siapa pun. Pose dan geraknya direkam sekali saat memuat, lalu semua orang digambar bersama lewat *instancing* (`src/warga/`). Motor dan mobil dirakit dari kode. Kendaraan biasa tidak bermerek; Vespa biru, Baleno putih, dan Mercedes hitam dimodelkan khusus dengan pelat nomor karangan. Lalu lintasnya berjalan di jaringan jalan OpenStreetMap dengan lajur kiri.

## Musik

Musik di `public/musik/` digubah untuk permainan ini dan dirender dari contoh suara bebas: VSCO 2 Community Edition dan Versilian Community Sample Library (CC0), serta FluidR3 GM (MIT). Suara lain disintesis langsung di peramban.

## Sumber data

© kontributor OpenStreetMap (ODbL) lewat Overture Maps, Google Open Buildings 2.5D Temporal (CC BY 4.0), Meta/WRI Canopy Height (CC BY 4.0), Copernicus Sentinel-2. Tekstur kulit kayu dan daun dari ez-tree (MIT). Rangka tubuh dasar karakter dari MakeHuman (CC0).

Langit senja berasal dari HDRI "Kloppenheim 06 (Pure Sky)", dinding dari "Painted Plaster Wall", dan bata dari "Red Brick 03", semuanya Poly Haven (CC0). Paving dan aspal di `src/data/foto/` diluruskan dari rekaman kampus sendiri, tanpa orang dan tanpa pelat nomor.
