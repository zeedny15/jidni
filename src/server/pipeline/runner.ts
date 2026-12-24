import { and, desc, eq, inArray } from "drizzle-orm";
import {
  OPTIONAL_STEPS,
  PIPELINE_STEPS,
  type ArtifactKind,
  type ArtifactMode,
  type JobConfig,
  type JobStatus,
  type JobStep,
  type OutputLanguage,
  type PipelineStep,
} from "@/lib/types";
import { describeFigures, understandDocument } from "../ai/analyze";
import { createArtifact, generateArtifact, interruptedArtifacts, resolveLanguage, updateArtifact } from "../ai/generate";
import { buildGraph } from "../ai/graph";
import { getDb, t } from "../db/client";
import { buildStructure, extractDocument, getDocument, indexDocument, readScannedPages } from "../documents/ingest";
import { AppError, errorText, notFound } from "../errors";
import { newId } from "../ids";
import { getSecret, getSetting } from "../settings";

export type JobRow = typeof t.jobs.$inferSelect;

/**
 * Runs document work in the background of the server process. Every step is
 * saved before and after it runs, so a restart continues where it stopped.
 */
interface Runner {
  running: Map<string, AbortController>;
  queue: string[];
  booted?: Promise<void>;
}
const store = globalThis as { __jarvisRunner?: Runner };
const runner: Runner = (store.__jarvisRunner ??= { running: new Map(), queue: [] });
const PARALLEL_JOBS = 2;

const AI_STEPS = new Set<string>([...OPTIONAL_STEPS, "generate"]);

const STEP_ARTIFACT: Partial<Record<PipelineStep, { kind: ArtifactKind; mode?: ArtifactMode }>> = {
  comprehensive: { kind: "summary", mode: "comprehensive" },
  narrative: { kind: "summary", mode: "narrative" },
  mindmap: { kind: "mindmap" },
  flashcards: { kind: "flashcards" },
  quiz: { kind: "quiz" },
};

/* ---------- creating jobs ---------- */

export async function startPipeline(documentId: string, overrides: Partial<JobConfig> & { steps?: PipelineStep[]; reindex?: boolean } = {}): Promise<JobRow> {
  const db = await getDb();
  const document = await getDocument(documentId);
  const workflow = await getSetting("workflow");
  const wanted = new Set<PipelineStep>(overrides.steps ?? workflow.steps);
  const mode = overrides.mode ?? workflow.mode;
  const steps: JobStep[] = PIPELINE_STEPS.filter((key) => !OPTIONAL_STEPS.includes(key) || wanted.has(key) || mode === "semi").map((key) => ({
    key,
    // What was already read is never read again: study materials point at its figures.
    status: document.status === "ready" && !OPTIONAL_STEPS.includes(key) && !(overrides.reindex && key === "index") ? "done" : "pending",
  }));
  const config: JobConfig = {
    mode,
    language: overrides.language ?? workflow.language,
    cardCount: overrides.cardCount ?? workflow.cardCount,
    quizCount: overrides.quizCount ?? workflow.quizCount,
    approved: [],
  };
  const [job] = await db
    .insert(t.jobs)
    .values({ id: newId("job"), kind: "pipeline", documentId, title: document.title, steps, config })
    .returning();
  enqueue(job!.id);
  return job!;
}

export async function startGeneration(input: {
  documentId: string;
  kind: ArtifactKind;
  mode?: ArtifactMode;
  language?: OutputLanguage;
  count?: number;
  focus?: string;
}): Promise<{ job: JobRow; artifactId: string }> {
  const db = await getDb();
  const document = await getDocument(input.documentId);
  if (document.status !== "ready") {
    throw new AppError(409, "not_ready", "Dokumen ini masih diproses. Tunggu sampai selesai dibaca.", "This document is still being processed. Wait until it has been read.");
  }
  const workflow = await getSetting("workflow");
  const language = input.language ?? workflow.language;
  const artifact = await createArtifact({ documentId: input.documentId, kind: input.kind, mode: input.mode, language });
  const [job] = await db
    .insert(t.jobs)
    .values({
      id: newId("job"),
      kind: "generate",
      documentId: input.documentId,
      artifactId: artifact.id,
      title: artifact.title,
      steps: [{ key: "generate", status: "pending", artifactId: artifact.id }],
      config: {
        mode: "auto",
        language,
        cardCount: (input.kind === "flashcards" && input.count) || workflow.cardCount,
        quizCount: (input.kind === "quiz" && input.count) || workflow.quizCount,
        focus: input.focus,
        approved: [],
      },
    })
    .returning();
  enqueue(job!.id);
  return { job: job!, artifactId: artifact.id };
}

