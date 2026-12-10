# Musik latar: Mars Bela Negara (aransemen piano)

`src/client/assets/audio/mars-bela-negara-piano.mp3` dibuat dari skrip
`mars_bela_negara.py`, yang menulis aransemen sebagai file MIDI.

- **Lagu:** Mars Bela Negara, cipt. Dharma Oratmangun. Melodi disalin dari not
  angka resmi Kementerian Pertahanan RI (4/4, Marcia), dimainkan dalam Bes mayor.
- **Aransemen:** putaran A lembut (melodi + arpeggio), putaran B mars (melodi
  oktaf + iringan mars), bagian "Seluruh rakyat wajib bela negara" diulang seperti
  versi paduan suara UPN "Veteran" Jawa Timur. Panjang loop ±2 menit 45 detik.
- **Suara piano:** "Splendid Grand Piano" (domain publik) dari MuseScore General
  SoundFont (MIT).

## Membuat ulang

```bash
sudo apt-get install -y fluidsynth musescore-general-soundfont-lossless ffmpeg
pip install mido
python3 tools/music/mars_bela_negara.py mars.mid
fluidsynth -ni -q -g 0.45 -r 44100 \
  -o synth.reverb.active=1 -o synth.reverb.room-size=0.55 -o synth.reverb.damp=0.4 \
  -o synth.reverb.width=0.9 -o synth.reverb.level=0.6 -o synth.chorus.active=0 \
  -F mars.wav /usr/share/sounds/sf2/MuseScore_General_Full.sf2 mars.mid
ffmpeg -y -i mars.wav -af "atrim=0:164.6,afade=t=out:st=162.4:d=2.2,loudnorm=I=-18:TP=-1.5:LRA=11" mars-norm.wav
ffmpeg -y -i mars-norm.wav -c:a libmp3lame -q:a 5 src/client/assets/audio/mars-bela-negara-piano.mp3
```
