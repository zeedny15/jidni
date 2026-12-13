import { describe, expect, it } from 'vitest';
import { setup, TestRng } from './helpers';
import { applyAction, createGame, computeRankings, diseaseRent, pickVariant, viewFor, wealthOf } from '../src/engine/engine';
import { CASE_VARIANTS, CLINICAL_CASES, DISEASES, caseText } from '../src/engine/data';

describe('Persiapan permainan', () => {
  it('2 pemain: 1.500 koin dan semua pion di petak Mulai', () => {
    const g = setup(2);
    expect(g.state.players).toHaveLength(2);
    for (const p of g.state.players) {
      expect(p.coins).toBe(1500);
      expect(p.position).toBe(0);
    }
  });

  it('6 pemain didukung; 1 atau 7 pemain ditolak', () => {
    expect(setup(6).state.players).toHaveLength(6);
    const ctx = { now: 0, rng: Math.random };
    const mk = (n: number) => Array.from({ length: n }, (_, i) => ({ id: 'x' + i, name: 'X', avatar: 'a', pawn: 'kapsul' }));
    expect(() => createGame('a', mk(1), {}, ctx)).toThrow();
    expect(() => createGame('a', mk(7), {}, ctx)).toThrow();
  });

  it('pemain dengan lemparan tertinggi memulai; seri dilempar ulang', () => {
    const rng = new TestRng();
    const ctx = () => ({ now: 0, rng: rng.fn });
    const players = ['a', 'b', 'c'].map((id) => ({ id, name: id, avatar: 'x', pawn: 'kapsul' }));
    let s = createGame('g', players, {}, ctx());
    expect(s.stage).toBe('initialRoll');
    const roll = (id: string, d1: number, d2: number) => {
      rng.dice(d1, d2);
      const r = applyAction(s, id, { type: 'ROLL_ORDER' }, ctx());
      if (!r.ok) throw new Error(r.error);
      s = r.state;
    };
    roll('a', 6, 5);
    roll('b', 2, 2);
    roll('c', 5, 6); // seri 11 dengan a
    expect(s.stage).toBe('initialRoll');
    expect(Object.keys(s.orderRolls).sort()).toEqual(['a', 'c']);
    roll('a', 1, 1);
    roll('c', 3, 3);
    expect(s.stage).toBe('preRoll');
    expect(s.players[s.current].id).toBe('c');
  });
});

describe('Giliran & pergerakan', () => {
  it('pion maju sesuai total dua dadu dan giliran berpindah searah jarum jam', () => {
    const g = setup(3);
    g.act('p1', { type: 'ROLL' }, 3, 4); // ke 7 (Kesempatan)
    expect(g.p('p1').position).toBe(7);
    // selesaikan apa pun yang terjadi
    if (g.state.pending?.kind === 'question') g.answer(false);
    if (g.state.pending?.kind === 'buyOffer') g.act('p1', { type: 'DECLINE_BUY' });
    g.act('p1', { type: 'END_TURN' });
    expect(g.current().id).toBe('p2');
  });

  it('tidak boleh bertindak di luar giliran', () => {
    const g = setup(2);
    const r = g.tryAct('p2', { type: 'ROLL' });
    expect(r.ok).toBe(false);
  });

  it('melewati Mulai mendapat 200 koin; berhenti tepat di Mulai juga 200 (tidak ganda)', () => {
    const g = setup(2);
    g.place('p1', 38);
    g.act('p1', { type: 'ROLL' }, 1, 3); // 38 + 4 = 42 → 2 (Kasus Klinis)
    expect(g.p('p1').position).toBe(2);
    expect(g.p('p1').coins).toBe(1700);
    g.answer(true); // +50
    expect(g.p('p1').coins).toBe(1750);

    const h = setup(2);
    h.place('p1', 36);
    h.act('p1', { type: 'ROLL' }, 1, 3); // tepat di Mulai
    expect(h.p('p1').position).toBe(0);
    expect(h.p('p1').coins).toBe(1700);
  });

  it('dadu kembar memberi lemparan tambahan; kembar 3x berturut-turut masuk isolasi', () => {
    const g = setup(2);
    g.act('p1', { type: 'ROLL' }, 2, 2); // ke 4 Biaya Ujian (bayar 100)
    expect(g.state.canRollAgain).toBe(true);
    expect(g.tryAct('p1', { type: 'END_TURN' }).ok).toBe(false);
    g.act('p1', { type: 'ROLL' }, 3, 3); // ke 10 (berkunjung)
    expect(g.p('p1').position).toBe(10);
    g.act('p1', { type: 'ROLL' }, 1, 1); // kembar ketiga
    expect(g.p('p1').position).toBe(10);
    expect(g.p('p1').inIsolation).toBe(true);
    expect(g.state.canRollAgain).toBe(false);
    g.act('p1', { type: 'END_TURN' });
    expect(g.current().id).toBe('p2');
  });
});

