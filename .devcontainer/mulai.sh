#!/bin/bash
# Menyalakan JARVIS di latar belakang setiap kali Codespace dibuka.
# "bash .devcontainer/mulai.sh perbarui" mengambil versi terbaru, lalu menyalakannya ulang.
cd "$(dirname "$0")/.." || exit 1
nyala() { curl -sf http://127.0.0.1:3000/api/health >/dev/null; }

if [ "$1" = perbarui ]; then
  echo "Mengambil versi terbaru…"
  git pull --ff-only || { echo "Versi terbaru tidak dapat diambil. JARVIS yang lama tetap berjalan."; exit 1; }
  echo "Memasang (beberapa menit)…"
  pkill -f next-server
  # Bila pemasangan terputus, penyalaan berikutnya mengulanginya.
  rm -f .next/BUILD_ID
  npm ci --no-audit --no-fund || exit 1
fi

nyala && exit 0
[ -f .next/BUILD_ID ] || npm run build || exit 1
setsid nohup npm start > /tmp/jarvis.log 2>&1 < /dev/null &
for _ in $(seq 90); do
  nyala && { echo "JARVIS menyala di port 3000."; exit 0; }
  sleep 1
done
echo "JARVIS belum menyala. Lihat /tmp/jarvis.log"
exit 1
