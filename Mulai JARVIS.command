#!/bin/bash
cd "$(dirname "$0")" || exit 1
export PATH="$PATH:/usr/local/bin:/opt/homebrew/bin"
if ! command -v node >/dev/null; then
  echo
  echo "  JARVIS perlu Node.js. Pasang versi LTS dari halaman yang terbuka,"
  echo "  lalu buka “Mulai JARVIS” lagi."
  echo
  open "https://nodejs.org/id/download" 2>/dev/null
  exit 1
fi
exec node scripts/mulai.mjs
