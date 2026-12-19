// Data program 21 hari. Angka set/repetisi/istirahat/beban diambil dari brief program
// (bagian 8 prompt). Verifikasi ulang dengan PDF asli bila tersedia.

export type SessionId = 'UA' | 'LA' | 'UB' | 'LB' | 'AR' | 'FR' | 'CO'
export type Intensity = 'standar' | 'intens'
export type Phase = 'Adaptasi' | 'Progresi' | 'Konsisten'

export type MuscleId =
  | 'chest' | 'frontDelt' | 'sideDelt' | 'rearDelt' | 'traps' | 'lats' | 'upperBack'
  | 'biceps' | 'triceps' | 'forearm' | 'abs' | 'obliques' | 'lowerBack'
  | 'glutes' | 'quads' | 'hamstrings' | 'calves'

export interface Exercise {
  id: string
  name: string
  primary: string           // teks otot utama
  muscles: MuscleId[]       // otot yang disorot di 3D
  perSide?: boolean
  extra?: boolean           // tambahan di luar PDF (latihan perut)
  variant?: boolean
  warmup?: boolean          // gerakan pemanasan (tidak dicatat sebagai set)
  timed?: boolean           // repetisi dalam detik (plank)
  dumbbells: 0 | 1 | 2      // jumlah dumbbell yang dipegang
  technique: [string, string, string]
  mistakes: [string, string, string]
}

export interface Prescription {
  exerciseId: string
  sets: number
  repMin: number
  repMax: number
  restSec: number
  loadMin?: number          // kg per tangan
  loadMax?: number
  note?: string
}

export interface Session {
  id: SessionId
  name: string
  short: string
  training: boolean
  items: Prescription[]
}

