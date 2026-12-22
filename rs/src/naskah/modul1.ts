import type { N, Naskah } from './alat';
import { alfa1, dinding, enzim, nanahReda, oseltamivir, oksigen, parasetamol, ribosom50, steroid } from './obat';

const epitelSehat: N = { s: 'epitel', dari: { debu: 0.6 }, k: 'blok', l: ['silia', 'goblet', 'lendir', 'epitel'], t: 'F2.1.1', j: 'Silia menyapu lendir ke atas' };
const tenggorokSehat = (l = ['uvula', 'tonsil', 'mukosa']): N => ({ s: 'tenggorok', dari: { potong: 2 }, k: 'mulut', l, t: 'F2.0.1', j: 'Tenggorok yang sehat' });
const epitelLuka = { rusak: 0.8, silia: 0.2, lendir: 0.75 };
const faringRadang = { potong: 2, radang: 1, eksudat: 0.9, tonsil: 0.5 };
export default {
  influenza: {
    normal: [epitelSehat, { s: 'dada', dari: { iga: 0, kepala: 1, udara: 1 }, k: 'depan', l: ['trakea', 'paruKa', 'paruKi'], t: 'F2.0.1', j: 'Udara mengalir ke paru' }],
    sakit: [
      { s: 'virus', dari: { jenis: 0, reseptor: 0, tempel: 0 }, p: { tempel: 1 }, k: 'tempel', l: ['virus', 'hema', 'sialat26', 'membran'], t: 'L1', d: 8, tr: 5 },
      { s: 'virus', p: { masuk: 1, salin: 1 }, k: 'inti', l: ['rna', 'polimerase', 'inti'], t: 'L2', d: 9, tr: 5 },
      { s: 'virus', p: { tunas: 1, lepas: 0.55 }, k: 'lepas', l: ['neura', 'sialat', 'baru'], t: 'L3', d: 9, tr: 6 },
      { s: 'epitel', dari: { virus: 0.7, lendir: 0.4 }, p: epitelLuka, k: 'blok', l: ['siliaMati', 'selLepas', 'lendir', 'virus'], t: 'L4', d: 9, tr: 5 },
      { s: 'epitel', p: { saraf: 1 }, k: 'dekat', l: ['saraf', 'selLepas', 'siliaMati'], t: 'P0.1-2', j: 'Saraf batuk terbuka' },
      { s: 'epitel', p: { sitokin: 1, radang: 0.6, saraf: 0.3 }, k: 'bawah', l: ['sitokin', 'kapiler', 'leukosit'], t: 'L5', d: 8 },
      { s: 'otak', dari: { demam: 0 }, p: { demam: 1 }, k: 'samping', l: ['medula', 'pons', 'serebelum'], t: 'P1.1-2', j: 'Sitokin sampai ke otak' },
      { s: 'epitel', dari: { ...epitelLuka, kuman: 0, jenisKuman: 1 }, p: { kuman: 1 }, k: 'blok', l: ['kuman', 'lendir', 'siliaMati'], t: 'P2.0-1', j: 'Kuman lain ikut turun', tr: 5 },
    ],
    terapi: [
      { s: 'virus', dari: { jenis: 0, tempel: 1, masuk: 1, salin: 1, tunas: 1, lepas: 0.6 }, p: { osel: 1, lepas: 0 }, k: 'enzim', l: ['oselta', 'baru', 'membran'], t: 'O1', tr: 5 },
      { s: 'enzim', dari: { jenis: 0, kerja: 1, hambat: 0 }, p: { hambat: 1 }, k: 'depan', l: ['enzim0', 'parasetamol', 'hasil0'], t: 'O0.1', tr: 4 },
      { s: 'epitel', dari: { ...epitelLuka, virus: 0.6, saraf: 0.6 }, p: { rusak: 0, silia: 1, lendir: 0.38, virus: 0, saraf: 0 }, k: 'blok', l: ['silia', 'epitel', 'lendir'], t: 'K', j: 'Epitel pulih', tr: 6 },
    ],
    obat: [
      parasetamol(),
      oseltamivir({ s: 'epitel', dari: { virus: 0.9, rusak: 0.6, silia: 0.4 }, p: { virus: 0.15, rusak: 0.1, silia: 0.9 }, k: 'blok', l: ['virus', 'silia', 'epitel'], tr: 5 }),
      [{ s: 'otak', dari: { sinyal: 1, balas: 1, obat: 0 }, p: { obat: 1 }, k: 'dekat', l: ['pusatBatuk', 'saraf', 'obat'], j: 'Obat sampai di medula', tr: 4 }, { s: 'otak', p: { balas: 0.05 }, k: 'dekat', l: ['pusatBatuk', 'motor', 'saraf'], j: 'Pemicu kecil tidak lagi memicu batuk', tr: 4 }, { s: 'epitel', dari: { lendir: 1, kental: 0.6, silia: 0.5, goblet: 1 }, k: 'blok', l: ['lendir', 'silia', 'goblet'], j: 'Kapan tidak dipakai' }],
      [oksigen({ isi: 0.5, merah: 0.6, udara: 0.4 })[0], { s: 'membran', dari: { o2: 0.35, tebal: 0.5 }, p: { o2: 1.9 }, k: 'depan', l: ['o2', 'udara', 'kapiler'], tr: 4 }],
    ] },
  faringitis: {
    normal: [tenggorokSehat(), { ...epitelSehat, dari: {}, l: ['silia', 'epitel', 'lendir'] }],
    sakit: [
      { s: 'epitel', dari: { kuman: 0, jenisKuman: 1 }, p: { kuman: 1 }, k: 'dekat', l: ['kuman', 'epitel', 'silia'], t: 'L1', d: 8, tr: 5 },
      { s: 'epitel', p: { toksin: 0.9, rusak: 0.6, silia: 0.4 }, k: 'blok', l: ['toksin', 'selLepas', 'kuman'], t: 'L2', d: 8, tr: 5 },
      { s: 'tenggorok', dari: { potong: 2, radang: 0 }, p: { radang: 1 }, k: 'mulut', l: ['edema', 'uvula', 'mukosa'], t: 'L3', d: 8, tr: 5 },
      { s: 'tenggorok', p: { eksudat: 1, tonsil: 0.5, kuman: 0.4 }, k: 'tonsil', l: ['eksudat', 'tonsil', 'uvula'], t: 'L4', d: 8, tr: 5 },
      { s: 'tenggorok', dari: { potong: 1, radang: 1, telan: 0, epiglotis: 0 }, p: { telan: 1, epiglotis: 1 }, k: 'sagitalDekat', l: ['ototFaring', 'makanan', 'epiglotis'], t: 'P0.0-1', j: 'Menelan menekan mukosa bengkak', tr: 6 },
      { s: 'sel', dari: { jenis: 3, antibodi: 0 }, p: { antibodi: 1 }, k: 'depan', l: ['selB', 'antibodi', 'inti'], t: 'L5', d: 8, tr: 5 },
      { s: 'jantung', dari: { antibodi: 0, katup: 0 }, p: { antibodi: 1, katup: 1 }, k: 'katup', l: ['antibodi', 'katupRusak', 'ventrikelKiri'], t: 'P1.1-3', j: 'Antibodi salah sasaran ke katup jantung', tr: 6 },
      { s: 'ginjal', dari: { endap: 0 }, p: { endap: 1, merah: 0.6 }, k: 'depan', l: ['kompleks', 'ginjal', 'piramid'], t: 'P2', j: 'Di ginjal, jalannya berbeda', tr: 5 },
    ],
    terapi: [
      { s: 'bakteri', dari: { obat: 0, sasaran: 0, mikolat: 0, arabino: 0 }, p: { obat: 1, dinding: 0.55, air: 1, bengkak: 1, pecah: 0.6 }, k: 'depan', l: ['dinding', 'obat', 'air', 'pecah'], t: 'O1.0-1', tr: 7 },
      { s: 'tenggorok', dari: { ...faringRadang, kuman: 0.6 }, p: { radang: 0.05, eksudat: 0, tonsil: 0.05, kuman: 0, obat: 1 }, k: 'mulut', l: ['tonsil', 'uvula', 'mukosa'], t: 'O0.1', j: 'Mukosa kembali tenang', tr: 5 },
      { s: 'jantung', dari: { antibodi: 0, katup: 0 }, k: 'katup', l: ['mitral', 'ventrikelKiri', 'atriumKiri'], t: 'O1.2+K.1', j: 'Katup jantung terlindungi' },
    ],
    obat: [
      parasetamol({ s: 'tenggorok', dari: { ...faringRadang, eksudat: 0 }, p: { radang: 0.35, tonsil: 0.2 }, k: 'mulut', l: ['mukosa', 'uvula', 'tonsil'], tr: 4 }),
      dinding({ s: 'jantung', dari: { antibodi: 0, katup: 0 }, k: 'katup', l: ['mitral', 'ventrikelKiri'], j: 'Demam reumatik dicegah' }),
      [{ s: 'pembuluh', dari: { obat: 0 }, p: { obat: 1 }, k: 'depan', l: ['obat', 'darah', 'otot'], j: 'Obat lepas perlahan ke darah', tr: 7 }, { s: 'bakteri', dari: { obat: 0, sasaran: 0, mikolat: 0, arabino: 0 }, p: { obat: 1, dinding: 0.55, air: 1, bengkak: 1, pecah: 0.6 }, k: 'depan', l: ['obat', 'air', 'pecah'], tr: 5 }],
      ribosom50({ s: 'tenggorok', dari: { ...faringRadang, kuman: 1 }, p: { kuman: 0, radang: 0.1, eksudat: 0, tonsil: 0.05 }, k: 'mulut', l: ['mukosa', 'tonsil', 'uvula'], tr: 5 }),
    ] },
  tonsilitis: {
    normal: [{ ...tenggorokSehat(), k: 'tonsil', t: 'D0', j: 'Tonsil di kedua sisi tenggorok' }, { s: 'kripta', dari: { kuman: 0.1 }, k: 'depan', l: ['permukaan', 'kripta', 'epitel', 'folikel'], t: 'D1.0-1', j: 'Permukaan tonsil berlekuk' }],
    sakit: [
      { s: 'kripta', dari: { kuman: 0.1 }, p: { kuman: 1 }, k: 'dekat', l: ['kuman', 'kripta', 'epitel'], t: 'L1', d: 7, tr: 4 },
      { s: 'kripta', p: { tembus: 1 }, k: 'dekat', l: ['kuman', 'epitel'], t: 'L2', d: 7, tr: 4 },
      { s: 'kripta', p: { folikel: 1, pembuluh: 1, merah: 0.8 }, k: 'depan', l: ['folikel', 'pembuluh', 'kripta'], t: 'L3', d: 9, tr: 5 },
      { s: 'tenggorok', dari: { potong: 2, tonsil: 0.1, radang: 0.3 }, p: { tonsil: 1, radang: 1 }, k: 'mulut', l: ['tonsil', 'uvula', 'mukosa'], t: 'P0', j: 'Tonsil membesar, jalan makanan menyempit', tr: 5 },
      { s: 'kripta', dari: { kuman: 1, folikel: 1, merah: 0.8 }, p: { detritus: 1, leuko: 1 }, k: 'depan', l: ['detritus', 'leukosit', 'kripta'], t: 'L4', d: 8, tr: 5 },
      { s: 'kripta', p: { parut: 1 }, k: 'depan', l: ['parut', 'detritus', 'kripta'], t: 'L5+P1.1', tr: 5 },
      { s: 'kripta', p: { biofilm: 1 }, k: 'dekat', l: ['biofilm', 'kuman', 'parut'], t: 'P2', j: 'Kuman bertahan di dalam biofilm', tr: 5 },
    ],
    terapi: [
      { s: 'enzim', dari: { jenis: 1, kerja: 1, hambat: 0 }, p: { hambat: 1 }, k: 'depan', l: ['enzim1', 'klavulanat', 'utuh'], t: 'O3', tr: 5 },
      { s: 'bakteri', dari: { obat: 0, sasaran: 0, mikolat: 0, arabino: 0 }, p: { obat: 1, dinding: 0.55, air: 1, bengkak: 1, pecah: 0.6 }, k: 'depan', l: ['dinding', 'obat', 'pecah'], t: 'O2', tr: 6 },
      { s: 'tenggorok', dari: { potong: 2, radang: 1, tonsil: 1, eksudat: 0.9 }, p: { radang: 0.08, tonsil: 0.15, eksudat: 0 }, k: 'mulut', l: ['tonsil', 'uvula', 'mukosa'], t: 'K.0', j: 'Tonsil mengecil lagi', tr: 5 },
    ],
    obat: [
      parasetamol({ s: 'tenggorok', dari: { potong: 2, radang: 1, tonsil: 1 }, p: { radang: 0.4, tonsil: 0.7 }, k: 'mulut', l: ['tonsil', 'mukosa'], tr: 4 }),
      [{ s: 'enzim', dari: { jenis: 0, kerja: 1, hambat: 0 }, p: { hambat: 1 }, k: 'depan', l: ['enzim0', 'ibuprofen', 'hasil0'], tr: 4 }, { s: 'tenggorok', dari: { potong: 2, radang: 1, tonsil: 1 }, p: { radang: 0.25, tonsil: 0.35 }, k: 'mulut', l: ['tonsil', 'uvula', 'mukosa'], tr: 5 }],
      [...dinding(), nanahReda()],
      [...enzim(1, [], ['klavulanat', 'utuh']), nanahReda()],
      ribosom50(nanahReda()),
    ] },
  laringitis: {
    normal: [{ s: 'tenggorok', dari: { potong: 3, getar: 1, buka: 0.15 }, k: 'pita', l: ['pita', 'glotis', 'aritenoid'], t: 'P0.0', j: 'Pita suara bergetar rapi' }, { s: 'tenggorok', dari: { potong: 1, udara: 1 }, k: 'laring', l: ['pita', 'subglotis', 'krikoid', 'trakea'], t: 'F2.0.1', j: 'Udara melewati laring' }],
    sakit: [
      { s: 'epitel', dari: { virus: 0 }, p: { virus: 1, radang: 0.4 }, k: 'blok', l: ['virus', 'silia', 'epitel'], t: 'L1', d: 7, tr: 4 },
      { s: 'pembuluh', dari: { bocor: 0, bengkak: 0 }, p: { bocor: 1, bengkak: 0.9, merah: 0.7, sitokin: 0.4 }, k: 'depan', l: ['bocor', 'edema', 'darah'], t: 'L2', d: 8, tr: 5 },
      { s: 'tenggorok', dari: { potong: 3, getar: 1, buka: 0.15, pita: 0 }, p: { pita: 1, radang: 0.8 }, k: 'pita', l: ['pitaBengkak', 'glotis', 'aritenoid'], t: 'L3+P0.1', tr: 5 },
      { s: 'tenggorok', dari: { potong: 4, subglotis: 0 }, p: { subglotis: 1, radang: 0.8 }, k: 'subglotis', l: ['krikoid', 'subglotis', 'edema'], t: 'L4', d: 9, tr: 5 },
      { s: 'tenggorok', k: 'subglotis', l: ['krikoid', 'subglotis'], t: 'P1.1-3', j: 'Sempit sedikit, hambatan naik banyak' },
      { s: 'tenggorok', dari: { potong: 1, subglotis: 1, radang: 0.8, udara: 0, putar: 0 }, p: { udara: 1, putar: 1 }, k: 'laring', l: ['stridor', 'subglotis', 'krikoid'], t: 'L5+P2', tr: 4 },
    ],
    terapi: [
      { s: 'tenggorok', dari: { potong: 4, subglotis: 1, radang: 0.9, obat: 0 }, p: { obat: 1, subglotis: 0.35 }, k: 'subglotis', l: ['subglotis', 'krikoid', 'obat'], t: 'O3', tr: 5 },
      { s: 'tenggorok', p: { subglotis: 0.05, radang: 0.05, obat: 0 }, k: 'subglotis', l: ['subglotis', 'krikoid'], t: 'O2.0-1', tr: 6 },
      { s: 'tenggorok', dari: { potong: 1, udara: 1, putar: 0.6, subglotis: 0.4, radang: 0.4 }, p: { putar: 0, subglotis: 0, radang: 0, laju: 0.8 }, k: 'laring', l: ['udara', 'pita', 'trakea'], t: 'K', j: 'Anak tenang, udara lewat lagi', tr: 5 },
    ],
    obat: [
      [{ s: 'tenggorok', dari: { potong: 3, getar: 1, buka: 0.1, pita: 1, radang: 0.9, gores: 1 }, k: 'pita', l: ['pitaBengkak', 'glotis'] }, { s: 'tenggorok', p: { getar: 0, buka: 0.9, gores: 0, pita: 0.15, radang: 0.15 }, k: 'pita', l: ['pita', 'glotis'], tr: 5 }, { s: 'tenggorok', dari: { potong: 3, getar: 0.6, buka: 0.02, pita: 0.4, radang: 0.5, gores: 0.8 }, k: 'pita', l: ['pita', 'aritenoid'], j: 'Berbisik tidak menolong' }],
      [{ s: 'tenggorok', dari: { potong: 1, asam: 1, radang: 0.8, pita: 0.6 }, k: 'sagitalDekat', l: ['asam', 'pita', 'epiglotis'] }, { s: 'kanal', dari: { jenis: 2, ion: 1, blok: 0 }, p: { blok: 1, ion: 0.1 }, k: 'depan', l: ['pompa', 'asam', 'obat'], tr: 4 }, { s: 'tenggorok', dari: { potong: 1, asam: 1, radang: 0.8, pita: 0.6 }, p: { asam: 0, radang: 0.1, pita: 0.1 }, k: 'sagitalDekat', l: ['pita', 'epiglotis'], tr: 5 }],
      [{ s: 'tenggorok', dari: { potong: 4, subglotis: 1, radang: 0.9 }, k: 'subglotis', l: ['subglotis', 'krikoid', 'edema'] }, { s: 'pembuluh', dari: { bocor: 1, bengkak: 0.9, sitokin: 0.8, merah: 0.8, kortison: 0 }, p: { kortison: 1, bocor: 0, bengkak: 0.15, sitokin: 0.05, merah: 0.1 }, k: 'depan', l: ['obat', 'rapat', 'edema', 'sitokin'], tr: 5 }, { s: 'tenggorok', dari: { potong: 4, subglotis: 1, radang: 0.9 }, p: { subglotis: 0.05, radang: 0.05 }, k: 'subglotis', l: ['subglotis', 'krikoid'], tr: 6 }],
      alfa1({ s: 'tenggorok', dari: { potong: 4, subglotis: 1, radang: 0.9 }, p: { subglotis: 0.3, radang: 0.3, obat: 1 }, k: 'subglotis', l: ['subglotis', 'krikoid'], tr: 5 }),
    ] },
  difteri: {
    normal: [tenggorokSehat(), { s: 'ribosom', dari: { blok50: 0, blok30: 0, manusia: 1 }, k: 'depan', l: ['ribosomSel', 'mrna', 'protein'], t: 'P1.0', j: 'Sel sehat terus membuat protein' }],
    sakit: [
      { s: 'epitel', dari: { kuman: 0, jenisKuman: 0 }, p: { kuman: 1 }, k: 'blok', l: ['kuman', 'epitel', 'kapiler'], t: 'L1', d: 8, tr: 5 },
      { s: 'epitel', p: { toksin: 1, racunSerap: 1 }, k: 'dekat', l: ['toksin', 'kuman', 'epitel'], t: 'L2', d: 8, tr: 5 },
      { s: 'ribosom', dari: { manusia: 1, blok50: 0 }, p: { blok50: 1 }, k: 'dekat', l: ['toksinA', 'berhenti', 'ribosomSel'], t: 'L3', d: 8, tr: 4 },
      { s: 'epitel', dari: { kuman: 1, toksin: 0.4, rusak: 0.4 }, p: { selaput: 1, rusak: 0.7, silia: 0.1 }, k: 'blok', l: ['selaput', 'kuman', 'selLepas'], t: 'L4', d: 8, tr: 5 },
      { s: 'tenggorok', dari: { potong: 2, radang: 0.7, selaput: 0 }, p: { selaput: 1, radang: 1, tonsil: 0.5 }, k: 'mulut', l: ['selaput', 'tonsil', 'uvula'], t: 'P0', j: 'Selaput melekat erat', tr: 5 },
      { s: 'pembuluh', dari: { toksin: 0 }, p: { toksin: 1, serap: 1 }, k: 'depan', l: ['toksin', 'darah', 'sel'], t: 'L5', d: 8, tr: 5 },
      { s: 'jantung', dari: { toksin: 0, lemah: 0, pompa: 1 }, p: { toksin: 1, rusak: 0.8, lemah: 0.8 }, k: 'kiri', l: ['toksin', 'otot', 'ventrikelKiri'], t: 'P1.1-2', j: 'Jantung dan saraf paling sering rusak', tr: 6 },
    ],
    terapi: [
      { s: 'pembuluh', dari: { toksin: 1, serap: 0.2, antitoksin: 0 }, p: { antitoksin: 1 }, k: 'depan', l: ['antitoksin', 'toksin', 'darah'], t: 'O0.0', tr: 5 },
      { s: 'pembuluh', dari: { toksin: 1, serap: 1, antitoksin: 1 }, k: 'serong', l: ['selKena', 'antitoksin', 'toksin'], t: 'P2', j: 'Yang sudah di dalam sel tidak tertangkap' },
      { s: 'ribosom', dari: { manusia: 0, blok50: 0 }, p: { blok50: 1 }, k: 'dekat', l: ['obat50', 'berhenti', '50s'], t: 'O1', tr: 4 },
      { s: 'tenggorok', dari: { potong: 2, radang: 1, selaput: 1, tonsil: 0.5 }, p: { selaput: 0, radang: 0.1, tonsil: 0.05 }, k: 'mulut', l: ['tonsil', 'uvula', 'mukosa'], t: 'K', j: 'Makin cepat diberi, makin sedikit yang rusak', tr: 6 },
    ],
    obat: [
      [{ s: 'pembuluh', dari: { toksin: 1, serap: 0.2, antitoksin: 0 }, p: { antitoksin: 1 }, k: 'depan', l: ['antitoksin', 'toksin', 'darah'], j: 'Toksin ditangkap di darah', tr: 5 }, { s: 'pembuluh', dari: { toksin: 1, serap: 1, antitoksin: 1 }, k: 'serong', l: ['selKena', 'antitoksin'], j: 'Yang sudah masuk tidak bisa ditarik' }],
      [...ribosom50().slice(0, 1), { s: 'ribosom', p: { blok50: 1 }, k: 'dekat', l: ['obat50', 'berhenti', '50s'], tr: 4 }, { s: 'epitel', dari: { kuman: 1, jenisKuman: 0, toksin: 1, selaput: 0.6 }, p: { kuman: 0.05, toksin: 0, selaput: 0.1 }, k: 'blok', l: ['kuman', 'toksin', 'epitel'], tr: 5 }],
      steroid({ s: 'tenggorok', dari: { potong: 1, radang: 1, subglotis: 1, udara: 1, putar: 1 }, p: { radang: 0.15, subglotis: 0.1, putar: 0 }, k: 'laring', l: ['subglotis', 'udara', 'trakea'], tr: 5 }),
      alfa1({ s: 'bronkus', dari: { kontraksi: 1, bengkak: 0.7, merah: 0.6 }, p: { kontraksi: 0.05, bengkak: 0.1, merah: 0.1, obat: 1 }, k: 'potong', l: ['otot', 'lumen', 'obat'], tr: 5 }),
    ] },
} satisfies Record<string, Naskah>;
