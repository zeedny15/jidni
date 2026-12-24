#!/bin/bash
# Menyalakan JARVIS di latar belakang setiap kali Codespace dibuka.
cd "$(dirname "$0")/.." || exit 1
curl -sf http://127.0.0.1:3000/api/health >/dev/null && exit 0
[ -f .next/BUILD_ID ] || npm run build
setsid nohup npm start > /tmp/jarvis.log 2>&1 < /dev/null &
for _ in $(seq 90); do
  curl -sf http://127.0.0.1:3000/api/health >/dev/null && { echo "JARVIS menyala di port 3000."; exit 0; }
  sleep 1
done
echo "JARVIS belum menyala. Lihat /tmp/jarvis.log"
exit 1
