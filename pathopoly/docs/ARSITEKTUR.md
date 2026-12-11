# Arsitektur PATHOPOLY

```
┌──────────────────────── Browser (React 19 + Vite + Tailwind v4) ────────────────────────┐
│  shell/ (Stage landscape, Boot, Intro VS) · three/ (lobby & papan 3D, hero)             │
│  pages/ (Lobby + panel, MatchSetup, RoomLobby, GamePage) · game/ (papan, dadu, dok)     │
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
  nama pemain dibersihkan (maks. 22 karakter, tanpa `<>`/karakter kontrol); avatar & pion dari daftar putih.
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

| Folder | Isi |
| --- | --- |
| `shell/Stage.tsx` | Panggung landscape: UI dirancang pada resolusi logis 900–1600 × 500–860 lalu diskalakan ke layar (laptop/tablet/ponsel mendatar). Ponsel tegak → layar "Putar perangkat" + tombol layar penuh |
| `shell/Boot.tsx` | Layar pemuatan: font, 22 ilustrasi penyakit, deteksi WebGL, render potret hero; "Ketuk untuk mulai" sekaligus membuka kunci audio |
| `shell/Intro.tsx` | Layar "VS" saat lobby beralih ke permainan (lokal & online) |
| `three/` | `hero.ts` karakter chibi prosedural (tanpa aset eksternal; versi ringan untuk pion), `lobbyScene.ts` bangsal futuristik + bloom + partikel, `boardScene.ts` papan 3D isometrik (petak, pion, dadu fisik, kamera sinematik, efek), `organs.ts` 22 model organ/penyakit + model petak lain, `portraits.ts` potret hero sebagai gambar, `util.ts` penggabung geometri (*bake*) & tekstur kanvas. Dimuat dinamis (chunk terpisah) |
| `pages/Lobby.tsx`, `pages/lobby/Panels.tsx` | Lobby gaya MOBA dan panelnya (Profil, Koleksi, Inventaris, Statistik, Peringkat, Setelan, Multiplayer, Room, Panduan, Tentang) |
| `pages/MatchSetup.tsx`, `pages/RoomLobby.tsx` | Persiapan pertandingan satu perangkat & ruang tunggu room online |
| `pages/GamePage.tsx`, `game/*` | Layar permainan: `PlayerRail` (kiri), `Board3D` (kanvas penuh di belakang; cadangan: papan 2D + `BoardCenter` + `Dice3D`), `ActionDock` (kanan), `ResultsScreen` |
| `lib/profile.ts` | Profil lokal (XP, level, MedCoin, lencana, aura, statistik, papan peringkat perangkat) — kosmetik, terpisah dari engine |
| `lib/heroes.ts` | 6 karakter tim (nama, gelar, kostum); id karakter = id pion engine, sehingga protokol server tidak berubah |
| `lib/press.ts` | Umpan balik tekan global untuk tombol `.press` (juga di iOS, tempat `:active` tidak andal) |

Grafis 3D dapat diturunkan (Setelan → Grafis: Tinggi / Hemat / 2D; di dalam permainan: Papan 3D, Kamera
mengikuti pion, Grafis tinggi). Tanpa WebGL, lobby otomatis memakai gambar 2D dan potret SVG, dan papan
memakai versi 2D. Adegan 3D mengukur waktu bingkai dan menurunkan bloom/bayangan/resolusi bila perangkat lambat;
render lobby berhenti saat panel menu terbuka, dan papan mengurangi laju gambar saat dialog/laci terbuka.

- **Satu antarmuka untuk dua mode**: `GameController` menyatukan mode lokal (engine dijalankan di browser,
  disimpan ke `localStorage` tiap aksi) dan online (aksi dikirim ke server). Komponen permainan tidak perlu
  tahu mode mana yang dipakai.
- **`useEventPlayer`** memutar event engine secara berurutan: dadu 3D (±1 detik) → langkah pion per petak →
  efek mendarat sesuai jenis petak → efek uang → kartu/overlay → perayaan, lalu menyelaraskan posisi pion.
- **Papan 3D** (`three/boardScene.ts`) hanya visual: React mengirim potret keadaan (`BoardSnapshot`: posisi
  pion dari `useEventPlayer`, kepemilikan, modul, sertifikat, gadai) dan pemicu efek (dadu, mendarat, beli,
  jawaban benar, perayaan). Aturan tetap sepenuhnya di engine. Muka 36 petak digambar ke satu atlas tekstur;
  model organ dibangun prosedural lalu digabung per material agar jumlah *draw call* kecil.
- **Papan 2D** (cadangan) memakai CSS grid 11×11 dan *container queries*. Petak penyakit menampilkan ilustrasi
  organ/penyakit dari Servier Medical Art (CC BY 4.0, `src/client/assets/penyakit/`, kredit di halaman Tentang).
- **Suara**: efek suara disintesis dengan Web Audio API. Musik latar ada dua pilihan: aransemen piano Mars Bela Negara (`src/client/assets/audio/`, didekode ke `AudioBuffer` lalu tiap putaran dijadwalkan presisi-sampel lewat Web Audio agar sambungan loop tanpa jeda; elemen `<audio>` hanya cadangan jika dekode gagal) atau tema orisinal yang disintesis. Skrip aransemen ada di `tools/music/`.
- **Routing** berbasis hash (`#/`, `#/koleksi`, `#/main/lokal`, `#/lokal`, `#/room/KODE`, `#/room?kode=KODE`)
  sehingga dapat di-hosting di mana saja tanpa aturan rewrite.

## 4. Pengujian (`tests/`)

`data.test.ts` (data vs proposal), `engine.test.ts` (aturan satu per satu), `simulation.test.ts` (permainan
acak oleh bot dengan pemeriksaan invarian), `server.test.ts` (Socket.IO sungguhan, termasuk upaya curang).
Lihat README untuk rinciannya.