describe('Petak penyakit belum dimiliki', () => {
  it('menarik kartu kasus klinis penyakit tersebut; benar → boleh membeli', () => {
    const g = setup(2);
    g.act('p1', { type: 'ROLL' }, 1, 5); // ke 6 Asma
    const pend = g.state.pending!;
    expect(pend.kind).toBe('question');
    if (pend.kind !== 'question') return;
    expect(CLINICAL_CASES.find((c) => c.no === pend.q.cardNo)!.diseaseId).toBe('asma');
    expect(pend.q.examinerId).toBe('p2'); // pemain di sebelah kiri menjadi penguji
    g.act('p1', { type: 'SUBMIT_ANSWER', text: 'inflamasi dan bronkokonstriksi' });
    expect(g.tryAct('p1', { type: 'JUDGE', correct: true }).ok).toBe(false); // tidak boleh menilai diri sendiri
    g.act('p2', { type: 'JUDGE', correct: true });
    g.act('p1', { type: 'CONTINUE' });
    expect(g.state.pending?.kind).toBe('buyOffer');
    g.act('p1', { type: 'BUY' });
    expect(g.state.properties[6].owner).toBe('p1');
    expect(g.p('p1').coins).toBe(1400);
    expect(g.p('p1').stats.correct).toBe(1);
  });

  it('salah → tidak dapat membeli pada giliran itu', () => {
    const g = setup(2);
    g.act('p1', { type: 'ROLL' }, 1, 5);
    g.answer(false);
    expect(g.state.pending).toBeNull();
    expect(g.state.properties[6].owner).toBeNull();
    expect(g.p('p1').coins).toBe(1500);
    expect(g.p('p1').stats.wrong).toBe(1);
    expect(g.tryAct('p1', { type: 'BUY' }).ok).toBe(false);
  });

  it('mode pilihan ganda: 4 pilihan, satu kunci benar, dinilai otomatis', () => {
    const g = setup(2, { answerMode: 'choice' });
    g.act('p1', { type: 'ROLL' }, 1, 5);
    const pend = g.state.pending!;
    if (pend.kind !== 'question') throw new Error();
    expect(pend.q.options).toHaveLength(4);
    const key = caseText(pend.q.cardNo, pend.q.variant).answer;
    expect(pend.q.options![pend.q.correctOption!]).toBe(key);
    // pengecoh diambil dari penyakit kelompok sistem organ lain
    const keys = (no: number) => Array.from({ length: CASE_VARIANTS }, (_, v) => caseText(no, v).answer);
    const groupOf = (no: number) => DISEASES.find((d) => d.id === CLINICAL_CASES.find((c) => c.no === no)!.diseaseId)!.group;
    for (const [i, opt] of pend.q.options!.entries()) {
      if (i === pend.q.correctOption) continue;
      const src = CLINICAL_CASES.find((c) => keys(c.no).includes(opt))!;
      expect(src.no).not.toBe(pend.q.cardNo);
      expect(groupOf(src.no)).not.toBe(groupOf(pend.q.cardNo));
    }
    // Kunci pilihan disembunyikan dari tampilan klien
    const v = viewFor(g.state, 'p1');
    expect(v.pending?.kind === 'question' && v.pending.q.correctOption).toBeNull();
    g.act('p1', { type: 'SUBMIT_ANSWER', choice: pend.q.correctOption! });
    expect(g.state.pending?.kind === 'question' && g.state.pending.q.result).toBe(true);
  });
});

