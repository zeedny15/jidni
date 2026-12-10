# Publikasi PATHOPOLY ke internet

PATHOPOLY terdiri dari **frontend statis** (React) dan **server real-time** (Node.js + Socket.IO) yang
memvalidasi aturan dan menyinkronkan room. Paling sederhana: **satu layanan Node** yang menyajikan keduanya.

> **Mengapa tidak cukup Vercel saja?** Vercel menjalankan fungsi *serverless* yang tidak dapat menjaga koneksi
> WebSocket terbuka dalam waktu lama, padahal multiplayer membutuhkannya. Vercel tetap bisa dipakai untuk
> frontend (opsi C) asalkan servernya di-hosting di tempat lain.

## Ringkasan pilihan

| Opsi | Biaya | Multiplayer online | Pass-and-play | Catatan |
| --- | --- | --- | --- | --- |
| **A. Render (disarankan)** | Gratis | ✅ | ✅ | Satu klik via `render.yaml`. Paket gratis "tidur" setelah 15 menit tanpa pengunjung (bangun ±30–60 detik) |
| B. Railway / Fly.io / VPS (Docker) | Mulai ±US$5/bln | ✅ | ✅ | Pakai `Dockerfile`, tidak tidur |
| C. Vercel (frontend) + Render (server) | Gratis | ✅ | ✅ | Domain Vercel, server terpisah |
| **D. GitHub Pages (aktif)** | Gratis | ➕ dengan server opsi A | ✅ | Sudah live di https://zeedny15.github.io/jidni/pathopoly/ dan otomatis diperbarui |

---

## A. Render — langkah demi langkah (±10 menit)

Yang perlu kamu siapkan: akun GitHub (sudah ada) dan akun Render (gratis).

1. **Gabungkan kode ke branch utama** (opsional tetapi disarankan): buat Pull Request dari branch
   `claude/funny-johnson-wl9cv5` ke `main` di GitHub lalu *merge*. Bisa juga memilih branch tersebut langsung
   di langkah 4.
2. Buka **https://render.com** → **Get Started** → masuk dengan **GitHub**.
3. Izinkan Render mengakses repositori **zeedny15/jidni**.
4. Di dashboard: **New +** → **Blueprint** → pilih repositori `jidni` (dan branch-nya). Render membaca
   `render.yaml` di akar repositori dan menyiapkan layanan web **pathopoly** (Node 22, folder `pathopoly/`,
   build `npm ci --include=dev && npm run build`, start `npm start`, health check `/healthz`).
5. Render meminta nilai **REDIS_URL** (lihat bagian *Penyimpanan* di bawah). Boleh dikosongkan dulu untuk
   uji coba, lalu klik **Apply**.
6. Tunggu build selesai (±3–5 menit). URL publik muncul di halaman layanan, misalnya
   `https://pathopoly.onrender.com` (nama bisa berbeda bila sudah dipakai orang lain).
7. Uji: buka `https://<url>/healthz` → harus tampil `{"ok":true,...}`. Lalu buka situsnya di laptop,
   **Multiplayer → Buat room** di lobby, lalu gabung dari ponsel lewat **Room** dengan kode yang muncul.

Setiap `git push` ke branch yang terhubung akan memicu deploy ulang otomatis.

### Penyimpanan room (REDIS_URL) — sangat disarankan

Tanpa Redis, room disimpan di disk sementara layanan dan **hilang** saat layanan restart, deploy ulang, atau
tidur (paket gratis). Dengan Redis, room yang sedang berjalan tetap aman dan pemain bisa melanjutkan.

**Upstash (gratis):**
1. Daftar di **https://upstash.com** → **Create Database** (Redis) → pilih region terdekat (mis. Singapore).
2. Salin **Redis URL** yang diawali `rediss://default:...@...upstash.io:6379` (bagian *Connect* → *ioredis*).
3. Di Render: layanan **pathopoly** → **Environment** → isi `REDIS_URL` dengan URL tadi → **Save** (Render
   otomatis deploy ulang).

Alternatif: **Render Key Value** (Redis-kompatibel) — buat dari **New + → Key Value**, lalu salin *Internal
URL*-nya ke `REDIS_URL`.

`REDIS_URL` adalah **rahasia server**: hanya disimpan di dashboard hosting, tidak pernah dikirim ke browser
dan tidak boleh di-commit ke GitHub.

### Domain sendiri (opsional)
Render → layanan → **Settings → Custom Domains** → tambahkan mis. `pathopoly.namadomain.id`, lalu buat
record DNS `CNAME` sesuai petunjuk Render. HTTPS diaktifkan otomatis.

---

## B. Docker (Railway, Fly.io, VPS)

```bash
cd pathopoly
docker build -t pathopoly .
docker run -p 3001:3001 -e REDIS_URL="rediss://..." pathopoly
# atau tanpa Redis, simpan ke volume permanen:
docker run -p 3001:3001 -v pathopoly-data:/app/data pathopoly
```

