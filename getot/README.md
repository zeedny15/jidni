# Jidni Getot — Capaian Harian 21 Hari Lean Muscular

PWA pelacak harian (checklist makan, latihan, whey, air, tidur), mode latihan dengan timer istirahat,
manekin 3D dengan sorotan otot, grafik progres, evaluasi fisik + foto, dan reminder kalender.
Desain: *liquid glass* hitam–merah–putih, mobile first (iPhone).

## Intensitas
Default **Mode Intens** (bisa diganti ke *Standar (PDF)* di Pengaturan): set penuh sejak minggu 1,
+1 set pada 2–3 gerakan compound di minggu 2–3, RIR lebih rendah, istirahat isolasi −15 detik (min. 45),
dan Rabu/Sabtu jadi **Core Day** (sirkuit perut ±15 menit). Bila skor pemulihan ≤2, aplikasi menyarankan RIR +1.
Tampilan mendukung potret dan landscape (navigasi pindah ke rel kiri, isi 2 kolom).

## Menjalankan
```bash
cd getot
npm install
npm run dev        # http://localhost:5173
npm test           # uji unit (protein/kalori, progresi, ekspor/impor, .ics)
npm run build      # hasil di dist/
```

## Deploy (HTTPS wajib untuk PWA & notifikasi)
**Vercel (paling mudah):** vercel.com → Add New Project → impor repo `jidni` → *Root Directory* = `getot`
→ Deploy. `vercel.json` sudah mengatur build dan cache service worker.

**GitHub Pages:** aplikasi memakai path relatif + HashRouter, jadi bisa ditaruh di subfolder.
Jalankan `npm run build`, lalu salin isi `dist/` ke folder `getot/` di branch `gh-pages`
→ terbuka di `https://<user>.github.io/jidni/getot/`.

## Pasang di iPhone (Home Screen)
1. Buka URL di **Safari** → tombol **Bagikan** → **Tambah ke Layar Utama**.
2. Buka **Jidni Getot** dari ikon (bukan dari Safari) — data & notifikasi terikat ke mode ini.

## Reminder
Buka **Pengaturan → Atur Reminder → MULAI PROGRAM**:
1. **Kalender .ics** (paling andal): berkas `jidni-getot-21-hari.ics` berisi ±264 event dengan alarm
   (bangun, makan, pra-latihan 30 menit sebelum, latihan 15 menit sebelum, whey, air, peregangan, tidur 45 menit sebelum).
   Buat kalender baru "Jidni Getot" di app Kalender, buka berkas → *Tambah Semua* ke kalender itu.
   Untuk menghapus semua: hapus kalender "Jidni Getot".
2. **Notifikasi PWA**: izin diminta setelah tombol MULAI PROGRAM. Tanpa server push, notifikasi hanya
   muncul selama aplikasi masih hidup di memori (lihat Keterbatasan).
3. **Timer dalam aplikasi**: aktif saat menekan MULAI LATIHAN (hitung mundur, bip, layar tetap menyala).

## Tanya Gizi (suara)

Menu **Tanya Gizi** (ikon mikrofon di menu bawah): lapor makanan atau tanya boleh/tidak, dengan suara atau ketikan.

- Contoh: "pagi aku udah makan nasi, ayam 15 suap, dan 2 telur" (dicatat, sarapan tercentang),
  "siang boleh makan mie instan plus telur?" (dinilai, tidak dicatat), "sisa protein berapa", "saran makan", "hapus yang terakhir".
- Makanan di luar daftar: "catat 250 kkal 12 gram protein" (angka dari label).
- Semua berjalan di HP, tanpa server dan tanpa AI berbayar: kalimat dipahami dengan aturan sederhana
  (`src/lib/assistant.ts`) dan daftar makanan Indonesia (`src/data/foods.ts`, angka perkiraan TKPI + menu program).
- Suara memakai pengenal suara dan pembaca teks bawaan browser. Di iPhone pengenal suara butuh internet dan izin
  Mikrofon + Pengenalan Ucapan. Bila tidak tersedia, ketik saja atau pakai ikon mikrofon di keyboard iPhone.
- Laporan makanan menggantikan menu untuk waktu makan itu saat menghitung total kalori/protein (tidak dihitung dua kali).


### Asisten AI (opsional, Gemini)
Tanpa internet, Tanya Gizi menjawab dari pengetahuan offline (`src/lib/knowledge.ts`): catat makanan, risiko kelebihan/kekurangan protein & kalori, "mending A atau B", tidur, pegal, suplemen, kardio, dll.
Untuk pertanyaan apa pun, sambungkan Google Gemini di **Pengaturan → Asisten AI**: buat API key gratis di aistudio.google.com/apikey lalu tempel.
Key hanya disimpan di `localStorage` HP itu, tidak ikut ekspor JSON, dan tidak ada di repo. Catat makanan tetap diproses di HP; hanya pertanyaan umum yang dikirim ke Google beserta ringkasan makan hari itu.

## Data & cadangan
Semua data (checklist, set, catatan, foto) tersimpan otomatis di IndexedDB perangkat dan aplikasi meminta
penyimpanan persisten. **Ekspor JSON tiap akhir minggu** (Pengaturan → Cadangan data) karena Safari bisa
menghapus data situs yang lama tidak dibuka. Impor memvalidasi berkas sebelum menimpa.

## Keterbatasan jujur
- **Web Push saat aplikasi tertutup belum dibuat.** Butuh server (mis. Vercel Function + penyimpanan langganan
  + cron + kunci VAPID sebagai env var). Andalkan kalender .ics untuk alarm.
- **Getar** tidak didukung Safari iOS; di iPhone timer memakai bunyi bip + notifikasi.
- **3D** memakai manekin prosedural (bukan motion-capture) karena host aset diblokir saat build; lihat `ASET_MANUAL.md`.
- Teknik & kesalahan umum per gerakan ditulis dari panduan umum; PDF program asli tidak tersedia saat build,
  jadi angka mengikuti brief. Cocokkan ulang dengan PDF.

## Struktur
```
src/data/program.ts   jadwal, sesi, set/rep/istirahat/beban, aturan minggu, target nutrisi
src/data/menu.ts      menu harian (total dihitung di kode)
src/data/whey.ts      data label whey + takaran
src/lib/              db (Dexie), checklist & nutrisi, progresi, backup, .ics, scheduler, device
src/pages/            Hari Ini, Latihan, Program, Gerakan 3D, Progres, Pengaturan, Reminder
src/three/            manekin prosedural, pose, viewer
tests/                uji unit (vitest)
```
