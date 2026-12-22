# Respi Jidni

Laboratorium digital kedokteran respirasi dalam bahasa Indonesia. Delapan laboratorium interaktif menghubungkan anatomi, fisiologi, suara paru, radiologi, pertukaran gas, ventilasi mekanik, histopatologi, dan farmakologi.

> Respi Jidni adalah alat belajar. Aplikasi ini bukan alat diagnosis, bukan sistem pendukung keputusan klinis, dan tidak boleh dihubungkan ke alat medis.

## Menjalankan

Butuh Node.js 20.9 atau lebih baru. Tidak ada kunci API yang wajib diisi.

```bash
cd respira
npm install
npm run dev        # http://localhost:3000
```

Build produksi:

```bash
npm run build
npm run start
```

Situs statis tanpa server Node: `npm run build:static`, hasilnya di `out/`. Lihat [docs/DEPLOY.md](docs/DEPLOY.md).

## Isi

| Halaman | Yang dapat dilakukan |
| --- | --- |
| `/` Dasbor | Progres nyata, riwayat, markah, simulasi terakhir, saran topik berikutnya |
| `/anatomi` | 52 struktur pada model 3D, lapisan, transparansi, isolasi, bidang potong, 5 diseksi bertahap, zoom sampai membran alveolus-kapiler |
| `/fisiologi` | 15 parameter, 7 kondisi paru, spirogram, loop tekanan-volume dan aliran-volume, banding dengan normal, rumus dengan angka terkini |
| `/suara-paru` | 10 suara, titik auskultasi pada torso 3D, gelombang dan spektrogram, perbandingan, latihan mendengar |
| `/radiologi` | 14 kasus, foto PA/AP/lateral, CT dan HRCT yang dapat digulir, jendela, ukur, anotasi, banding, ABCDE |
| `/pertukaran-gas` | Alveolus 3D, lima langkah pertukaran gas, simulasi V/Q, kurva disosiasi |
| `/ventilator` | 6 mode, gelombang tekanan, aliran, dan volume waktu nyata, 7 kasus dengan target |
| `/histopatologi` | 19 gambar, label mikroskopis, anotasi, banding normal dan patologis |
| `/farmakologi` | 20 obat dan golongan, mekanisme 3D per langkah, bronkus sebelum dan sesudah, tabel perbandingan |
| `/pustaka` | 8 materi dan 12 penyakit yang menautkan anatomi sampai prinsip terapi |
| `/progres`, `/pengaturan`, `/sumber` | Catatan belajar, tema dan kualitas grafis, rujukan serta lisensi |

## Struktur proyek

```
src/app/            rute Next.js, satu folder per halaman
src/components/
  labs/<modul>/     antarmuka tiap laboratorium
  three/            kanvas 3D, kamera, model anatomi, adegan mikro dan molekuler
  viewer/           penampil gambar medis (zoom, geser, ukur, anotasi)
  charts/           grafik dan osiloskop
  lesson/, ui/      komponen materi dan sistem desain
src/data/           isi medis, rujukan, dan penghubung antarmodul
src/lib/engine/     mesin hitung fisiologi, gas darah, dan ventilator
src/lib/store.ts    status aplikasi (Zustand, disimpan di peramban)
src/lib/sync.ts     sinkronisasi Supabase opsional
supabase/migrations skema basis data
public/             model GLB, audio, foto toraks, CT, histologi
tools/assets/       skrip pembuat aset dari sumber aslinya
tests/              uji mesin hitung, isi, sinkronisasi, dan peramban
```

Penjelasan mesin simulasi dan batas modelnya ada di [docs/ARSITEKTUR.md](docs/ARSITEKTUR.md).

## Variabel lingkungan

Semua opsional. Salin `.env.example` menjadi `.env.local` bila diperlukan.

| Variabel | Kegunaan |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Mengaktifkan akun dan sinkronisasi progres. Tanpa ini progres disimpan di peramban. Lihat [docs/DATABASE.md](docs/DATABASE.md) |
| `NEXT_PUBLIC_BASE_PATH` | Awalan alamat bila dipasang di subfolder, misalnya `/respira` |
| `NEXT_PUBLIC_HIDE_NC` | Isi `1` untuk menyembunyikan media berlisensi nonkomersial |
| `RESPIRA_OUTPUT` | Isi `export` untuk situs statis (sudah diatur oleh `build:static`) |

Nilainya dibaca saat build, jadi bangun ulang setelah mengubahnya.

## Pengujian

```bash
npm run check         # lint, tipe, dan uji unit
npm run e2e:halaman   # setiap halaman pada tiga lebar layar
npm run e2e:kontrol   # menekan setiap tombol di laboratorium
npm run e2e:alur      # 14 alur pemakaian dari awal sampai akhir
npm run e2e:3d        # memilih, memutar, dan memotong model 3D
```

Uji `e2e` membutuhkan aplikasi yang sedang berjalan serta Playwright (`npm install --no-save playwright && npx playwright install chromium`). Atur alamat dengan `BASE=http://localhost:3000`. `TANPA_GL=1` mempercepat uji kontrol di mesin tanpa GPU.

## Lisensi media

**Sebagian foto toraks dan satu rekaman trakea hanya boleh dipakai untuk tujuan nonkomersial.** Untuk pemakaian komersial, aktifkan `NEXT_PUBLIC_HIDE_NC=1` lalu jalankan `node scripts/hapus-nc.mjs` pada hasil build. Model anatomi adalah turunan BodyParts3D dan harus disebarkan dengan lisensi CC BY-SA 2.1 Jepang. Daftar lengkap ada di [docs/ATRIBUSI.md](docs/ATRIBUSI.md) dan pada halaman `/sumber`.

## Keterbatasan yang diketahui

- **Foto trakea dan tuberkulosis** pada atlas berasal dari Wikimedia Commons tanpa data skala. Sumber foto trakea tidak mencantumkan spesies yang jelas (satu hanya menyebut mamalia). Nomor strukturnya dipasang saat pembangunan dan belum ditinjau ahli patologi.
- **Suara bronkial, bronkovesikular, dan gesekan pleura** adalah sintesis, diberi label, dan tidak dipakai dalam latihan. Ronki basah dan stridor utama berasal dari rekaman anak.
- **Rendering memakai WebGL 2.** Halaman pengaturan mendeteksi WebGPU, tetapi material jaringan memakai modifikasi shader yang belum didukung perender WebGPU Three.js.
- **Model anatomi disederhanakan.** Pleura, karina, konka, dan beberapa struktur kecil adalah rekonstruksi skematik dan ditandai pada panelnya.
- **Dosis obat** hanya ditampilkan bila label resmi atau pedoman sumbernya dapat diperiksa. Obat lain menampilkan keterangan bahwa dosis tidak dicantumkan.
- **Isi medis belum ditinjau oleh dosen atau klinisi.** Mintalah peninjauan sebelum dipakai sebagai bahan ajar resmi.
