/**
 * PATHOPOLY GAME ENGINE
 * Mesin aturan murni (tanpa UI, tanpa jaringan). Semua perubahan state permainan
 * HANYA terjadi melalui applyAction(). Server memakai fungsi yang sama untuk
 * memvalidasi setiap tindakan pemain secara otoritatif.
 */
import { CASE_VARIANTS, CHANCE_CARDS, CLINICAL_CASES, DISEASES, GROUPS, RULES, caseText, type GroupId } from './data';
import {
  BOARD,
  BOARD_SIZE,
  FACILITY_INDICES,
  ISOLATION_INDEX,
  LAB_INDICES,
  OWNABLE_INDICES,
  groupSquares,
  squareOfDisease,
} from './board';
import { PLAYER_COLORS } from './pieces';
import type {
  Action,
  ActionResult,
  Continuation,
  Ctx,
  Debt,
  GameState,
  NewEvent,
  PlayerSetup,
  PlayerState,
  Question,
  QuestionPurpose,
  Ranking,
  Settings,
  LogEntry,
} from './types';

export class GameError extends Error {}

function fail(msg: string): never {
  throw new GameError(msg);
}

export const DEFAULT_SETTINGS: Settings = { mode: 'standard', shortMinutes: RULES.shortGameMinutes, answerMode: 'examiner' };

export function shuffle<T>(arr: T[], rng: () => number): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/* ------------------------------------------------------------------ */
/* Pembuatan permainan                                                 */
/* ------------------------------------------------------------------ */

export function createGame(id: string, setups: PlayerSetup[], settings: Partial<Settings>, ctx: Ctx): GameState {
  if (setups.length < RULES.minPlayers || setups.length > RULES.maxPlayers) {
    fail(`Jumlah pemain harus ${RULES.minPlayers}–${RULES.maxPlayers}.`);
  }
  const ids = new Set(setups.map((s) => s.id));
  if (ids.size !== setups.length) fail('ID pemain ganda.');
  const s: Settings = { ...DEFAULT_SETTINGS, ...settings };
  if (s.shortMinutes < 5 || s.shortMinutes > 180) s.shortMinutes = RULES.shortGameMinutes;

  const players: PlayerState[] = setups.map((p, i) => ({
    ...p,
    color: PLAYER_COLORS[i % PLAYER_COLORS.length],
    coins: RULES.startingCoins,
    position: 0,
    inIsolation: false,
    isolationTurns: 0,
    hasFreeIsolationCard: false,
    skipTurns: 0,
    bankrupt: false,
    eliminatedOrder: null,
    stats: { correct: 0, wrong: 0, rentPaid: 0, rentReceived: 0, propertiesBought: 0, modulesBuilt: 0, certificates: 0 },
  }));

  const properties: GameState['properties'] = {};
  for (const i of OWNABLE_INDICES) properties[i] = { owner: null, modules: 0, certificate: false, mortgaged: false };

  const state: GameState = {
    version: 1,
    id,
    settings: s,
    players,
    properties,
    bank: { modules: RULES.moduleTokens, certificates: RULES.certificateTokens },
    chanceDeck: shuffle(CHANCE_CARDS.map((c) => c.no), ctx.rng),
    clinicalDeck: shuffle(CLINICAL_CASES.map((c) => c.no), ctx.rng),
    caseBags: {},
    caseLast: {},
    stage: 'initialRoll',
    current: 0,
    turnNumber: 0,
    orderRolls: Object.fromEntries(players.map((p) => [p.id, null])),
    dice: null,
    doublesCount: 0,
    canRollAgain: false,
    isolationAttempted: false,
    pending: null,
    debtQueue: [],
    afterDebts: null,
    paused: false,
    clock: { startedAt: ctx.now, elapsedMs: 0, runningSince: ctx.now },
    seq: 0,
    questionSeq: 0,
    events: [],
    log: [],
    transactions: [],
    eliminatedCount: 0,
    winnerId: null,
    rankings: null,
    endReason: null,
  };
  log(state, ctx, 'Permainan dimulai! Setiap pemain menerima 1.500 koin. Lempar dadu untuk menentukan pemain pertama.', 'turn');
  return state;
}

/* ------------------------------------------------------------------ */
/* Utilitas                                                            */
/* ------------------------------------------------------------------ */

export const fmt = (n: number) => n.toLocaleString('id-ID');

function log(state: GameState, ctx: Ctx, text: string, kind: LogEntry['kind'] = 'info', playerId?: string) {
  state.seq++;
  state.log.push({ seq: state.seq, at: ctx.now, text, kind, playerId });
  if (state.log.length > 250) state.log.splice(0, state.log.length - 250);
}

function emit(state: GameState, ev: NewEvent) {
  state.seq++;
  state.events.push({ ...ev, seq: state.seq } as GameState['events'][number]);
  if (state.events.length > 40) state.events.splice(0, state.events.length - 40);
}

export const getPlayer = (state: GameState, id: string) => {
  const p = state.players.find((x) => x.id === id);
  if (!p) return fail('Pemain tidak ditemukan.');
  return p;
};

export const currentPlayer = (state: GameState) => state.players[state.current];

export const activePlayers = (state: GameState) => state.players.filter((p) => !p.bankrupt);

const name = (state: GameState, id: string | null) => (id ? state.players.find((p) => p.id === id)?.name ?? '?' : 'Bank');

/** Pemain aktif berikutnya searah jarum jam (sebelah kiri) */
export function nextActiveId(state: GameState, fromId: string): string {
  const idx = state.players.findIndex((p) => p.id === fromId);
  for (let k = 1; k <= state.players.length; k++) {
    const p = state.players[(idx + k) % state.players.length];
    if (!p.bankrupt) return p.id;
  }
  return fromId;
}

function rollDie(ctx: Ctx) {
  return 1 + Math.floor(ctx.rng() * 6);
}

function rollDice(ctx: Ctx): [number, number] {
  return [rollDie(ctx), rollDie(ctx)];
}

function transfer(state: GameState, ctx: Ctx, from: string | null, to: string | null, amount: number, reason: string) {
  if (amount < 0 || !Number.isFinite(amount) || !Number.isInteger(amount)) fail('Jumlah transaksi tidak sah.');
  if (amount === 0) return;
  if (from) {
    const p = getPlayer(state, from);
    if (p.coins < amount) fail('Koin tidak mencukupi.');
    p.coins -= amount;
    emit(state, { type: 'money', playerId: from, delta: -amount, reason });
  }
  if (to) {
    const p = getPlayer(state, to);
    p.coins += amount;
    emit(state, { type: 'money', playerId: to, delta: amount, reason });
  }
  state.seq++;
  state.transactions.push({ seq: state.seq, at: ctx.now, from, to, amount, reason });
  if (state.transactions.length > 400) state.transactions.splice(0, state.transactions.length - 400);
}

/* ------------------------------------------------------------------ */
/* Perhitungan ekonomi                                                 */
/* ------------------------------------------------------------------ */

export const ownsWholeGroup = (state: GameState, ownerId: string, g: GroupId) =>
  groupSquares(g).every((i) => state.properties[i].owner === ownerId);

/** Tingkat bangunan: 0–4 modul, 5 = Sertifikat Kompetensi */
export const buildLevel = (state: GameState, i: number) => (state.properties[i].certificate ? 5 : state.properties[i].modules);

export const moduleCostOf = (i: number) => GROUPS[BOARD[i].group as GroupId].moduleCost;

/** Sewa petak penyakit sesuai proposal (tanpa diskon) */
export function diseaseRent(state: GameState, i: number): number {
  const sq = BOARD[i];
  const prop = state.properties[i];
  if (sq.type !== 'disease' || !prop.owner || prop.mortgaged) return 0;
  const price = sq.price!;
  let pct: number = RULES.baseRentPct;
  if (ownsWholeGroup(state, prop.owner, sq.group!)) {
    if (prop.certificate) pct = RULES.certificateRentPct;
    else pct = RULES.setRentPct + RULES.perModulePct * prop.modules;
  }
  return Math.round(price * pct);
}