export const EXERCISES: Record<string, Exercise> = {
  'floor-press': {
    id: 'floor-press', name: 'Floor Press', primary: 'Dada, triceps, bahu depan',
    muscles: ['chest', 'triceps', 'frontDelt'], dumbbells: 2,
    technique: ['Berbaring di lantai, lutut ditekuk, telapak kaki menapak.', 'Siku sekitar 45° dari badan, turunkan sampai lengan atas menyentuh lantai.', 'Dorong lurus ke atas sambil buang napas, jangan kunci siku keras.'],
    mistakes: ['Siku melebar 90° sehingga bahu tertekan.', 'Memantulkan siku dari lantai.', 'Pergelangan tangan tertekuk ke belakang.']
  },
  'one-arm-row': {
    id: 'one-arm-row', name: 'One Arm Row', primary: 'Punggung (lats), biceps',
    muscles: ['lats', 'upperBack', 'biceps'], perSide: true, dumbbells: 1,
    technique: ['Satu tangan dan lutut bertumpu (kursi/bangku), punggung datar.', 'Tarik dumbbell ke arah pinggul, siku dekat badan.', 'Turunkan pelan sampai lengan lurus dan bahu teregang.'],
    mistakes: ['Memutar badan untuk mengangkat beban.', 'Menarik ke dada, bukan ke pinggul.', 'Punggung membungkuk/membulat.']
  },
  'shoulder-press': {
    id: 'shoulder-press', name: 'Shoulder Press', primary: 'Bahu depan & samping, triceps',
    muscles: ['frontDelt', 'sideDelt', 'triceps'], dumbbells: 2,
    technique: ['Duduk/berdiri tegak, perut dikencangkan.', 'Dumbbell setinggi telinga, telapak menghadap depan.', 'Dorong ke atas hingga hampir lurus, turunkan terkontrol.'],
    mistakes: ['Punggung bawah melengkung berlebihan.', 'Menurunkan terlalu cepat.', 'Kepala maju ke depan.']
  },
  'lateral-raise': {
    id: 'lateral-raise', name: 'Lateral Raise', primary: 'Bahu samping',
    muscles: ['sideDelt'], dumbbells: 2,
    technique: ['Berdiri, siku sedikit ditekuk dan dikunci sudutnya.', 'Angkat ke samping sampai setinggi bahu.', 'Turunkan pelan 2-3 detik.'],
    mistakes: ['Mengayun badan untuk momentum.', 'Mengangkat lebih tinggi dari bahu sambil mengangkat pundak.', 'Beban terlalu berat.']
  },
  'hammer-curl': {
    id: 'hammer-curl', name: 'Hammer Curl', primary: 'Biceps, brachialis, lengan bawah',
    muscles: ['biceps', 'forearm'], dumbbells: 2,
    technique: ['Telapak saling berhadapan (posisi palu).', 'Siku menempel di samping badan.', 'Angkat sampai lengan bawah hampir tegak, turunkan pelan.'],
    mistakes: ['Siku maju ke depan.', 'Mengayun punggung.', 'Tidak menurunkan sampai lurus.']
  },
  'overhead-triceps': {
    id: 'overhead-triceps', name: 'Overhead Triceps Extension', primary: 'Triceps (kepala panjang)',
    muscles: ['triceps'], dumbbells: 1,
    technique: ['Pegang satu dumbbell dengan dua tangan di atas kepala.', 'Turunkan ke belakang kepala, siku menunjuk ke atas.', 'Luruskan siku tanpa menggerakkan lengan atas.'],
    mistakes: ['Siku membuka lebar.', 'Punggung melengkung.', 'Gerakan setengah.']
  },
  plank: {
    id: 'plank', name: 'Plank', primary: 'Perut (core)',
    muscles: ['abs', 'obliques'], timed: true, dumbbells: 0,
    technique: ['Tumpu siku di bawah bahu, badan lurus kepala-tumit.', 'Kencangkan perut dan bokong.', 'Bernapas normal.'],
    mistakes: ['Pinggul turun (punggung melengkung).', 'Pinggul terlalu tinggi.', 'Menahan napas.']
  },
  'goblet-squat': {
    id: 'goblet-squat', name: 'Goblet Squat', primary: 'Paha depan, bokong',
    muscles: ['quads', 'glutes'], dumbbells: 1,
    technique: ['Pegang satu dumbbell vertikal di depan dada.', 'Kaki selebar bahu, turun seperti duduk, dada tegak.', 'Dorong lewat tumit untuk berdiri.'],
    mistakes: ['Lutut masuk ke dalam.', 'Tumit terangkat.', 'Punggung membungkuk.']
  },
  'goblet-squat-tempo': {
    id: 'goblet-squat-tempo', name: 'Goblet Squat Tempo Lambat', primary: 'Paha depan, bokong',
    muscles: ['quads', 'glutes'], dumbbells: 1,
    technique: ['Sama seperti goblet squat.', 'Turun lambat 3-4 detik.', 'Naik terkontrol tanpa memantul di bawah.'],
    mistakes: ['Mempercepat fase turun.', 'Lutut masuk ke dalam.', 'Dada jatuh ke depan.']
  },
  rdl: {
    id: 'rdl', name: 'Romanian Deadlift', primary: 'Paha belakang, bokong, punggung bawah',
    muscles: ['hamstrings', 'glutes', 'lowerBack'], dumbbells: 2,
    technique: ['Lutut sedikit ditekuk, dumbbell di depan paha.', 'Dorong pinggul ke belakang, punggung tetap datar.', 'Turun sampai paha belakang teregang, lalu dorong pinggul maju.'],
    mistakes: ['Punggung membulat.', 'Menekuk lutut terlalu banyak (jadi squat).', 'Dumbbell menjauh dari kaki.']
  },
  'reverse-lunge': {
    id: 'reverse-lunge', name: 'Reverse Lunge', primary: 'Paha depan, bokong',
    muscles: ['quads', 'glutes', 'hamstrings'], perSide: true, dumbbells: 2,
    technique: ['Melangkah mundur, turunkan lutut belakang mendekati lantai.', 'Lutut depan di atas pergelangan kaki.', 'Dorong lewat tumit depan untuk kembali.'],
    mistakes: ['Langkah terlalu pendek.', 'Badan condong jauh ke depan.', 'Lutut depan masuk ke dalam.']
  },
  'calf-raise': {
    id: 'calf-raise', name: 'Standing Calf Raise', primary: 'Betis',
    muscles: ['calves'], dumbbells: 2,
    technique: ['Berdiri di tepi anak tangga (opsional) memegang dumbbell.', 'Naik setinggi mungkin dengan ujung kaki, tahan 1 detik.', 'Turun pelan sampai betis teregang.'],
    mistakes: ['Memantul cepat.', 'Rentang gerak pendek.', 'Lutut menekuk.']
  },
  'reverse-crunch': {
    id: 'reverse-crunch', name: 'Reverse Crunch', primary: 'Perut bawah',
    muscles: ['abs'], dumbbells: 0,
    technique: ['Berbaring, lutut 90°, tangan di samping.', 'Gulung pinggul ke arah dada memakai perut.', 'Turunkan pelan tanpa menyentuh lantai dengan kaki.'],
    mistakes: ['Mengayun kaki.', 'Menekan tangan terlalu kuat.', 'Gerakan terlalu cepat.']
  },
  'chest-fly': {
    id: 'chest-fly', name: 'Chest Fly', primary: 'Dada',
    muscles: ['chest', 'frontDelt'], dumbbells: 2,
    technique: ['Berbaring di lantai, dumbbell di atas dada, siku sedikit ditekuk.', 'Buka lengan ke samping seperti memeluk pohon.', 'Rapatkan kembali dengan menekan dada.'],
    mistakes: ['Siku diluruskan penuh.', 'Turun terlalu dalam.', 'Menjadi gerakan press.']
  },
  'bent-over-row': {
    id: 'bent-over-row', name: 'Bent Over Row', primary: 'Punggung atas & lats',
    muscles: ['lats', 'upperBack', 'rearDelt', 'biceps'], dumbbells: 2,
    technique: ['Hip hinge 45°, punggung datar, lutut sedikit ditekuk.', 'Tarik kedua dumbbell ke arah pinggang.', 'Rapatkan tulang belikat di atas, turunkan pelan.'],
    mistakes: ['Punggung membulat.', 'Berdiri tegak saat menarik.', 'Menyentak beban.']
  },
  'arnold-press': {
    id: 'arnold-press', name: 'Arnold Press', primary: 'Bahu (ketiga kepala), triceps',
    muscles: ['frontDelt', 'sideDelt', 'triceps'], dumbbells: 2,
    technique: ['Mulai di depan dada, telapak menghadap badan.', 'Putar telapak ke depan sambil mendorong ke atas.', 'Balik gerakan saat turun.'],
    mistakes: ['Memutar terlalu cepat.', 'Punggung melengkung.', 'Beban terlalu berat.']
  },
  pullover: {
    id: 'pullover', name: 'Pullover', primary: 'Lats, dada',
    muscles: ['lats', 'chest', 'triceps'], dumbbells: 1,
    technique: ['Berbaring, pegang satu dumbbell dengan dua tangan di atas dada.', 'Turunkan ke belakang kepala dengan siku sedikit ditekuk.', 'Tarik kembali ke atas dada.'],
    mistakes: ['Menekuk siku berubah-ubah.', 'Punggung bawah terangkat.', 'Turun melewati batas nyaman bahu.']
  },
  'reverse-fly': {
    id: 'reverse-fly', name: 'Reverse Fly', primary: 'Bahu belakang, punggung atas',
    muscles: ['rearDelt', 'upperBack'], dumbbells: 2,
    technique: ['Membungkuk dengan punggung datar.', 'Buka lengan ke samping, siku sedikit ditekuk.', 'Rapatkan belikat, turunkan pelan.'],
    mistakes: ['Mengayun badan.', 'Mengangkat pundak.', 'Beban terlalu berat.']
  },
  'concentration-curl': {
    id: 'concentration-curl', name: 'Concentration Curl', primary: 'Biceps',
    muscles: ['biceps'], perSide: true, dumbbells: 1,
    technique: ['Duduk, siku menempel di paha bagian dalam.', 'Angkat dumbbell ke arah bahu.', 'Tahan sebentar, turunkan pelan.'],
    mistakes: ['Badan ikut mengangkat.', 'Siku lepas dari paha.', 'Tidak lurus penuh di bawah.']
  },
  shrugs: {
    id: 'shrugs', name: 'Shrugs', primary: 'Trapezius atas',
    muscles: ['traps'], dumbbells: 2,
    technique: ['Berdiri, dumbbell di samping badan.', 'Angkat bahu lurus ke arah telinga.', 'Tahan 1 detik, turunkan pelan.'],
    mistakes: ['Memutar bahu.', 'Menekuk siku.', 'Kepala maju.']
  },
  'single-leg-rdl': {
    variant: true,
    id: 'single-leg-rdl', name: 'Single-Leg RDL', primary: 'Paha belakang, bokong, keseimbangan',
    muscles: ['hamstrings', 'glutes', 'lowerBack'], perSide: true, dumbbells: 1,
    technique: ['Berdiri satu kaki, lutut sedikit ditekuk.', 'Condongkan badan, kaki lain lurus ke belakang.', 'Kembali tegak dengan mendorong pinggul.'],
    mistakes: ['Pinggul memutar terbuka.', 'Punggung membulat.', 'Terburu-buru sehingga goyah.']
  },
  'single-leg-calf': {
    variant: true,
    id: 'single-leg-calf', name: 'Single-Leg Calf Raise', primary: 'Betis',
    muscles: ['calves'], perSide: true, dumbbells: 1,
    technique: ['Berdiri satu kaki, pegang dinding untuk keseimbangan.', 'Naik setinggi mungkin, tahan 1 detik.', 'Turun pelan.'],
    mistakes: ['Memantul.', 'Rentang gerak pendek.', 'Bertumpu terlalu banyak pada tangan.']
  },
  crunch: {
    id: 'crunch', name: 'Crunch', primary: 'Perut atas (rectus abdominis)', extra: true,
    muscles: ['abs'], dumbbells: 0,
    technique: ['Berbaring, lutut ditekuk, telapak kaki menapak.', 'Angkat tulang belikat dari lantai dengan "menggulung" perut, dagu sedikit ditarik.', 'Buang napas saat naik, turun pelan 2 detik.'],
    mistakes: ['Menarik kepala/leher dengan tangan.', 'Mengayun badan sampai duduk penuh.', 'Menahan napas.']
  },
  'dead-bug': {
    id: 'dead-bug', name: 'Dead Bug', primary: 'Perut dalam & core (anti-melengkung)', extra: true,
    muscles: ['abs', 'obliques'], perSide: true, dumbbells: 0,
    technique: ['Berbaring, lengan lurus ke atas, lutut 90° di atas pinggul.', 'Tekan punggung bawah ke lantai, lalu turunkan lengan dan kaki berlawanan perlahan.', 'Kembali ke tengah, ganti sisi.'],
    mistakes: ['Punggung bawah terangkat dari lantai.', 'Gerakan terlalu cepat.', 'Menahan napas.']
  },
  'warm-jumping-jack': {
    id: 'warm-jumping-jack', name: 'Jumping Jack / Jalan Cepat', primary: 'Pemanasan seluruh tubuh', warmup: true,
    muscles: ['calves', 'quads', 'sideDelt'], dumbbells: 0,
    technique: ['Mendarat lembut di ujung kaki.', 'Tangan naik saat kaki membuka.', 'Napas teratur, intensitas ringan.'],
    mistakes: ['Mendarat dengan tumit keras.', 'Terlalu cepat sampai ngos-ngosan.', 'Lutut terkunci lurus.']
  },
  'warm-arm-circles': {
    id: 'warm-arm-circles', name: 'Putar Bahu & Lengan', primary: 'Bahu (depan, samping, belakang)', warmup: true,
    muscles: ['frontDelt', 'sideDelt', 'rearDelt'], dumbbells: 0,
    technique: ['Lengan lurus setinggi bahu.', 'Lingkaran kecil lalu besar.', '10x ke depan, 10x ke belakang.'],
    mistakes: ['Bahu naik ke telinga.', 'Gerakan menyentak.', 'Lengan turun di bawah bahu.']
  },
  'warm-bw-squat': {
    id: 'warm-bw-squat', name: 'Bodyweight Squat', primary: 'Paha depan, bokong', warmup: true,
    muscles: ['quads', 'glutes'], dumbbells: 0,
    technique: ['Kaki selebar bahu.', 'Turun sampai paha sejajar lantai.', 'Dorong lewat tumit.'],
    mistakes: ['Tumit terangkat.', 'Lutut jatuh ke dalam.', 'Punggung membungkuk.']
  },
  'warm-hip-hinge': {
    id: 'warm-hip-hinge', name: 'Hip Hinge', primary: 'Paha belakang, bokong, punggung bawah', warmup: true,
    muscles: ['hamstrings', 'glutes', 'lowerBack'], dumbbells: 0,
    technique: ['Pinggul didorong ke belakang.', 'Punggung lurus netral.', 'Remas bokong saat naik.'],
    mistakes: ['Membungkuk dari punggung.', 'Lutut ditekuk terlalu banyak (jadi squat).', 'Kepala mendongak.']
  },
  'side-plank': {
    id: 'side-plank', name: 'Side Plank', primary: 'Oblique (perut samping), core', extra: true,
    muscles: ['obliques', 'abs'], perSide: true, timed: true, dumbbells: 0,
    technique: ['Tumpu siku tepat di bawah bahu, kaki ditumpuk atau dilangkahkan.', 'Angkat pinggul hingga badan lurus kepala–kaki.', 'Tahan dengan perut kencang, napas normal.'],
    mistakes: ['Pinggul turun.', 'Badan condong ke depan/belakang.', 'Bahu naik ke telinga.']
  }
}