describe('Sewa petak penyakit', () => {
  it('sewa dasar 10%; menjawab benar memotong sewa 50%', () => {
    const g = setup(2);
    g.own('p2', 39); // Osteoporosis 400 → sewa 40
    g.place('p1', 33);
    g.act('p1', { type: 'ROLL' }, 2, 4);
    expect(g.state.pending).toMatchObject({ kind: 'rentOffer', fullRent: 40 });
    g.act('p1', { type: 'RENT_ANSWER' });
    g.answer(true);
    expect(g.p('p1').coins).toBe(1480);
    expect(g.p('p2').coins).toBe(1520);
  });

  it('menjawab salah → sewa penuh; atau memilih langsung bayar penuh', () => {
    const g = setup(2);
    g.own('p2', 39);
    g.place('p1', 33);
    g.act('p1', { type: 'ROLL' }, 2, 4);
    g.act('p1', { type: 'RENT_ANSWER' });
    g.answer(false);
    expect(g.p('p1').coins).toBe(1460);

    const h = setup(2);
    h.own('p2', 37); // AR 350 → 35
    h.place('p1', 33);
    h.act('p1', { type: 'ROLL' }, 1, 3);
    h.act('p1', { type: 'RENT_PAY_FULL' });
    expect(h.p('p1').coins).toBe(1465);
    expect(h.p('p2').stats.rentReceived).toBe(35);
  });

  it('potongan 50% dibulatkan ke atas untuk sewa ganjil (35 → 18)', () => {
    const g = setup(2);
    g.own('p2', 37);
    g.place('p1', 33);
    g.act('p1', { type: 'ROLL' }, 1, 3);
    g.act('p1', { type: 'RENT_ANSWER' });
    g.answer(true);
    expect(g.p('p1').coins).toBe(1500 - 18);
  });

  it('menguasai satu kelompok → sewa 20%; modul +20% per modul; 4 modul = 100%; sertifikat = 150%', () => {
    const g = setup(2);
    g.own('p2', 37, 39);
    const s = g.state;
    expect(diseaseRent(s, 39)).toBe(80);
    s.properties[39].modules = 1;
    expect(diseaseRent(s, 39)).toBe(160);
    s.properties[39].modules = 3;
    expect(diseaseRent(s, 39)).toBe(320);
    s.properties[39].modules = 4;
    expect(diseaseRent(s, 39)).toBe(400);
    s.properties[39].modules = 0;
    s.properties[39].certificate = true;
    expect(diseaseRent(s, 39)).toBe(600);
  });

  it('petak tergadai tidak menghasilkan sewa', () => {
    const g = setup(2);
    g.own('p2', 39);
    g.state.properties[39].mortgaged = true;
    g.place('p1', 33);
    g.act('p1', { type: 'ROLL' }, 2, 4);
    expect(g.state.pending).toBeNull();
    expect(g.p('p1').coins).toBe(1500);
  });
});

describe('Modul Pemahaman & Sertifikat Kompetensi', () => {
  it('modul hanya bila menguasai kelompok, biaya sesuai kelompok, dan harus merata', () => {
    const g = setup(2);
    g.own('p1', 1); // hanya IMA
    expect(g.tryAct('p1', { type: 'BUILD', square: 1 }).ok).toBe(false);
    g.own('p1', 3);
    g.act('p1', { type: 'BUILD', square: 1 });
    expect(g.p('p1').coins).toBe(1450); // kelompok 1 = 50
    expect(g.tryAct('p1', { type: 'BUILD', square: 1 }).ok).toBe(false); // tidak merata
    g.act('p1', { type: 'BUILD', square: 3 });
    g.act('p1', { type: 'BUILD', square: 1 });
    expect(g.state.properties[1].modules).toBe(2);
    expect(g.state.bank.modules).toBe(32 - 3);
  });

  it('biaya modul per kelompok: 50/50/100/100/150/150/200/200', () => {
    const groups: [number[], number][] = [
      [[1, 3], 50], [[6, 8, 9], 50], [[11, 13, 14], 100], [[16, 18, 19], 100],
      [[21, 23, 24], 150], [[26, 27, 29], 150], [[31, 32, 34], 200], [[37, 39], 200],
    ];
    for (const [sqs, cost] of groups) {
      const g = setup(2);
      g.p('p1').coins = 5000;
      g.own('p1', ...sqs);
      g.act('p1', { type: 'BUILD', square: sqs[0] });
      expect(g.p('p1').coins).toBe(5000 - cost);
    }
  });

  it('4 modul dapat ditukar menjadi sertifikat tanpa biaya; modul kembali ke bank', () => {
    const g = setup(2);
    g.p('p1').coins = 5000;
    g.own('p1', 1, 3);
    for (let k = 0; k < 4; k++) {
      g.act('p1', { type: 'BUILD', square: 1 });
      g.act('p1', { type: 'BUILD', square: 3 });
    }
    expect(g.p('p1').coins).toBe(5000 - 8 * 50);
    expect(g.tryAct('p1', { type: 'BUILD', square: 1 }).ok).toBe(false); // maksimal 4
    g.act('p1', { type: 'CERTIFY', square: 1 });
    expect(g.p('p1').coins).toBe(5000 - 400); // tanpa biaya tambahan
    expect(g.state.properties[1]).toMatchObject({ certificate: true, modules: 0 });
    expect(g.state.bank).toEqual({ modules: 32 - 4, certificates: 11 });
    expect(diseaseRent(g.state, 1)).toBe(90); // 150% dari 60
    expect(g.state.events.some((e) => e.type === 'certificate')).toBe(true);
  });

  it('token modul terbatas 32 sesuai komponen fisik', () => {
    const g = setup(2);
    g.p('p1').coins = 1e6;
    g.own('p1', 1, 3);
    g.state.bank.modules = 1;
    g.act('p1', { type: 'BUILD', square: 1 });
    expect(g.tryAct('p1', { type: 'BUILD', square: 3 }).ok).toBe(false);
  });

  it('menjual modul mengembalikan 50% biaya dan harus merata', () => {
    const g = setup(2);
    g.own('p1', 1, 3);
    g.act('p1', { type: 'BUILD', square: 1 });
    g.act('p1', { type: 'BUILD', square: 3 });
    g.act('p1', { type: 'BUILD', square: 1 });
    expect(g.tryAct('p1', { type: 'SELL_BUILDING', square: 3 }).ok).toBe(false);
    g.act('p1', { type: 'SELL_BUILDING', square: 1 });
    expect(g.p('p1').coins).toBe(1500 - 150 + 25);
  });

  it('membeli petak terakhir suatu kelompok memicu animasi penguasaan sistem organ', () => {
    const g = setup(2);
    g.own('p1', 1);
    g.place('p1', 0);
    g.act('p1', { type: 'ROLL' }, 1, 2); // ke 3 Gagal Jantung
    g.answer(true);
    g.act('p1', { type: 'BUY' });
    expect(g.state.events.some((e) => e.type === 'groupComplete' && e.group === 1)).toBe(true);
  });
});

