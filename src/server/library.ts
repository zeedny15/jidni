import { and, asc, count, desc, eq, ilike, inArray, lte, or, sql } from "drizzle-orm";
import { figureIdsIn } from "@/lib/content";
import type { ArtifactKind, MindNode } from "@/lib/types";
import { getArtifact, getSections, saveVersion, updateArtifact } from "./ai/generate";
import { removeFromGraph } from "./ai/graph";
import { getDb, t } from "./db/client";
import { getDocument } from "./documents/ingest";
import { badRequest, notFound } from "./errors";
import { newId } from "./ids";
import { searchPassages } from "./knowledge/search";
import { startPipeline, stopJobsOf } from "./pipeline/runner";
import { storage } from "./storage";
import { newCardState, previewDue, review, type GradeNumber } from "./study";

/* ---------- documents ---------- */

const documentFields = {
  id: t.documents.id,
  projectId: t.documents.projectId,
  title: t.documents.title,
  fileName: t.documents.fileName,
  format: t.documents.format,
  size: t.documents.size,
  status: t.documents.status,
  error: t.documents.error,
  pageCount: t.documents.pageCount,
  pageUnit: t.documents.pageUnit,
  language: t.documents.language,
  coverKey: t.documents.coverKey,
  lastPage: t.documents.lastPage,
  lastOpenedAt: t.documents.lastOpenedAt,
  createdAt: t.documents.createdAt,
  subject: sql<string | null>`${t.documents.understanding}->>'subject'`,
};

export async function listDocuments(filter: { projectId?: string; limit?: number; recent?: boolean } = {}) {
  const db = await getDb();
  return db
    .select(documentFields)
    .from(t.documents)
    .where(filter.projectId ? eq(t.documents.projectId, filter.projectId) : undefined)
    .orderBy(desc(filter.recent ? sql`coalesce(${t.documents.lastOpenedAt}, ${t.documents.createdAt})` : t.documents.createdAt))
    .limit(filter.limit ?? 500);
}

export async function readDocument(id: string) {
  const db = await getDb();
  const document = await getDocument(id);
  const [sections, figures, tables, pages, artifacts, notes] = await Promise.all([
    db.select().from(t.docSections).where(eq(t.docSections.documentId, id)).orderBy(asc(t.docSections.position)),
    db.select().from(t.figures).where(eq(t.figures.documentId, id)).orderBy(asc(t.figures.page), asc(t.figures.position)),
    db.select().from(t.docTables).where(eq(t.docTables.documentId, id)).orderBy(asc(t.docTables.page), asc(t.docTables.position)),
    db
      .select({ number: t.pages.number, width: t.pages.width, height: t.pages.height, ocr: t.pages.ocr, ocrConfidence: t.pages.ocrConfidence, characters: sql<number>`length(${t.pages.text})` })
      .from(t.pages)
      .where(eq(t.pages.documentId, id))
      .orderBy(asc(t.pages.number)),
    listArtifacts({ documentId: id }),
    db.select().from(t.notes).where(eq(t.notes.documentId, id)).orderBy(asc(t.notes.page), asc(t.notes.createdAt)),
  ]);
  const { sha256: _sha, ...rest } = document;
  return { ...rest, sections, figures, tables, pages, artifacts, notes };
}

export async function pagesOf(id: string) {
  const db = await getDb();
  await getDocument(id);
  return db
    .select({ number: t.pages.number, text: t.pages.text, headings: t.pages.headings, ocr: t.pages.ocr })
    .from(t.pages)
    .where(eq(t.pages.documentId, id))
    .orderBy(asc(t.pages.number));
}

export async function deleteDocument(id: string) {
  await getDocument(id);
  await stopJobsOf(id);
  await removeFromGraph(id);
  const db = await getDb();
  await db.delete(t.documents).where(eq(t.documents.id, id));
  await storage().removePrefix(`documents/${id}`);
}

/** Rebuilds the search vectors of every document, after the search service changed. */
export async function reindexAll(): Promise<number> {
  const documents = (await listDocuments()).filter((d) => d.status === "ready");
  for (const d of documents) await startPipeline(d.id, { mode: "auto", steps: [], reindex: true });
  return documents.length;
}

/* ---------- study materials ---------- */

