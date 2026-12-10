import { describe, expect, it } from 'vitest';
import { applyAction, createGame } from '../src/engine/engine';
import { BOARD, OWNABLE_INDICES, groupSquares } from '../src/engine/board';
import { RULES, type GroupId } from '../src/engine/data';
import type { Action, GameState } from '../src/engine/types';
import { seeded } from './helpers';
import { botMove } from './bot';

const ALL_ACTIONS: Action[] = [
  { type: 'ROLL' }, { type: 'BUY' }, { type: 'DECLINE_BUY' }, { type: 'END_TURN' }, { type: 'PAY_DEBT' },
  { type: 'CONTINUE' }, { type: 'JUDGE', correct: true }, { type: 'ISO_PAY' }, { type: 'DECLARE_BANKRUPTCY' },
  { type: 'BUILD', square: 39 }, { type: 'MORTGAGE', square: 1 }, { type: 'UNMORTGAGE', square: 5 }, { type: 'CERTIFY', square: 3 },
];

function ok(cond: boolean, msg: string) {
  if (!cond) throw new Error('Invarian dilanggar: ' + msg);
}

function checkInvariants(prev: GameState, s: GameState) {
  // Koin tidak pernah negatif dan selalu bilangan bulat
  for (const p of s.players) {
    ok(p.coins >= 0, 'koin negatif');
    ok(Number.isInteger(p.coins), 'koin pecahan');
    ok(p.position >= 0 && p.position < 40, 'posisi');
    
    if (p.bankrupt) {
      ok(p.coins === 0, 'bangkrut berkoin');
      ok(!p.hasFreeIsolationCard, 'bangkrut memegang kartu');
    }
  }
  // Kekekalan uang: perubahan total koin = transaksi dengan bank
  const prevSeq = prev.transactions.length ? prev.transactions[prev.transactions.length - 1].seq : 0;
  let bankFlow = 0;
  for (const t of s.transactions) {
    if (t.seq <= prevSeq) continue;
    if (t.from === null && t.to !== null) bankFlow += t.amount;
    if (t.to === null && t.from !== null) bankFlow -= t.amount;
  }
  const sum = (g: GameState) => g.players.reduce((a, p) => a + p.coins, 0);
  ok(sum(s) - sum(prev) === bankFlow, `kekekalan uang ${sum(s) - sum(prev)} vs ${bankFlow}`);
  // Token modul & sertifikat terjaga
  let mods = 0;
  let certs = 0;
  for (const i of OWNABLE_INDICES) {
    const pr = s.properties[i];
    mods += pr.modules;
    certs += pr.certificate ? 1 : 0;
    if (pr.owner) ok(!s.players.find((p) => p.id === pr.owner)!.bankrupt, 'petak milik pemain bangkrut');
    if (pr.mortgaged) {
      ok(pr.owner !== null && pr.modules === 0 && !pr.certificate, 'gadai tidak sah');
    }
    if (pr.certificate) ok(pr.modules === 0, 'sertifikat + modul');
    ok(pr.modules <= 4, 'modul > 4');
    if (BOARD[i].type !== 'disease') ok(pr.modules + (pr.certificate ? 1 : 0) === 0, 'bangunan di non-penyakit');
  }
  ok(mods + s.bank.modules === RULES.moduleTokens, 'token modul');
  ok(certs + s.bank.certificates === RULES.certificateTokens, 'token sertifikat');
  // Bangunan hanya pada kelompok yang dikuasai penuh
  for (const g of [1, 2, 3, 4, 5, 6, 7, 8] as GroupId[]) {
    const sq = groupSquares(g);
    const built = sq.some((i) => s.properties[i].modules > 0 || s.properties[i].certificate);
    if (built) {
      const owner = s.properties[sq[0]].owner;
      ok(owner !== null && sq.every((i) => s.properties[i].owner === owner), 'bangunan tanpa monopoli');
    }
  }
  // Kartu kesempatan: 10 kartu (di tumpukan atau dipegang)
  const held = s.players.filter((p) => p.hasFreeIsolationCard).length;
  ok(s.chanceDeck.length + held === 10, 'jumlah kartu kesempatan');
  ok(s.clinicalDeck.length === 22, 'kartu klinis');
  if (s.stage !== 'finished') ok(!s.players[s.current].bankrupt, 'giliran pemain bangkrut');
}