describe('Laboratorium & fasilitas', () => {
  it('dibeli tanpa soal seharga 200 (lab) / 150 (fasilitas)', () => {
    const g = setup(2);
    g.act('p1', { type: 'ROLL' }, 2, 3); // ke 5 Lab Hematologi
    expect(g.state.pending).toMatchObject({ kind: 'buyOffer', square: 5 });
    g.act('p1', { type: 'BUY' });
    expect(g.p('p1').coins).toBe(1300);
    g.act('p1', { type: 'END_TURN' });
    g.place('p2', 8);
    g.act('p2', { type: 'ROLL' }, 1, 3); // ke 12 Radiologi
    expect(g.state.pending).toMatchObject({ kind: 'buyOffer', square: 12 });
    g.act('p2', { type: 'BUY' });
    expect(g.p('p2').coins).toBe(1350);
  });

  it('sewa lab 25/50/100/200 menurut jumlah lab dimiliki', () => {
    for (const [labs, rent] of [[[5], 25], [[5, 15], 50], [[5, 15, 25], 100], [[5, 15, 25, 35], 200]] as [number[], number][]) {
      const g = setup(2);
      g.own('p2', ...labs);
      g.place('p1', 1);
      g.act('p1', { type: 'ROLL' }, 1, 3); // ke 5
      expect(g.p('p1').coins).toBe(1500 - rent);
      expect(g.p('p2').coins).toBe(1500 + rent);
    }
  });

  it('sewa fasilitas 4× mata dadu (satu) atau 10× (keduanya)', () => {
    const g = setup(2);
    g.own('p2', 12);
    g.place('p1', 7);
    g.act('p1', { type: 'ROLL' }, 1, 4); // ke 12, total 5
    expect(g.p('p1').coins).toBe(1500 - 20);

    const h = setup(2);
    h.own('p2', 12, 28);
    h.place('p1', 7);
    h.act('p1', { type: 'ROLL' }, 1, 4);
    expect(h.p('p1').coins).toBe(1500 - 50);
  });
});

describe('Petak kasus klinis, biaya, istirahat', () => {
  it('kasus klinis: benar +50, salah −25', () => {
    const g = setup(2);
    g.act('p1', { type: 'ROLL' }, 1, 1); // ke 2
    g.answer(true);
    expect(g.p('p1').coins).toBe(1550);
    g.act('p1', { type: 'ROLL' }, 6, 6); // dadu kembar sebelumnya → ke 14?
  });

  it('kasus klinis salah membayar 25', () => {
    const g = setup(2);
    g.place('p1', 12);
    g.act('p1', { type: 'ROLL' }, 2, 3); // ke 17
    g.answer(false);
    expect(g.p('p1').coins).toBe(1475);
  });

  it('kartu kasus klinis diambil dari tumpukan teracak 22 kartu', () => {
    const g = setup(2);
    const top = g.state.clinicalDeck[0];
    g.place('p1', 31);
    g.act('p1', { type: 'ROLL' }, 1, 1); // ke 33
    expect(g.state.pending?.kind === 'question' && g.state.pending.q.cardNo).toBe(top);
    expect(g.state.clinicalDeck).toHaveLength(22);
  });

  it('Biaya Praktikum 200 dan Biaya Ujian 100', () => {
    const g = setup(2);
    g.act('p1', { type: 'ROLL' }, 1, 3); // ke 4
    expect(g.p('p1').coins).toBe(1400);
    const h = setup(2);
    h.place('p1', 33);
    h.act('p1', { type: 'ROLL' }, 2, 3); // ke 38
    expect(h.p('p1').coins).toBe(1300);
  });

  it('Ruang Istirahat Jaga tidak mendapat/membayar apa pun', () => {
    const g = setup(2);
    g.place('p1', 15);
    g.act('p1', { type: 'ROLL' }, 2, 3);
    expect(g.p('p1').position).toBe(20);
    expect(g.p('p1').coins).toBe(1500);
    expect(g.state.pending).toBeNull();
  });
});

