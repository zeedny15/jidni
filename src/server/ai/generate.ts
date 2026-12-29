import { and, asc, eq, ne } from "drizzle-orm";
import { cleanSection } from "@/lib/content";
import type { ArtifactKind, ArtifactMode, Lang, MindNode, OutputLanguage, QuizQuestion, SnapshotSection } from "@/lib/types";
import { getDb, t } from "../db/client";
import type { Progress } from "../documents/types";
import { AppError, notFound } from "../errors";
import { newId } from "../ids";
import { getAi, getSetting } from "../settings";
import { newCardState } from "../study";
import { documentBlocks, submit, write } from "./document-calls";
import {
  flashcardsInstruction,
  mindmapInstruction,
  planInstruction,
  quizInstruction,
  rewriteInstruction,
  sectionInstruction,
  type SectionOp,
  type TextMode,
} from "./prompts";
import { loadSource, type Source } from "./source";

export type ArtifactRow = typeof t.artifacts.$inferSelect;
export type SectionRow = typeof t.sections.$inferSelect;

export const textMode = (a: Pick<ArtifactRow, "kind" | "mode">): TextMode => (a.kind === "module" ? "module" : (a.mode ?? "comprehensive"));

const MODE_TITLES: Record<TextMode, [string, string]> = {
  comprehensive: ["Rangkuman lengkap", "Comprehensive summary"],
  narrative: ["Naskah belajar", "Learning script"],
  deep: ["Pemahaman mendalam", "Deep understanding"],
  exam: ["Persiapan ujian", "Exam preparation"],
  condensed: ["Revisi kilat", "Rapid revision"],
  module: ["Modul", "Module"],
};
const KIND_TITLES: Record<"flashcards" | "quiz" | "mindmap", [string, string]> = {
  flashcards: ["Kartu hafalan", "Flashcards"],
  quiz: ["Kuis", "Quiz"],
  mindmap: ["Peta pikiran", "Mind map"],
};

export const resolveLanguage = (wanted: OutputLanguage, source: string | null): Lang =>
  wanted === "document" ? (source === "en" ? "en" : "id") : wanted;

export async function createArtifact(input: {
  documentId: string;
  kind: ArtifactKind;
  mode?: ArtifactMode | null;
  language: OutputLanguage;
}): Promise<ArtifactRow> {
  const db = await getDb();
  const [document] = await db.select().from(t.documents).where(eq(t.documents.id, input.documentId));
  if (!document) throw notFound();
  const language = resolveLanguage(input.language, document.language);
  const names =
    input.kind === "summary" || input.kind === "module" ? MODE_TITLES[textMode({ kind: input.kind, mode: input.mode ?? null })] : KIND_TITLES[input.kind];
  const [row] = await db
    .insert(t.artifacts)
    .values({
      id: newId("art"),
      documentId: document.id,
      projectId: document.projectId,
      kind: input.kind,
      mode: input.kind === "summary" ? (input.mode ?? "comprehensive") : null,
      title: `${names[language === "en" ? 1 : 0]}: ${document.title}`,
      language,
      model: (await getAi())?.model ?? (await getSetting("model")),
    })
    .returning();
  return row!;
}

export async function getArtifact(id: string): Promise<ArtifactRow> {
  const db = await getDb();
  const [row] = await db.select().from(t.artifacts).where(eq(t.artifacts.id, id));
  if (!row) throw notFound();
  return row;
}

export async function getSections(artifactId: string): Promise<SectionRow[]> {
  const db = await getDb();
  return db.select().from(t.sections).where(eq(t.sections.artifactId, artifactId)).orderBy(asc(t.sections.position));
}

const touch = async (artifactId: string, set: Partial<ArtifactRow> = {}) => {
  const db = await getDb();
  await db
    .update(t.artifacts)
    .set({ ...set, updatedAt: new Date() })
    .where(eq(t.artifacts.id, artifactId));
};
export { touch as updateArtifact };

export interface GenerateContext {
  progress: Progress;
  signal: AbortSignal;
  focus?: string;
  count?: number;
}