export const SESSIONS: Record<SessionId, Session> = {
  UA: {
    id: 'UA', name: 'Upper A', short: 'UPPER A', training: true, items: [
      { exerciseId: 'floor-press', sets: 4, repMin: 8, repMax: 10, restSec: 90, loadMin: 4, loadMax: 7 },
      { exerciseId: 'one-arm-row', sets: 4, repMin: 8, repMax: 10, restSec: 75, loadMin: 5, loadMax: 8, note: 'per sisi' },
      { exerciseId: 'shoulder-press', sets: 3, repMin: 8, repMax: 10, restSec: 75, loadMin: 3, loadMax: 5 },
      { exerciseId: 'lateral-raise', sets: 3, repMin: 12, repMax: 15, restSec: 60, loadMin: 1, loadMax: 3 },
      { exerciseId: 'hammer-curl', sets: 3, repMin: 10, repMax: 12, restSec: 60, loadMin: 3, loadMax: 5 },
      { exerciseId: 'overhead-triceps', sets: 3, repMin: 10, repMax: 12, restSec: 60, loadMin: 3, loadMax: 5 },
      { exerciseId: 'plank', sets: 3, repMin: 45, repMax: 45, restSec: 45 }
    ]
  },
  LA: {
    id: 'LA', name: 'Lower A', short: 'LOWER A', training: true, items: [
      { exerciseId: 'goblet-squat', sets: 4, repMin: 10, repMax: 12, restSec: 90, loadMin: 6, loadMax: 10 },
      { exerciseId: 'rdl', sets: 3, repMin: 10, repMax: 10, restSec: 90, loadMin: 4, loadMax: 8 },
      { exerciseId: 'reverse-lunge', sets: 3, repMin: 8, repMax: 8, restSec: 75, loadMin: 3, loadMax: 6, note: 'per sisi' },
      { exerciseId: 'calf-raise', sets: 4, repMin: 15, repMax: 15, restSec: 45, loadMin: 6, loadMax: 10 },
      { exerciseId: 'reverse-crunch', sets: 3, repMin: 12, repMax: 12, restSec: 45 },
      { exerciseId: 'side-plank', sets: 2, repMin: 20, repMax: 30, restSec: 30, note: 'per sisi · tambahan perut' }
    ]
  },
  UB: {
    id: 'UB', name: 'Upper B', short: 'UPPER B', training: true, items: [
      { exerciseId: 'chest-fly', sets: 4, repMin: 12, repMax: 12, restSec: 60, loadMin: 2, loadMax: 4 },
      { exerciseId: 'bent-over-row', sets: 4, repMin: 10, repMax: 10, restSec: 75, loadMin: 5, loadMax: 8 },
      { exerciseId: 'arnold-press', sets: 3, repMin: 8, repMax: 10, restSec: 75, loadMin: 3, loadMax: 4 },
      { exerciseId: 'pullover', sets: 3, repMin: 10, repMax: 10, restSec: 60, loadMin: 4, loadMax: 6 },
      { exerciseId: 'reverse-fly', sets: 3, repMin: 12, repMax: 15, restSec: 60, loadMin: 1, loadMax: 3 },
      { exerciseId: 'concentration-curl', sets: 3, repMin: 10, repMax: 10, restSec: 60, loadMin: 3, loadMax: 4, note: 'per sisi' },
      { exerciseId: 'shrugs', sets: 3, repMin: 12, repMax: 12, restSec: 45, loadMin: 6, loadMax: 10 },
      { exerciseId: 'crunch', sets: 3, repMin: 12, repMax: 15, restSec: 45, note: 'tambahan perut' }
    ]
  },
  LB: {
    id: 'LB', name: 'Lower B', short: 'LOWER B', training: true, items: [
      { exerciseId: 'goblet-squat-tempo', sets: 3, repMin: 8, repMax: 8, restSec: 90 },
      { exerciseId: 'reverse-lunge', sets: 3, repMin: 10, repMax: 10, restSec: 75, note: 'per sisi' },
      { exerciseId: 'single-leg-rdl', sets: 3, repMin: 8, repMax: 8, restSec: 75, note: 'per sisi' },
      { exerciseId: 'single-leg-calf', sets: 3, repMin: 12, repMax: 12, restSec: 45, note: 'per sisi' },
      { exerciseId: 'plank', sets: 3, repMin: 45, repMax: 45, restSec: 45 },
      { exerciseId: 'dead-bug', sets: 3, repMin: 8, repMax: 8, restSec: 45, note: 'per sisi · tambahan perut' }
    ]
  },
  AR: { id: 'AR', name: 'Istirahat aktif', short: 'ISTIRAHAT AKTIF', training: false, items: [] },
  FR: { id: 'FR', name: 'Istirahat penuh', short: 'ISTIRAHAT PENUH', training: false, items: [] },
  // Mode Intens: hari istirahat aktif diganti sirkuit perut ±15 menit
  CO: {
    id: 'CO', name: 'Core Day', short: 'CORE DAY', training: true, items: [
      { exerciseId: 'crunch', sets: 3, repMin: 15, repMax: 20, restSec: 30 },
      { exerciseId: 'dead-bug', sets: 3, repMin: 10, repMax: 10, restSec: 30, note: 'per sisi' },
      { exerciseId: 'side-plank', sets: 2, repMin: 30, repMax: 40, restSec: 30, note: 'per sisi' },
      { exerciseId: 'reverse-crunch', sets: 3, repMin: 12, repMax: 15, restSec: 30 },
      { exerciseId: 'plank', sets: 2, repMin: 45, repMax: 60, restSec: 30 }
    ]
  }
}

