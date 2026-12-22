# Arsitektur

## Alur data

Isi medis berada di `src/data` sebagai data bertipe, terpisah dari antarmuka. `activities.ts` menurunkan daftar 105 kegiatan dari data tersebut. Progres selalu berasal dari kegiatan yang benar-benar selesai, misalnya semua label preparat dibuka atau target ventilator tercapai. Tidak ada skor penguasaan.

Status aplikasi memakai Zustand dan disimpan di `localStorage` dengan kunci `respira-v1`. Pilihan di laboratorium disimpan di URL sehingga setiap tautan membuka keadaan yang sama, misalnya `/anatomi?s=karina` atau `/pertukaran-gas?k=vq&v=pintas`.

## Mesin simulasi

| Mesin | Dasar | Penyederhanaan |
| --- | --- | --- |
| `respiratory.ts` | Persamaan gerak paru, persamaan gas alveolar, *equal pressure point* untuk ekspirasi paksa | Satu kompartemen, compliance linier di sekitar volume tidal, produksi CO₂ tetap |
| `gas.ts` | Kurva disosiasi dengan koreksi Kelman, kandungan O₂ dan CO₂, persamaan pintas | Keadaan tunak, pengaruh 2,3-BPG didekati secara log-linier |
| `ventilator.ts` | Tekanan jalan napas + tekanan otot = V/C + R × aliran + PEEP | Satu kompartemen, tanpa kebocoran, pelembap, atau dinamika katup |

Setiap laboratorium menampilkan penyederhanaan ini kepada pengguna. Mesin diuji terhadap nilai rujukan dan hubungan yang harus selalu benar, seperti konservasi volume dan arah perubahan.

## 3D

- React Three Fiber di atas `WebGLRenderer`. Satu satuan adegan sama dengan 100 mm.
- Model anatomi dimuat per kelompok saat diperlukan, dalam versi penuh atau ringan.
- Pernapasan menggerakkan verteks lewat shader sehingga model tetap satu berkas.
- Adegan mikro dan molekuler dibangun secara prosedural.
- Tiga tingkat kualitas mengatur resolusi, bayangan, dan efek akhir. Bila WebGL tidak tersedia, kanvas diganti keterangan dan bagian lain tetap berfungsi.

## Menambah isi

- **Penyakit**: tambahkan entri di `src/data/diseases.ts`. Rute, pencarian, dan progres mengikuti otomatis.
- **Obat**: tambahkan di `src/data/drugs.ts` dan pilih mekanisme dari `mechanisms.ts`. Dosis wajib memiliki rujukan.
- **Rujukan**: tambahkan di `src/data/refs.ts`, lalu pakai `id`-nya.

`npm run test` memeriksa bahwa semua tautan, rujukan, berkas, dan kegiatan saling cocok.
