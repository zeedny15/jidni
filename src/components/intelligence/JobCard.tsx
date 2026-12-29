"use client";

import { ArrowRight, Check, CircleAlert, CircleDashed, CirclePause, LoaderCircle, Minus, Play, RotateCcw, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import useSWR, { mutate } from "swr";
import { showError } from "@/client/actions";
import { api, type DocumentFull, type Job } from "@/client/api";
import { useFormat, useT, STEP_NAMES } from "@/client/i18n";
import { useJarvis } from "@/client/store";
import type { JobStep, OutputLanguage, PipelineStep } from "@/lib/types";
import { Button, CheckRow, cx, IconButton, LinkButton, Progress, Select } from "@/components/ui";

const ICON: Record<JobStep["status"], typeof Check> = { pending: CircleDashed, running: LoaderCircle, awaiting: CirclePause, done: Check, skipped: Minus, failed: CircleAlert };

export async function sendCommand(id: string, json: object) {
  try {
    await api(`jobs/${id}`, { json });
    await mutate("jobs");
  } catch (error) {
    showError(error);
  }
}

/** Share of the work that is finished, counting the running step by its own progress. */
export function jobProgress(job: Job): number {
  const steps = job.steps.filter((s) => s.status !== "skipped");
  return steps.length ? steps.reduce((n, s) => n + (s.status === "done" ? 1 : s.status === "running" ? (s.progress ?? 0) : 0), 0) / steps.length : 1;
}

export function useJobText() {
  const tr = useT();
  const detail = useStepDetail();
  return (job: Job): string => {
    const step = job.steps.find((s) => ["running", "awaiting", "failed"].includes(s.status));
    const name = step && tr(...STEP_NAMES[step.key]);
    switch (job.status) {
      case "queued":
        return tr("Menunggu giliran", "Waiting its turn");
      case "running":
        return `${name ?? tr("Menyiapkan", "Preparing")}${step?.detail ? ` · ${detail(step)}` : ""}`;
      case "awaiting":
        return tr("Menunggu persetujuan Anda", "Waiting for your approval");
      case "blocked":
        return tr("Teks sudah dibaca. Tahap berikutnya memerlukan kunci AI", "The text has been read. The next stage needs an AI key");
      case "failed":
        return job.error ?? tr("Terhenti karena galat", "Stopped by an error");
      case "cancelled":
        return tr("Dihentikan", "Stopped");
      case "done":
        return tr("Selesai", "Finished");
    }
  };
}

/** The server reports bare numbers; here they get their names. */
const UNITS: Partial<Record<JobStep["key"], [string, string][]>> = {
  extract: [["halaman", "pages"], ["gambar", "pictures"], ["tabel", "tables"]],
  ocr: [["halaman", "pages"]],
  structure: [["judul bagian", "headings"]],
  index: [["potongan teks", "passages"]],
  figures: [["gambar", "pictures"]],
  graph: [["konsep", "concepts"], ["hubungan", "relations"]],
};
export function useStepDetail() {
  const tr = useT();
  return (step: JobStep): string | undefined => {
    const units = UNITS[step.key];
    const parts = step.detail?.split(" · ");
    if (!units || !parts?.every((p) => /^\d+(\/\d+)?$/.test(p))) return step.detail;
    return parts.map((p, i) => (units[i] ? `${p} ${tr(...units[i])}` : p)).join(" · ");
  };
}

/** One line for the command center. */
export function JobRow({ job }: { job: Job }) {
  const text = useJobText();
  const active = job.status === "running" || job.status === "queued";
  return (
    <Link href={job.kind === "generate" && job.artifactId ? `/studio/${job.artifactId}` : `/intelligence?job=${job.id}`} className="block rounded-xl px-2.5 py-2.5 transition-colors hover:bg-hover">
      <span className="flex items-baseline justify-between gap-3">
        <span className="truncate font-[540]">{job.title}</span>
        {active && <span className="num shrink-0 text-[0.8438rem] text-soft">{Math.round(jobProgress(job) * 100)}%</span>}
      </span>
      <span className={cx("mt-0.5 line-clamp-2 text-[0.875rem]", job.status === "failed" ? "text-alert" : job.status === "awaiting" || job.status === "blocked" ? "text-gold" : "text-soft")}>{text(job)}</span>
      {active && <Progress className="mt-2" value={jobProgress(job)} label={job.title} />}
    </Link>
  );
}

export function JobCard({ job, focused }: { job: Job; focused?: boolean }) {
  const tr = useT();
  const format = useFormat();
  const text = useJobText();
  const detail = useStepDetail();
  const aiReady = useJarvis((s) => s.aiReady);
  const active = job.status === "running" || job.status === "queued";
  const [open, setOpen] = useState(focused || active || job.status === "awaiting");
  const over = ["done", "failed", "cancelled"].includes(job.status);
  return (
    <article id={job.id} className={cx("glass scroll-mt-6", focused && "shadow-[inset_0_0_0_1.5px_var(--gold-fill)]")} aria-label={job.title}>
      <div className="flex items-start gap-3 px-5 pt-4 pb-3">
        <div className="min-w-0 flex-1">
          <h3 className="title truncate">{job.title}</h3>
          <p role="status" className={cx("mt-0.5 text-[0.9rem]", job.status === "failed" ? "text-alert" : job.status === "awaiting" ? "text-gold" : "text-soft")}>
            {text(job)}
            {over && ` · ${format.ago(job.updatedAt)}`}
          </p>
        </div>
        <div className="-mr-2 flex shrink-0">
          {(job.status === "failed" || job.status === "cancelled") && <IconButton size={40} icon={RotateCcw} label={tr("Lanjutkan dari tahap ini", "Continue from this stage")} onClick={() => void sendCommand(job.id, { action: "resume" })} />}
          {!over && <IconButton size={40} icon={X} label={tr("Hentikan proses", "Stop the process")} onClick={() => void sendCommand(job.id, { action: "cancel" })} />}
          {over && (
            <IconButton
              size={40}
              icon={Trash2}
              label={tr("Hapus dari daftar (hasil tetap ada)", "Remove from the list (results stay)")}
              onClick={() =>
                void api(`jobs/${job.id}`, { method: "DELETE" })
                  .then(() => mutate("jobs"))
                  .catch(showError)
              }
            />
          )}
        </div>
      </div>
      {active && <Progress className="mx-5 mb-3" value={jobProgress(job)} label={job.title} />}
      {job.status === "awaiting" && <Approval job={job} />}
      {job.status === "blocked" && (
        <div className="px-5 pb-3">
          {aiReady ? (
            <Button size="sm" variant="gold" icon={Play} onClick={() => void sendCommand(job.id, { action: "resume" })}>
              {tr("Lanjutkan", "Continue")}
            </Button>
          ) : (
            <LinkButton size="sm" variant="gold" href="/settings#ai">
              {tr("Hubungkan AI gratis", "Connect free AI")}
            </LinkButton>
          )}
        </div>
      )}
      <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)} className="border-t border-line">
        <summary className="flex min-h-11 items-center px-5 text-[0.875rem] text-soft select-none hover:text-ink">
          {tr(`${job.steps.filter((s) => s.status === "done").length} dari ${job.steps.filter((s) => s.status !== "skipped").length} tahap selesai`, `${job.steps.filter((s) => s.status === "done").length} of ${job.steps.filter((s) => s.status !== "skipped").length} stages finished`)}
        </summary>
        <ol className="px-5 pb-4">
          {job.steps.map((step) => {
            const Icon = ICON[step.status];
            return (
              <li key={step.key} className={cx("flex min-h-9 items-center gap-3 text-[0.9rem]", (step.status === "pending" || step.status === "skipped") && "text-faint")}>
                <Icon className={cx("size-4 shrink-0", step.status === "running" && "animate-spin text-gold", step.status === "done" && "text-ok", step.status === "failed" && "text-alert", step.status === "awaiting" && "text-gold")} strokeWidth={1.8} aria-hidden />
                <span className="min-w-0 flex-1">
                  {tr(...STEP_NAMES[step.key])}
                  {(step.error || step.detail || step.status === "skipped") && <span className={cx("block text-[0.8438rem]", step.error ? "text-alert" : "text-faint")}>{step.error ?? detail(step) ?? tr("Dilewati", "Skipped")}</span>}
                </span>
                {step.status === "running" && step.progress !== undefined && step.progress > 0 && <span className="num text-soft">{Math.round(step.progress * 100)}%</span>}
                {step.status === "done" && step.artifactId && (
                  <Link href={`/studio/${step.artifactId}`} className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-gold hover:bg-gold-wash">
                    {tr("Buka", "Open")}
                    <ArrowRight className="size-3.5" aria-hidden />
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
        {job.documentId && (
          <div className="px-5 pb-4">
            <LinkButton size="sm" href={`/documents/${job.documentId}`}>
              {tr("Buka dokumen", "Open the document")}
            </LinkButton>
          </div>
        )}
      </details>
    </article>
  );
}

/** Semi-automatic mode: the owner sees what was found and decides what happens next. */
function Approval({ job }: { job: Job }) {
  const tr = useT();
  const format = useFormat();
  const { data: doc } = useSWR<DocumentFull>(job.documentId ? `documents/${job.documentId}` : null);
  const waiting = job.steps.find((s) => s.status === "awaiting");
  const generating = waiting && waiting.key !== "figures" && waiting.key !== "analyze";
  const choices = job.steps.filter((s) => s.status === "pending" || s.status === "awaiting").map((s) => s.key as PipelineStep).filter((key) => key !== "figures" && key !== "analyze");
  const [steps, setSteps] = useState<PipelineStep[]>(["comprehensive", "narrative"]);
  const [language, setLanguage] = useState<OutputLanguage>(job.config.language);
  const [cards, setCards] = useState(job.config.cardCount);
  const [questions, setQuestions] = useState(job.config.quizCount);
  const [busy, setBusy] = useState(false);
  const act = async (json: object) => {
    setBusy(true);
    await sendCommand(job.id, json);
    setBusy(false);
  };
  const figures = doc?.figures.filter((f) => !f.hidden).length ?? 0;
  const facts = doc && [format.pages(doc.pageUnit, doc.pageCount), tr(`${doc.sections.length} judul bagian`, `${doc.sections.length} headings`), tr(`${figures} gambar`, `${figures} pictures`), tr(`${doc.tables.length} tabel`, `${doc.tables.length} tables`)].join(" · ");
  if (!generating) {
    return (
      <div className="mx-5 mb-4 rounded-2xl bg-gold-wash p-4">
        <p className="font-[540]">{tr("Dokumen sudah dibaca. Lanjutkan dengan memahami isinya?", "The document has been read. Continue by understanding its content?")}</p>
        <p className="mt-1 text-soft">{facts}</p>
        {doc && doc.sections.length > 0 && (
          <ul className="mt-2 max-h-40 overflow-y-auto text-[0.9rem] text-soft">
            {doc.sections.filter((s) => s.level <= 2).slice(0, 30).map((s) => (
              <li key={s.id} className={cx("flex justify-between gap-3 py-0.5", s.level > 1 && "pl-4")}>
                <span className="truncate">{s.title}</span>
                <span className="num shrink-0 text-faint">{s.pageStart}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" variant="strong" busy={busy} onClick={() => void act({ action: "approve" })}>
            {tr("Setujui, analisis dokumen", "Approve, analyse the document")}
          </Button>
          <Button size="sm" variant="quiet" disabled={busy} onClick={() => void act({ action: "skip" })}>
            {tr("Lewati analisis", "Skip the analysis")}
          </Button>
        </div>
      </div>
    );
  }
  return (
    <div className="mx-5 mb-4 rounded-2xl bg-gold-wash p-4">
      <p className="font-[540]">{tr("Tinjau pemahaman JARVIS, lalu pilih materi yang dibuat", "Review what JARVIS understood, then choose what to create")}</p>
      {doc?.understanding && (
        <div className="mt-2 max-h-56 overflow-y-auto text-[0.9375rem] text-soft">
          <p className="font-serif leading-relaxed">{doc.understanding.synopsis}</p>
          <p className="mt-2">
            {tr("Konsep kunci: ", "Key concepts: ")}
            {doc.understanding.keyConcepts.map((c) => c.name).join(", ")}
          </p>
        </div>
      )}
      <div className="mt-3 -ml-2.5 grid sm:grid-cols-2">
        {choices.map((key) => (
          <CheckRow key={key} title={tr(...STEP_NAMES[key])} checked={steps.includes(key)} onChange={(on) => setSteps((s) => (on ? [...s, key] : s.filter((x) => x !== key)))} />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap items-end gap-3">
        <Select aria-label={tr("Bahasa materi", "Material language")} className="w-52" value={language} onChange={(e) => setLanguage(e.target.value as OutputLanguage)}>
          <option value="id">Bahasa Indonesia</option>
          <option value="en">English</option>
          <option value="document">{tr("Sama dengan dokumen", "Same as the document")}</option>
        </Select>
        {steps.includes("flashcards") && <CountInput label={tr("kartu", "cards")} value={cards} onChange={setCards} />}
        {steps.includes("quiz") && <CountInput label={tr("soal", "questions")} value={questions} onChange={setQuestions} />}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button size="sm" variant="strong" busy={busy} disabled={!steps.length} onClick={() => void act({ action: "approve", steps, language, cardCount: Math.max(5, cards), quizCount: Math.max(5, questions) })}>
          {tr("Setujui dan buat", "Approve and create")}
        </Button>
        <Button size="sm" variant="quiet" disabled={busy} onClick={() => void act({ action: "skip" })}>
          {tr("Selesai tanpa materi", "Finish without materials")}
        </Button>
      </div>
    </div>
  );
}

export function CountInput({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <label className="flex items-center gap-2">
      <input className="input num w-20" type="number" min={5} max={100} value={value} onChange={(e) => onChange(Math.min(100, Number(e.target.value) || 5))} />
      {label}
    </label>
  );
}
