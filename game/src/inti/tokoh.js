// Keahlian delapan tokoh. Angka di "sifat" dipakai langsung oleh permainan (untuk pemain dan teman AI),
// jadi yang tertulis di lobi selalu sama dengan yang terasa saat bermain.
const DASAR = { nyawa: 100, lari: 1, terbang: 1, energi: 1, lompat: 1, tahan: 1, perisai: 7, daya: 1, jeda: 1, hemat: 1, luas: 1, jangkau: 1, tarik: 1, loncat: 5, kejut: 1, pulih: 0, bomLuas: 1, bomDaya: 1, bomIsi: 1, pantul: 0 };
const S = (x) => ({ ...DASAR, ...x });
/** nama; gelar; andalan = senjata andalan; bonus = kelebihan saat memakainya; ahli = kelebihan yang selalu berlaku. */
export const TOKOH = {
  P1: { nama: 'Glen', gelar: 'Penghancur', baju: 'Kemeja cokelat oranye', andalan: 'roket', bonus: 'Ledakan 25% lebih lebar, daya 30% lebih besar, isi ulang lebih cepat', jurus: 'Hujan Meteor', ketJurus: 'Dua belas meteor jatuh di tempat yang dibidik', ahli: 'Kebal ledakan: luka yang diterima berkurang 15%', sifat: S({ nyawa: 110, lari: .95, tahan: .85, daya: 1.3, luas: 1.25, jeda: .7 }) },
  P2: { nama: 'Bagas', gelar: 'Pemanggil Petir', baju: 'Polo hitam', andalan: 'palu', bonus: 'Petir melompat ke 8 musuh, bukan 5, dengan daya 30% lebih besar', jurus: 'Badai Petir', ketJurus: 'Petir menyambar bertubi-tubi selama 3 detik', ahli: 'Musuh yang tersambar tertegun dua kali lebih lama', sifat: S({ nyawa: 140, lari: .92, terbang: .92, daya: 1.3, loncat: 8, kejut: 2 }) },
  P3: { nama: 'Hilmi', gelar: 'Pemanah Angin', baju: 'Kemeja putih', andalan: 'busur', bonus: 'Tarikan busur jauh lebih cepat dan panah selalu menembus musuh', jurus: 'Pusaran Angin', ketJurus: 'Angin puyuh mengejar dan mengangkat musuh', ahli: 'Terbang paling cepat dan lompat 30% lebih tinggi', sifat: S({ nyawa: 90, lari: 1.08, terbang: 1.25, lompat: 1.3, daya: 1.25, tarik: 1.65 }) },
  P4: { nama: 'Rehan', gelar: 'Ahli Bom', baju: 'Kemeja ungu', andalan: 'bom', bonus: 'Ledakan 30% lebih lebar dan lebih kuat, bom terisi lebih cepat', jurus: 'Gelombang Kejut', ketJurus: 'Tiga gelombang mementalkan semua yang ada di sekitar', ahli: 'Perisai bertahan 10 detik, tokoh lain 7 detik', sifat: S({ nyawa: 125, terbang: .95, perisai: 10, bomLuas: 1.3, bomDaya: 1.3, bomIsi: 1.6 }) },
  P5: { nama: 'Alifi', gelar: 'Mata Laser', baju: 'Kemeja hitam, kaus putih', andalan: 'laser', bonus: 'Laser 40% lebih panas dan energinya 40% lebih hemat', jurus: 'Lubang Hitam', ketJurus: 'Menyedot musuh ke satu titik, lalu meledak', ahli: 'Energi terisi 40% lebih cepat', sifat: S({ nyawa: 95, terbang: 1.05, energi: 1.4, daya: 1.4, hemat: .6 }) },
  P6: { nama: 'Jidni', gelar: 'Penembak Cepat', baju: 'Kemeja "spirit"', andalan: 'blaster', bonus: 'Menembak 50% lebih cepat dan energinya 40% lebih hemat', jurus: 'Bola Spirit', ketJurus: 'Bola energi besar mengejar musuh terdekat', ahli: 'Pelari tercepat di geng', sifat: S({ nyawa: 95, lari: 1.22, terbang: 1.1, energi: 1.05, jeda: .65, hemat: .6 }) },
  P7: { nama: 'Rangga', gelar: 'Pendekar Pedang', baju: 'Flanel kotak-kotak', andalan: 'pedang', bonus: 'Tebasan 35% lebih kuat dan 25% lebih jauh', jurus: 'Seribu Pedang', ketJurus: 'Puluhan pedang cahaya menghujani musuh', ahli: 'Setiap tebasan yang kena memulihkan nyawa', sifat: S({ nyawa: 110, lari: 1.12, daya: 1.35, jangkau: 1.25, pulih: 4 }) },
  P8: { nama: 'King Romy', pendek: 'Romy', gelar: 'Raja Laser Hijau', baju: 'Kostum cahaya hijau dan hitam', andalan: 'laser', bonus: 'Laser matanya hijau, 30% lebih panas, dan memantul ke dua musuh di dekatnya', jurus: 'Tinju Cahaya', ketJurus: 'Kepalan raksasa dari cahaya hijau menghantam tempat yang dibidik', ahli: 'Kostum cahaya: luka yang diterima berkurang 12%', sifat: S({ nyawa: 115, lari: 1.02, terbang: 1.18, energi: 1.1, tahan: .88, daya: 1.3, hemat: .85, pantul: 2 }) },
};
/** Kelebihan tokoh a dengan senjata tertentu; tokoh lain memakai nilai dasar. */
export const mahir = (a, senjata) => { const t = TOKOH[a?.id]; return t && t.andalan === senjata ? t.sifat : DASAR; };
export const nama = (id) => TOKOH[id]?.nama ?? id;
export const sifat = (a) => TOKOH[a?.id]?.sifat ?? DASAR;
/** Empat angka untuk grafik di lobi, 0 sampai 1. */
export const ukuran = (id) => { const s = TOKOH[id].sifat; return [['Nyawa', s.nyawa / 140], ['Lari', s.lari / 1.22], ['Terbang', s.terbang / 1.25], ['Energi', s.energi / 1.4]]; };
/** Nama pendek untuk tombol sempit. */
export const singkat = (id) => TOKOH[id]?.pendek ?? nama(id);