// Senin..Minggu
export const WEEK_PATTERN: SessionId[] = ['UA', 'LA', 'AR', 'UB', 'LB', 'AR', 'FR']
export const PROGRAM_DAYS = 21

export interface WeekRule {
  week: 1 | 2 | 3
  phase: Phase
  setDelta: number
  rir: string
  rirMin: number
  tempo: string
}

export const WEEK_RULES: WeekRule[] = [
  { week: 1, phase: 'Adaptasi', setDelta: -1, rir: '3-4', rirMin: 3, tempo: 'Turun 2 detik' },
  { week: 2, phase: 'Progresi', setDelta: 0, rir: '2', rirMin: 2, tempo: 'Turun 3 detik' },
  { week: 3, phase: 'Konsisten', setDelta: 0, rir: '1-2', rirMin: 1, tempo: 'Turun 3 detik, tahan 1 detik' }
]

// Mode Intens: tanpa pengurangan set di minggu 1, RIR lebih dekat ke gagal.
// Gerakan compound tetap disisakan minimal 1 RIR demi keamanan punggung & bahu.
export const WEEK_RULES_INTENS: WeekRule[] = [
  { week: 1, phase: 'Adaptasi', setDelta: 0, rir: '2-3', rirMin: 2, tempo: 'Turun 2 detik' },
  { week: 2, phase: 'Progresi', setDelta: 0, rir: '1-2', rirMin: 1, tempo: 'Turun 3 detik' },
  { week: 3, phase: 'Konsisten', setDelta: 0, rir: '1 (set terakhir isolasi: 0)', rirMin: 1, tempo: 'Turun 3 detik, tahan 1 detik' }
]

