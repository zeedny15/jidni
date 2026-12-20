// Pengetahuan umum Tanya Gizi yang jalan tanpa internet: risiko, perbandingan, latihan, tidur, dan suplemen.
// Jawaban selalu dimulai dengan kesimpulan (boleh / jangan / jawabannya), baru penjelasan.
// Angka mengikuti target program (lihat TARGETS). Untuk pertanyaan di luar daftar ini, asisten AI (bila disambungkan) menjawab.
import { TARGETS } from '../data/program'

export interface Topic { id: string; re: RegExp; text: string; chart?: boolean }

const T = TARGETS

export const TOPICS: Topic[] = [
  {
    id: 'protein-lebih', chart: true,
    re: /(kelebihan|kebanyakan|berlebih|over|lewat|terlalu banyak).{0,25}protein|protein.{0,40}(kelebihan|kebanyakan|berlebih|lewat|terlalu banyak|\blebih\b)/,
    text: `Sesekali lewat dikit nggak apa-apa kok. 🙂
Tapi kalau tiap hari jauh di atas ${T.proteinMax} g, ini risikonya:
• Otot nggak tumbuh lebih cepat. Tubuh cuma bisa pakai sekitar 1,6-2,2 g per kg berat badan, buat kamu kira-kira 90-125 g.
• Sisanya dibakar jadi energi, atau disimpan jadi lemak kalau kalorimu juga lebih.
• Ginjal kerja lebih keras dan kamu lebih cepat haus. Pada orang sehat umumnya aman, asal minum air cukup.
• Perut kembung, kentut, atau susah BAB, apalagi kalau sayur dan buahnya kurang.
• Dompet jebol, karena protein itu bagian makanan yang paling mahal. 😅
Jadi cukup kejar ${T.proteinMin}-${T.proteinMax} g aja, sisanya isi dengan nasi, buah, dan sayur.`
  },
  {
    id: 'protein-kurang', chart: true,
    re: /(kekurangan|kurang|minim|sedikit).{0,25}protein|protein.{0,25}(kurang|nggak cukup|gak cukup|ga cukup|tidak cukup)/,
    text: `Sehari kurang protein bukan masalah besar, yang penting jangan keterusan. 🙂
Kalau sering kurang dari ${T.proteinMin} g:
• Pemulihan otot lambat, pegal lebih lama.
• Beban latihan susah naik, dan ototnya susah nambah walau latihannya berat.
• Gampang lapar dan pengen ngemil terus.
• Kalau parah dan lama: rambut rontok, gampang sakit, luka lama sembuh.
Cara ngejar cepat: telur, dada ayam, ikan, tempe, tahu, susu, atau 1 saji whey (25 g).`
  },
  {
    id: 'kalori-lebih', chart: true,
    re: /(kelebihan|kebanyakan|berlebih|over|lewat|surplus besar|terlalu banyak).{0,25}(kalori|kkal|makan)|(kalori|kkal).{0,40}(kelebihan|berlebih|lewat|kebanyakan|\blebih\b)|kenapa.{0,20}(kalori|kkal).{0,20}lebih/,
    text: `Kelebihan ${'100-300'} kkal sesekali itu aman, malah bantu otot tumbuh. 🙂
Yang jadi masalah kalau tiap hari jauh di atas ${T.kcalMax.toLocaleString('id-ID')} kkal:
• Berat naik lebih cepat dari ${T.weightGainPerWeekMax.toLocaleString('id-ID')} kg per minggu, dan kelebihannya cenderung jadi lemak, bukan otot. Tubuh cuma bisa bangun otot pelan-pelan.
• Lemak paling dulu numpuk di perut dan pinggang, jadi sixpack makin ketutup.
• Badan terasa berat, ngantuk, dan begah setelah makan.
Kalau kemarin kelebihan, nggak usah "bayar" dengan puasa. Hari ini balik ke menu biasa aja, kurangi gorengan dan minuman manis.`
  },
  {
    id: 'kalori-kurang', chart: true,
    re: /(kekurangan|kurang|defisit).{0,25}(kalori|kkal|makan)|(kalori|kkal).{0,25}(kurang|nggak cukup|gak cukup)|(skip|lewat|nggak|gak|ga|lupa) (makan|sarapan)/,
    text: `Sekali-dua kali nggak apa-apa, tapi jangan jadi kebiasaan ya. ⚠️
Program ini butuh surplus kecil (${T.kcalMin.toLocaleString('id-ID')}-${T.kcalMax.toLocaleString('id-ID')} kkal) supaya otot bisa tumbuh. Kalau kurang terus:
• Berat badan nggak naik, bahkan bisa turun.
• Tenaga latihan drop, gampang pusing atau gemetar.
• Protein yang kamu makan malah dipakai jadi energi, bukan buat otot.
• Gampang lapar parah malamnya, lalu kalap makan.
Cara gampang nambah kalori: tambah nasi 1 centong, pisang, susu, roti selai kacang, atau kacang-kacangan.`
  },
  {
    id: 'gula', re: /\b(gula|manis|soda|es teh|teh manis|boba|minuman manis|kopi susu|permen|coklat|cokelat|dessert|kue)\b/,
    text: `Boleh, asal secukupnya. 🙂
Batas gula tambahan yang disarankan sekitar 50 g sehari (±12 sendok teh), idealnya di bawah 25 g. Satu gelas es teh manis atau kopi susu kekinian aja bisa 20-40 g.
Risiko kalau kebanyakan: kalori cepat lewat target tanpa bikin kenyang, gampang lapar lagi, lemak perut nambah, dan gigi rusak.
Waktu paling aman buat yang manis: sekitar latihan (sebelum atau sesudah), karena gulanya langsung dipakai jadi energi.`
  },
  {
    id: 'gorengan', re: /\b(gorengan|goreng|fast food|junk food|ayam crispy|kfc|mcd|burger|pizza|kentang goreng|seblak|martabak)\b/,
    text: `Boleh sesekali, tapi jangan tiap hari. ⚠️
Gorengan dan fast food padat kalori dari minyak, tapi proteinnya sering sedikit dan garamnya tinggi. Jadinya kalori cepat penuh, protein belum tercapai.
Risiko kalau sering: lemak nambah, perut begah, jerawat bisa kambuh, dan untuk jangka panjang kolesterol naik.
Kalau pengen: pilih yang lauknya protein (ayam, tempe, tahu), makan 1-2 potong aja, dan jangan dalam 2 jam sebelum latihan.`
  },
  {
    id: 'makan-malam', re: /(makan|ngemil).{0,20}(malam|tengah malam|sebelum tidur|larut)|(malam|sebelum tidur).{0,20}(makan|ngemil)/,
    text: `Boleh! Makan malam nggak bikin gemuk dengan sendirinya. ✅
Yang menentukan berat badan itu total kalori sehari, bukan jamnya. Malah buat kamu, makan malam penting supaya target ${T.kcalMin.toLocaleString('id-ID')} kkal tercapai.
Tips: kasih jarak sekitar 2 jam sebelum tidur supaya nggak begah atau naik asam lambung. Kalau lapar menjelang tidur, pilih yang ringan dan berprotein: susu, telur rebus, atau yogurt.`
  },
  {
    id: 'whey', re: /\bwhey\b.{0,40}(aman|bahaya|ginjal|jerawat|harus|perlu|wajib|ganti|pengganti)|(aman|bahaya|perlu|wajib).{0,30}\bwhey\b|suplemen/,
    text: `Whey aman, tapi bukan wajib. ✅
Whey itu protein dari susu, sama seperti makanan biasa, cuma praktis. 1 saji kamu = 25 g protein.
• Cukup 1 saji sehari sesuai program. Lebih dari itu biasanya nggak perlu.
• Jangan dipakai buat gantiin makan. Makanan asli kasih serat, vitamin, dan kalori yang kamu butuhin.
• Kalau perut kembung atau diare, coba setengah saji atau minum bareng makanan.
• Beberapa orang jerawatnya kambuh karena produk susu. Kalau kamu ngalamin, kurangi.
• Cek nomor izin edar BPOM-nya di cekbpom.pom.go.id.`
  },
  {
    id: 'kreatin', re: /\b(kreatin|creatine)\b/,
    text: `Boleh, dan kreatin termasuk suplemen yang paling banyak diteliti dan aman buat orang sehat. ✅
Dosis umum 3-5 g creatine monohydrate sehari, kapan saja, tanpa perlu "loading". Efeknya: tenaga untuk repetisi berat sedikit naik, dan berat bisa naik 0,5-1 kg dari air di otot (bukan lemak).
Tapi buat pemula, makan, tidur, dan latihan yang konsisten jauh lebih berpengaruh. Kalau punya masalah ginjal, tanya dokter dulu. Pilih produk ber-BPOM.`
  },
  {
    id: 'kopi', re: /\b(kopi|kafein|pre workout|preworkout|energy drink|minuman energi|kratingdaeng|redbull)\b/,
    text: `Boleh, asal nggak berlebihan. 🙂
Kopi 1 gelas sekitar 30-60 menit sebelum latihan bisa bikin lebih semangat. Batas aman kafein untuk dewasa sekitar 400 mg sehari (±3-4 gelas kopi hitam).
Hindari setelah jam 3 sore, karena bisa ganggu tidur, padahal tidur itu waktu otot tumbuh. Minuman energi dan pre-workout biasanya kafein dan gulanya tinggi, jadi nggak perlu.`
  },
  {
    id: 'tidur', re: /\b(tidur|begadang|insomnia|ngantuk|kurang tidur|jam tidur)\b/,
    text: `Tidur itu bagian dari program, bukan bonus. 😴
Target kamu ${T.sleepMin}-${T.sleepMax} jam. Saat tidur nyenyak, hormon pertumbuhan dilepas dan otot diperbaiki.
Kalau sering kurang tidur: tenaga latihan turun, lebih gampang lapar (terutama yang manis), pemulihan lambat, dan otot susah nambah walau makannya bener.
Tips: tidur dan bangun di jam yang sama, taruh HP jauh 30 menit sebelum tidur, dan hindari kopi setelah sore.`
  },
  {
    id: 'pegal', re: /\b(pegal|pegel|nyeri otot|sakit otot|doms|linu|kaku)\b/,
    text: `Pegal setelah latihan itu normal, apalagi buat pemula. Masih boleh latihan kok. ✅
Namanya DOMS, biasanya muncul 1-2 hari setelah latihan dan hilang dalam 3-5 hari. Ini bukan tanda ototnya rusak parah.
• Tetap bergerak ringan, jalan atau peregangan, malah bikin cepat reda.
• Makan protein cukup, minum air, dan tidur cukup.
• Kalau pegalnya berat di otot yang mau dilatih hari ini, turunkan beban sedikit.
Beda dengan cedera: kalau nyerinya tajam, di sendi, bengkak, atau nggak membaik setelah seminggu, stop gerakan itu dan periksa ke dokter.`
  },
  {
    id: 'sakit', re: /\b(sakit|demam|flu|pilek|batuk|meriang|masuk angin|diare|cedera|keseleo|terkilir)\b/,
    text: `Kalau lagi sakit, istirahat dulu ya. ✋
Aturan gampangnya: kalau gejalanya cuma di atas leher (pilek ringan), latihan ringan masih boleh. Kalau demam, badan pegal semua, diare, atau sesak, jangan latihan sampai sembuh.
Cedera atau nyeri sendi: hentikan gerakan yang bikin sakit, kompres dingin di 48 jam pertama, dan periksa ke dokter kalau bengkak atau nggak membaik.
Tetap makan dan minum cukup. Melewatkan 2-3 hari latihan nggak bikin ototmu hilang kok.`
  },
  {
    id: 'kardio', re: /\b(kardio|cardio|lari|jogging|sepeda|renang|futsal|main bola|badminton)\b/,
    text: `Boleh! Kardio ringan bagus buat jantung dan pemulihan. ✅
Buat program nambah otot, cukup 2-3 kali seminggu, 20-30 menit dengan intensitas sedang (masih bisa ngobrol), misalnya di hari istirahat aktif.
Yang perlu diingat: kardio membakar kalori. Kalau hari itu kamu lari atau main futsal, tambah makan sekitar 200-400 kkal (misalnya nasi + pisang) supaya surplusnya nggak hilang.`
  },
  {
    id: 'sixpack', re: /\b(sixpack|six pack|perut buncit|lemak perut|perut rata|kotak kotak)\b/,
    text: `Bisa, tapi butuh dua hal: otot perut yang terlatih dan lemak tubuh yang rendah. 💪
Otot perutnya sudah kamu latih lewat plank, crunch, dead bug, dan core day. Garis sixpack baru kelihatan kalau lemak perut tipis, biasanya di kisaran 10-12% lemak tubuh untuk laki-laki.
Karena 21 hari ini fokus surplus untuk nambah otot, garisnya mungkin belum langsung kelihatan. Itu normal. Setelah ototnya terbentuk, fase berikutnya bisa defisit ringan untuk menampakkannya.
Nggak ada makanan atau gerakan yang membakar lemak khusus di perut saja.`
  },
  {
    id: 'berat-tidak-naik', re: /(berat|bb).{0,25}(nggak naik|gak naik|ga naik|tidak naik|stuck|turun|susah naik)|susah gemuk|kurus/,
    text: `Tenang, ini biasanya soal kalori yang belum cukup. 🙂
Kalau rata-rata mingguan beratmu nggak naik, artinya kalori yang masuk masih sama dengan yang keluar.
• Tambah sekitar 200-300 kkal sehari: 1 centong nasi + 1 pisang, atau segelas susu + roti selai kacang.
• Pastikan nggak sering skip makan, terutama sarapan.
• Timbang di pagi hari setelah buang air, dan lihat rata-rata seminggu, bukan sehari.
Target sehat: naik ${T.weightGainPerWeekMin.toLocaleString('id-ID')}-${T.weightGainPerWeekMax.toLocaleString('id-ID')} kg per minggu.`
  },
  {
    id: 'berat-naik-cepat', re: /(berat|bb).{0,25}(naik cepat|naik terus|naik banyak|kenaikan cepat)|kegemukan|gendut/,
    text: `Kalau naiknya lebih dari ${T.weightGainPerWeekMax.toLocaleString('id-ID')} kg per minggu, sedikit direm ya. ⚠️
Naik terlalu cepat biasanya berarti sebagian besar lemak, karena otot cuma bisa tumbuh pelan-pelan.
• Kurangi sekitar 200 kkal sehari, paling gampang dari minuman manis, gorengan, atau camilan.
• Jangan potong protein, tetap ${T.proteinMin}-${T.proteinMax} g.
• Ingat, 1-2 hari pertama naik cepat bisa juga karena air dan isi perut, jadi lihat rata-rata mingguan.`
  },
  {
    id: 'air', re: /\b(air putih|minum air|dehidrasi|haus|kencing|pipis)\b/,
    text: `Minum air itu murah tapi efeknya besar. 💧
Target kamu ${T.waterMinL.toLocaleString('id-ID')}-${T.waterMaxL.toLocaleString('id-ID')} liter sehari, tambah sekitar 500 ml di hari latihan atau cuaca panas.
Kurang minum bikin tenaga dan fokus turun, gampang kram, pusing, dan sembelit, apalagi kalau protein tinggi. Tanda gampang: kencing kuning pucat berarti cukup, kuning pekat berarti kurang.
Terlalu banyak juga jarang terjadi, kecuali minum berliter-liter dalam waktu singkat. Minum bertahap sepanjang hari aja.`
  },
  {
    id: 'jeda-latihan', re: /(sebelum|habis|setelah|sesudah) latihan.{0,30}(makan|minum)|(makan|minum).{0,30}(sebelum|habis|setelah|sesudah) latihan|jeda makan/,
    text: `Atur jaraknya kira-kira begini ya: ⏱️
• Makan berat (nasi + lauk): 2-3 jam sebelum latihan.
• Camilan ringan (pisang, roti): 30-60 menit sebelum.
• Setelah latihan: whey atau makanan berprotein dalam 1-2 jam. Nggak harus buru-buru, yang penting total sehari tercapai.
Latihan dengan perut terlalu penuh bikin mual, latihan perut kosong bikin lemas.`
  },
  {
    id: 'istirahat', re: /\b(rest day|hari istirahat|libur latihan|boleh skip|bolos latihan|latihan tiap hari|setiap hari latihan)\b/,
    text: `Istirahat itu wajib, bukan malas. 😌
Otot tumbuh saat pulih, bukan saat diangkat. Makanya program kamu punya hari istirahat aktif dan Minggu libur penuh.
Di hari istirahat tetap makan sesuai target, karena justru saat itu ototnya diperbaiki. Jalan santai atau peregangan malah membantu.
Kalau terpaksa bolos sehari, lanjutkan saja sesi berikutnya, nggak perlu dobel latihan.`
  },
  {
    id: 'rokok-alkohol', re: /\b(rokok|merokok|vape|alkohol|bir|miras|mabuk)\b/,
    text: `Jujur aja, sebaiknya jangan. ✋
Alkohol mengganggu pembentukan otot dan tidur, serta menambah kalori kosong. Rokok dan vape menurunkan daya tahan napas dan memperlambat pemulihan.
Kalau mau hasil 21 hari ini maksimal, ini salah satu hal yang paling cepat terasa bedanya kalau dihindari.`
  },
  {
    id: 'karbo', re: /\b(karbo|karbohidrat|nasi bikin gemuk|diet nasi|tanpa nasi|low carb|keto)\b/,
    text: `Nasi dan karbo itu teman kamu di program ini, bukan musuh. ✅
Karbo adalah bahan bakar utama latihan beban. Target kamu sekitar ${T.carbMin}-${T.carbMax} g sehari.
Diet rendah karbo atau keto bikin tenaga latihan turun dan susah mencapai surplus kalori, jadi nggak cocok untuk tujuan nambah otot.
Nasi bikin gemuk hanya kalau total kalori sehari lewat target. Variasikan dengan kentang, ubi, roti, oat, atau buah.`
  },
  {
    id: 'lemak', re: /\b(lemak|minyak|santan|kolesterol)\b(?!.{0,10}perut)/,
    text: `Lemak tetap perlu, asal jenisnya bener. 🙂
Target kamu sekitar ${T.fatMin}-${T.fatMax} g sehari. Lemak bantu hormon (termasuk testosteron) dan penyerapan vitamin.
Pilih lebih banyak dari telur, ikan, kacang, alpukat, dan minyak secukupnya untuk masak. Batasi santan kental, gorengan, dan jeroan, karena lemak jenuhnya tinggi.`
  }
]

/** Cari topik yang paling cocok. Topik yang lebih spesifik ada lebih dulu di daftar. */
export function findTopic(text: string): Topic | undefined {
  return TOPICS.find(t => t.re.test(text))
}

/** Pertanyaan perbandingan: "mending tempe atau tahu", "nasi vs kentang". */
export const COMPARE_RE = /\b(mending|mendingan|lebih baik|lebih bagus|lebih sehat|bagusan|enakan|pilih|vs|versus)\b|\b(atau|ato)\b/
export const SPLIT_RE = /\s(?:atau|ato|vs|versus)\s/