describe('Ruang Isolasi', () => {
  it('mendarat di Masuk Isolasi → langsung ke Ruang Isolasi tanpa melewati Mulai', () => {
    const g = setup(2);
    g.place('p1', 26);
    g.act('p1', { type: 'ROLL' }, 1, 3);
    expect(g.p('p1')).toMatchObject({ position: 10, inIsolation: true, coins: 1500 });
  });

  it('keluar dengan membayar 50 koin lalu melempar dadu', () => {
    const g = setup(2);
    g.p('p1').inIsolation = true;
    g.place('p1', 10);
    g.act('p1', { type: 'ISO_PAY' });
    expect(g.p('p1')).toMatchObject({ inIsolation: false, coins: 1450 });
    g.act('p1', { type: 'ROLL' }, 4, 6); // ke 20
    expect(g.p('p1').position).toBe(20);
  });

  it('keluar dengan kartu Bebas Isolasi', () => {
    const g = setup(2);
    g.p('p1').inIsolation = true;
    g.p('p1').hasFreeIsolationCard = true;
    g.place('p1', 10);
    g.act('p1', { type: 'ISO_USE_CARD' });
    expect(g.p('p1')).toMatchObject({ inIsolation: false, hasFreeIsolationCard: false, coins: 1500 });
    expect(g.state.chanceDeck).toContain(9);
  });

  it('keluar dengan menjawab benar kartu kasus klinis', () => {
    const g = setup(2);
    g.p('p1').inIsolation = true;
    g.place('p1', 10);
    g.act('p1', { type: 'ISO_ANSWER' });
    g.answer(true);
    expect(g.p('p1').inIsolation).toBe(false);
    expect(g.state.stage).toBe('preRoll');
    g.act('p1', { type: 'ROLL' }, 3, 4);
    expect(g.p('p1').position).toBe(17);
  });

  it('jawaban salah: tetap di isolasi, giliran selesai', () => {
    const g = setup(2);
    g.p('p1').inIsolation = true;
    g.place('p1', 10);
    g.act('p1', { type: 'ISO_ANSWER' });
    g.answer(false);
    expect(g.p('p1').inIsolation).toBe(true);
    expect(g.tryAct('p1', { type: 'ROLL' }).ok).toBe(false);
    g.act('p1', { type: 'END_TURN' });
    expect(g.current().id).toBe('p2');
  });

  it('keluar dengan dadu kembar dan langsung bergerak (tanpa lemparan tambahan)', () => {
    const g = setup(2);
    g.p('p1').inIsolation = true;
    g.place('p1', 10);
    g.act('p1', { type: 'ROLL' }, 5, 5); // ke 20
    expect(g.p('p1')).toMatchObject({ inIsolation: false, position: 20 });
    expect(g.state.canRollAgain).toBe(false);
  });

  it('batas maksimal tiga giliran: pada giliran ketiga gagal wajib bayar 50 dan maju', () => {
    const g = setup(2);
    g.p('p1').inIsolation = true;
    g.place('p1', 10);
    for (let turn = 1; turn <= 2; turn++) {
      g.act('p1', { type: 'ROLL' }, 1, 2);
      expect(g.p('p1').inIsolation).toBe(true);
      g.act('p1', { type: 'END_TURN' });
      g.act('p2', { type: 'ROLL' }, 1, 3); // p2 ke 4/8.. selesaikan
      if (g.state.pending?.kind === 'question') g.answer(false);
      if (g.state.pending?.kind === 'buyOffer') g.act('p2', { type: 'DECLINE_BUY' });
      if (g.state.pending?.kind === 'rentOffer') g.act('p2', { type: 'RENT_PAY_FULL' });
      g.act('p2', { type: 'END_TURN' });
    }
    const coins = g.p('p1').coins;
    g.act('p1', { type: 'ROLL' }, 4, 6); // giliran ketiga gagal → bayar 50, maju 10 → 20
    expect(g.p('p1')).toMatchObject({ inIsolation: false, position: 20, coins: coins - 50 });
  });

  it('kartu Kesempatan #10 mengirim ke isolasi tanpa melewati Mulai', () => {
    const g = setup(2);
    g.state.chanceDeck = [10, ...g.state.chanceDeck.filter((x) => x !== 10)];
    g.place('p1', 32);
    g.act('p1', { type: 'ROLL' }, 1, 3); // ke 36 Kesempatan
    expect(g.p('p1')).toMatchObject({ position: 10, inIsolation: true, coins: 1500 });
  });
});