let currentIntensity: Intensity = 'intens'
export const setIntensity = (i: Intensity) => { currentIntensity = i }
export const getIntensity = () => currentIntensity
export const rulesFor = (i: Intensity = currentIntensity) => (i === 'intens' ? WEEK_RULES_INTENS : WEEK_RULES)

export interface Plan { sets: number; restSec: number; bonus: boolean }
/**
 * Target set & istirahat sebuah gerakan untuk minggu tertentu.
 * Intens: minggu 2 +1 set di 2 gerakan pertama (compound), minggu 3 +1 set di 3 gerakan pertama;
 * istirahat gerakan isolasi (urutan ke-3 dst) dipotong 15 detik (minimal 45 detik).
 */
export function planFor(p: Prescription, idx: number, week: number, i: Intensity = currentIntensity): Plan {
  const r = rulesFor(i)[week - 1]
  let sets = p.sets + r.setDelta
  let restSec = p.restSec
  let bonus = false
  if (i === 'intens') {
    const ex = EXERCISES[p.exerciseId]
    const nBonus = week === 2 ? 2 : week === 3 ? 3 : 0
    if (!ex.timed && !ex.extra && idx < nBonus) { sets += 1; bonus = true }
    if (idx >= 2 && !ex.timed && restSec > 45) restSec = Math.max(45, restSec - 15)
  }
  return { sets: Math.max(1, sets), restSec, bonus }
}