export async function listArtifacts(filter: { documentId?: string; projectId?: string; kind?: ArtifactKind; limit?: number } = {}) {
  const db = await getDb();
  const rows = await db
    .select({
      id: t.artifacts.id,
      documentId: t.artifacts.documentId,
      projectId: sql<string | null>`coalesce(${t.artifacts.projectId}, ${t.documents.projectId})`,
      kind: t.artifacts.kind,
      mode: t.artifacts.mode,
      title: t.artifacts.title,
      language: t.artifacts.language,
      status: t.artifacts.status,
      error: t.artifacts.error,
      updatedAt: t.artifacts.updatedAt,
      createdAt: t.artifacts.createdAt,
      documentTitle: t.documents.title,
      questions: sql<number>`coalesce(jsonb_array_length(${t.artifacts.data}->'questions'), 0)::int`,
      nodes: sql<number>`coalesce(jsonb_array_length(${t.artifacts.data}->'nodes'), 0)::int`,
      cards: sql<number>`(select count(*)::int from ${t.cards} where ${t.cards.artifactId} = ${t.artifacts.id})`,
      due: sql<number>`(select count(*)::int from ${t.cards} where ${t.cards.artifactId} = ${t.artifacts.id} and ${t.cards.due} <= now())`,
      sections: sql<number>`(select count(*)::int from ${t.sections} where ${t.sections.artifactId} = ${t.artifacts.id})`,
      lastScore: sql<number | null>`(select (${t.attempts.correct} * 100.0 / nullif(${t.attempts.total}, 0))::int from ${t.attempts} where ${t.attempts.artifactId} = ${t.artifacts.id} order by ${t.attempts.createdAt} desc limit 1)`,
    })
    .from(t.artifacts)
    .leftJoin(t.documents, eq(t.documents.id, t.artifacts.documentId))
    .where(
      and(
        filter.documentId ? eq(t.artifacts.documentId, filter.documentId) : undefined,
        filter.kind ? eq(t.artifacts.kind, filter.kind) : undefined,
        filter.projectId ? or(eq(t.artifacts.projectId, filter.projectId), eq(t.documents.projectId, filter.projectId)) : undefined,
      ),
    )
    .orderBy(desc(t.artifacts.updatedAt))
    .limit(filter.limit ?? 500);
  return rows;
}

export async function readArtifact(id: string) {
  const db = await getDb();
  const artifact = await getArtifact(id);
  const [sections, cards, notes, attempts, [document]] = await Promise.all([
    getSections(id),
    db.select().from(t.cards).where(eq(t.cards.artifactId, id)).orderBy(asc(t.cards.position)),
    db.select().from(t.notes).where(eq(t.notes.artifactId, id)).orderBy(asc(t.notes.createdAt)),
    db.select().from(t.attempts).where(eq(t.attempts.artifactId, id)).orderBy(desc(t.attempts.createdAt)).limit(30),
    artifact.documentId
      ? db
          .select({ id: t.documents.id, title: t.documents.title, pageCount: t.documents.pageCount, pageUnit: t.documents.pageUnit, format: t.documents.format })
          .from(t.documents)
          .where(eq(t.documents.id, artifact.documentId))
      : Promise.resolve([]),
  ]);
  const figures = artifact.documentId
    ? await db.select().from(t.figures).where(eq(t.figures.documentId, artifact.documentId)).orderBy(asc(t.figures.page), asc(t.figures.position))
    : [];
  return { ...artifact, sections, cards, notes, attempts, document: document ?? null, figures };
}

export async function deleteArtifact(id: string) {
  await getArtifact(id);
  const db = await getDb();
  await db.delete(t.artifacts).where(eq(t.artifacts.id, id));
}

export async function addSection(artifactId: string, title: string, content: string, afterId: string | null) {
  const db = await getDb();
  const rows = await getSections(artifactId);
  if (!rows.length) await getArtifact(artifactId);
  const id = newId("sct");
  await db.insert(t.sections).values({ id, artifactId, position: rows.length, title, content, status: "ready", editedByUser: true });
  const order = rows.map((r) => r.id);
  const at = afterId ? order.indexOf(afterId) + 1 : order.length;
  order.splice(at, 0, id);
  await reorderSections(artifactId, order);
  return id;
}

export async function reorderSections(artifactId: string, ids: string[]) {
  const db = await getDb();
  const rows = await getSections(artifactId);
  const known = new Set(rows.map((r) => r.id));
  if (ids.length !== rows.length || new Set(ids).size !== ids.length || ids.some((id) => !known.has(id))) {
    throw badRequest("Urutan bagian tidak cocok dengan isi materi. Muat ulang halaman.", "The section order does not match this material. Reload the page.");
  }
  await db.transaction(async (tx) => {
    for (const [position, id] of ids.entries()) await tx.update(t.sections).set({ position }).where(eq(t.sections.id, id));
  });
  await updateArtifact(artifactId);
}

