# Geng Wimaya

Game 3D open-world di kampus UPN "Veteran" Jawa Timur, Surabaya. Dibuat dengan Three.js, Rapier, dan Vite.

**Status: Tahap 1 (peta kampus).** Tokohnya masih manekin tanpa wajah. Karakter, pertarungan, dan misi menyusul di tahap berikutnya.

## Menjalankan

Butuh Node.js 20.19 atau lebih baru.

```bash
cd game
npm install
npm run dev      # buka alamat yang tampil di terminal
```

Versi jadi: `npm run build`, lalu `npm run preview`. Isi folder `dist/` bisa ditaruh di hosting statis mana pun.

## Kontrol

| Tombol | Fungsi |
| --- | --- |
| W A S D | berjalan |
| Shift | lari, atau terbang cepat |
| Spasi | lompat, atau naik saat terbang |
| F | terbang atau mendarat |
| C | turun saat terbang |
| Tetikus, roda | melihat, jarak kamera |
| M | peta kampus dan pindah tempat |
| L | tampilkan atau sembunyikan label |
| H | bantuan |

Di layar sentuh: lingkaran kiri untuk berjalan, geser layar untuk melihat, tombol kanan untuk aksi.

## Peta

- 1 unit = 1 meter. Titik nol di bujur 112.7886, lintang -7.3337. Sumbu x ke timur, sumbu z ke selatan.
- `src/data/kampus.json` dihasilkan oleh `tools/peta/ambil_data.py` lalu `tools/peta/olah.py` (Python; daftar paket ada di awal berkas).
- Gedung dengan foto dimodelkan di `src/dunia/gedung/`. Gedung tanpa foto hanya berupa balok netral bergaris: tapak dan tingginya dari data, fasadnya sengaja kosong. Daftarnya di [DAFTAR_FOTO_KURANG.md](DAFTAR_FOTO_KURANG.md).

Sumber data: © kontributor OpenStreetMap (ODbL) lewat Overture Maps, Google Open Buildings 2.5D Temporal (CC BY 4.0), Meta/WRI Canopy Height (CC BY 4.0), Copernicus Sentinel-2.