export async function generateArtifact(artifactId: string, context: GenerateContext): Promise<void> {
  const artifact = await getArtifact(artifactId);
  if (!artifact.documentId) throw notFound();
  const source = await loadSource(artifact.documentId);
  const run = { summary: generateText, module: generateText, flashcards: generateFlashcards, quiz: generateQuiz, mindmap: generateMindmap }[artifact.kind];
  await run(artifact, source, context);
  await touch(artifactId, { status: "ready", error: null });
}

/* ---------- texts ---------- */

async function generateText(artifact: ArtifactRow, source: Source, context: GenerateContext): Promise<void> {
  const db = await getDb();
  const mode = textMode(artifact);
  const language = artifact.language as Lang;
  const allFigures = new Set(source.figures.map((f) => f.id));
  let rows = await getSections(artifact.id);

  if (!rows.length) {
    await context.progress(0.02);
    const plan = await submit("plan", documentBlocks(source), planInstruction(mode, language, context.focus), { task: `plan:${mode}`, signal: context.signal });
    if (!plan.sections.length) throw new AppError(502, "empty_plan", "Rencana materi kosong. Coba lagi.", "The plan came back empty. Try again.");
    const used = new Set<string>();
    rows = await db
      .insert(t.sections)
      .values(
        plan.sections.map((s, position) => {
          const figures = s.figure_ids.filter((id) => allFigures.has(id) && !used.has(id));
          figures.forEach((id) => used.add(id));
          return {
            id: newId("sct"),
            artifactId: artifact.id,
            position,
            title: s.title,
            brief: figures.length ? `${s.brief}\n${figures.map((id) => `[[figure:${id}]]`).join(" ")}` : s.brief,
            pages: [...new Set(s.pages.filter((p) => p >= 1 && p <= source.document.pageCount))].sort((a, b) => a - b),
          };
        }),
      )
      .returning();
    await touch(artifact.id, { title: plan.title || artifact.title });
  }
  await context.progress(0.08);

  const title = (await getArtifact(artifact.id)).title;
  const planned = rows.map((r) => {
    const { brief, figureIds } = splitBrief(r.brief);
    return { title: r.title, brief, pages: r.pages, figureIds };
  });
  // Lectures and one-page notes read as one piece, so each section sees the end of the one before.
  const sequential = mode === "narrative" || mode === "condensed";
  let finished = rows.filter((r) => r.status === "ready").length;

  const writeOne = async (index: number) => {
    const row = rows[index]!;
    if (row.status === "ready") return;
    const set = (values: Partial<SectionRow>) =>
      db
        .update(t.sections)
        .set({ ...values, updatedAt: new Date() })
        .where(eq(t.sections.id, row.id));
    await set({ status: "writing", content: "" });
    let live = "";
    let savedAt = Date.now();
    let pending: Promise<unknown> = Promise.resolve();
    const text = await write(
      documentBlocks(source, row.pages),
      sectionInstruction({
        mode,
        language,
        title,
        sections: planned,
        index,
        previousTail: sequential && index > 0 ? (rows[index - 1]!.content.slice(-900) ?? "") : "",
      }),
      {
        task: `write:${mode}`,
        signal: context.signal,
        onText: (delta) => {
          live += delta;
          if (Date.now() - savedAt < 1200) return;
          savedAt = Date.now();
          pending = set({ content: live }).catch(() => {});
        },
      },
    );
    await pending;
    row.content = cleanSection(text, { title: row.title, figureIds: allFigures, pageCount: source.document.pageCount });
    row.status = "ready";
    await set({ content: row.content, status: "ready" });
    await context.progress(0.08 + (++finished / rows.length) * 0.92, `${finished}/${rows.length}`);
  };

  if (sequential) {
    for (let i = 0; i < rows.length; i++) await writeOne(i);
  } else {
    // The first request stores the document in the prompt cache; the others then read it from there.
    await writeOne(0);
    await inParallel(rows.length - 1, 3, (i) => writeOne(i + 1));
  }
}

/** Figure assignments travel in the brief, so a resumed job still knows them. */
export function splitBrief(stored: string): { brief: string; figureIds: string[] } {
  const figureIds = [...stored.matchAll(/\[\[figure:([\w-]+)\]\]/g)].map((m) => m[1]!);
  return { brief: stored.replace(/\n?(\[\[figure:[\w-]+\]\]\s*)+$/, "").trim(), figureIds };
}

