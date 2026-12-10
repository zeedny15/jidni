# Arsitektur PATHOPOLY

```
┌──────────────────────── Browser (React 19 + Vite + Tailwind v4) ────────────────────────┐
│  pages/ (Beranda, Cara Bermain, Kartu, Tentang, Main, Lobby, Game)                      │
│  components/ (Board, Cards, Dice, game/*: HUD, panel, modal, efek, tutorial, hasil)     │
│  lib/controller ── GameController { state, dispatch(actor, action) }                    │
│        │ mode lokal                               │ mode online                          │
│        ▼                                          ▼                                      │
│  engine (di browser) + localStorage         lib/net (Socket.IO client, token sesi)      │
└────────────────────────────────────────────────────┬────────────────────────────────────┘
                                                     │ WebSocket: game:action / room:state
┌────────────────────────────── Server (Node 20+ · Express 5 · Socket.IO 4) ──────────────┐
│  server/index.ts   koneksi, rate limit, broadcast state per pemain, static files        │
│  server/rooms.ts   RoomManager: room, kode, token, sanitasi input, giliran, rematch     │
│        │                                                                                │
│        ▼  applyAction(state, actorId, action, { now, rng })  ← engine yang SAMA          │
│  server/store.ts   RedisStore | FileStore (JSON atomik) | MemoryStore                    │
└─────────────────────────────────────────────────────────────────────────────────────────┘
```

## 1. Game engine (`src/engine/`) — murni, tanpa UI

| File | Isi |
| --- | --- |
| `data.ts` | Data proposal: 8 kelompok organ, 22 penyakit (Tabel 2.1), 22 kasus klinis (Tabel 2.2), 10 kartu kesempatan, konstanta aturan `RULES` |
| `board.ts` | 40 petak dan urutannya, helper indeks lab/fasilitas/kelompok |
| `types.ts` | `GameState`, `Action`, `Pending`, `GameEvent`, dll. |
| `engine.ts` | `createGame`, `applyAction` (reducer), perhitungan sewa/kekayaan/ranking, `viewFor` |
| `pieces.ts` | Pion, avatar, warna pemain |

Sifat penting:
- **Reducer murni**: `applyAction` menyalin state (`structuredClone`), memvalidasi aksi, lalu mengembalikan
  state baru atau pesan galat berbahasa Indonesia. Waktu (`now`) dan acak (`rng`) disuntikkan sehingga
  test dapat mengontrol dadu.
- **Interaksi tertunda** (`pending`): `question` (kartu kasus + penilaian penguji), `buyOffer`, `rentOffer`,
  `debt`. Hanya pemain yang berhak (`expectedActor`) dapat menjawabnya.
- **Utang & kelanjutan**: setiap pembayaran melalui `charge`. Bila koin kurang, pemain masuk fase pelunasan
  (gadai/jual bangunan/bangkrut) lalu permainan melanjutkan dari titik yang tepat (`Continuation`).
- **Event** (`events` bernomor urut) memberi tahu UI apa yang terjadi (dadu, gerak, uang, beli, sewa,
  jawaban, kartu, penguasaan kelompok, sertifikat, isolasi, bangkrut) untuk animasi.
- **Log & transaksi** dicatat untuk panel Riwayat dan Transaksi.
- `viewFor` menyembunyikan urutan tumpukan kartu dan kunci pilihan ganda sebelum dinilai.

## 2. Server (`server/`)

- **Otoritatif**: klien hanya mengirim *niat* (`{ type: 'ROLL' }`, `{ type: 'BUY' }`, ...). Server menentukan
  pemain dari token koneksi (bukan dari data klien), menjalankan engine, lalu menyiarkan state.
- **Room**: kode 5 karakter tanpa huruf ambigu, 2–6 pemain, host mengatur mode & memulai, kick, rematch.
- **Identitas**: tiap pemain menerima `playerId` + `token` acak 192-bit; reconnect/reload memakai token
  (dibandingkan dengan `timingSafeEqual`). Sesi disimpan di `localStorage` pemain.
- **Validasi input**: `sanitizeAction` hanya menerima tipe aksi yang dikenal dengan field yang benar;
  nama pemain dibersihkan (maks. 18 karakter, tanpa `<>`/karakter kontrol); avatar & pion dari daftar putih.
- **Pembatasan**: maks. 30 permintaan / 5 detik per koneksi, payload maks. 64 KB, room menganggur dihapus
  setelah 24 jam.
- **Persistensi**: state ditulis (debounced) ke Redis / file JSON setiap perubahan dan dimuat ulang saat
  server start, sehingga restart tidak menghapus permainan.
- **Hak khusus host**: jeda/lanjut dan mengakhiri permainan (siapa pun boleh mengakhiri bila waktu mode
  singkat sudah habis).

Protokol (`src/shared/protocol.ts`): `room:create`, `room:join`, `room:resume`, `room:update`,
`room:profile`, `room:start`, `room:leave`, `room:kick`, `room:rematch`, `game:action` (klien → server, dengan
ack) dan `room:state`, `room:closed` (server → klien).

## 3. Frontend (`src/client/`)

- **Satu antarmuka untuk dua mode**: `GameController` menyatukan mode lokal (engine dijalankan di browser,
  disimpan ke `localStorage` tiap aksi) dan online (aksi dikirim ke server). Komponen permainan tidak perlu
  tahu mode mana yang dipakai.
- **`useEventPlayer`** memutar event engine secara berurutan: dadu → langkah pion per petak → efek uang →
  kartu/overlay → perayaan, lalu menyelaraskan posisi pion.
- **Papan** memakai CSS grid 11×11 dan *container queries* sehingga skala teks & ikon mengikuti ukuran papan
  (ponsel ↔ desktop). Petak penyakit menampilkan ilustrasi organ/penyakit dari Servier Medical Art
  (CC BY 4.0, `src/client/assets/penyakit/`, kredit di halaman Tentang).
- **Suara** disintesis dengan Web Audio API (tanpa file audio), musik latar opsional, semua dapat diatur.
- **Routing** berbasis hash (`#/main`, `#/room/KODE`) sehingga dapat di-hosting di mana saja tanpa aturan
  rewrite.

## 4. Pengujian (`tests/`)

`data.test.ts` (data vs proposal), `engine.test.ts` (aturan satu per satu), `simulation.test.ts` (permainan
acak oleh bot dengan pemeriksaan invarian), `server.test.ts` (Socket.IO sungguhan, termasuk upaya curang).
Lihat README untuk rinciannya.