describe('10 Kartu Kesempatan', () => {
  const draw = (cardNo: number, n = 3, from = 3, d: [number, number] = [2, 2]) => {
    const g = setup(n);
    g.state.chanceDeck = [cardNo, ...g.state.chanceDeck.filter((x) => x !== cardNo)];
    g.place('p1', from);
    g.act('p1', { type: 'ROLL' }, ...d); // 3 + 4 = 7 (Kesempatan)
    return g;
  };

  it('#1 asisten praktikum +100', () => expect(draw(1).p('p1').coins).toBe(1600));
  it('#2 beasiswa prestasi +150', () => expect(draw(2).p('p1').coins).toBe(1650));
  it('#3 jaga malam: lewati satu giliran', () => {
    const g = draw(3, 3, 3, [1, 3]);
    g.act('p1', { type: 'END_TURN' });
    expect(g.current().id).toBe('p2');
    g.act('p2', { type: 'ROLL' }, 1, 3);
    g.act('p2', { type: 'END_TURN' });
    g.act('p3', { type: 'ROLL' }, 1, 3);
    g.act('p3', { type: 'END_TURN' });
    expect(g.current().id).toBe('p2'); // p1 dilewati
    expect(g.p('p1').skipTurns).toBe(0);
  });
  it('#4 maju ke Mulai dan terima 200', () => {
    const g = draw(4);
    expect(g.p('p1')).toMatchObject({ position: 0, coins: 1700 });
  });
  it('#5 maju ke laboratorium terdekat; bayar sewa jika milik pemain lain', () => {
    const g = draw(5);
    g.own('p2', 15);
    // dari 7 → lab terdekat = 15 (Lab Kimia Klinik), tetapi kepemilikan diatur setelah draw; uji ulang:
    const h = setup(2);
    h.own('p2', 15);
    h.state.chanceDeck = [5, ...h.state.chanceDeck.filter((x) => x !== 5)];
    h.place('p1', 3);
    h.act('p1', { type: 'ROLL' }, 1, 3);
    expect(h.p('p1').position).toBe(15);
    expect(h.p('p1').coins).toBe(1475);
    expect(g.p('p1').position).toBe(15);
    expect(g.state.pending).toMatchObject({ kind: 'buyOffer', square: 15 });
  });
  it('#5 dari petak Kesempatan 36 → Lab Hematologi melewati Mulai (+200)', () => {
    const g = setup(2);
    g.state.chanceDeck = [5, ...g.state.chanceDeck.filter((x) => x !== 5)];
    g.place('p1', 32);
    g.act('p1', { type: 'ROLL' }, 1, 3);
    expect(g.p('p1').position).toBe(5);
    expect(g.p('p1').coins).toBe(1700);
  });
  it('#6 mundur 3 petak (7 → 4 Biaya Ujian)', () => {
    const g = draw(6);
    expect(g.p('p1').position).toBe(4);
    expect(g.p('p1').coins).toBe(1400);
  });
  it('#7 bayar 50 untuk buku ajar', () => expect(draw(7).p('p1').coins).toBe(1450));
  it('#8 terima 20 dari setiap pemain lain', () => {
    const g = draw(8, 4);
    expect(g.p('p1').coins).toBe(1560);
    for (const id of ['p2', 'p3', 'p4']) expect(g.p(id).coins).toBe(1480);
  });
  it('#9 disimpan sebagai Bebas Isolasi (dikeluarkan dari tumpukan)', () => {
    const g = draw(9);
    expect(g.p('p1').hasFreeIsolationCard).toBe(true);
    expect(g.state.chanceDeck).not.toContain(9);
    expect(g.state.chanceDeck).toHaveLength(9);
  });
  it('#10 langsung ke Ruang Isolasi', () => expect(draw(10).p('p1').inIsolation).toBe(true));
  it('kartu diacak dan dikembalikan ke bawah tumpukan', () => {
    const g = draw(1);
    expect(g.state.chanceDeck[g.state.chanceDeck.length - 1]).toBe(1);
    expect(g.state.chanceDeck).toHaveLength(10);
  });
});