export interface WarmupStep {
  label: string
  /** id gerakan untuk visual 3D; null = pakai gerakan pertama sesi hari ini */
  moveId: string | null
  cues: string[]
  timerSec?: number
}
export const WARMUP: WarmupStep[] = [
  { label: '3 menit jalan cepat / jumping jack ringan', moveId: 'warm-jumping-jack', timerSec: 180,
    cues: ['Lompat kecil, buka kaki selebar bahu sambil angkat tangan ke atas kepala.', 'Mendarat lembut di ujung kaki, lutut sedikit ditekuk.', 'Kalau mau lebih pelan: jalan cepat di tempat sambil ayun lengan.'] },
  { label: 'Putar bahu dan lengan 10x', moveId: 'warm-arm-circles',
    cues: ['Rentangkan kedua lengan lurus ke samping setinggi bahu.', 'Buat lingkaran kecil, lalu makin besar: 10x ke depan.', 'Lanjut 10x ke belakang. Bahu tetap turun, jauh dari telinga.'] },
  { label: '10 bodyweight squat', moveId: 'warm-bw-squat',
    cues: ['Kaki selebar bahu, ujung kaki sedikit keluar, lengan lurus ke depan untuk keseimbangan.', 'Duduk ke belakang dan ke bawah sampai paha sejajar lantai.', 'Dorong lantai lewat tumit untuk berdiri. Punggung tetap tegak.'] },
  { label: '10 hip hinge', moveId: 'warm-hip-hinge',
    cues: ['Berdiri, lutut sedikit ditekuk, tangan di depan paha.', 'Dorong pinggul ke belakang sampai paha belakang terasa tertarik, punggung lurus.', 'Remas bokong untuk kembali berdiri tegak.'] },
  { label: '1 set ringan gerakan pertama', moveId: null,
    cues: ['Pakai ±50% beban kerja (atau tanpa beban).', 'Lakukan 8-10 repetisi pelan dan rapi.', 'Tujuannya melatih pola gerak, bukan capek.'] }
]
export const COOLDOWN = '5 menit pendinginan: jalan santai + peregangan dada, punggung, paha, betis.'