/* ---------- running ---------- */

export function enqueue(jobId: string) {
  if (runner.running.has(jobId) || runner.queue.includes(jobId)) return;
  runner.queue.push(jobId);
  drain();
}

function drain() {
  while (runner.running.size < PARALLEL_JOBS && runner.queue.length) {
    const id = runner.queue.shift()!;
    const abort = new AbortController();
    runner.running.set(id, abort);
    void run(id, abort.signal)
      .catch((error) => console.error("[jarvis] job", id, error))
      .finally(() => {
        runner.running.delete(id);
        drain();
      });
  }
}

export async function getJob(id: string): Promise<JobRow> {
  const db = await getDb();
  const [job] = await db.select().from(t.jobs).where(eq(t.jobs.id, id));
  if (!job) throw notFound();
  return job;
}

async function save(id: string, values: Partial<JobRow>): Promise<void> {
  const db = await getDb();
  await db
    .update(t.jobs)
    .set({ ...values, updatedAt: new Date() })
    .where(eq(t.jobs.id, id));
}

const finished = (s: JobStep) => s.status === "done" || s.status === "skipped";

/** In semi-automatic mode: which approval, if any, must come before this step. */
function gateBefore(step: JobStep, config: JobConfig): "analyze" | "generate" | null {
  if (config.mode !== "semi" || !AI_STEPS.has(step.key) || step.key === "generate") return null;
  const gate = step.key === "figures" || step.key === "analyze" ? "analyze" : "generate";
  return config.approved.includes(gate) ? null : gate;
}

async function run(id: string, signal: AbortSignal): Promise<void> {
  let job = await getJob(id);
  if (job.status !== "queued") return;
  const steps = job.steps.map((s) => (s.status === "running" || s.status === "awaiting" || s.status === "failed" ? { ...s, status: "pending" as const, error: undefined } : s));
  await save(id, { status: "running", steps, error: null });

  for (const step of steps) {
    if (finished(step)) continue;
    job = await getJob(id);
    if (gateBefore(step, job.config)) {
      step.status = "awaiting";
      return save(id, { status: "awaiting", steps });
    }
    if (AI_STEPS.has(step.key) && !(await getSecret("anthropic"))) return save(id, { status: "blocked", steps });

    Object.assign(step, { status: "running", progress: 0, startedAt: new Date().toISOString() });
    await save(id, { steps });
    let savedAt = 0;
    const progress = async (fraction: number, detail?: string) => {
      signal.throwIfAborted();
      step.progress = Math.min(1, fraction);
      if (detail !== undefined) step.detail = detail;
      if (Date.now() - savedAt < 400 && fraction < 1) return;
      savedAt = Date.now();
      await save(id, { steps });
    };
    try {
      const detail = await execute(step, job, progress, signal);
      Object.assign(step, { status: detail === null ? "skipped" : "done", progress: 1, finishedAt: new Date().toISOString() });
      if (typeof detail === "string") step.detail = detail;
      else delete step.detail;
      await save(id, { steps });
    } catch (error) {
      if (signal.aborted) {
        step.status = "pending";
        if (step.artifactId) await updateArtifact(step.artifactId, { status: "failed", error: null });
        return save(id, { status: "cancelled", steps });
      }
      if (!(error instanceof AppError)) console.error(`[jarvis] ${step.key} failed for job ${id}`, error);
      const db = await getDb();
      const message = errorText(error, "id");
      Object.assign(step, { status: "failed", error: message });
      if (step.artifactId) await updateArtifact(step.artifactId, { status: "failed", error: message });
      if (!AI_STEPS.has(step.key) && job.documentId) {
        await db.update(t.documents).set({ status: "failed", error: message }).where(eq(t.documents.id, job.documentId));
      }
      return save(id, { status: "failed", steps, error: message });
    }
  }
  await save(id, { status: "done", steps });
}

