# MEDVERSE

Dunia terbuka 3D untuk belajar kedokteran, dimainkan langsung di browser. Latar bawaannya golden hour di kampus Fakultas Kedokteran dan rumah sakit pendidikan.

**Main sekarang:** https://zeedny15.github.io/jidni/medverse/

> YOUR WORLD. YOUR PATIENTS. YOUR JOURNEY TO BECOME A DOCTOR.

## Isi

- Kampus yang bisa dijelajahi: plaza, gedung fakultas, perpustakaan, kantin, taman, parkiran, jalan dengan kendaraan, dan rumah sakit tiga lantai dengan lift, tangga, dan pintu otomatis.
- Enam laboratorium dengan model 3D interaktif: Cardiovascular, Hematology, ENT, Ophthalmology, Dermatology, Musculoskeletal. Materi dibatasi pada keenam blok ini.
- 20 simulator, antara lain EKG, hemodinamika, apusan darah, golongan darah, koagulasi, otoskopi, audiometri, garpu tala, slit lamp, funduskopi, lapang pandang, lesi kulit, foto fraktur, dan gerak sendi.
- 12 kasus klinis bercabang, 6 stasiun OSCE, dan 6 kasus SOCA.
- 8 chapter cerita, misi sampingan, target harian, 12 kartu pengetahuan, pencapaian, XP, dan 5 outfit.
- Waktu hari dinamis: sore, golden hour, matahari terbenam, blue hour, malam.
- Empat tingkat grafis (Low, Medium, High, Ultra) dan tiga pilihan resolusi (Otomatis, Ultra HD, Hemat). Mode Otomatis mengukur kecepatan perangkat saat memuat, lalu memilih resolusi setajam mungkin. Ultra HD memakai semua piksel layar.

MEDVERSE adalah alat belajar, bukan panduan tindakan medis untuk pasien sungguhan.

## Kontrol

| Desktop | Fungsi |
|---|---|
| WASD, mouse | Berjalan, mengarahkan kamera |
| Shift, Space | Lari, lompat |
| E | Interaksi |
| Tab, M, P, Esc | Tas, peta, mode foto, jeda |

Di HP dan tablet tersedia joystick, geser untuk kamera, cubit untuk zoom, serta tombol lari, lompat, dan interaksi. Saat HP mendatar, joystick dan tombol menempel di ujung layar, sisi yang memuat kamera dibiarkan kosong, dan hanya teks yang berjarak 3 cm dari tepi. Jarak teks bisa diubah di Settings.

Untuk layar penuh di iPhone, buka link game di Safari, lalu Bagikan, Tambah ke Layar Utama. Ikon yang dibuat dari versi pertama menyisakan pita hitam di atas layar, jadi hapus dulu dan tambahkan ulang. Progres yang tersimpan di ikon lama ikut terhapus.

Untuk layar penuh di iPhone: buka tautan di Safari, ketuk Bagikan, lalu Tambah ke Layar Utama. Ikon yang ditambahkan sebelum 23 Desember 2026 perlu dihapus dan ditambahkan ulang.

## Pasien AI (opsional)

Tanpa pengaturan apa pun, pasien menjawab dari naskah kasus. Percakapan bebas bisa diaktifkan di Settings dengan API key Anthropic milik sendiri. Key disimpan hanya di browser itu dan dikirim langsung ke Anthropic, dan pemakaiannya ditagih ke akun pemilik key.

## Pengembangan

```
npm install --legacy-peer-deps
npm run dev
npm run build
npm run test            # memainkan simulator, kasus, ujian, lab, halaman, dialog, dan cerita secara otomatis
```

| Folder | Isi |
|---|---|
| `src/engine` | Mesin: karakter, animasi, kamera, pencahayaan, fisika, NPC, audio, dunia |
| `src/lab` | Enam model laboratorium |
| `src/sims`, `src/sim` | Simulator dan perhitungannya |
| `src/data` | Kurikulum, kasus, ujian, misi, dialog |
| `src/game`, `src/ui` | Aturan main, simpanan, antarmuka |

## Lisensi aset

- Anatomi rangka, otot, dan jantung: BodyParts3D, Copyright 2008 Life Science Integrated Database Center licensed by CC Display-Inherit 2.1 Japan (CC BY-SA 2.1 JP). File di `public/assets/anat` adalah turunan yang disederhanakan dan memakai lisensi yang sama.
- Geometri dasar tokoh dan pakaian: MakeHuman dan MakeHuman community (CC0).
- Klip gerak dasar: model Xbot dari contoh three.js (Mixamo), diolah ulang.
- Pohon: ez-tree (MIT). Tekstur lingkungan: pmndrs assets (CC0).
- Huruf: Outfit dan Figtree (SIL Open Font License).
- Pustaka: three.js, postprocessing, n8ao, React, Motion, Zustand, Tailwind CSS.
- Musik, suara, dan gambar klinis dibuat secara prosedural. Tidak ada foto pasien.

Wajah tokoh utama adalah kemiripan pemilik proyek dan tidak boleh dipakai ulang tanpa izinnya.