function simulate(n: number, seed: number, settings = {}, maxSteps = 4000) {
  const rnd = seeded(seed);
  let now = 0;
  const ctx = () => ({ now, rng: rnd });
  const players = Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'P' + i, avatar: 'x', pawn: 'kapsul' }));
  let s = createGame('sim', players, settings, ctx());
  const coverage = { squares: new Set<number>(), chance: new Set<number>(), cases: new Set<number>(), events: new Set<string>() };
  let steps = 0;
  for (; steps < maxSteps && s.stage !== 'finished'; steps++) {
    now += 5000;
    // Sesekali coba tindakan liar dari pemain acak — harus ditolak tanpa merusak state
    if (rnd() < 0.2) {
      const who = s.players[Math.floor(rnd() * n)].id;
      const a = ALL_ACTIONS[Math.floor(rnd() * ALL_ACTIONS.length)];
      const r = applyAction(s, who, a, ctx());
      if (r.ok) {
        checkInvariants(s, r.state);
        s = r.state;
      }
      continue;
    }
    const mv = botMove(s, rnd);
    if (!mv) break;
    const r = applyAction(s, mv.actor, mv.action, ctx());
    if (!r.ok) {
      // Bot dapat memilih tindakan bangun/tebus yang ditolak; itu wajar. Selain itu = bug.
      if (!['BUILD', 'CERTIFY', 'UNMORTGAGE', 'SELL_BUILDING', 'MORTGAGE'].includes(mv.action.type)) {
        throw new Error(`Tindakan bot ditolak: ${mv.action.type} oleh ${mv.actor}: ${r.error} | stage=${s.stage} pending=${JSON.stringify(s.pending)}`);
      }
      continue;
    }
    checkInvariants(s, r.state);
    for (const e of r.state.events) {
      if (s.events.length && e.seq <= s.events[s.events.length - 1].seq) continue;
      coverage.events.add(e.type);
      if (e.type === 'move' || e.type === 'teleport') coverage.squares.add(e.to);
      if (e.type === 'chance') coverage.chance.add(e.cardNo);
      if (e.type === 'answer') coverage.cases.add(e.cardNo);
    }
    s = r.state;
  }
  return { s, steps, coverage };
}

describe('Simulasi permainan penuh (fuzz dengan invarian)', { timeout: 120_000 }, () => {
  it('permainan 2 pemain berjalan sampai selesai tanpa melanggar aturan', () => {
    let finished = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const { s } = simulate(2, seed);
      if (s.stage === 'finished') finished++;
    }
    expect(finished).toBeGreaterThanOrEqual(2);
  });

  it('permainan 6 pemain berjalan tanpa melanggar aturan', () => {
    for (let seed = 100; seed < 106; seed++) simulate(6, seed);
  });

  it('mode pilihan ganda & mode singkat', () => {
    for (let seed = 200; seed < 204; seed++) {
      const { s } = simulate(4, seed, { answerMode: 'choice', mode: 'short', shortMinutes: 30 });
      expect(s.stage).toBe('finished');
      expect(s.rankings).not.toBeNull();
    }
  });

  it('seluruh 40 petak, 10 kartu kesempatan, dan 22 kartu kasus klinis terpakai', () => {
    const squares = new Set<number>();
    const chance = new Set<number>();
    const cases = new Set<number>();
    const events = new Set<string>();
    for (let seed = 300; seed < 310; seed++) {
      const { coverage } = simulate(3 + (seed % 4), seed);
      coverage.squares.forEach((x) => squares.add(x));
      coverage.chance.forEach((x) => chance.add(x));
      coverage.cases.forEach((x) => cases.add(x));
      coverage.events.forEach((x) => events.add(x));
    }
    expect(squares.size).toBe(40);
    expect(chance.size).toBe(10);
    expect(cases.size).toBe(22);
    for (const e of ['dice', 'move', 'teleport', 'money', 'buy', 'rent', 'answer', 'chance', 'groupComplete', 'build', 'certificate', 'isolation', 'bankrupt', 'gameOver']) {
      expect(events.has(e), e).toBe(true);
    }
  });
});