export async function inParallel(count: number, limit: number, work: (index: number) => Promise<void>): Promise<void> {
  let next = 0;
  let failed: unknown;
  await Promise.all(
    Array.from({ length: Math.min(limit, count) }, async () => {
      while (next < count && !failed) {
        const index = next++;
        await work(index).catch((error) => {
          failed ??= error;
        });
      }
    }),
  );
  if (failed) throw failed;
}

/* ---------- flashcards, quizzes, mind maps ---------- */

const validPage = (page: number, source: Source) => (page >= 1 && page <= source.document.pageCount ? page : null);

async function generateFlashcards(artifact: ArtifactRow, source: Source, context: GenerateContext) {
  const db = await getDb();
  const count = context.count ?? 20;
  await context.progress(0.1);
  const result = await submit("flashcards", documentBlocks(source), flashcardsInstruction(artifact.language as Lang, count, context.focus), {
    task: "flashcards",
    signal: context.signal,
  });
  const cards = result.cards.filter((c) => c.front.trim() && c.back.trim());
  if (!cards.length) throw new AppError(502, "empty_result", "Tidak ada kartu yang dihasilkan. Coba lagi.", "No cards came back. Try again.");
  await db.delete(t.cards).where(eq(t.cards.artifactId, artifact.id));
  await db.insert(t.cards).values(
    cards.map((c, position) => ({
      id: newId("crd"),
      artifactId: artifact.id,
      position,
      front: c.front.trim(),
      back: c.back.trim(),
      page: validPage(c.page, source),
      state: newCardState(),
    })),
  );
  if (result.title) await touch(artifact.id, { title: result.title });
}

const QUIZ_BATCH = 20;

async function generateQuiz(artifact: ArtifactRow, source: Source, context: GenerateContext) {
  const count = context.count ?? 10;
  const questions: QuizQuestion[] = [];
  let title = artifact.title;
  while (questions.length < count) {
    const want = Math.min(QUIZ_BATCH, count - questions.length);
    await context.progress(0.05 + (questions.length / count) * 0.9, `${questions.length}/${count}`);
    const result = await submit(
      "quiz",
      documentBlocks(source),
      quizInstruction(
        artifact.language as Lang,
        want,
        questions.map((q) => q.stem.slice(0, 140)),
        context.focus,
      ),
      { task: "quiz", signal: context.signal },
    );
    const fresh = result.questions.filter((q) => q.stem.trim() && q.correct.trim() && q.distractors.length >= 2).slice(0, want);
    if (!fresh.length) break;
    if (!questions.length && result.title) title = result.title;
    questions.push(...fresh.map((q) => toQuestion(q, validPage(q.page, source))));
  }
  if (!questions.length) throw new AppError(502, "empty_result", "Tidak ada soal yang dihasilkan. Coba lagi.", "No questions came back. Try again.");
  await touch(artifact.id, { data: { questions }, title });
}

/** The position of the right answer is drawn here, because a model favours certain letters. */
export function toQuestion(
  q: { type: "case" | "concept"; stem: string; correct: string; distractors: string[]; explanation: string },
  page: number | null,
  random: () => number = Math.random,
): QuizQuestion {
  const options = [...new Set(q.distractors.map((d) => d.trim()).filter((d) => d && d !== q.correct.trim()))].slice(0, 4);
  const answer = Math.floor(random() * (options.length + 1));
  options.splice(answer, 0, q.correct.trim());
  return { id: newId("q", 8), type: q.type, stem: q.stem.trim(), options, answer, explanation: q.explanation.trim(), page };
}

async function generateMindmap(artifact: ArtifactRow, source: Source, context: GenerateContext) {
  await context.progress(0.1);
  const result = await submit("mindmap", documentBlocks(source), mindmapInstruction(artifact.language as Lang), {
    task: "mindmap",
    signal: context.signal,
  });
  const nodes = toTree(result.title, result.nodes, (p) => validPage(p, source));
  if (nodes.length < 2) throw new AppError(502, "empty_result", "Peta pikiran kosong. Coba lagi.", "The mind map came back empty. Try again.");
  await touch(artifact.id, { data: { nodes } });
}