/** Returns a short detail for the activity list, or null when there was nothing to do. */
async function execute(step: JobStep, job: JobRow, progress: (f: number, d?: string) => Promise<void>, signal: AbortSignal): Promise<string | null | void> {
  const documentId = job.documentId!;
  switch (step.key) {
    case "extract":
      return extractDocument(documentId, progress);
    case "ocr":
      return readScannedPages(documentId, progress);
    case "structure":
      return buildStructure(documentId);
    case "index":
      return indexDocument(documentId, progress);
  }
  const language = resolveLanguage(job.config.language, (await getDocument(documentId)).language);
  if (step.key === "figures") return describeFigures(documentId, language, progress, signal);
  if (step.key === "analyze") return void (await understandDocument(documentId, language, progress, signal));
  if (step.key === "graph") return buildGraph(documentId, language, signal);

  if (!step.artifactId) {
    const spec = STEP_ARTIFACT[step.key as PipelineStep]!;
    step.artifactId = (await createArtifact({ documentId, ...spec, language: job.config.language })).id;
    await progress(0);
  }
  await updateArtifact(step.artifactId, { status: "generating", error: null });
  const db = await getDb();
  const [artifact] = await db.select().from(t.artifacts).where(eq(t.artifacts.id, step.artifactId));
  if (!artifact) return null;
  await generateArtifact(step.artifactId, {
    progress,
    signal,
    focus: job.config.focus,
    count: artifact.kind === "quiz" ? job.config.quizCount : job.config.cardCount,
  });
}

/* ---------- control ---------- */

export type JobCommand =
  | { action: "approve"; steps?: PipelineStep[]; language?: OutputLanguage; cardCount?: number; quizCount?: number }
  | { action: "skip" }
  | { action: "cancel" }
  | { action: "resume" };

export async function control(id: string, command: JobCommand): Promise<JobRow> {
  const job = await getJob(id);
  if (command.action === "cancel") {
    const active = runner.running.get(id);
    if (active) active.abort();
    else if (job.status !== "done") {
      runner.queue = runner.queue.filter((q) => q !== id);
      await save(id, { status: "cancelled" });
    }
    return getJob(id);
  }
  if (command.action === "resume") {
    if (!["failed", "blocked", "cancelled"].includes(job.status)) return job;
    if (job.documentId) {
      const db = await getDb();
      await db.update(t.documents).set({ status: "processing", error: null }).where(and(eq(t.documents.id, job.documentId), eq(t.documents.status, "failed")));
    }
    await save(id, { status: "queued", error: null });
    enqueue(id);
    return getJob(id);
  }

  const waiting = job.steps.find((s) => s.status === "awaiting");
  if (job.status !== "awaiting" || !waiting) return job;
  const gate = gateBefore(waiting, job.config)!;
  const group = (key: string) => (gate === "analyze" ? key === "figures" || key === "analyze" : AI_STEPS.has(key) && key !== "figures" && key !== "analyze");
  const chosen = command.action === "skip" ? [] : command.steps;
  const steps = job.steps.map((s) => {
    if (finished(s) || !group(s.key)) return s;
    return { ...s, status: chosen && !chosen.includes(s.key as PipelineStep) ? ("skipped" as const) : ("pending" as const) };
  });
  const config: JobConfig = {
    ...job.config,
    approved: [...job.config.approved, gate],
    ...(command.action === "approve"
      ? {
          language: command.language ?? job.config.language,
          cardCount: command.cardCount ?? job.config.cardCount,
          quizCount: command.quizCount ?? job.config.quizCount,
        }
      : {}),
  };
  await save(id, { status: "queued", steps, config });
  enqueue(id);
  return getJob(id);
}

/** Called when a Claude key is saved: everything that waited for it continues. */
export async function resumeBlocked(): Promise<number> {
  const db = await getDb();
  const blocked = await db.select({ id: t.jobs.id }).from(t.jobs).where(eq(t.jobs.status, "blocked"));
  for (const { id } of blocked) await control(id, { action: "resume" });
  return blocked.length;
}

/** After a restart, work that was cut off goes back in the queue. */
export function bootRunner(): Promise<void> {
  runner.booted ??= (async () => {
    const db = await getDb();
    const cut = await db.select({ id: t.jobs.id }).from(t.jobs).where(inArray(t.jobs.status, ["running", "queued"] satisfies JobStatus[]));
    await interruptedArtifacts();
    for (const { id } of cut) {
      if (runner.running.has(id)) continue;
      await save(id, { status: "queued" });
      enqueue(id);
    }
  })();
  return runner.booted;
}

export async function listJobs(limit = 30): Promise<JobRow[]> {
  const db = await getDb();
  return db.select().from(t.jobs).orderBy(desc(t.jobs.updatedAt)).limit(limit);
}

/** Used before a document is deleted. */
export async function stopJobsOf(documentId: string): Promise<void> {
  const db = await getDb();
  const rows = await db.select({ id: t.jobs.id }).from(t.jobs).where(eq(t.jobs.documentId, documentId));
  for (const { id } of rows) {
    runner.running.get(id)?.abort();
    runner.queue = runner.queue.filter((q) => q !== id);
  }
}