export function labRent(state: GameState, i: number): number {
  const owner = state.properties[i].owner;
  if (!owner || state.properties[i].mortgaged) return 0;
  const count = LAB_INDICES.filter((x) => state.properties[x].owner === owner).length;
  return RULES.labRent[count];
}

export function facilityRent(state: GameState, i: number, diceTotal: number): number {
  const owner = state.properties[i].owner;
  if (!owner || state.properties[i].mortgaged) return 0;
  const count = FACILITY_INDICES.filter((x) => state.properties[x].owner === owner).length;
  return RULES.facilityMultiplier[count] * diceTotal;
}

export function rentFor(state: GameState, i: number, diceTotal: number) {
  const t = BOARD[i].type;
  if (t === 'disease') return diseaseRent(state, i);
  if (t === 'lab') return labRent(state, i);
  if (t === 'facility') return facilityRent(state, i, diceTotal);
  return 0;
}

/** Sewa yang dipotong 50% bila penyewa menjawab benar. Dibulatkan ke atas agar tetap bilangan bulat. */
export const halfRent = (rent: number) => Math.ceil(rent / 2);

export const mortgageValue = (i: number) => Math.floor(BOARD[i].price! * RULES.mortgagePct);
/** Harga tebus = nilai gadai + 10%, dibulatkan ke atas */
export const redeemCost = (i: number) => Math.ceil((mortgageValue(i) * 11) / 10);
/** Asumsi implementasi: modul dijual kembali ke bank seharga 50% biaya modul (lihat docs/ATURAN.md) */
export const moduleSaleValue = (i: number) => Math.floor(moduleCostOf(i) / 2);

export function ownedBy(state: GameState, id: string) {
  return OWNABLE_INDICES.filter((i) => state.properties[i].owner === id);
}

/** Total dana maksimum yang dapat dikumpulkan pemain (koin + jual seluruh bangunan + gadai seluruh petak) */
export function liquidationValue(state: GameState, id: string) {
  const p = getPlayer(state, id);
  let total = p.coins;
  for (const i of ownedBy(state, id)) {
    const prop = state.properties[i];
    if (BOARD[i].type === 'disease') total += (prop.certificate ? 4 : prop.modules) * moduleSaleValue(i);
    if (!prop.mortgaged) total += mortgageValue(i);
  }
  return total;
}

/** Total kekayaan untuk mode permainan singkat: koin + harga petak + nilai modul + nilai sertifikat */
export function wealthOf(state: GameState, id: string) {
  const p = getPlayer(state, id);
  let propertyValue = 0;
  let moduleValue = 0;
  let certificateValue = 0;
  for (const i of ownedBy(state, id)) {
    const prop = state.properties[i];
    // Petak tergadai dihitung harga beli dikurangi utang gadainya (lihat docs/ATURAN.md)
    propertyValue += BOARD[i].price! - (prop.mortgaged ? mortgageValue(i) : 0);
    if (BOARD[i].type === 'disease') {
      if (prop.certificate) certificateValue += 4 * moduleCostOf(i);
      else moduleValue += prop.modules * moduleCostOf(i);
    }
  }
  return { coins: p.coins, propertyValue, moduleValue, certificateValue, wealth: p.coins + propertyValue + moduleValue + certificateValue };
}

export function computeRankings(state: GameState): Ranking[] {
  const rows = state.players.map((p) => {
    const w = wealthOf(state, p.id);
    return { p, w };
  });
  rows.sort((a, b) => {
    if (a.p.bankrupt !== b.p.bankrupt) return a.p.bankrupt ? 1 : -1;
    if (a.p.bankrupt && b.p.bankrupt) return (b.p.eliminatedOrder ?? 0) - (a.p.eliminatedOrder ?? 0);
    if (b.w.wealth !== a.w.wealth) return b.w.wealth - a.w.wealth;
    return b.p.stats.correct - a.p.stats.correct;
  });
  const out: Ranking[] = [];
  rows.forEach((r, idx) => {
    const prev = out[idx - 1];
    const prevRow = rows[idx - 1];
    const tied =
      prev && prevRow && !r.p.bankrupt && !prevRow.p.bankrupt && prevRow.w.wealth === r.w.wealth && prevRow.p.stats.correct === r.p.stats.correct;
    out.push({
      playerId: r.p.id,
      rank: tied ? prev.rank : idx + 1,
      wealth: r.w.wealth,
      coins: r.w.coins,
      propertyValue: r.w.propertyValue,
      moduleValue: r.w.moduleValue,
      certificateValue: r.w.certificateValue,
      correct: r.p.stats.correct,
      wrong: r.p.stats.wrong,
      bankrupt: r.p.bankrupt,
    });
  });
  return out;
}

export function elapsedMs(state: GameState, now: number) {
  return state.clock.elapsedMs + (state.clock.runningSince != null ? now - state.clock.runningSince : 0);
}

export function timeLimitMs(state: GameState) {
  return state.settings.mode === 'short' ? state.settings.shortMinutes * 60_000 : null;
}

export function isTimeUp(state: GameState, now: number) {
  const lim = timeLimitMs(state);
  return lim != null && elapsedMs(state, now) >= lim;
}

/* ------------------------------------------------------------------ */
/* Pergerakan & resolusi petak                                         */
/* ------------------------------------------------------------------ */

function moveForward(state: GameState, ctx: Ctx, p: PlayerState, steps: number) {
  const from = p.position;
  const to = (from + steps) % BOARD_SIZE;
  const passedStart = from + steps >= BOARD_SIZE;
  p.position = to;
  emit(state, { type: 'move', playerId: p.id, from, to, steps, dir: 1, passedStart });
  if (passedStart) {
    transfer(state, ctx, null, p.id, RULES.passStartBonus, 'Melewati/berhenti di Mulai');
    log(state, ctx, `${p.name} melewati petak Mulai dan menerima ${RULES.passStartBonus} koin uang saku koas.`, 'money', p.id);
  }
}

function sendToIsolation(state: GameState, ctx: Ctx, p: PlayerState, why: string) {
  const from = p.position;
  p.position = ISOLATION_INDEX;
  p.inIsolation = true;
  p.isolationTurns = 0;
  emit(state, { type: 'teleport', playerId: p.id, from, to: ISOLATION_INDEX });
  emit(state, { type: 'isolation', playerId: p.id, entering: true });
  log(state, ctx, `${p.name} masuk Ruang Isolasi (${why}).`, 'bad', p.id);
  if (p.id === currentPlayer(state).id) {
    state.canRollAgain = false;
    state.doublesCount = 0;
  }
}

function releaseFromIsolation(state: GameState, ctx: Ctx, p: PlayerState, how: string) {
  p.inIsolation = false;
  p.isolationTurns = 0;
  emit(state, { type: 'isolation', playerId: p.id, entering: false });
  log(state, ctx, `${p.name} keluar dari Ruang Isolasi (${how}).`, 'good', p.id);
}

/**
 * Pilih variasi soal untuk kartu `cardNo`: acak tanpa pengulangan sampai kelima variasi keluar,
 * lalu diacak ulang (putaran baru tidak dibuka dengan variasi yang baru saja keluar).
 */
export function pickVariant(state: GameState, ctx: Ctx, cardNo: number): number {
  const bags = (state.caseBags ??= {});
  const last = (state.caseLast ??= {});
  let bag = bags[cardNo];
  if (!bag || bag.length === 0) {
    bag = shuffle(
      Array.from({ length: CASE_VARIANTS }, (_, i) => i),
      ctx.rng,
    );
    if (bag.length > 1 && bag[0] === last[cardNo]) {
      const j = 1 + Math.floor(ctx.rng() * (bag.length - 1));
      [bag[0], bag[j]] = [bag[j], bag[0]];
    }
  }
  const variant = bag.shift()!;
  bags[cardNo] = bag;
  last[cardNo] = variant;
  return variant;
}