/** Rebuilds a proper tree: unknown parents and loops are attached to the centre. */
export function toTree(
  title: string,
  raw: { id: string; parent: string; label: string; note: string; page: number }[],
  page: (n: number) => number | null = (n) => n || null,
): MindNode[] {
  const byId = new Map(raw.filter((n) => n.id && n.label.trim()).map((n) => [n.id, n]));
  const reachesCentre = (id: string) => {
    const seen = new Set<string>();
    for (let at = byId.get(id); at; at = byId.get(at.parent)) {
      if (seen.has(at.id)) return false;
      seen.add(at.id);
    }
    return true;
  };
  return [
    { id: "root", parentId: null, label: title, note: "", page: null },
    ...[...byId.values()].map((n) => ({
      id: n.id,
      parentId: byId.has(n.parent) && reachesCentre(n.id) ? n.parent : "root",
      label: n.label.trim(),
      note: n.note.trim(),
      page: page(n.page),
    })),
  ];
}

/* ---------- editing with JARVIS ---------- */

export async function saveVersion(artifactId: string, label: string): Promise<void> {
  const db = await getDb();
  const artifact = await getArtifact(artifactId);
  const rows = await getSections(artifactId);
  const snapshot: SnapshotSection[] = rows.map(({ id, title, content, brief, pages, editedByUser }) => ({ id, title, content, brief, pages, editedByUser }));
  await db.insert(t.versions).values({ id: newId("ver"), artifactId, label, title: artifact.title, snapshot });
}

export async function rewriteSection(input: {
  artifactId: string;
  sectionId: string;
  op: SectionOp;
  wish?: string;
  confirm: boolean;
  versionLabel: string;
  signal: AbortSignal;
  onText: (delta: string) => void;
}): Promise<SectionRow> {
  const db = await getDb();
  const artifact = await getArtifact(input.artifactId);
  const [section] = await db
    .select()
    .from(t.sections)
    .where(and(eq(t.sections.id, input.sectionId), eq(t.sections.artifactId, input.artifactId)));
  if (!section) throw notFound();
  if (section.editedByUser && input.op !== "diagram" && !input.confirm) {
    throw new AppError(
      409,
      "edited_by_user",
      "Bagian ini berisi suntingan Anda. Setujui dulu sebelum JARVIS menulis ulang.",
      "This section contains your own edits. Confirm before JARVIS rewrites it.",
    );
  }
  const source = artifact.documentId ? await loadSource(artifact.documentId) : undefined;
  const text = await write(
    source ? documentBlocks(source, section.pages) : [],
    rewriteInstruction({
      op: input.op,
      mode: textMode(artifact),
      language: artifact.language as Lang,
      title: section.title,
      brief: splitBrief(section.brief).brief,
      content: section.content,
      wish: input.wish,
    }),
    { task: `edit:${input.op}`, signal: input.signal, onText: input.onText },
  );
  const cleaned = cleanSection(text, {
    title: section.title,
    figureIds: new Set(source?.figures.map((f) => f.id)),
    pageCount: source?.document.pageCount ?? 0,
  });
  await saveVersion(artifact.id, input.versionLabel);
  const adds = input.op === "diagram";
  // Only replace the text that was sent: an edit saved in the meantime must survive.
  const [updated] = await db
    .update(t.sections)
    .set({
      content: adds ? `${section.content}\n\n${cleaned}`.trim() : cleaned,
      editedByUser: adds ? section.editedByUser : false,
      status: "ready",
      updatedAt: new Date(),
    })
    .where(and(eq(t.sections.id, section.id), eq(t.sections.content, section.content)))
    .returning();
  if (!updated) {
    throw new AppError(
      409,
      "changed_meanwhile",
      "Bagian ini berubah saat JARVIS menulis. Suntingan Anda dipertahankan; jalankan lagi bila perlu.",
      "This section changed while JARVIS was writing. Your edits were kept; run it again if needed.",
    );
  }
  await touch(artifact.id);
  return updated;
}

export async function interruptedArtifacts(): Promise<void> {
  const db = await getDb();
  await db.update(t.sections).set({ status: "pending" }).where(and(eq(t.sections.status, "writing"), ne(t.sections.editedByUser, true)));
}