describe('Gadai & kebangkrutan', () => {
  it('gadai = 50% harga beli; tebus = nilai gadai + 10%', () => {
    const g = setup(2);
    g.own('p1', 39);
    g.act('p1', { type: 'MORTGAGE', square: 39 });
    expect(g.p('p1').coins).toBe(1700);
    g.act('p1', { type: 'UNMORTGAGE', square: 39 });
    expect(g.p('p1').coins).toBe(1700 - 220);
    g.own('p1', 1);
    g.act('p1', { type: 'MORTGAGE', square: 1 }); // 30
    g.act('p1', { type: 'UNMORTGAGE', square: 1 }); // 33
    expect(g.p('p1').coins).toBe(1480 + 30 - 33);
  });

  it('tidak dapat menggadaikan bila kelompok masih memiliki bangunan', () => {
    const g = setup(2);
    g.own('p1', 1, 3);
    g.act('p1', { type: 'BUILD', square: 1 });
    expect(g.tryAct('p1', { type: 'MORTGAGE', square: 3 }).ok).toBe(false);
  });

  it('kekurangan koin → fase pelunasan; boleh gadai lalu bayar', () => {
    const g = setup(2);
    g.p('p1').coins = 10;
    g.own('p1', 39);
    g.own('p2', 37);
    g.place('p1', 33);
    g.act('p1', { type: 'ROLL' }, 1, 3); // sewa AR 35
    g.act('p1', { type: 'RENT_PAY_FULL' });
    expect(g.state.pending?.kind).toBe('debt');
    expect(g.tryAct('p1', { type: 'DECLARE_BANKRUPTCY' }).ok).toBe(false); // aset masih cukup
    expect(g.tryAct('p1', { type: 'END_TURN' }).ok).toBe(false);
    g.act('p1', { type: 'MORTGAGE', square: 39 });
    g.act('p1', { type: 'PAY_DEBT' });
    expect(g.p('p1').coins).toBe(10 + 200 - 35);
    expect(g.p('p2').coins).toBe(1535);
    expect(g.state.pending).toBeNull();
  });

  it('bangkrut ke pemain lain: seluruh aset diserahkan ke pemain yang menagih', () => {
    const g = setup(3);
    g.p('p1').coins = 5;
    g.own('p1', 1);
    g.state.properties[1].mortgaged = true;
    g.p('p1').hasFreeIsolationCard = true;
    g.own('p2', 39);
    g.place('p1', 33);
    g.act('p1', { type: 'ROLL' }, 2, 4); // Osteoporosis 40
    g.act('p1', { type: 'RENT_PAY_FULL' });
    expect(g.liq('p1')).toBeLessThan(40);
    g.act('p1', { type: 'DECLARE_BANKRUPTCY' });
    expect(g.p('p1').bankrupt).toBe(true);
    expect(g.p('p2').coins).toBe(1505);
    expect(g.state.properties[1].owner).toBe('p2');
    expect(g.p('p2').hasFreeIsolationCard).toBe(true);
    expect(g.current().id).toBe('p2');
    expect(g.state.stage).toBe('preRoll');
  });

  it('bangkrut ke bank: petak kembali ke bank tanpa gadai', () => {
    const g = setup(3);
    g.p('p1').coins = 50;
    g.own('p1', 1);
    g.state.properties[1].mortgaged = true;
    g.place('p1', 34);
    g.act('p1', { type: 'ROLL' }, 1, 3); // ke 38 Biaya Praktikum 200
    g.act('p1', { type: 'DECLARE_BANKRUPTCY' });
    expect(g.state.properties[1]).toMatchObject({ owner: null, mortgaged: false });
  });

  it('pemain terakhir yang bertahan menjadi pemenang (mode standar)', () => {
    const g = setup(2);
    g.p('p1').coins = 0;
    g.place('p1', 34);
    g.act('p1', { type: 'ROLL' }, 1, 3);
    g.act('p1', { type: 'DECLARE_BANKRUPTCY' });
    expect(g.state.stage).toBe('finished');
    expect(g.state.winnerId).toBe('p2');
    expect(g.state.endReason).toBe('lastStanding');
    expect(g.state.rankings![0].playerId).toBe('p2');
  });

  it('utang ulang tahun dari pemain lain yang tidak mampu membayar diselesaikan oleh pemain itu', () => {
    const g = setup(3);
    g.p('p3').coins = 5;
    g.own('p3', 6);
    g.state.chanceDeck = [8, ...g.state.chanceDeck.filter((x) => x !== 8)];
    g.place('p1', 3);
    g.act('p1', { type: 'ROLL' }, 2, 2);
    expect(g.state.pending).toMatchObject({ kind: 'debt', debt: { debtorId: 'p3', creditorId: 'p1', amount: 20 } });
    expect(g.expected()).toBe('p3');
    g.act('p3', { type: 'MORTGAGE', square: 6 });
    g.act('p3', { type: 'PAY_DEBT' });
    expect(g.p('p1').coins).toBe(1540);
    expect(g.state.pending).toBeNull();
    expect(g.state.canRollAgain).toBe(true);
  });
});

