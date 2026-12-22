# Basis data dan sinkronisasi (opsional)

Respi Jidni menyimpan progres di peramban. Supabase hanya diperlukan bila pengguna ingin membawa progres ke perangkat lain.

## Langkah

1. Buat proyek di [supabase.com](https://supabase.com).
2. Jalankan skema dengan salah satu cara:
   - Buka **SQL Editor**, tempel isi `supabase/migrations/0001_respira_state.sql`, lalu jalankan.
   - Atau dengan Supabase CLI: `supabase link --project-ref <ref>` lalu `supabase db push`.
3. Di pengaturan **Authentication**, aktifkan masuk lewat email. Respi Jidni mengirim tautan masuk, tanpa kata sandi.
4. Pada pengaturan URL autentikasi, isi *Site URL* dengan alamat aplikasi dan tambahkan `<alamat>/pengaturan` ke daftar alamat pengalihan.
5. Isi `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY`, lalu bangun ulang. Bagian **Sinkronisasi** akan muncul di halaman Pengaturan.

Pakai hanya kunci *anon* atau *publishable*. Jangan pernah memasang kunci `service_role` di aplikasi ini karena semua variabel `NEXT_PUBLIC_` terlihat oleh pengguna.

## Skema

Satu tabel, `public.respira_state`, dengan satu baris per pengguna.

| Kolom | Isi |
| --- | --- |
| `user_id` | Kunci utama, merujuk `auth.users`, ikut terhapus bersama akun |
| `data` | Catatan belajar dalam JSON, maksimal 1 MB |
| `updated_at` | Diisi otomatis oleh pemicu |

Row Level Security aktif: setiap pengguna hanya dapat membaca, membuat, mengubah, dan menghapus barisnya sendiri. Aturan ini diuji pada PostgreSQL sungguhan (PGlite) di `tests/sync.test.ts`.

## Cara penggabungan

Saat pengguna masuk, catatan lokal dan catatan server digabung tanpa membuang kegiatan. Akibatnya, menghapus riwayat di satu perangkat tidak menghapusnya di perangkat lain.

Alur ini sudah diuji untuk penggabungan data dan aturan akses, tetapi belum dijalankan terhadap proyek Supabase yang aktif.
