import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Check, Eye, Gavel, Send, UserCheck, X } from 'lucide-react';
import type { Question } from '../../../engine/types';
import { caseText } from '../../../engine/data';
import { BOARD } from '../../../engine/board';
import { CaseFace, FlipCard } from '../Cards';
import { canActAs, type GameController } from '../../lib/controller';
import { Avatar } from './PlayersPanel';
import { sfx } from '../../lib/sound';

const PURPOSE: Record<Question['purpose'], string> = {
  buy: 'Jawab benar untuk berhak membeli penyakit ini',
  rent: 'Jawab benar untuk memotong sewa 50%',
  clinical: 'Benar: +50 koin · Salah: −25 koin',
  isolation: 'Jawab benar untuk keluar dari Ruang Isolasi',
};

export function QuestionPanel({ c, q }: { c: GameController; q: Question }) {
  const s = c.state;
  const answerer = s.players.find((p) => p.id === q.answererId)!;
  const examiner = s.players.find((p) => p.id === q.examinerId)!;
  const [flipped, setFlipped] = useState(false);
  const [text, setText] = useState('');
  const [choice, setChoice] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [revealLocal, setRevealLocal] = useState(false);
  const card = caseText(q.cardNo, q.variant ?? 0);

  useEffect(() => {
    const t = setTimeout(() => setFlipped(true), 350);
    return () => clearTimeout(t);
  }, [q.id]);

  const iAnswer = canActAs(c, q.answererId);
  // Mode online: siapa pun selain penjawab boleh menilai, penguji yang ditunjuk ditonjolkan
  const iJudge = c.mode === 'local' ? true : c.me !== q.answererId && !!c.me;
  const isDesignatedExaminer = c.mode === 'online' && c.me === q.examinerId;

  const act = async (a: Parameters<GameController['dispatch']>[1], actor: string) => {
    setBusy(true);
    sfx.click();
    await c.dispatch(actor, a);
    setBusy(false);
  };

  const judged = q.result !== null;
  // Kunci jawaban: ditampilkan setelah dinilai; penguji (bukan penjawab) dapat melihatnya setelah jawaban dikirim
  const examinerView = q.mode === 'examiner' && q.submitted && !judged && (c.mode === 'online' ? c.me !== q.answererId : revealLocal);
  const showKey = judged || examinerView;

  return (
    <div className="grid grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)] gap-5">
      <div className="min-w-0 space-y-3">
      <div className="flex items-center gap-3 pl-1">
        <Avatar p={answerer} size={40} />
        <div className="min-w-0">
          <div className="text-xs font-semibold uppercase tracking-wider text-brand-300">{q.purpose === 'buy' || q.purpose === 'rent' ? BOARD[q.square!].name : 'Kartu Kasus Klinis'}</div>
          <div className="truncate font-display text-lg font-bold">
            {answerer.name} <span className="font-sans text-sm font-medium text-slate-400">menjawab</span>
          </div>
        </div>
      </div>
      <div className="rounded-xl bg-white/5 px-3 py-2 text-center text-[13px] font-medium text-brand-100 ring-1 ring-white/10">{PURPOSE[q.purpose]}</div>

      <FlipCard kind="clinical" flipped={flipped}>
        <CaseFace cardNo={q.cardNo} variant={q.variant ?? 0} showAnswer={showKey} />
      </FlipCard>

      </div>
      <div className="flex min-w-0 flex-col justify-center space-y-3 pt-10">
      {/* Hasil */}
      {judged && (
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className={`flex items-center gap-3 rounded-2xl p-3.5 ring-1 ${q.result ? 'bg-green-500/15 ring-green-400/40 text-green-100' : 'bg-red-500/15 ring-red-400/40 text-red-100'}`}
        >
          <div className={`grid size-10 shrink-0 place-items-center rounded-full ${q.result ? 'bg-green-500' : 'bg-red-500'} text-white`}>{q.result ? <Check /> : <X />}</div>
          <div className="text-sm">
            <div className="font-bold">{q.result ? 'Jawaban BENAR!' : 'Jawaban SALAH'}</div>
            <div className="opacity-80">{q.result ? outcomeGood(q) : outcomeBad(q)}</div>
          </div>
        </motion.div>
      )}

      {/* Jawaban yang diketik / dipilih */}
      {q.mode === 'examiner' && q.submitted && (
        <div className="rounded-2xl bg-white/5 p-3.5 ring-1 ring-white/10">
          <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">Jawaban {answerer.name}</div>
          <p className="text-[15px] text-white">{q.typedAnswer ? `“${q.typedAnswer}”` : <i className="text-slate-400">Dijawab secara lisan</i>}</p>
        </div>
      )}

      {/* Pilihan ganda */}
      {q.mode === 'choice' && q.options && (
        <div className="space-y-2">
          {q.options.map((opt, i) => {
            const picked = (q.submitted ? q.choice : choice) === i;
            const isKey = judged && opt === card.answer;
            return (
              <button
                key={i}
                disabled={!iAnswer || q.submitted || busy}
                onClick={() => setChoice(i)}
                className={`flex w-full items-start gap-3 rounded-2xl p-3 text-left text-[14px] leading-snug ring-1 transition ${
                  isKey ? 'bg-green-500/20 ring-green-400 text-white' : picked ? (judged ? 'bg-red-500/20 ring-red-400' : 'bg-brand-500/20 ring-brand-400') : 'bg-white/5 ring-white/10 hover:bg-white/10'
                } disabled:cursor-default`}
              >
                <span className={`grid size-7 shrink-0 place-items-center rounded-lg font-bold ${picked || isKey ? 'bg-white text-navy-900' : 'bg-white/10'}`}>{'ABCD'[i]}</span>
                <span>{opt}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Tindakan */}
      {!q.submitted && iAnswer && q.mode === 'examiner' && (
        <div className="space-y-2">
          <textarea
            className="field min-h-[110px] resize-none"
            placeholder="Ketik jawabanmu tentang mekanismenya… (atau jawab secara lisan ke penguji)"
            value={text}
            maxLength={500}
            onChange={(e) => setText(e.target.value)}
          />
          <button className="btn-primary w-full" disabled={busy} onClick={() => act({ type: 'SUBMIT_ANSWER', text }, q.answererId)}>
            <Send size={18} /> Kirim ke penguji ({examiner.name})
          </button>
        </div>
      )}
      {!q.submitted && iAnswer && q.mode === 'choice' && (
        <button className="btn-primary w-full" disabled={busy || choice == null} onClick={() => act({ type: 'SUBMIT_ANSWER', choice: choice! }, q.answererId)}>
          <Send size={18} /> Kunci jawaban
        </button>
      )}
      {!q.submitted && !iAnswer && <Waiting text={`Menunggu ${answerer.name} menjawab…`} />}

      {/* Penilaian oleh penguji */}
      {q.mode === 'examiner' && q.submitted && !judged && (
        <div className="space-y-3 rounded-2xl bg-amber-400/10 p-3.5 ring-1 ring-amber-300/30">
          <div className="flex items-center gap-2 text-sm font-semibold text-amber-100">
            <Gavel size={16} /> Penguji: <Avatar p={examiner} size={22} /> {examiner.name}
            {isDesignatedExaminer && <span className="chip bg-amber-300 text-navy-900">Kamu</span>}
          </div>
          {c.mode === 'local' && !revealLocal && (
            <button className="btn-gold w-full" onClick={() => setRevealLocal(true)}>
              <Eye size={18} /> Serahkan ke {examiner.name} — lihat kunci jawaban
            </button>
          )}
          {iJudge && (c.mode === 'online' || revealLocal) && (
            <>
              <p className="text-[13px] text-amber-50/80">Bandingkan jawaban dengan kunci, lalu bacakan kunci jawaban agar semua pemain ikut belajar.</p>
              <div className="grid grid-cols-2 gap-2">
                <button className="btn bg-red-500 text-white hover:bg-red-400" disabled={busy} onClick={() => act({ type: 'JUDGE', correct: false }, c.mode === 'online' ? c.me! : q.examinerId)}>
                  <X size={18} /> Salah
                </button>
                <button className="btn bg-green-500 text-white hover:bg-green-400" disabled={busy} onClick={() => act({ type: 'JUDGE', correct: true }, c.mode === 'online' ? c.me! : q.examinerId)}>
                  <Check size={18} /> Benar
                </button>
              </div>
            </>
          )}
          {!iJudge && <Waiting text={`Menunggu penilaian penguji…`} />}
        </div>
      )}

      {judged && canActAs(c, q.answererId) && (
        <button className="btn-primary w-full" disabled={busy} onClick={() => act({ type: 'CONTINUE' }, q.answererId)}>
          <UserCheck size={18} /> Lanjutkan
        </button>
      )}
      {judged && !canActAs(c, q.answererId) && <Waiting text={`Menunggu ${answerer.name} melanjutkan…`} />}
      </div>
    </div>
  );
}

function outcomeGood(q: Question) {
  switch (q.purpose) {
    case 'buy':
      return 'Kamu berhak membeli penyakit ini dari bank.';
    case 'rent':
      return `Sewa dipotong 50% (${Math.ceil(q.rent!.fullRent / 2)} dari ${q.rent!.fullRent} koin).`;
    case 'clinical':
      return 'Bonus 50 koin dari bank.';
    case 'isolation':
      return 'Kamu keluar dari Ruang Isolasi dan melempar dadu.';
  }
}
function outcomeBad(q: Question) {
  switch (q.purpose) {
    case 'buy':
      return 'Petak tidak dapat dibeli pada giliran ini. Pelajari kunci jawabannya!';
    case 'rent':
      return `Sewa dibayar penuh (${q.rent!.fullRent} koin).`;
    case 'clinical':
      return 'Bayar 25 koin ke bank.';
    case 'isolation':
      return 'Tetap di Ruang Isolasi pada giliran ini.';
  }
}

export function Waiting({ text }: { text: string }) {
  return (
    <div className="flex items-center justify-center gap-2.5 rounded-2xl bg-white/5 px-4 py-3 text-sm text-slate-300 ring-1 ring-white/10">
      <span className="relative flex size-2.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-400 opacity-60" />
        <span className="relative inline-flex size-2.5 rounded-full bg-brand-400" />
      </span>
      {text}
    </div>
  );
}