const groupOfCard = (cardNo: number) => {
  const id = CLINICAL_CASES.find((c) => c.no === cardNo)!.diseaseId;
  return DISEASES.find((d) => d.id === id)!.group;
};

function makeQuestion(state: GameState, ctx: Ctx, cardNo: number, purpose: QuestionPurpose, answererId: string, extra: Partial<Question> = {}): Question {
  state.questionSeq++;
  const q: Question = {
    id: state.questionSeq,
    cardNo,
    variant: pickVariant(state, ctx, cardNo),
    purpose,
    answererId,
    examinerId: nextActiveId(state, answererId),
    mode: state.settings.answerMode,
    square: null,
    rent: null,
    options: null,
    correctOption: null,
    typedAnswer: null,
    choice: null,
    submitted: false,
    result: null,
    ...extra,
  };
  if (q.mode === 'choice') {
    const correct = caseText(cardNo, q.variant).answer;
    // Pengecoh: kunci jawaban penyakit dari kelompok sistem organ lain (variasi acak)
    const group = groupOfCard(cardNo);
    const others = shuffle(
      CLINICAL_CASES.filter((c) => c.no !== cardNo && groupOfCard(c.no) !== group),
      ctx.rng,
    )
      .slice(0, 3)
      .map((c) => caseText(c.no, Math.floor(ctx.rng() * CASE_VARIANTS)).answer);
    const options = shuffle([correct, ...others], ctx.rng);
    q.options = options;
    q.correctOption = options.indexOf(correct);
  }
  return q;
}

function drawClinical(state: GameState): number {
  const no = state.clinicalDeck.shift()!;
  state.clinicalDeck.push(no);
  return no;
}

function landOn(state: GameState, ctx: Ctx, p: PlayerState): void {
  const sq = BOARD[p.position];
  switch (sq.type) {
    case 'start':
    case 'rest':
      if (sq.type === 'rest') log(state, ctx, `${p.name} beristirahat di Ruang Istirahat Jaga.`, 'info', p.id);
      return finishResolution(state, ctx);
    case 'isolation':
      log(state, ctx, `${p.name} hanya berkunjung ke Ruang Isolasi.`, 'info', p.id);
      return finishResolution(state, ctx);
    case 'goToIsolation':
      sendToIsolation(state, ctx, p, 'mendarat di petak Masuk Isolasi');
      return finishResolution(state, ctx);
    case 'fee':
      log(state, ctx, `${p.name} membayar ${sq.name} sebesar ${sq.fee} koin ke bank.`, 'money', p.id);
      return charge(state, ctx, [{ debtorId: p.id, creditorId: null, amount: sq.fee!, reason: sq.name }], { type: 'finish' });
    case 'clinical': {
      const no = drawClinical(state);
      log(state, ctx, `${p.name} menarik Kartu Kasus Klinis.`, 'learn', p.id);
      state.pending = { kind: 'question', q: makeQuestion(state, ctx, no, 'clinical', p.id) };
      return;
    }
    case 'chance':
      return drawChance(state, ctx, p);
    case 'disease':
    case 'lab':
    case 'facility': {
      const prop = state.properties[sq.index];
      if (!prop.owner) {
        if (sq.type === 'disease') {
          const card = CLINICAL_CASES.find((c) => c.diseaseId === sq.diseaseId)!;
          log(state, ctx, `${p.name} tiba di ${sq.name} — jawab kasus klinis untuk berhak membeli.`, 'learn', p.id);
          state.pending = { kind: 'question', q: makeQuestion(state, ctx, card.no, 'buy', p.id, { square: sq.index }) };
        } else {
          state.pending = { kind: 'buyOffer', square: sq.index, playerId: p.id };
        }
        return;
      }
      if (prop.owner === p.id) {
        log(state, ctx, `${p.name} tiba di petaknya sendiri: ${sq.name}.`, 'info', p.id);
        return finishResolution(state, ctx);
      }
      if (prop.mortgaged) {
        log(state, ctx, `${sq.name} sedang digadaikan — tidak ada sewa.`, 'info', p.id);
        return finishResolution(state, ctx);
      }
      const diceTotal = state.dice ? state.dice[0] + state.dice[1] : 0;
      const rent = rentFor(state, sq.index, diceTotal);
      if (sq.type === 'disease') {
        state.pending = { kind: 'rentOffer', square: sq.index, playerId: p.id, ownerId: prop.owner, fullRent: rent };
        log(state, ctx, `${p.name} tiba di ${sq.name} milik ${name(state, prop.owner)}. Sewa: ${rent} koin.`, 'money', p.id);
        return;
      }
      log(state, ctx, `${p.name} membayar sewa ${sq.name} sebesar ${rent} koin kepada ${name(state, prop.owner)}.`, 'money', p.id);
      return payRent(state, ctx, p.id, prop.owner, rent, sq.index, false);
    }
  }
}

function payRent(state: GameState, ctx: Ctx, from: string, to: string, amount: number, square: number, discounted: boolean): void {
  if (getPlayer(state, to).bankrupt) {
    log(state, ctx, `Pemilik ${BOARD[square].name} sudah keluar dari permainan — tidak ada sewa.`, 'info', from);
    return finishResolution(state, ctx);
  }
  emit(state, { type: 'rent', from, to, amount, square, discounted });
  charge(state, ctx, [{ debtorId: from, creditorId: to, amount, reason: `Sewa ${BOARD[square].name}${discounted ? ' (diskon 50%)' : ''}` }], { type: 'finish' });
}

function drawChance(state: GameState, ctx: Ctx, p: PlayerState): void {
  const no = state.chanceDeck.shift()!;
  const card = CHANCE_CARDS.find((c) => c.no === no)!;
  if (card.effect.kind !== 'freeIsolation') state.chanceDeck.push(no);
  emit(state, { type: 'chance', playerId: p.id, cardNo: no });
  log(state, ctx, `Kesempatan: "${card.text}" ${card.action}`, 'info', p.id);
  const e = card.effect;
  switch (e.kind) {
    case 'collect':
      transfer(state, ctx, null, p.id, e.amount, `Kartu Kesempatan #${no}`);
      return finishResolution(state, ctx);
    case 'skipTurn':
      p.skipTurns += 1;
      return finishResolution(state, ctx);
    case 'advanceToStart': {
      const from = p.position;
      p.position = 0;
      emit(state, { type: 'move', playerId: p.id, from, to: 0, steps: (BOARD_SIZE - from) % BOARD_SIZE, dir: 1, passedStart: false });
      transfer(state, ctx, null, p.id, e.amount, 'Maju ke petak Mulai (Kartu Kesempatan)');
      return finishResolution(state, ctx);
    }
    case 'nearestLab': {
      const target = LAB_INDICES.find((i) => i > p.position) ?? LAB_INDICES[0];
      const steps = (target - p.position + BOARD_SIZE) % BOARD_SIZE;
      moveForward(state, ctx, p, steps);
      return landOn(state, ctx, p);
    }
    case 'back': {
      const from = p.position;
      p.position = (p.position - e.steps + BOARD_SIZE) % BOARD_SIZE;
      emit(state, { type: 'move', playerId: p.id, from, to: p.position, steps: e.steps, dir: -1, passedStart: false });
      return landOn(state, ctx, p);
    }
    case 'pay':
      return charge(state, ctx, [{ debtorId: p.id, creditorId: null, amount: e.amount, reason: 'Membeli buku ajar baru' }], { type: 'finish' });
    case 'collectFromEach': {
      const debts: Debt[] = activePlayers(state)
        .filter((o) => o.id !== p.id)
        .map((o) => ({ debtorId: o.id, creditorId: p.id, amount: e.amount, reason: 'Ulang tahun teman sekelompok' }));
      return charge(state, ctx, debts, { type: 'finish' });
    }
    case 'freeIsolation':
      p.hasFreeIsolationCard = true;
      return finishResolution(state, ctx);
    case 'goToIsolation':
      sendToIsolation(state, ctx, p, 'terpapar pasien menular tanpa alat pelindung');
      return finishResolution(state, ctx);
  }
}

