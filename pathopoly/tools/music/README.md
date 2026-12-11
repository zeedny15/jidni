# Musik latar: Mars Bela Negara (aransemen piano)

`src/client/assets/audio/mars-bela-negara-piano.mp3` dibuat dari skrip
`mars_bela_negara.py`, yang menulis aransemen sebagai file MIDI.

- **Lagu:** Mars Bela Negara, cipt. Dharma Oratmangun. Melodi disalin dari not
  angka resmi Kementerian Pertahanan RI (4/4, Marcia), dimainkan dalam Bes mayor.
- **Aransemen:** putaran A lembut (melodi + arpeggio), putaran B mars (melodi
  oktaf + iringan mars), bagian "Seluruh rakyat wajib bela negara" diulang seperti
  versi paduan suara UPN "Veteran" Jawa Timur. Panjang satu putaran ±2 menit 41 detik.
- **Sambungan tanpa jeda:** akhir lagu tidak dipudarkan. Akor penutup berdenting
  dengan arpeggio naik lalu langsung masuk ke intro putaran berikutnya. File MP3
  berisi tepat satu putaran ditambah 1 detik lanjutan; pemutar di
  `src/client/lib/sound.ts` menjadwalkan putaran berikutnya presisi-sampel lewat
  Web Audio (konstanta `MARS_LOOP_SEC`), dengan silang-pudar 40 md pada bunyi
  yang identik, jadi tidak ada jeda maupun klik.
- **Suara piano:** "Splendid Grand Piano" (domain publik) dari MuseScore General
  SoundFont (MIT).

## Membuat ulang

```bash
sudo apt-get install -y fluidsynth musescore-general-soundfont-lossless ffmpeg
pip install mido numpy
# 1. tulis 3 putaran sekaligus (agar gema akhir putaran 1 terekam di awal putaran 2);
#    skrip mencetak cycle_sec
python3 tools/music/mars_bela_negara.py loop3.mid 3
# 2. render
fluidsynth -ni -q -g 0.45 -r 44100 \
  -o synth.reverb.active=1 -o synth.reverb.room-size=0.55 -o synth.reverb.damp=0.4 \
  -o synth.reverb.width=0.9 -o synth.reverb.level=0.6 -o synth.chorus.active=0 \
  -F loop3.wav /usr/share/sounds/sf2/MuseScore_General_Full.sf2 loop3.mid
# 3. ambil satu putaran + 1 detik dari putaran ke-2 (mono, puncak -1.2 dBFS);
#    skrip mencetak P terukur. Jika P berubah, perbarui MARS_LOOP_SEC = P / 44100
python3 tools/music/make_loop.py loop3.wav <cycle_sec> mars-loop.wav
# 4. kodekan
ffmpeg -y -i mars-loop.wav -c:a libmp3lame -q:a 3 src/client/assets/audio/mars-bela-negara-piano.mp3
```

Saat ini: `cycle_sec=161.335968`, P terukur `7114880` sampel (161,335 detik).