- **Railway**: New Project → Deploy from GitHub → pilih repo → Settings → *Root Directory* `pathopoly`
  (Dockerfile terdeteksi otomatis) → tambahkan variabel `REDIS_URL` atau plugin Redis → Generate Domain.
- **Fly.io**: `cd pathopoly && fly launch` (pakai Dockerfile, port internal 3001) → `fly secrets set REDIS_URL=...`.

---

## C. Frontend di Vercel + server di Render

1. Deploy server dengan opsi A terlebih dahulu dan catat URL-nya, mis. `https://pathopoly.onrender.com`.
2. Vercel → **Add New → Project** → import repo `jidni` → **Root Directory** `pathopoly`. Pengaturan build
   dibaca dari `pathopoly/vercel.json` (`npm run build:web`, output `dist/client`).
3. Vercel → **Environment Variables**: `VITE_SERVER_URL = https://pathopoly.onrender.com`
   (nilai ini publik — hanya alamat server, bukan rahasia).
4. Render → **Environment**: `CORS_ORIGIN = https://<proyek>.vercel.app` agar server hanya menerima koneksi
   dari domain frontend tersebut.
5. Deploy. Bagikan URL Vercel ke pemain.

---

## D. GitHub Pages — sudah aktif

**URL publik: https://zeedny15.github.io/jidni/pathopoly/**

- Frontend di-hosting di branch `gh-pages`, folder `pathopoly/` (situs KardioBelajar di branch yang sama tidak
  disentuh).
- Workflow [`.github/workflows/pathopoly-pages.yml`](../../.github/workflows/pathopoly-pages.yml) berjalan
  otomatis setiap ada perubahan di folder `pathopoly/` pada branch `claude/funny-johnson-wl9cv5` atau `main`:
  install → typecheck & seluruh test → build → ganti folder `pathopoly/` di `gh-pages`. Bisa juga dijalankan
  manual dari tab **Actions** setelah workflow ada di branch default.
- GitHub Pages hanya menyajikan file statis, jadi **tanpa server** situs ini berjalan dalam mode satu perangkat
  (pass-and-play) dan menu online menampilkan keterangan bahwa server belum tersedia.

### Mengaktifkan mode online di GitHub Pages

GitHub tidak dapat menjalankan server Node/WebSocket permanen, jadi server multiplayer tetap perlu di-hosting
di tempat lain (opsi A, Render gratis). Setelah itu:

1. Deploy server dengan opsi A, catat URL-nya, mis. `https://pathopoly.onrender.com`.
2. Render → layanan → **Environment**: `CORS_ORIGIN = https://zeedny15.github.io`.
3. GitHub → repo `jidni` → **Settings → Secrets and variables → Actions → Variables → New repository
   variable**: `PATHOPOLY_SERVER_URL = https://pathopoly.onrender.com` (hanya URL, bukan rahasia).
4. Jalankan ulang workflow (tab **Actions** → *PATHOPOLY → GitHub Pages* → **Re-run**), atau push perubahan
   apa pun di `pathopoly/`. Situs GitHub Pages kini terhubung ke server dan tombol **Buat room / Gabung** aktif.

Build manual (tanpa Actions): `npm run build:preview` lalu salin isi `dist/preview/` ke folder `pathopoly/`
di branch `gh-pages`.

---

## Environment variables

| Variabel | Di mana | Rahasia? | Fungsi |
| --- | --- | --- | --- |
| `PORT` | server | tidak | Port HTTP (diisi otomatis oleh hosting) |
| `REDIS_URL` | server | **ya** | Penyimpanan room di Redis |
| `DATA_DIR` | server | tidak | Folder penyimpanan JSON bila tanpa Redis (`./data/rooms`), atau `memory` |
| `CORS_ORIGIN` | server | tidak | Origin frontend yang diizinkan (opsi C dan D, mis. `https://zeedny15.github.io`) |
| `VITE_SERVER_URL` | build frontend | tidak (publik) | Alamat server (opsi C; pada opsi D diisi dari variabel repo `PATHOPOLY_SERVER_URL`) |

Frontend **tidak memerlukan API key apa pun**. Semua yang berawalan `VITE_` ikut tertanam di JavaScript
yang diunduh browser, jadi jangan pernah mengisi rahasia di variabel `VITE_*`.

## Daftar periksa setelah deploy

- [ ] `https://<url>/healthz` menampilkan `{"ok":true}`.
- [ ] Beranda terbuka di ponsel Android & iPhone tanpa login.
- [ ] Pass-and-play: mulai permainan 2 pemain, lempar dadu, jawab kasus, beli penyakit.
- [ ] Online: buat room di laptop, gabung dari ponsel (data seluler, bukan Wi-Fi yang sama), mulai, mainkan
      beberapa giliran — kedua layar harus selalu sama.
- [ ] Muat ulang halaman ponsel di tengah permainan → otomatis kembali ke room.
- [ ] (Dengan Redis) deploy ulang layanan → room yang berjalan masih bisa dilanjutkan.
