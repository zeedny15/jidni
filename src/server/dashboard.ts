import { count, desc, eq, gte, sql } from "drizzle-orm";
import { translator } from "@/lib/i18n";
import type { ClientAction, Lang } from "@/lib/types";
import { getOwner } from "./auth";
import { getDb, t } from "./db/client";
import { listArtifacts, listDocuments, listProjects } from "./library";
import { listJobs } from "./pipeline/runner";
import { getSecret } from "./settings";

export interface Suggestion {
  id: string;
  title: string;
  detail: string;
  href?: string;
  action?: ClientAction;
}

const DAYS = 14;
const DAY = 86_400_000;

/** Everything the command center shows, computed from what is really stored. */
export async function dashboard(lang: Lang, tzMinutes: number) {
  const db = await getDb();
  const [owner, documents, artifacts, projects, jobs, conversations, key, [notes], [concepts]] = await Promise.all([
    getOwner(),
    listDocuments({ recent: true }),
    listArtifacts(),
    listProjects(),
    listJobs(12),
    db.select().from(t.conversations).orderBy(desc(t.conversations.updatedAt)).limit(6),
    getSecret("anthropic"),
    db.select({ n: count() }).from(t.notes),
    db.select({ n: count() }).from(t.concepts),
  ]);
  return {
    owner: owner?.name ?? "",
    aiReady: Boolean(key),
    counts: {
      documents: documents.length,
      pages: documents.reduce((n, d) => n + d.pageCount, 0),
      summaries: artifacts.filter((a) => a.kind === "summary").length,
      modules: artifacts.filter((a) => a.kind === "module").length,
      mindmaps: artifacts.filter((a) => a.kind === "mindmap").length,
      flashcards: artifacts.reduce((n, a) => n + a.cards, 0),
      quizzes: artifacts.filter((a) => a.kind === "quiz").length,
      notes: notes?.n ?? 0,
      concepts: concepts?.n ?? 0,
    },
    documents: documents.slice(0, 5),
    artifacts: artifacts.slice(0, 5),
    projects: projects.filter((p) => !p.archived).slice(0, 4),
    conversations,
    jobs: jobs.filter((j) => j.status !== "done" || Date.now() - j.updatedAt.getTime() < DAY).slice(0, 6),
    learning: await learning(tzMinutes, artifacts),
    suggestions: suggestions(lang, Boolean(key), documents, artifacts, jobs),
  };
}

type Documents = Awaited<ReturnType<typeof listDocuments>>;
type Artifacts = Awaited<ReturnType<typeof listArtifacts>>;

/** Days are counted in the owner's own time zone. */
async function learning(tzMinutes: number, artifacts: Artifacts) {
  const db = await getDb();
  const dayOf = (time: number) => Math.floor((time + tzMinutes * 60_000) / DAY);
  const today = dayOf(Date.now());
  const since = new Date(Date.now() - 120 * DAY);
  const [reviews, attempts, [cards]] = await Promise.all([
    db.select({ at: t.reviews.createdAt, rating: t.reviews.rating }).from(t.reviews).where(gte(t.reviews.createdAt, since)),
    db.select({ at: t.attempts.createdAt, correct: t.attempts.correct, total: t.attempts.total }).from(t.attempts).where(gte(t.attempts.createdAt, since)),
    db
      .select({ total: count(), learned: sql<number>`count(*) filter (where (${t.cards.state}->>'state')::int = 2)::int` })
      .from(t.cards)
      .innerJoin(t.artifacts, eq(t.artifacts.id, t.cards.artifactId)),
  ]);
  const perDay = new Map<number, { reviews: number; questions: number }>();
  const bump = (at: Date, key: "reviews" | "questions", n: number) => {
    const day = dayOf(at.getTime());
    const row = perDay.get(day) ?? { reviews: 0, questions: 0 };
    row[key] += n;
    perDay.set(day, row);
  };
  reviews.forEach((r) => bump(r.at, "reviews", 1));
  attempts.forEach((a) => bump(a.at, "questions", a.total));
  let streak = 0;
  for (let day = perDay.has(today) ? today : today - 1; perDay.has(day); day--) streak++;
  const answered = attempts.reduce((n, a) => n + a.total, 0);
  return {
    due: artifacts.reduce((n, a) => n + a.due, 0),
    cards: cards?.total ?? 0,
    learned: cards?.learned ?? 0,
    streak,
    /** Share of reviews remembered, and of quiz questions answered correctly; null before any. */
    recall: reviews.length ? Math.round((reviews.filter((r) => r.rating > 1).length / reviews.length) * 100) : null,
    quizScore: answered ? Math.round((attempts.reduce((n, a) => n + a.correct, 0) / answered) * 100) : null,
    days: Array.from({ length: DAYS }, (_, i) => {
      const day = today - DAYS + 1 + i;
      return { date: new Date(day * DAY).toISOString().slice(0, 10), ...(perDay.get(day) ?? { reviews: 0, questions: 0 }) };
    }),
  };
}

