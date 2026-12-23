#!/usr/bin/env bash
# Dari model mentah (scripts/unduh_model.sh) sampai berkas di public/. Hanya perlu bila model ingin dibuat ulang.
# Butuh: Python dengan modul bpy, numpy, scipy, trimesh, Pillow (PY=...), serta KTX-Software 4.4 (KTX=...).
set -euo pipefail
cd "$(dirname "$0")/.."
T="${1:-aset-mentah}"; PY="${PY:-python3}"; KTX="${KTX:-ktx}"
mkdir -p "$T/rakit" "$T/tekstur" public/model public/tekstur

"$PY" -I scripts/ambil_zanatomy.py "$T/Z-Anatomy/Startup.blend" "$T/zanatomy.glb"
"$PY" -I scripts/ambil_vhm.py "$T/nih/vhm_pieces.fbx" "$T/vhm.pkl"
"$PY" -I scripts/satukan_ruang.py "$T"            # Z-Anatomy dan BodyParts3D ke ruang HRA
"$PY" -I scripts/olah_model.py "$T" "$T/rakit"
node scripts/kompres.mjs "$T/rakit" public/model  # 3 tingkat detail + Meshopt
cp "$T/rakit/jalur.json" public/model/

"$PY" -I scripts/buat_tekstur.py "$T/tekstur"
unzip -q -o "$T/nih/vhm_maps.zip" -d "$T/vhm_peta"
"$PY" -I - "$T" <<'PY'
import sys, glob
from PIL import Image
Image.MAX_IMAGE_PIXELS = None; T = sys.argv[1]
im = Image.open(glob.glob(T + '/vhm_peta/**/*-NM_u0_v0.tif', recursive=True)[0]).convert('RGB')
for n in (4096, 2048, 1024): (im if im.width == n else im.resize((n, n), Image.LANCZOS)).save(f'{T}/tekstur/n_paru_{n // 1024}k.png', compress_level=1)
PY
e() { "$KTX" create --format R8G8B8_UNORM --assign-tf linear --generate-mipmap --encode basis-lz --clevel 2 --qlevel "$1" "$T/tekstur/$2.png" "public/tekstur/$2.ktx2"; }
for n in 1k 2k 4k; do e 230 "n_paru_$n"; done
for n in paru mukosa otot tulang; do e 180 "d_$n"; done
