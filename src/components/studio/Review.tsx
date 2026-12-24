"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, PartyPopper, Volume2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { mutate } from "swr";
import { showError } from "@/client/actions";
import { api, type DueCard } from "@/client/api";
import { refreshLibrary, useKey } from "@/client/hooks";
import { useFormat, useT } from "@/client/i18n";
import { readAloud } from "@/client/voice";
import { toSpeech } from "@/lib/content";
import { openSource } from "@/components/chat/Chat";
import { Prose } from "@/components/prose/Prose";
import { Button, cx, Empty, IconButton, LIQUID, LinkButton, Problem, Progress, Skeleton } from "@/components/ui";

type Grade = 1 | 2 | 3 | 4;

/** One card at a time. The interval under each answer is the real next date. */
export function Review({ artifactId, all }: { artifactId?: string; all: boolean }) {
  const tr = useT();
  const format = useFormat();
  const router = useRouter();
  const [queue, setQueue] = useState<DueCard[] | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [grades, setGrades] = useState<Grade[]>([]);
  useEffect(() => {
    let gone = false;
    const query = new URLSearchParams({ ...(artifactId ? { artifact: artifactId } : {}), ...(all ? { all: "1" } : {}) });
    api<DueCard[]>(`review?${query}`).then(
      (cards) => !gone && setQueue(cards),
      (e: Error) => !gone && setError(e),
    );
    return () => void (gone = true);
  }, [artifactId, all, attempt]);
  const card = queue?.[0];
  const done = grades.length;
  const grade = async (g: Grade) => {
    if (!card || busy) return;
    setBusy(true);
    try {
      const updated = await api<DueCard>(`cards/${card.id}/review`, { json: { grade: g } });
      setGrades((list) => [...list, g]);
      setOpen(false);
      // A forgotten card comes back before the session ends.
      setQueue((q) => [...q!.slice(1), ...(g === 1 ? [{ ...card, ...updated }] : [])]);
      if (queue!.length === 1 && g !== 1) {
        void refreshLibrary();
        if (artifactId) void mutate(`artifacts/${artifactId}`);
      }
    } catch (e) {
      showError(e);
    } finally {
      setBusy(false);
    }
  };
  const typing = () => /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName ?? "") || Boolean(document.querySelector("dialog[open]"));
  useKey((e) => Boolean(card) && !open && !typing() && (e.key === " " || e.key === "Enter"), () => setOpen(true));
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (open && !typing() && /^[1-4]$/.test(e.key)) void grade(Number(e.key) as Grade);
    };
    addEventListener("keydown", on);
    return () => removeEventListener("keydown", on);
  });
  const back = () => (history.length > 1 ? router.back() : router.push(artifactId ? `/studio/${artifactId}` : "/studio"));
  const total = done + (queue?.length ?? 0);
  const GRADES: [Grade, string][] = [
    [1, tr("Lupa", "Again")],
    [2, tr("Sulit", "Hard")],
    [3, tr("Ingat", "Good")],
    [4, tr("Mudah", "Easy")],
  ];
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-10rem)] max-w-2xl flex-col lg:min-h-[calc(100dvh-4rem)]">
      <header className="mb-4 flex items-center gap-3">
        <IconButton icon={ArrowLeft} label={tr("Akhiri sesi", "End the session")} onClick={back} />
        <Progress className="flex-1" value={total ? done / total : 0} label={tr("Kemajuan sesi", "Session progress")} />
        <span className="num text-[0.875rem] text-soft">{queue && `${done}/${total}`}</span>
      </header>
      {error ? (
        <Problem message={error.message} onRetry={() => (setError(null), setAttempt((n) => n + 1))} />
      ) : !queue ? (
        <Skeleton className="flex-1 rounded-panel" />
      ) : !card ? (
        <div className="glass my-auto px-6 py-6">
          <Empty
            icon={PartyPopper}
            title={done ? tr(`Selesai, ${done} jawaban`, `Done, ${done} answers`) : tr("Tidak ada kartu yang jatuh tempo", "No card is due")}
            action={
              <>
                {!all && <LinkButton href={`/studio/review?all=1${artifactId ? `&artifact=${artifactId}` : ""}`}>{tr("Latih semua kartu", "Practise every card")}</LinkButton>}
                <LinkButton variant="strong" href={artifactId ? `/studio/${artifactId}` : "/studio"}>
                  {tr("Kembali ke studio", "Back to the studio")}
                </LinkButton>
              </>
            }
          >
            {done
              ? tr(`${grades.filter((g) => g > 1).length} kali ingat, ${grades.filter((g) => g === 1).length} kali lupa. JARVIS akan mengingatkan saat kartunya perlu diulang.`, `Remembered ${grades.filter((g) => g > 1).length} times, forgot ${grades.filter((g) => g === 1).length} times. JARVIS will tell you when a card is due again.`)
              : tr("Istirahat dulu, atau latih semua kartu lebih awal.", "Take a break, or practise every card early.")}
          </Empty>
        </div>
      ) : (
        <>
          <AnimatePresence mode="wait" initial={false}>
            <motion.article key={`${card.id}-${done}`} initial={{ opacity: 0, y: 24, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -20, transition: { duration: 0.12 } }} transition={LIQUID} className="glass flex flex-1 flex-col px-6 py-6 sm:px-10">
              <div className="flex items-center justify-between gap-3 text-[0.8438rem] text-soft">
                <span className="truncate">{card.deck}</span>
                <IconButton size={36} icon={Volume2} label={tr("Bacakan kartu", "Read the card aloud")} onClick={() => void readAloud(toSpeech(open ? `${card.front}\n\n${card.back}` : card.front), card.deck)} />
              </div>
              <div className="my-auto py-8">
                <Prose text={card.front} className="text-center !text-[1.35rem] !leading-snug" />
                <AnimatePresence>
                  {open && (
                    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} transition={LIQUID} className="overflow-hidden">
                      <div className="mt-7 border-t border-line pt-7">
                        <Prose text={card.back} className="text-center" />
                        {card.page && card.documentId && (
                          <p className="mt-5 text-center">
                            <button type="button" onClick={() => openSource(card.page!, card.documentId!)} className="min-h-11 text-[0.875rem] text-gold hover:underline">
                              {tr(`Lihat sumbernya di ${format.page(card.unit, card.page)}`, `See the source at ${format.page(card.unit, card.page)}`)}
                            </button>
                          </p>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.article>
          </AnimatePresence>
          <div className="mt-4">
            {!open ? (
              <Button variant="strong" size="lg" className="w-full" onClick={() => setOpen(true)}>
                {tr("Tampilkan jawaban", "Show the answer")}
              </Button>
            ) : (
              <div className="grid grid-cols-4 gap-2" role="group" aria-label={tr("Seberapa ingat?", "How well did you remember?")}>
                {GRADES.map(([g, label]) => (
                  <button key={g} type="button" disabled={busy} onClick={() => void grade(g)} className={cx("glass flex min-h-16 flex-col items-center justify-center rounded-2xl transition-transform active:scale-[0.97]", g === 1 && "text-alert", g === 3 && "!bg-gold-wash text-gold")}>
                    <span className="font-[560]">{label}</span>
                    <span className="text-[0.8125rem] text-soft">{format.ago(card.next[g]).replace(/^(dalam|in) /, "")}</span>
                  </button>
                ))}
              </div>
            )}
            <p className="mt-3 text-center text-[0.8125rem] text-faint pointer-coarse:hidden">{open ? tr("Tekan 1 sampai 4", "Press 1 to 4") : tr("Tekan spasi untuk melihat jawaban", "Press space to see the answer")}</p>
          </div>
        </>
      )}
    </div>
  );
}