describe('Mode permainan singkat & penentuan pemenang', () => {
  it('waktu habis → pemenang menurut total kekayaan (koin + petak + modul + sertifikat)', () => {
    const g = setup(2, { mode: 'short', shortMinutes: 45 });
    g.own('p2', 37, 39); // 750
    g.p('p2').coins = 1000;
    g.state.properties[39].certificate = true; // nilai 800
    g.state.properties[37].modules = 2; // 2 × 200
    const w = wealthOf(g.state, 'p2');
    expect(w).toMatchObject({ coins: 1000, propertyValue: 750, moduleValue: 400, certificateValue: 800, wealth: 2950 });
    g.tick(46 * 60_000);
    g.act('p1', { type: 'ROLL' }, 1, 3);
    g.act('p1', { type: 'END_TURN' });
    expect(g.state.stage).toBe('finished');
    expect(g.state.endReason).toBe('timeUp');
    expect(g.state.winnerId).toBe('p2');
  });

  it('kekayaan sama → pemain dengan jawaban benar terbanyak menang', () => {
    const g = setup(3, { mode: 'short' });
    g.p('p1').stats.correct = 2;
    g.p('p2').stats.correct = 5;
    g.p('p3').coins = 100;
    const r = computeRankings(g.state);
    expect(r[0].playerId).toBe('p2');
    expect(r[1].playerId).toBe('p1');
    expect(r[2].playerId).toBe('p3');
  });

  it('pause menghentikan timer dan memblokir tindakan', () => {
    const g = setup(2, { mode: 'short' });
    g.tick(1000);
    g.act('p1', { type: 'PAUSE' });
    expect(g.tryAct('p1', { type: 'ROLL' }).ok).toBe(false);
    g.tick(60 * 60_000);
    g.act('p2', { type: 'RESUME' });
    expect(g.state.clock.elapsedMs).toBe(1000);
  });
});

describe('Variasi soal kartu kasus klinis (5 variasi per kartu)', () => {
  it('kartu yang sama memberi kelima variasi secara acak sebelum berulang, tanpa soal sama berturut-turut', () => {
    const g = setup(2);
    const ctx = g.ctx();
    const seq: number[] = [];
    for (let i = 0; i < CASE_VARIANTS * 6; i++) seq.push(pickVariant(g.state, ctx, 3));
    for (let k = 0; k < 6; k++) {
      const round = seq.slice(k * CASE_VARIANTS, (k + 1) * CASE_VARIANTS);
      expect([...round].sort()).toEqual([0, 1, 2, 3, 4]);
    }
    for (let i = 1; i < seq.length; i++) expect(seq[i]).not.toBe(seq[i - 1]);
    // urutan memang acak (tidak selalu 0,1,2,3,4)
    expect(seq.slice(0, 5).join('') === '01234' && seq.slice(5, 10).join('') === '01234').toBe(false);
  });

  it('setiap kartu punya putaran variasi sendiri', () => {
    const g = setup(2);
    const ctx = g.ctx();
    pickVariant(g.state, ctx, 1);
    pickVariant(g.state, ctx, 1);
    expect(g.state.caseBags![1]).toHaveLength(3);
    expect(g.state.caseBags![2]).toBeUndefined();
  });

  it('pemain berikutnya yang membuka kartu penyakit yang sama mendapat soal berbeda', () => {
    const g = setup(2);
    g.act('p1', { type: 'ROLL' }, 1, 5); // ke 6 Asma
    const q1 = (g.state.pending as any).q;
    g.answer(false);
    g.act('p1', { type: 'END_TURN' });
    g.act('p2', { type: 'ROLL' }, 1, 5); // p2 juga ke Asma
    const q2 = (g.state.pending as any).q;
    expect(q2.cardNo).toBe(q1.cardNo);
    expect(q2.variant).not.toBe(q1.variant);
    // kunci jawaban di riwayat mengikuti variasi yang keluar
    g.answer(true);
    const key = caseText(q2.cardNo, q2.variant).answer;
    expect(g.state.log.some((l) => l.text.includes(key))).toBe(true);
  });

  it('urutan variasi disembunyikan dari tampilan klien', () => {
    const g = setup(2);
    pickVariant(g.state, g.ctx(), 5);
    const v = viewFor(g.state, 'p1');
    expect(v.caseBags![5].every((x) => x === 0)).toBe(true);
    expect(g.state.caseBags![5].some((x) => x !== 0)).toBe(true);
  });

  it('permainan tersimpan sebelum fitur variasi tetap bisa dilanjutkan', () => {
    const g = setup(2);
    delete (g.state as any).caseBags;
    delete (g.state as any).caseLast;
    g.act('p1', { type: 'ROLL' }, 1, 5);
    const q = (g.state.pending as any).q;
    expect(q.variant).toBeGreaterThanOrEqual(0);
    expect(q.variant).toBeLessThan(CASE_VARIANTS);
    g.answer(true);
    expect(g.state.pending?.kind).toBe('buyOffer');
  });
});