/** Tagih satu atau lebih kewajiban; bila koin tidak cukup, pemain masuk fase pelunasan utang */
function charge(state: GameState, ctx: Ctx, debts: Debt[], cont: Continuation): void {
  const unpaid: Debt[] = [];
  for (const d of debts) {
    if (d.amount <= 0) continue;
    const debtor = getPlayer(state, d.debtorId);
    if (debtor.bankrupt) continue;
    if (debtor.coins >= d.amount) settleDebt(state, ctx, d);
    else unpaid.push(d);
  }
  if (unpaid.length === 0) return runContinuation(state, ctx, cont);
  state.debtQueue.push(...unpaid);
  state.afterDebts = cont;
  state.pending = { kind: 'debt', debt: state.debtQueue[0] };
  const d = state.debtQueue[0];
  log(state, ctx, `${name(state, d.debtorId)} kekurangan koin untuk membayar ${d.amount} koin. Gadaikan petak atau jual bangunan.`, 'bad', d.debtorId);
}

function settleDebt(state: GameState, ctx: Ctx, d: Debt) {
  transfer(state, ctx, d.debtorId, d.creditorId, d.amount, d.reason);
  if (d.reason.startsWith('Sewa')) {
    getPlayer(state, d.debtorId).stats.rentPaid += d.amount;
    if (d.creditorId) getPlayer(state, d.creditorId).stats.rentReceived += d.amount;
  }
}

function nextDebtOrContinue(state: GameState, ctx: Ctx): void {
  state.debtQueue.shift();
  // Lewati utang milik pemain yang sudah bangkrut
  while (state.debtQueue.length && getPlayer(state, state.debtQueue[0].debtorId).bankrupt) state.debtQueue.shift();
  if (state.debtQueue.length) {
    state.pending = { kind: 'debt', debt: state.debtQueue[0] };
    return;
  }
  state.pending = null;
  const cont = state.afterDebts ?? { type: 'finish' };
  state.afterDebts = null;
  runContinuation(state, ctx, cont);
}

function runContinuation(state: GameState, ctx: Ctx, cont: Continuation): void {
  if (state.stage === 'finished') return;
  const p = currentPlayer(state);
  switch (cont.type) {
    case 'finish':
      return finishResolution(state, ctx);
    case 'isolationMove':
      if (p.bankrupt) return finishResolution(state, ctx);
      releaseFromIsolation(state, ctx, p, 'membayar 50 koin setelah tiga giliran');
      moveForward(state, ctx, p, cont.dice[0] + cont.dice[1]);
      return landOn(state, ctx, p);
    case 'rollAgainFromIsolation':
      if (p.bankrupt) return finishResolution(state, ctx);
      releaseFromIsolation(state, ctx, p, 'membayar 50 koin setelah tiga giliran');
      state.pending = null;
      state.isolationAttempted = false;
      state.stage = 'preRoll';
      return;
  }
}

function finishResolution(state: GameState, ctx: Ctx): void {
  state.pending = null;
  if (state.stage === 'finished') return;
  const p = currentPlayer(state);
  if (p.bankrupt) return advanceTurn(state, ctx);
  if (p.inIsolation) state.canRollAgain = false;
  state.stage = 'postRoll';
}

function checkGameOver(state: GameState, ctx: Ctx) {
  const alive = activePlayers(state);
  if (alive.length <= 1) {
    finishGame(state, ctx, 'lastStanding');
    return true;
  }
  return false;
}

function finishGame(state: GameState, ctx: Ctx, reason: GameState['endReason']): void {
  if (state.clock.runningSince != null) {
    state.clock.elapsedMs += ctx.now - state.clock.runningSince;
    state.clock.runningSince = null;
  }
  state.stage = 'finished';
  state.pending = null;
  state.debtQueue = [];
  state.endReason = reason;
  state.rankings = computeRankings(state);
  const top = state.rankings.filter((r) => r.rank === 1);
  state.winnerId = top.length === 1 ? top[0].playerId : null;
  emit(state, { type: 'gameOver', winnerId: state.winnerId });
  const why = reason === 'timeUp' ? 'Waktu habis' : reason === 'manual' ? 'Permainan diakhiri' : 'Hanya satu pemain bertahan';
  log(state, ctx, `${why}. ${state.winnerId ? `Pemenang: ${name(state, state.winnerId)}!` : 'Hasil seri!'}`, 'turn');
}

function advanceTurn(state: GameState, ctx: Ctx): void {
  if (checkGameOver(state, ctx)) return;
  if (isTimeUp(state, ctx.now)) return finishGame(state, ctx, 'timeUp');
  state.pending = null;
  state.dice = null;
  state.doublesCount = 0;
  state.canRollAgain = false;
  state.isolationAttempted = false;
  let idx = state.current;
  // Searah jarum jam, lewati pemain bangkrut & yang harus melewatkan giliran
  for (let guard = 0; guard < state.players.length * 3; guard++) {
    idx = (idx + 1) % state.players.length;
    const p = state.players[idx];
    if (p.bankrupt) continue;
    if (p.skipTurns > 0) {
      p.skipTurns--;
      log(state, ctx, `${p.name} kelelahan setelah jaga malam dan melewatkan satu giliran.`, 'info', p.id);
      continue;
    }
    break;
  }
  state.current = idx;
  state.turnNumber++;
  state.stage = 'preRoll';
  const p = currentPlayer(state);
  log(state, ctx, `Giliran ${p.name}.`, 'turn', p.id);
}

/* ------------------------------------------------------------------ */
/* Kebangkrutan                                                        */
/* ------------------------------------------------------------------ */

function bankrupt(state: GameState, ctx: Ctx, p: PlayerState, creditorId: string | null) {
  const creditor = creditorId ? getPlayer(state, creditorId) : null;
  // 1) Seluruh bangunan dijual ke bank
  for (const i of ownedBy(state, p.id)) {
    const prop = state.properties[i];
    if (prop.certificate) {
      state.bank.certificates++;
      prop.certificate = false;
      transfer(state, ctx, null, p.id, 4 * moduleSaleValue(i), `Sertifikat ${BOARD[i].name} dijual ke bank (bangkrut)`);
    }
    if (prop.modules > 0) {
      state.bank.modules += prop.modules;
      transfer(state, ctx, null, p.id, prop.modules * moduleSaleValue(i), `Modul ${BOARD[i].name} dijual ke bank (bangkrut)`);
      prop.modules = 0;
    }
  }
  // 2) Koin & petak diserahkan ke kreditur (pemain) atau bank
  const cash = p.coins;
  if (cash > 0) {
    p.coins = 0;
    if (creditor) creditor.coins += cash;
    state.seq++;
    state.transactions.push({ seq: state.seq, at: ctx.now, from: p.id, to: creditorId, amount: cash, reason: 'Aset pemain bangkrut' });
    if (creditor) emit(state, { type: 'money', playerId: creditor.id, delta: cash, reason: 'Aset pemain bangkrut' });
  }
  for (const i of ownedBy(state, p.id)) {
    const prop = state.properties[i];
    if (creditor) prop.owner = creditor.id;
    else {
      prop.owner = null;
      prop.mortgaged = false;
    }
  }
  if (p.hasFreeIsolationCard) {
    p.hasFreeIsolationCard = false;
    if (creditor) creditor.hasFreeIsolationCard = true;
    else state.chanceDeck.push(9);
  }
  p.bankrupt = true;
  p.inIsolation = false;
  state.eliminatedCount++;
  p.eliminatedOrder = state.eliminatedCount;
  emit(state, { type: 'bankrupt', playerId: p.id, creditorId });
  log(state, ctx, `${p.name} BANGKRUT! Seluruh aset diserahkan kepada ${creditor ? creditor.name : 'bank'}.`, 'bad', p.id);
}

