#!/usr/bin/env bash
# Unduh model mentah dari sumber resminya ke aset-mentah/ (tidak ikut ke repo).
# Lisensi dan pembuat tiap berkas: lihat ASSETS.md.
set -euo pipefail
cd "$(dirname "$0")/.."
T="${1:-aset-mentah}"
mkdir -p "$T/hra" "$T/nih" "$T/bp3d"

# HRA: hanya organ pria yang dipakai, pada commit yang sudah diperiksa
hra() {
  local base="https://raw.githubusercontent.com/hubmapconsortium/ccf-releases/b036a91aaf7234f462b1249d4a5f4fb0e982f412"
  local o
  for o in larynx lung main-bronchus palatine-tonsil-l palatine-tonsil-r trachea blood-vasculature; do
    curl -fsSL --retry 3 -o "$T/hra/$o.glb" "$base/v1.4/models/3d-vh-m-$o.glb"
  done
  curl -fsSL --retry 3 -o "$T/hra/heart.glb" "$base/v1.3/models/VH_M_Heart.glb"
  curl -fsSL --retry 3 -o "$T/hra/skin.glb" "$base/v1.3/models/VH_M_Skin.glb"
  # tubuh utuh: diambil pita suara, tulang rawan aritenoid, dan otot laringnya
  curl -fsSL --retry 3 -o "$T/united.zip" "$base/v1.4/models/3d-vh-m-united.glb.zip"
  unzip -p "$T/united.zip" '3d-vh-m-united.glb' > "$T/hra_united.glb"
}

# BodyParts3D: medula oblongata, pons, serebelum
bp3d() {
  local base="https://raw.githubusercontent.com/Kevin-Mattheus-Moerman/BodyParts3D/2c83c698788cff57f6317bddcf712e7acfbea7d8/assets/BodyParts3D_data/stl"
  local k
  for k in FMA62004 FMA67943 FMA67944; do curl -fsSL --retry 3 -o "$T/bp3d/$k.stl" "$base/$k.stl"; done
}

# NIH 3D: paru TB (segmentasi manual saja, bukan yang AI) dan sistem respirasi Visible Human
nih() {
  local base="https://3d.nih.gov/api/submissions"
  curl -fsSL --retry 3 -o "$T/nih/tb_1.glb" "$base/42142/files/input/1963955"
  curl -fsSL --retry 3 -o "$T/nih/tb_2.glb" "$base/42142/files/input/1963953"
  curl -fsSL --retry 3 -o "$T/nih/tb_3.glb" "$base/42142/files/input/1963956"
  curl -fsSL --retry 3 -o "$T/nih/vhm_pieces.fbx" "$base/33561/files/input/1032356"
  curl -fsSL --retry 3 -o "$T/nih/vhm_maps.zip" "$base/33561/files/input/1032354"
}

# Z-Anatomy: rangka, otot, diafragma, dan organ kepala-leher
zan() {
  curl -fsSL --retry 3 -o "$T/Z-Anatomy.zip" \
    "https://raw.githubusercontent.com/Z-Anatomy/Models-of-human-anatomy/4a317a3b751835be3f4dcbc5550d3b7cd2cb8e97/Z-Anatomy.zip"
  unzip -q -o "$T/Z-Anatomy.zip" 'Z-Anatomy/Startup.blend' -d "$T"
}

hra & a=$!; nih & b=$!; zan & c=$!; bp3d & d=$!
wait $a; wait $b; wait $c; wait $d
echo "Selesai. Lanjutkan: bash scripts/olah_semua.sh $T"