export async function getSection(id: string) {
  const db = await getDb();
  const [row] = await db.select().from(t.sections).where(eq(t.sections.id, id));
  if (!row) throw notFound();
  return row;
}

export async function editSection(id: string, change: { title?: string; content?: string }) {
  const db = await getDb();
  const section = await getSection(id);
  const [row] = await db
    .update(t.sections)
    .set({ ...change, editedByUser: section.editedByUser || (change.content !== undefined && change.content !== section.content), status: "ready", updatedAt: new Date() })
    .where(eq(t.sections.id, id))
    .returning();
  await updateArtifact(section.artifactId);
  return row!;
}

export async function removeSection(id: string, versionLabel: string) {
  const section = await getSection(id);
  // Deleting goes through a version, so it can be undone.
  await saveVersion(section.artifactId, versionLabel);
  const db = await getDb();
  await db.delete(t.sections).where(eq(t.sections.id, id));
  const rest = await getSections(section.artifactId);
  await reorderSections(section.artifactId, rest.map((r) => r.id));
}

export async function restoreVersion(versionId: string, safetyLabel: string) {
  const db = await getDb();
  const [version] = await db.select().from(t.versions).where(eq(t.versions.id, versionId));
  if (!version) throw notFound();
  await saveVersion(version.artifactId, safetyLabel);
  await db.transaction(async (tx) => {
    await tx.delete(t.sections).where(eq(t.sections.artifactId, version.artifactId));
    if (version.snapshot.length) {
      await tx.insert(t.sections).values(version.snapshot.map((s, position) => ({ ...s, artifactId: version.artifactId, position, status: "ready" as const })));
    }
    await tx.update(t.artifacts).set({ title: version.title, updatedAt: new Date() }).where(eq(t.artifacts.id, version.artifactId));
  });
  return version.artifactId;
}

export async function saveMindmap(artifactId: string, nodes: MindNode[]) {
  const artifact = await getArtifact(artifactId);
  const ids = new Set(nodes.map((n) => n.id));
  const roots = nodes.filter((n) => n.parentId === null);
  if (roots.length !== 1 || ids.size !== nodes.length || nodes.some((n) => n.parentId !== null && !ids.has(n.parentId))) {
    throw badRequest("Susunan peta pikiran tidak utuh.", "The mind map structure is not complete.");
  }
  await updateArtifact(artifactId, { data: { ...artifact.data, nodes } });
}

/* ---------- studying ---------- */

export async function dueCards(artifactId: string | undefined, all: boolean) {
  const db = await getDb();
  const rows = await db
    .select({ card: t.cards, deck: t.artifacts.title, documentId: t.artifacts.documentId, unit: t.documents.pageUnit })
    .from(t.cards)
    .innerJoin(t.artifacts, eq(t.artifacts.id, t.cards.artifactId))
    .leftJoin(t.documents, eq(t.documents.id, t.artifacts.documentId))
    .where(and(artifactId ? eq(t.cards.artifactId, artifactId) : undefined, all ? undefined : lte(t.cards.due, new Date())))
    .orderBy(asc(t.cards.due), asc(t.cards.position))
    .limit(200);
  return rows.map(({ card, deck, documentId, unit }) => ({ ...card, deck, documentId, unit: unit ?? "page", next: previewDue(card.state) }));
}

export async function gradeCard(id: string, grade: GradeNumber) {
  const db = await getDb();
  const [card] = await db.select().from(t.cards).where(eq(t.cards.id, id));
  if (!card) throw notFound();
  const state = review(card.state, grade);
  const [row] = await db.update(t.cards).set({ state, due: new Date(state.due) }).where(eq(t.cards.id, id)).returning();
  await db.insert(t.reviews).values({ id: newId("rev"), cardId: id, rating: grade });
  return { ...row!, next: previewDue(state) };
}

export async function addCard(artifactId: string, front: string, back: string) {
  const db = await getDb();
  await getArtifact(artifactId);
  const [{ n } = { n: 0 }] = await db.select({ n: count() }).from(t.cards).where(eq(t.cards.artifactId, artifactId));
  const [row] = await db.insert(t.cards).values({ id: newId("crd"), artifactId, position: n, front, back, state: newCardState(), due: new Date() }).returning();
  await updateArtifact(artifactId);
  return row!;
}

export async function submitQuiz(artifactId: string, answers: Record<string, number>) {
  const db = await getDb();
  const { data } = await getArtifact(artifactId);
  const questions = data.questions ?? [];
  if (!questions.length) throw badRequest("Kuis ini belum punya soal.", "This quiz has no questions yet.");
  const correct = questions.filter((q) => answers[q.id] === q.answer).length;
  const [row] = await db.insert(t.attempts).values({ id: newId("att"), artifactId, answers, correct, total: questions.length }).returning();
  return row!;
}