/* ------------------------------------------------------------------ */
/* Validasi peran                                                      */
/* ------------------------------------------------------------------ */

function requireCurrent(state: GameState, actor: string) {
  if (currentPlayer(state).id !== actor) fail('Bukan giliranmu.');
}

function requireNoPending(state: GameState) {
  if (state.pending) fail('Selesaikan tindakan yang sedang berjalan terlebih dahulu.');
}

function requireOwner(state: GameState, actor: string, i: number) {
  if (!OWNABLE_INDICES.includes(i)) fail('Petak ini tidak dapat dimiliki.');
  if (state.properties[i].owner !== actor) fail('Petak ini bukan milikmu.');
}

/** Siapa yang boleh mengelola aset (gadai/jual) saat ini */
export function canManageAssets(state: GameState, actor: string, raising: boolean) {
  if (state.stage === 'finished' || state.stage === 'initialRoll') return false;
  const p = state.pending;
  if (p?.kind === 'debt') return p.debt.debtorId === actor;
  if (p?.kind === 'question') return false;
  if (currentPlayer(state).id !== actor) return false;
  if (!p) return true;
  // Saat tawaran beli/sewa: boleh mengumpulkan dana (gadai/jual), tidak boleh membangun
  return raising;
}

/* ------------------------------------------------------------------ */
/* Reducer utama                                                       */
/* ------------------------------------------------------------------ */

export function applyAction(prev: GameState, actorId: string, action: Action, ctx: Ctx): ActionResult {
  const state: GameState = structuredClone(prev);
  try {
    reduce(state, actorId, action, ctx);
    return { ok: true, state };
  } catch (e) {
    if (e instanceof GameError) return { ok: false, error: e.message };
    throw e;
  }
}

