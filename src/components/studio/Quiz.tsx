"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Check, RotateCcw, X } from "lucide-react";
import { useState } from "react";
import { showError } from "@/client/actions";
import { api, type Attempt } from "@/client/api";
import { useFormat, useT } from "@/client/i18n";
import type { QuizQuestion } from "@/lib/types";
import { openSource } from "@/components/chat/Chat";
import { Prose } from "@/components/prose/Prose";
import { Button, cx, LIQUID, Panel, Progress, Spinner } from "@/components/ui";
import { StudioBar, StudioStatus, type StudioProps } from "./Studio";

const letter = (i: number) => String.fromCharCode(65 + i);

/** Answer, see at once why, move on. The score is counted by the server. */
export function Quiz({ artifact: a, refresh }: StudioProps) {
  const tr = useT();
  const format = useFormat();
  const questions = a.data.questions ?? [];
  const [run, setRun] = useState<QuizQuestion[] | null>(null);
  const [at, setAt] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<{ correct: number; total: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const full = run?.length === questions.length;
  const start = (list: QuizQuestion[]) => {
    setRun(list);
    setAt(0);
    setAnswers({});
    setResult(null);
    scrollTo({ top: 0 });
  };
  const finish = async () => {
    // Only a complete run is a score; practising the wrong ones again is practice.
    if (!full) return setResult({ correct: run!.filter((q) => answers[q.id] === q.answer).length, total: run!.length });
    setBusy(true);
    try {
      setResult(await api<Attempt>(`artifacts/${a.id}/attempts`, { json: { answers } }));
      await refresh();
    } catch (error) {
      showError(error);
    } finally {
      setBusy(false);
    }
  };
  const q = run?.[at];
  const chosen = q && answers[q.id];
  const answered = chosen !== undefined;
  const wrong = run?.filter((x) => answers[x.id] !== undefined && answers[x.id] !== x.answer) ?? [];
  const toPage = (page: number) => a.documentId && openSource(page, a.documentId);
  const explanation = (x: QuizQuestion) => (
    <>
      <Prose chat text={x.explanation} />
      {x.page && a.documentId && (
        <button type="button" onClick={() => toPage(x.page!)} className="mt-2 min-h-9 text-[0.875rem] text-gold hover:underline">
          {tr(`Baca di ${format.page(a.document?.pageUnit ?? "page", x.page)}`, `Read it at ${format.page(a.document?.pageUnit ?? "page", x.page)}`)}
        </button>
      )}
    </>
  );
  return (
    <div className="mx-auto max-w-3xl">
      <StudioBar artifact={a} />
      <StudioStatus artifact={a} />
      {!run ? (
        <>
          <Panel bodyClass="sm:!p-8">
            <h1 className="display text-[clamp(1.6rem,1.2rem+1.8vw,2.2rem)]">{a.title}</h1>
            {a.status === "generating" ? (
              <div className="mt-5">
                <Spinner label={tr("Menyusun soal dan pembahasannya", "Writing the questions and explanations")} />
              </div>
            ) : (
              <>
                <p className="mt-3 text-soft">
                  {tr(
                    `${questions.length} soal pilihan ganda: ${questions.filter((x) => x.type === "case").length} kasus dan ${questions.filter((x) => x.type === "concept").length} konsep. Pembahasan muncul setelah Anda menjawab.`,
                    `${questions.length} multiple-choice questions: ${questions.filter((x) => x.type === "case").length} cases and ${questions.filter((x) => x.type === "concept").length} concepts. The explanation appears after your answer.`,
                  )}
                </p>
                <Button className="mt-6" variant="strong" size="lg" disabled={!questions.length} onClick={() => start(questions)}>
                  {a.attempts.length ? tr("Kerjakan lagi", "Take it again") : tr("Mulai kuis", "Start the quiz")}
                </Button>
              </>
            )}
          </Panel>
          {a.attempts.length > 0 && (
            <Panel className="mt-5" title={tr("Hasil sebelumnya", "Earlier results")}>
              <ol className="divide-y divide-line">
                {a.attempts.map((t) => (
                  <li key={t.id} className="flex items-center gap-4 py-3">
                    <span className="num title w-12 text-[1.15rem]">{Math.round((t.correct / t.total) * 100)}</span>
                    <Progress className="flex-1" value={t.correct / t.total} label={tr("Nilai", "Score")} />
                    <span className="num text-[0.875rem] text-soft">
                      {t.correct}/{t.total}
                    </span>
                    <span className="w-28 text-right text-[0.8438rem] text-faint">{format.dateTime(t.createdAt)}</span>
                  </li>
                ))}
              </ol>
            </Panel>
          )}
        </>
      ) : result ? (
        <Panel bodyClass="sm:!p-8">
          <p className="text-soft">{full ? tr("Nilai Anda", "Your score") : tr("Latihan soal yang salah", "Practising the wrong ones")}</p>
          <p className="display num mt-1 text-[3.5rem]">{Math.round((result.correct / result.total) * 100)}</p>
          <p className="text-soft">{tr(`${result.correct} dari ${result.total} benar`, `${result.correct} of ${result.total} correct`)}</p>
          <div className="mt-6 flex flex-wrap gap-2">
            {wrong.length > 0 && (
              <Button variant="strong" icon={RotateCcw} onClick={() => start(wrong)}>
                {tr(`Latih ${wrong.length} soal yang salah`, `Practise the ${wrong.length} wrong ones`)}
              </Button>
            )}
            <Button onClick={() => start(questions)}>{tr("Ulangi semua", "Start over")}</Button>
            <Button variant="quiet" onClick={() => setRun(null)}>
              {tr("Selesai", "Done")}
            </Button>
          </div>
          {wrong.length > 0 && (
            <ol className="mt-8 divide-y divide-line border-t border-line">
              {wrong.map((x) => (
                <li key={x.id} className="py-5">
                  <Prose chat text={x.stem} />
                  <p className="mt-3 flex gap-2 text-alert">
                    <X className="mt-1 size-4 shrink-0" aria-label={tr("Jawaban Anda", "Your answer")} />
                    {x.options[answers[x.id]!]}
                  </p>
                  <p className="mt-1 mb-3 flex gap-2 text-ok">
                    <Check className="mt-1 size-4 shrink-0" aria-label={tr("Jawaban benar", "Correct answer")} />
                    {x.options[x.answer]}
                  </p>
                  {explanation(x)}
                </li>
              ))}
            </ol>
          )}
        </Panel>
      ) : (
        q && (
          <>
            <div className="mb-3 flex items-center gap-3 px-1">
              <Progress className="flex-1" value={(at + (answered ? 1 : 0)) / run.length} label={tr("Kemajuan kuis", "Quiz progress")} />
              <span className="num text-[0.875rem] text-soft">
                {at + 1}/{run.length}
              </span>
            </div>
            <AnimatePresence mode="wait" initial={false}>
              <motion.section key={q.id} initial={{ opacity: 0, x: 26 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20, transition: { duration: 0.1 } }} transition={LIQUID} className="glass px-5 py-6 sm:px-8 sm:py-8" aria-label={tr(`Soal ${at + 1}`, `Question ${at + 1}`)}>
                <Prose text={q.stem} />
                <ul className="mt-6 space-y-2">
                  {q.options.map((option, i) => {
                    const right = answered && i === q.answer;
                    const missed = answered && i === chosen && i !== q.answer;
                    return (
                      <li key={i}>
                        <button
                          type="button"
                          disabled={answered}
                          onClick={() => setAnswers((s) => ({ ...s, [q.id]: i }))}
                          className={cx(
                            "flex min-h-12 w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left transition-[background-color,box-shadow,opacity] duration-200 disabled:cursor-default",
                            right ? "bg-[color-mix(in_srgb,var(--ok)_14%,transparent)] shadow-[inset_0_0_0_1.5px_var(--ok)]" : missed ? "bg-alert-wash shadow-[inset_0_0_0_1.5px_var(--alert)]" : "shadow-[inset_0_0_0_1px_var(--line-strong)]",
                            !answered && "hover:bg-gold-wash",
                            answered && !right && !missed && "opacity-55",
                          )}
                        >
                          <span className={cx("grid size-7 shrink-0 place-items-center rounded-lg text-[0.875rem] font-[600]", right ? "text-ok" : missed ? "text-alert" : "bg-hover text-soft")}>
                            {right ? <Check className="size-4" aria-label={tr("Benar", "Correct")} /> : missed ? <X className="size-4" aria-label={tr("Salah", "Wrong")} /> : letter(i)}
                          </span>
                          <Prose chat text={option} className="min-w-0 flex-1" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
                {answered && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={LIQUID} role="status" className="mt-6 border-t border-line pt-5">
                    <p className={cx("title mb-2", chosen === q.answer ? "text-ok" : "text-alert")}>{chosen === q.answer ? tr("Benar", "Correct") : tr(`Belum tepat. Jawabannya ${letter(q.answer)}`, `Not quite. The answer is ${letter(q.answer)}`)}</p>
                    {explanation(q)}
                  </motion.div>
                )}
              </motion.section>
            </AnimatePresence>
            <div className="mt-4 flex justify-between gap-2">
              <Button variant="quiet" onClick={() => setRun(null)}>
                {tr("Akhiri", "Leave")}
              </Button>
              <Button variant="strong" busy={busy} disabled={!answered} onClick={() => (at + 1 < run.length ? (setAt(at + 1), scrollTo({ top: 0, behavior: "smooth" })) : void finish())}>
                {at + 1 < run.length ? tr("Soal berikutnya", "Next question") : tr("Lihat hasil", "See the result")}
                <ArrowRight className="size-4" aria-hidden />
              </Button>
            </div>
          </>
        )
      )}
    </div>
  );
}