/* ---------- search across everything ---------- */

export async function searchEverything(query: string) {
  const db = await getDb();
  const like = `%${query.replace(/[\\%_]/g, "\\$&")}%`;
  const [passages, documents, artifacts, sections, notes, conversations, concepts] = await Promise.all([
    searchPassages(query, { limit: 12 }),
    db.select(documentFields).from(t.documents).where(or(ilike(t.documents.title, like), ilike(t.documents.fileName, like))).limit(8),
    db.select({ id: t.artifacts.id, title: t.artifacts.title, kind: t.artifacts.kind, mode: t.artifacts.mode }).from(t.artifacts).where(ilike(t.artifacts.title, like)).limit(8),
    db
      .select({ id: t.sections.id, artifactId: t.sections.artifactId, title: t.sections.title, artifact: t.artifacts.title, content: t.sections.content })
      .from(t.sections)
      .innerJoin(t.artifacts, eq(t.artifacts.id, t.sections.artifactId))
      .where(or(ilike(t.sections.title, like), ilike(t.sections.content, like)))
      .limit(8),
    db.select().from(t.notes).where(or(ilike(t.notes.content, like), ilike(t.notes.quote, like))).limit(8),
    db
      .selectDistinct({ id: t.conversations.id, title: t.conversations.title, updatedAt: t.conversations.updatedAt })
      .from(t.conversations)
      .leftJoin(t.messages, eq(t.messages.conversationId, t.conversations.id))
      .where(or(ilike(t.conversations.title, like), ilike(t.messages.content, like)))
      .orderBy(desc(t.conversations.updatedAt))
      .limit(8),
    db.select({ id: t.concepts.id, name: t.concepts.name, definition: t.concepts.definition }).from(t.concepts).where(ilike(t.concepts.name, like)).limit(8),
  ]);
  return {
    passages,
    documents,
    artifacts,
    sections: sections.map(({ content, ...s }) => ({ ...s, excerpt: excerpt(content, query) })),
    notes,
    conversations,
    concepts,
  };
}

function excerpt(text: string, query: string): string {
  const clean = text.replace(/\[\[?[^\]]*\]\]?|```[\s\S]*?```|[#*>|]/g, " ").replace(/\s+/g, " ");
  const at = Math.max(0, clean.toLowerCase().indexOf(query.toLowerCase()) - 60);
  return `${at ? "…" : ""}${clean.slice(at, at + 200)}…`;
}

/* ---------- projects ---------- */

export async function listProjects() {
  const db = await getDb();
  const projects = await db.select().from(t.projects).orderBy(asc(t.projects.archived), desc(t.projects.updatedAt));
  const [documents, artifacts, cards] = await Promise.all([
    db.select({ id: t.documents.id, projectId: t.documents.projectId, pageCount: t.documents.pageCount, lastPage: t.documents.lastPage }).from(t.documents),
    listArtifacts(),
    db
      .select({ projectId: t.documents.projectId, total: count(), learned: sql<number>`count(*) filter (where (${t.cards.state}->>'state')::int = 2)::int` })
      .from(t.cards)
      .innerJoin(t.artifacts, eq(t.artifacts.id, t.cards.artifactId))
      .innerJoin(t.documents, eq(t.documents.id, t.artifacts.documentId))
      .groupBy(t.documents.projectId),
  ]);
  return projects.map((p) => {
    const own = documents.filter((d) => d.projectId === p.id);
    const materials = artifacts.filter((a) => a.projectId === p.id);
    const deck = cards.find((c) => c.projectId === p.id);
    const pages = own.reduce((n, d) => n + d.pageCount, 0);
    return {
      ...p,
      documents: own.length,
      artifacts: materials.length,
      pages,
      pagesRead: own.reduce((n, d) => n + (d.lastPage > 1 ? Math.min(d.lastPage, d.pageCount) : 0), 0),
      cards: deck?.total ?? 0,
      cardsLearned: deck?.learned ?? 0,
      cardsDue: materials.reduce((n, a) => n + a.due, 0),
    };
  });
}

/** Pictures used in a set of texts, for showing them next to an answer. */
export async function figuresFor(texts: string[]) {
  const ids = [...new Set(texts.flatMap(figureIdsIn))];
  if (!ids.length) return [];
  const db = await getDb();
  return db.select().from(t.figures).where(inArray(t.figures.id, ids));
}