function reduce(state: GameState, actor: string, action: Action, ctx: Ctx): void {
  const actorP = getPlayer(state, actor);
  if (state.stage === 'finished') fail('Permainan sudah selesai.');
  if (state.paused && action.type !== 'RESUME' && action.type !== 'END_GAME') fail('Permainan sedang dijeda.');
  if (actorP.bankrupt) fail('Pemain sudah bangkrut.');

  switch (action.type) {
    case 'PAUSE': {
      if (state.paused) fail('Sudah dijeda.');
      state.paused = true;
      if (state.clock.runningSince != null) {
        state.clock.elapsedMs += ctx.now - state.clock.runningSince;
        state.clock.runningSince = null;
      }
      log(state, ctx, `${actorP.name} menjeda permainan.`, 'info');
      return;
    }
    case 'RESUME': {
      if (!state.paused) fail('Permainan tidak sedang dijeda.');
      state.paused = false;
      state.clock.runningSince = ctx.now;
      log(state, ctx, `${actorP.name} melanjutkan permainan.`, 'info');
      return;
    }
    case 'END_GAME': {
      // Mode singkat: akhiri ketika waktu habis. Mode lain: diakhiri manual (perhitungan kekayaan).
      finishGame(state, ctx, isTimeUp(state, ctx.now) ? 'timeUp' : 'manual');
      return;
    }
    case 'RESIGN': {
      // Pemain keluar/menyerah: asetnya kembali ke bank
      const wasCurrent = currentPlayer(state).id === actor;
      state.debtQueue = state.debtQueue.filter((d) => d.debtorId !== actor && d.creditorId !== actor);
      if (state.pending?.kind === 'debt' && state.pending.debt.debtorId === actor) {
        state.pending = state.debtQueue.length ? { kind: 'debt', debt: state.debtQueue[0] } : null;
      }
      if (state.pending?.kind === 'question' && state.pending.q.examinerId === actor) {
        state.pending.q.examinerId = nextActiveId(state, actor);
      }
      bankrupt(state, ctx, actorP, null);
      log(state, ctx, `${actorP.name} keluar dari permainan.`, 'bad', actor);
      if (checkGameOver(state, ctx)) return;
      if (state.stage === 'initialRoll') {
        delete state.orderRolls[actor];
        return maybeFinishOrderRoll(state, ctx);
      }
      if (wasCurrent) {
        state.debtQueue = [];
        state.afterDebts = null;
        return advanceTurn(state, ctx);
      }
      if (!state.pending && state.afterDebts) {
        const c = state.afterDebts;
        state.afterDebts = null;
        runContinuation(state, ctx, c);
      }
      return;
    }

    /* ---------- Penentuan pemain pertama ---------- */
    case 'ROLL_ORDER': {
      if (state.stage !== 'initialRoll') fail('Urutan sudah ditentukan.');
      if (!(actor in state.orderRolls)) fail('Kamu tidak perlu melempar ulang.');
      if (state.orderRolls[actor] != null) fail('Kamu sudah melempar dadu.');
      const dice = rollDice(ctx);
      state.orderRolls[actor] = dice[0] + dice[1];
      emit(state, { type: 'dice', playerId: actor, dice, purpose: 'order' });
      log(state, ctx, `${actorP.name} melempar ${dice[0]} + ${dice[1]} = ${dice[0] + dice[1]}.`, 'info', actor);
      return maybeFinishOrderRoll(state, ctx);
    }

    /* ---------- Lempar dadu ---------- */
    case 'ROLL': {
      requireCurrent(state, actor);
      requireNoPending(state);
      const p = actorP;
      if (state.stage === 'postRoll') {
        if (!state.canRollAgain) fail('Kamu sudah melempar dadu. Akhiri giliran.');
      } else if (state.stage !== 'preRoll') fail('Belum saatnya melempar dadu.');

      const dice = rollDice(ctx);
      state.dice = dice;
      const total = dice[0] + dice[1];
      const doubles = dice[0] === dice[1];

      if (p.inIsolation) {
        if (state.isolationAttempted) fail('Kamu sudah mencoba keluar isolasi pada giliran ini.');
        state.isolationAttempted = true;
        emit(state, { type: 'dice', playerId: p.id, dice, purpose: 'isolation' });
        if (doubles) {
          releaseFromIsolation(state, ctx, p, `dadu kembar ${dice[0]}-${dice[1]}`);
          state.canRollAgain = false;
          moveForward(state, ctx, p, total);
          return landOn(state, ctx, p);
        }
        p.isolationTurns++;
        log(state, ctx, `${p.name} melempar ${dice[0]} + ${dice[1]}, bukan kembar. (${p.isolationTurns}/${RULES.isolationMaxTurns})`, 'info', p.id);
        state.canRollAgain = false;
        if (p.isolationTurns >= RULES.isolationMaxTurns) {
          log(state, ctx, `Batas tiga giliran tercapai: ${p.name} wajib membayar 50 koin lalu maju ${total} petak.`, 'money', p.id);
          return charge(state, ctx, [{ debtorId: p.id, creditorId: null, amount: RULES.isolationFee, reason: 'Keluar Ruang Isolasi (batas 3 giliran)' }], {
            type: 'isolationMove',
            dice,
          });
        }
        state.stage = 'postRoll';
        return;
      }

      emit(state, { type: 'dice', playerId: p.id, dice, purpose: 'move' });
      if (doubles) {
        state.doublesCount++;
        if (state.doublesCount >= 3) {
          log(state, ctx, `${p.name} melempar dadu kembar tiga kali berturut-turut!`, 'bad', p.id);
          sendToIsolation(state, ctx, p, 'dadu kembar tiga kali berturut-turut');
          state.stage = 'postRoll';
          return;
        }
        state.canRollAgain = true;
      } else {
        state.canRollAgain = false;
      }
      log(state, ctx, `${p.name} melempar ${dice[0]} + ${dice[1]} = ${total}${doubles ? ' (kembar! lempar lagi setelah ini)' : ''}.`, 'info', p.id);
      state.stage = 'postRoll'; // resolusi petak terjadi di dalam stage ini
      moveForward(state, ctx, p, total);
      return landOn(state, ctx, p);
    }

    /* ---------- Membeli ---------- */
    case 'BUY': {
      const pend = state.pending;
      if (pend?.kind !== 'buyOffer') fail('Tidak ada petak yang dapat dibeli.');
      if (pend.playerId !== actor) fail('Bukan tawaranmu.');
      const sq = BOARD[pend.square];
      if (state.properties[sq.index].owner) fail('Petak sudah dimiliki.');
      if (actorP.coins < sq.price!) fail('Koin tidak cukup. Gadaikan petak lain terlebih dahulu.');
      transfer(state, ctx, actor, null, sq.price!, `Membeli ${sq.name}`);
      state.properties[sq.index].owner = actor;
      actorP.stats.propertiesBought++;
      emit(state, { type: 'buy', playerId: actor, square: sq.index });
      log(state, ctx, `${actorP.name} membeli ${sq.name} seharga ${sq.price} koin.`, 'good', actor);
      if (sq.type === 'disease' && ownsWholeGroup(state, actor, sq.group!)) {
        emit(state, { type: 'groupComplete', playerId: actor, group: sq.group! });
        log(state, ctx, `${actorP.name} menguasai sistem organ ${GROUPS[sq.group!].name}! Sewa naik menjadi 20% dan Modul Pemahaman dapat dibangun.`, 'good', actor);
      }
      return finishResolution(state, ctx);
    }
    case 'DECLINE_BUY': {
      const pend = state.pending;
      if (pend?.kind !== 'buyOffer') fail('Tidak ada tawaran.');
      if (pend.playerId !== actor) fail('Bukan tawaranmu.');
      log(state, ctx, `${actorP.name} tidak membeli ${BOARD[pend.square].name}.`, 'info', actor);
      return finishResolution(state, ctx);
    }

    /* ---------- Sewa penyakit ---------- */
    case 'RENT_ANSWER': {
      const pend = state.pending;
      if (pend?.kind !== 'rentOffer' || pend.playerId !== actor) fail('Tidak ada sewa yang harus dibayar.');
      const sq = BOARD[pend.square];
      const card = CLINICAL_CASES.find((c) => c.diseaseId === sq.diseaseId)!;
      state.pending = {
        kind: 'question',
        q: makeQuestion(state, ctx, card.no, 'rent', actor, { square: sq.index, rent: { ownerId: pend.ownerId, fullRent: pend.fullRent } }),
      };
      log(state, ctx, `${actorP.name} memilih menjawab kasus klinis untuk diskon sewa 50%.`, 'learn', actor);
      return;
    }
    case 'RENT_PAY_FULL': {
      const pend = state.pending;
      if (pend?.kind !== 'rentOffer' || pend.playerId !== actor) fail('Tidak ada sewa yang harus dibayar.');
      state.pending = null;
      log(state, ctx, `${actorP.name} membayar sewa penuh ${pend.fullRent} koin kepada ${name(state, pend.ownerId)}.`, 'money', actor);
      return payRent(state, ctx, actor, pend.ownerId, pend.fullRent, pend.square, false);
    }

    /* ---------- Kartu Kasus Klinis ---------- */
    case 'SUBMIT_ANSWER': {
      const pend = state.pending;
      if (pend?.kind !== 'question') fail('Tidak ada pertanyaan aktif.');
      const q = pend.q;
      if (q.answererId !== actor) fail('Bukan kamu yang menjawab pertanyaan ini.');
      if (q.submitted) fail('Jawaban sudah dikirim.');
      if (q.mode === 'choice') {
        const c = action.choice;
        if (typeof c !== 'number' || !Number.isInteger(c) || c < 0 || c >= (q.options?.length ?? 0)) fail('Pilih salah satu jawaban.');
        q.choice = c!;
        q.submitted = true;
        return judge(state, ctx, q, c === q.correctOption);
      }
      const text = typeof action.text === 'string' ? action.text.trim().slice(0, 500) : '';
      q.typedAnswer = text || null;
      q.submitted = true;
      log(state, ctx, `${actorP.name} telah menjawab. Penguji (${name(state, q.examinerId)}) menilai jawaban.`, 'learn', actor);
      return;
    }
    case 'JUDGE': {
      const pend = state.pending;
      if (pend?.kind !== 'question') fail('Tidak ada pertanyaan aktif.');
      const q = pend.q;
      if (q.mode !== 'examiner') fail('Mode pilihan ganda dinilai otomatis.');
      if (!q.submitted) fail('Penjawab belum menyelesaikan jawabannya.');
      if (q.result !== null) fail('Jawaban sudah dinilai.');
      if (actor === q.answererId) fail('Penjawab tidak boleh menilai jawabannya sendiri.');
      return judge(state, ctx, q, !!action.correct);
    }
    case 'CONTINUE': {
      const pend = state.pending;
      if (pend?.kind !== 'question') fail('Tidak ada yang perlu dilanjutkan.');
      const q = pend.q;
      if (q.result === null) fail('Jawaban belum dinilai.');
      if (actor !== q.answererId) fail('Hanya penjawab yang melanjutkan.');
      state.pending = null;
      return resolveQuestion(state, ctx, q);
    }

    /* ---------- Ruang Isolasi ---------- */
    case 'ISO_PAY': {
      requireCurrent(state, actor);
      requireNoPending(state);
      if (state.stage !== 'preRoll' || !actorP.inIsolation) fail('Kamu tidak sedang di Ruang Isolasi.');
      if (state.isolationAttempted) fail('Kamu sudah mencoba keluar pada giliran ini.');
      if (actorP.coins < RULES.isolationFee) fail('Koin tidak cukup. Gadaikan petak terlebih dahulu.');
      transfer(state, ctx, actor, null, RULES.isolationFee, 'Keluar Ruang Isolasi');
      releaseFromIsolation(state, ctx, actorP, 'membayar 50 koin');
      return;
    }
    case 'ISO_USE_CARD': {
      requireCurrent(state, actor);
      requireNoPending(state);
      if (state.stage !== 'preRoll' || !actorP.inIsolation) fail('Kamu tidak sedang di Ruang Isolasi.');
      if (state.isolationAttempted) fail('Kamu sudah mencoba keluar pada giliran ini.');
      if (!actorP.hasFreeIsolationCard) fail('Kamu tidak memiliki kartu Bebas Isolasi.');
      actorP.hasFreeIsolationCard = false;
      state.chanceDeck.push(9);
      releaseFromIsolation(state, ctx, actorP, 'kartu Bebas Isolasi');
      return;
    }
    case 'ISO_ANSWER': {
      requireCurrent(state, actor);
      requireNoPending(state);
      if (state.stage !== 'preRoll' || !actorP.inIsolation) fail('Kamu tidak sedang di Ruang Isolasi.');
      if (state.isolationAttempted) fail('Kamu sudah mencoba keluar pada giliran ini.');
      state.isolationAttempted = true;
      const no = drawClinical(state);
      state.pending = { kind: 'question', q: makeQuestion(state, ctx, no, 'isolation', actor) };
      log(state, ctx, `${actorP.name} mencoba keluar isolasi dengan menjawab kasus klinis.`, 'learn', actor);
      return;
    }

    /* ---------- Pembangunan ---------- */
    case 'BUILD': {
      const i = action.square;
      requireOwner(state, actor, i);
      if (!canManageAssets(state, actor, false)) fail('Pembangunan hanya pada giliranmu, saat tidak ada tindakan lain.');
      const sq = BOARD[i];
      if (sq.type !== 'disease') fail('Modul hanya dapat dibangun pada petak penyakit.');
      const g = sq.group!;
      if (!ownsWholeGroup(state, actor, g)) fail(`Kuasai seluruh penyakit ${GROUPS[g].name} terlebih dahulu.`);
      const squares = groupSquares(g);
      if (squares.some((x) => state.properties[x].mortgaged)) fail('Tebus seluruh petak tergadai di kelompok ini terlebih dahulu.');
      const prop = state.properties[i];
      if (prop.certificate) fail('Petak ini sudah memiliki Sertifikat Kompetensi.');
      if (prop.modules >= 4) fail('Sudah 4 modul. Tukarkan dengan Sertifikat Kompetensi.');
      const minLevel = Math.min(...squares.map((x) => buildLevel(state, x)));
      if (prop.modules > minLevel) fail('Pembangunan harus merata pada setiap petak dalam kelompok.');
      if (state.bank.modules <= 0) fail('Token Modul Pemahaman di bank habis.');
      const cost = moduleCostOf(i);
      if (actorP.coins < cost) fail(`Koin tidak cukup (butuh ${cost}).`);
      transfer(state, ctx, actor, null, cost, `Membangun Modul Pemahaman di ${sq.name}`);
      prop.modules++;
      state.bank.modules--;
      actorP.stats.modulesBuilt++;
      emit(state, { type: 'build', playerId: actor, square: i, modules: prop.modules });
      log(state, ctx, `${actorP.name} membangun Modul Pemahaman ke-${prop.modules} di ${sq.name} (${cost} koin).`, 'good', actor);
      return;
    }
    case 'CERTIFY': {
      const i = action.square;
      requireOwner(state, actor, i);
      if (!canManageAssets(state, actor, false)) fail('Penukaran hanya pada giliranmu, saat tidak ada tindakan lain.');
      const sq = BOARD[i];
      if (sq.type !== 'disease') fail('Hanya petak penyakit.');
      const prop = state.properties[i];
      if (prop.certificate) fail('Sudah memiliki sertifikat.');
      if (prop.modules !== 4) fail('Butuh empat Modul Pemahaman terpasang.');
      const squares = groupSquares(sq.group!);
      if (squares.some((x) => buildLevel(state, x) < 4)) fail('Pembangunan harus merata: semua petak di kelompok ini perlu 4 modul.');
      if (state.bank.certificates <= 0) fail('Token Sertifikat Kompetensi di bank habis.');
      prop.modules = 0;
      prop.certificate = true;
      state.bank.modules += 4;
      state.bank.certificates--;
      actorP.stats.certificates++;
      emit(state, { type: 'certificate', playerId: actor, square: i });
      log(state, ctx, `${actorP.name} menukar 4 modul menjadi Sertifikat Kompetensi di ${sq.name}! Sewa menjadi 150% (${diseaseRent(state, i)} koin).`, 'good', actor);
      return;
    }
    case 'SELL_BUILDING': {
      const i = action.square;
      requireOwner(state, actor, i);
      if (!canManageAssets(state, actor, true)) fail('Tidak dapat menjual bangunan saat ini.');
      const sq = BOARD[i];
      if (sq.type !== 'disease') fail('Hanya petak penyakit.');
      const prop = state.properties[i];
      const squares = groupSquares(sq.group!);
      const lvl = buildLevel(state, i);
      if (lvl === 0) fail('Tidak ada bangunan di petak ini.');
      const maxLevel = Math.max(...squares.map((x) => buildLevel(state, x)));
      const value = moduleSaleValue(i);
      if (prop.certificate) {
        if (state.bank.modules >= 4) {
          if (lvl < maxLevel) fail('Penjualan harus merata.');
          prop.certificate = false;
          prop.modules = 4;
          state.bank.certificates++;
          state.bank.modules -= 4;
          transfer(state, ctx, null, actor, value, `Menjual bangunan di ${sq.name}`);
          log(state, ctx, `${actorP.name} menurunkan Sertifikat Kompetensi di ${sq.name} menjadi 4 modul (+${value} koin).`, 'money', actor);
        } else {
          // Token modul di bank tidak cukup untuk ditukar kembali: sertifikat dijual utuh
          prop.certificate = false;
          prop.modules = 0;
          state.bank.certificates++;
          transfer(state, ctx, null, actor, value * 4, `Menjual Sertifikat Kompetensi di ${sq.name}`);
          log(state, ctx, `${actorP.name} menjual Sertifikat Kompetensi di ${sq.name} (+${value * 4} koin).`, 'money', actor);
        }
        return;
      }
      if (lvl < maxLevel) fail('Penjualan harus merata: jual dari petak dengan modul terbanyak.');
      prop.modules--;
      state.bank.modules++;
      transfer(state, ctx, null, actor, value, `Menjual Modul di ${sq.name}`);
      log(state, ctx, `${actorP.name} menjual 1 Modul Pemahaman di ${sq.name} (+${value} koin).`, 'money', actor);
      return;
    }
    case 'MORTGAGE': {
      const i = action.square;
      requireOwner(state, actor, i);
      if (!canManageAssets(state, actor, true)) fail('Tidak dapat menggadaikan saat ini.');
      const sq = BOARD[i];
      const prop = state.properties[i];
      if (prop.mortgaged) fail('Petak sudah digadaikan.');
      if (sq.type === 'disease' && groupSquares(sq.group!).some((x) => buildLevel(state, x) > 0)) {
        fail('Jual seluruh bangunan di kelompok ini sebelum menggadaikan.');
      }
      prop.mortgaged = true;
      const v = mortgageValue(i);
      transfer(state, ctx, null, actor, v, `Menggadaikan ${sq.name}`);
      log(state, ctx, `${actorP.name} menggadaikan ${sq.name} ke bank (+${v} koin).`, 'money', actor);
      return;
    }
    case 'UNMORTGAGE': {
      const i = action.square;
      requireOwner(state, actor, i);
      if (!canManageAssets(state, actor, false)) fail('Penebusan hanya pada giliranmu, saat tidak ada tindakan lain.');
      const prop = state.properties[i];
      if (!prop.mortgaged) fail('Petak tidak sedang digadaikan.');
      const cost = redeemCost(i);
      if (actorP.coins < cost) fail(`Koin tidak cukup (butuh ${cost}).`);
      transfer(state, ctx, actor, null, cost, `Menebus ${BOARD[i].name}`);
      prop.mortgaged = false;
      log(state, ctx, `${actorP.name} menebus ${BOARD[i].name} (${cost} koin).`, 'money', actor);
      return;
    }

    /* ---------- Utang & kebangkrutan ---------- */
    case 'PAY_DEBT': {
      const pend = state.pending;
      if (pend?.kind !== 'debt' || pend.debt.debtorId !== actor) fail('Tidak ada utang yang harus dibayar.');
      if (actorP.coins < pend.debt.amount) fail('Koin masih belum cukup. Gadaikan petak atau jual bangunan.');
      settleDebt(state, ctx, pend.debt);
      log(state, ctx, `${actorP.name} melunasi ${pend.debt.amount} koin kepada ${name(state, pend.debt.creditorId)}.`, 'money', actor);
      return nextDebtOrContinue(state, ctx);
    }
    case 'DECLARE_BANKRUPTCY': {
      const pend = state.pending;
      if (pend?.kind !== 'debt' || pend.debt.debtorId !== actor) fail('Tidak ada utang.');
      if (liquidationValue(state, actor) >= pend.debt.amount) {
        fail('Asetmu masih cukup untuk melunasi. Gadaikan petak atau jual bangunan terlebih dahulu.');
      }
      bankrupt(state, ctx, actorP, pend.debt.creditorId);
      if (checkGameOver(state, ctx)) return;
      const wasCurrent = currentPlayer(state).id === actor;
      if (wasCurrent) {
        state.debtQueue = [];
        state.afterDebts = null;
        return advanceTurn(state, ctx);
      }
      return nextDebtOrContinue(state, ctx);
    }

    /* ---------- Akhir giliran ---------- */
    case 'END_TURN': {
      requireCurrent(state, actor);
      requireNoPending(state);
      if (state.stage === 'preRoll') {
        if (!actorP.inIsolation) fail('Lempar dadu terlebih dahulu.');
        if (!state.isolationAttempted) fail('Pilih cara keluar isolasi atau lempar dadu terlebih dahulu.');
      }
      if (state.stage === 'postRoll' && state.canRollAgain) fail('Dadu kembar! Lempar sekali lagi.');
      return advanceTurn(state, ctx);
    }
  }
}