export const TARGETS = {
  kcalMin: 2500, kcalMax: 2600,
  proteinMin: 110, proteinMax: 130,
  fatMin: 65, fatMax: 75,
  carbMin: 350, carbMax: 370,
  waterMinL: 2.5, waterMaxL: 3,
  sleepMin: 7, sleepMax: 9,
  weightGainPerWeekMin: 0.25, weightGainPerWeekMax: 0.5
}

export const sessionForDay = (day: number, i: Intensity = currentIntensity): Session => {
  const id = WEEK_PATTERN[(day - 1) % 7]
  return SESSIONS[i === 'intens' && id === 'AR' ? 'CO' : id]
}
export const weekOfDay = (day: number): 1 | 2 | 3 => Math.min(3, Math.max(1, Math.ceil(day / 7))) as 1 | 2 | 3
export const ruleForDay = (day: number, i: Intensity = currentIntensity): WeekRule => rulesFor(i)[weekOfDay(day) - 1]
/** Target set tanpa bonus compound (dipakai bila urutan gerakan tidak diketahui). */
export const setsForWeek = (p: Prescription, week: number, i: Intensity = currentIntensity, idx = 99) => planFor(p, idx, week, i).sets

// Daftar gerakan untuk halaman Gerakan 3D (19 gerakan + 2 varian)
export const MOVE_LIST: string[] = [
  'floor-press', 'one-arm-row', 'shoulder-press', 'lateral-raise', 'hammer-curl', 'overhead-triceps', 'plank',
  'goblet-squat', 'rdl', 'reverse-lunge', 'calf-raise', 'reverse-crunch',
  'chest-fly', 'bent-over-row', 'arnold-press', 'pullover', 'reverse-fly', 'concentration-curl', 'shrugs',
  'single-leg-rdl', 'single-leg-calf',
  'crunch', 'dead-bug', 'side-plank'
]

export const MUSCLE_LABEL: Record<MuscleId, string> = {
  chest: 'Dada', frontDelt: 'Bahu depan', sideDelt: 'Bahu samping', rearDelt: 'Bahu belakang', traps: 'Trapezius',
  lats: 'Latissimus', upperBack: 'Punggung atas', biceps: 'Biceps', triceps: 'Triceps', forearm: 'Lengan bawah',
  abs: 'Perut', obliques: 'Oblique', lowerBack: 'Punggung bawah', glutes: 'Bokong', quads: 'Paha depan',
  hamstrings: 'Paha belakang', calves: 'Betis'
}