/** Next steps that follow from the state of the library; no guessing, no model call. */
export function suggestions(lang: Lang, aiReady: boolean, documents: Documents, artifacts: Artifacts, jobs: Awaited<ReturnType<typeof listJobs>>): Suggestion[] {
  const tr = translator(lang);
  const out: Suggestion[] = [];
  const waiting = jobs.find((j) => j.status === "awaiting");
  if (waiting) out.push({ id: "approve", title: tr("Tinjau dan setujui tahap berikutnya", "Review and approve the next stage"), detail: waiting.title, href: `/intelligence?job=${waiting.id}` });
  const failed = jobs.find((j) => j.status === "failed");
  if (failed) out.push({ id: "retry", title: tr("Lanjutkan proses yang terhenti", "Continue the process that stopped"), detail: failed.title, href: `/intelligence?job=${failed.id}` });

  const decks = artifacts.filter((a) => a.due > 0).sort((a, b) => b.due - a.due);
  const due = decks.reduce((n, a) => n + a.due, 0);
  if (due) out.push({ id: "due", title: tr(`Ulangi ${due} kartu yang jatuh tempo`, `Review ${due} due cards`), detail: decks[0]!.title, href: "/studio/review" });

  if (!documents.length) {
    out.push({ id: "first", title: tr("Unggah dokumen pertama Anda", "Upload your first document"), detail: tr("PDF, DOCX, PPTX, teks, atau foto catatan", "PDF, DOCX, PPTX, text or a photo of notes"), action: { type: "upload" } });
  }
  if (!aiReady) {
    out.push({ id: "key", title: tr("Hubungkan Claude", "Connect Claude"), detail: tr("Rangkuman, soal, dan percakapan memerlukan kunci API", "Summaries, quizzes and conversations need an API key"), href: "/settings#ai" });
  }

  const reading = documents.find((d) => d.status === "ready" && d.lastPage > 1 && d.lastPage < d.pageCount);
  if (reading) {
    out.push({
      id: "read",
      title: tr(`Lanjutkan membaca dari halaman ${reading.lastPage}`, `Continue reading from page ${reading.lastPage}`),
      detail: reading.title,
      href: `/documents/${reading.id}?page=${reading.lastPage}`,
    });
  }
  const weak = artifacts.find((a) => a.kind === "quiz" && a.lastScore !== null && a.lastScore < 70);
  if (weak) out.push({ id: "weak", title: tr(`Ulangi kuis dengan skor ${weak.lastScore}%`, `Retake the quiz you scored ${weak.lastScore}% on`), detail: weak.title, href: `/studio/${weak.id}` });

  if (aiReady) {
    const has = (documentId: string, test: (a: Artifacts[number]) => boolean) => artifacts.some((a) => a.documentId === documentId && test(a));
    const ready = documents.filter((d) => d.status === "ready");
    const untold = ready.find((d) => !has(d.id, (a) => a.mode === "narrative"));
    if (untold) out.push({ id: "narrative", title: tr("Buat naskah belajar", "Create a learning script"), detail: untold.title, action: { type: "generate_text", mode: "narrative", documentId: untold.id } });
    const untested = ready.find((d) => has(d.id, (a) => a.kind === "summary") && !has(d.id, (a) => a.kind === "quiz"));
    if (untested) out.push({ id: "quiz", title: tr("Uji pemahaman dengan kuis", "Test yourself with a quiz"), detail: untested.title, action: { type: "generate_quiz", documentId: untested.id } });
  }
  return out.slice(0, 4);
}