function maybeFinishOrderRoll(state: GameState, ctx: Ctx): void {
  const entries = Object.entries(state.orderRolls).filter(([id]) => !getPlayer(state, id).bankrupt);
  if (entries.some(([, v]) => v == null)) return;
  const max = Math.max(...entries.map(([, v]) => v as number));
  const top = entries.filter(([, v]) => v === max).map(([id]) => id);
  if (top.length > 1) {
    state.orderRolls = Object.fromEntries(top.map((id) => [id, null]));
    log(state, ctx, `Seri antara ${top.map((id) => name(state, id)).join(', ')} — lempar ulang!`, 'info');
    return;
  }
  state.current = state.players.findIndex((p) => p.id === top[0]);
  state.stage = 'preRoll';
  state.turnNumber = 1;
  state.orderRolls = {};
  log(state, ctx, `${name(state, top[0])} mendapat lemparan tertinggi dan memulai permainan. Giliran bergerak searah jarum jam.`, 'turn', top[0]);
}

function judge(state: GameState, ctx: Ctx, q: Question, correct: boolean): void {
  q.result = correct;
  const p = getPlayer(state, q.answererId);
  if (correct) p.stats.correct++;
  else p.stats.wrong++;
  emit(state, { type: 'answer', playerId: p.id, correct, cardNo: q.cardNo });
  const card = CLINICAL_CASES.find((c) => c.no === q.cardNo)!;
  const text = caseText(q.cardNo, q.variant ?? 0);
  log(state, ctx, `${p.name} menjawab ${correct ? 'BENAR' : 'SALAH'} — ${card.diseaseName}.`, correct ? 'good' : 'bad', p.id);
  log(state, ctx, `Kunci jawaban (${card.diseaseName}, variasi ${text.variant + 1}): ${text.answer}`, 'learn');
}

