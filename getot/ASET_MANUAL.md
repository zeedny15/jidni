# Aset 3D yang belum bisa diunduh otomatis

Saat aplikasi dibuat (18 Des 2026), lingkungan build hanya boleh mengakses GitHub dan registry paket.
Host berikut **ditolak oleh proxy jaringan** (HTTP 403), dan sebagian juga butuh login akun:

| Sumber | URL | Alasan gagal | Yang dicari |
|---|---|---|---|
| Sketchfab | https://sketchfab.com | host diblokir + perlu login untuk unduh | model anatomi otot rigged (CC0/CC-BY) |
| Mixamo | https://www.mixamo.com | host diblokir + perlu akun Adobe | karakter rigged + animasi squat, lunge, row, press, curl, plank |
| Quaternius | https://quaternius.com | host diblokir | karakter rigged CC0 ("Universal Animation Library") |
| Poly Pizza | https://poly.pizza | host diblokir | dumbbell / karakter low-poly CC0 |

Karena itu aplikasi memakai **manekin anatomi prosedural** buatan sendiri (`src/three/Mannequin.ts`)
dengan animasi prosedural per gerakan (`src/three/poses.ts`). Semua gerakan ditandai
"animasi pengganti" di aplikasi. Tidak ada aset yang dipalsukan.

## Cara mengganti dengan aset asli (opsional)
1. Unduh karakter Mixamo (format **glTF/GLB**, "with skin") + animasi per gerakan, atau model CC0/CC-BY dari Sketchfab.
2. Kompres: `npx @gltf-transform/cli optimize in.glb out.glb --compress meshopt --texture-compress webp`
3. Simpan di `public/assets/3d/<id-gerakan>.glb` (mis. `goblet-squat.glb`) dan catat di `CREDITS.md`
   (judul, pembuat, URL, lisensi). Jangan pakai aset berlisensi NC/ND.
4. Di `src/three/Viewer.tsx`, muat GLB dengan `useGLTF` + `useAnimations` dari drei untuk id yang punya
   berkas, dan tetap pakai manekin prosedural untuk sisanya. Sorotan otot butuh model yang punya mesh/material
   otot terpisah; bila tidak ada, pertahankan manekin prosedural untuk sorotan.

## Avatar pengguna (Lobby & semua gerakan)

Avatar dibuat secara prosedural tanpa layanan berbayar/login: manekin yang sama diberi
proporsi ramping, kulit sawo matang, celana hitam, rambut ikal, dan wajah dari frame video
pengguna (`public/assets/avatar/face.webp`, dipasang atas izin pengguna). Ini perkiraan, bukan scan 3D.
Untuk mengganti dengan model hasil scan (mis. KIRI Engine/Polycam + Mixamo), simpan GLB berkerangka
Mixamo dan ganti pemuatnya di `src/three/Viewer.tsx`. Mode manekin abu-abu lama: `new Mannequin({ avatar: false })`.