function resolveQuestion(state: GameState, ctx: Ctx, q: Question): void {
  const p = getPlayer(state, q.answererId);
  const correct = q.result === true;
  switch (q.purpose) {
    case 'buy': {
      if (correct) {
        state.pending = { kind: 'buyOffer', square: q.square!, playerId: p.id };
        return;
      }
      log(state, ctx, `${p.name} tidak dapat membeli ${BOARD[q.square!].name} pada giliran ini.`, 'info', p.id);
      return finishResolution(state, ctx);
    }
    case 'rent': {
      const full = q.rent!.fullRent;
      const amount = correct ? halfRent(full) : full;
      log(
        state,
        ctx,
        correct
          ? `Sewa dipotong 50%: ${p.name} membayar ${amount} koin (dari ${full}) kepada ${name(state, q.rent!.ownerId)}.`
          : `${p.name} membayar sewa penuh ${amount} koin kepada ${name(state, q.rent!.ownerId)}.`,
        'money',
        p.id,
      );
      return payRent(state, ctx, p.id, q.rent!.ownerId, amount, q.square!, correct);
    }
    case 'clinical': {
      if (correct) {
        transfer(state, ctx, null, p.id, RULES.clinicalCorrectBonus, 'Bonus Kasus Klinis');
        log(state, ctx, `${p.name} mendapat bonus ${RULES.clinicalCorrectBonus} koin dari bank.`, 'money', p.id);
        return finishResolution(state, ctx);
      }
      log(state, ctx, `${p.name} membayar ${RULES.clinicalWrongPenalty} koin ke bank.`, 'money', p.id);
      return charge(state, ctx, [{ debtorId: p.id, creditorId: null, amount: RULES.clinicalWrongPenalty, reason: 'Denda Kasus Klinis' }], { type: 'finish' });
    }
    case 'isolation': {
      if (correct) {
        releaseFromIsolation(state, ctx, p, 'menjawab benar kartu kasus klinis');
        // Setelah keluar, pemain melempar dadu seperti biasa
        state.isolationAttempted = false;
        state.stage = 'preRoll';
        return;
      }
      p.isolationTurns++;
      state.canRollAgain = false;
      if (p.isolationTurns >= RULES.isolationMaxTurns) {
        log(state, ctx, `Batas tiga giliran tercapai: ${p.name} wajib membayar 50 koin untuk keluar, lalu melempar dadu.`, 'money', p.id);
        return charge(state, ctx, [{ debtorId: p.id, creditorId: null, amount: RULES.isolationFee, reason: 'Keluar Ruang Isolasi (batas 3 giliran)' }], {
          type: 'rollAgainFromIsolation',
        });
      }
      log(state, ctx, `${p.name} tetap di Ruang Isolasi. (${p.isolationTurns}/${RULES.isolationMaxTurns})`, 'info', p.id);
      state.stage = 'postRoll';
      return;
    }
  }
}

/** Kartu Bebas Isolasi: kembalikan nomor kartu kesempatan yang sedang dipegang */
export const FREE_ISOLATION_CARD_NO = 9;

/* ------------------------------------------------------------------ */
/* Helper untuk UI                                                     */
/* ------------------------------------------------------------------ */

/** Pemain yang diharapkan bertindak saat ini (untuk indikator & mode pass-and-play) */
export function expectedActor(state: GameState): string | null {
  if (state.stage === 'finished') return null;
  if (state.stage === 'initialRoll') {
    const next = state.players.find((p) => !p.bankrupt && p.id in state.orderRolls && state.orderRolls[p.id] == null);
    return next?.id ?? null;
  }
  const p = state.pending;
  if (p?.kind === 'debt') return p.debt.debtorId;
  if (p?.kind === 'question') {
    const q = p.q;
    if (q.mode === 'examiner' && q.submitted && q.result === null) return q.examinerId;
    return q.answererId;
  }
  return currentPlayer(state).id;
}

export function diseaseOfSquare(i: number) {
  const id = BOARD[i].diseaseId;
  return id ? DISEASES.find((d) => d.id === id) : undefined;
}

export function caseOfSquare(i: number) {
  const id = BOARD[i].diseaseId;
  return id ? CLINICAL_CASES.find((c) => c.diseaseId === id) : undefined;
}

export { squareOfDisease };

/** Rincian tabel sewa untuk kartu penyakit */
export function rentTable(i: number) {
  const price = BOARD[i].price!;
  return {
    base: Math.round(price * RULES.baseRentPct),
    set: Math.round(price * RULES.setRentPct),
    modules: [1, 2, 3, 4].map((m) => Math.round(price * (RULES.setRentPct + RULES.perModulePct * m))),
    certificate: Math.round(price * RULES.certificateRentPct),
  };
}

/** Status yang boleh dilihat seorang pemain (menyembunyikan urutan dek & kunci pilihan ganda) */
export function viewFor(state: GameState, viewerId: string | null): GameState {
  const v = structuredClone(state);
  v.chanceDeck = v.chanceDeck.map(() => 0);
  v.clinicalDeck = v.clinicalDeck.map(() => 0);
  if (v.caseBags) v.caseBags = Object.fromEntries(Object.entries(v.caseBags).map(([k, bag]) => [k, bag.map(() => 0)]));
  if (v.pending?.kind === 'question') {
    const q = v.pending.q;
    if (q.result === null && (viewerId === null || viewerId === q.answererId || q.mode === 'choice')) {
      q.correctOption = null;
    }
  }
  return v;
}
