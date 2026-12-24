import type { BetaContentBlockParam } from "@anthropic-ai/sdk/resources/beta/messages/messages";
import { and, asc, eq } from "drizzle-orm";
import sharp from "sharp";
import type { DocumentUnderstanding, Lang } from "@/lib/types";
import { getDb, t } from "../db/client";
import { batches, getDocument } from "../documents/ingest";
import type { Progress } from "../documents/types";
import { storage } from "../storage";
import { documentBlocks, submit } from "./document-calls";
import { figuresInstruction, languageRule, understandingInstruction } from "./prompts";
import { fitsWhole, loadSource, splitSource } from "./source";
import type { Submitted } from "./tools";

const FIGURES_PER_CALL = 8;
const MAX_FIGURES = 160;

/** Looks at every original picture, names its kind and describes it, and hides pure decoration. */
export async function describeFigures(documentId: string, language: Lang, progress: Progress, signal: AbortSignal): Promise<string | null> {
  const db = await getDb();
  const document = await getDocument(documentId);
  const waiting = (
    await db
      .select()
      .from(t.figures)
      .where(and(eq(t.figures.documentId, documentId), eq(t.figures.hidden, false)))
      .orderBy(asc(t.figures.page), asc(t.figures.position))
  )
    .filter((f) => !f.description)
    .slice(0, MAX_FIGURES);
  if (!waiting.length) return null;

  let done = 0;
  for (const batch of batches(waiting, FIGURES_PER_CALL)) {
    const context: BetaContentBlockParam[] = [{ type: "text", text: `Figures from “${document.title}”.` }];
    for (const figure of batch) {
      const image = await sharp(await storage().read(figure.storageKey))
        .resize({ width: 1100, height: 1100, fit: "inside", withoutEnlargement: true })
        .flatten({ background: "#fff" })
        .jpeg({ quality: 84 })
        .toBuffer();
      context.push(
        { type: "text", text: `Figure id ${figure.id}, page ${figure.page}. Caption in the document: ${figure.caption || "(none)"}` },
        { type: "image", source: { type: "base64", media_type: "image/jpeg", data: image.toString("base64") } },
      );
    }
    const result = await submit("figures", context, figuresInstruction(language), { task: "figures", signal, maxTokens: 12_000 });
    for (const item of result.figures) {
      const figure = batch.find((f) => f.id === item.id);
      if (!figure) continue;
      await db
        .update(t.figures)
        .set({ kind: item.kind, description: item.description.trim(), hidden: item.kind === "decorative" && !figure.caption })
        .where(eq(t.figures.id, figure.id));
    }
    done += batch.length;
    await progress(done / waiting.length, `${done}/${waiting.length}`);
  }
  return `${waiting.length}`;
}

/** Reads the complete document before anything is written about it. */
export async function understandDocument(documentId: string, language: Lang, progress: Progress, signal: AbortSignal): Promise<DocumentUnderstanding> {
  const db = await getDb();
  const source = await loadSource(documentId);
  await progress(0.05);
  let notes: Submitted<"understanding">;
  if (fitsWhole(source)) {
    notes = await submit("understanding", documentBlocks(source), understandingInstruction(language), { task: "analyze", signal });
  } else {
    // Very long books are read part by part, then the notes are joined into one view of the whole.
    const parts = splitSource(source);
    const partial: Submitted<"understanding">[] = [];
    for (const [i, part] of parts.entries()) {
      partial.push(await submit("understanding", [{ type: "text", text: part }], understandingInstruction(language), { task: "analyze", signal }));
      await progress((i + 1) / (parts.length + 1), `${i + 1}/${parts.length}`);
    }
    const joined = await submit(
      "understanding",
      [{ type: "text", text: `Reading notes on consecutive parts of one document:\n${JSON.stringify(partial)}` }],
      `${languageRule(language)}\n\nThe notes above were taken while reading one long document part by part. Join them into notes on the whole and hand them in with submit_understanding. Keep every outline entry with its page numbers.`,
      { task: "analyze", signal, maxTokens: 64_000 },
    );
    notes = joined.outline.length >= partial.length ? joined : { ...joined, outline: partial.flatMap((p) => p.outline) };
  }

  const last = source.document.pageCount;
  const clamp = (n: number) => Math.min(last, Math.max(1, n));
  const understanding: DocumentUnderstanding = {
    subject: notes.subject,
    synopsis: notes.synopsis,
    outline: notes.outline.map((o) => ({
      title: o.title,
      pageStart: clamp(o.page_start),
      pageEnd: Math.max(clamp(o.page_start), clamp(o.page_end)),
      gist: o.gist,
    })),
    keyConcepts: notes.key_concepts.map((c) => ({ name: c.name, gist: c.gist, page: clamp(c.page) })),
    questions: notes.questions.slice(0, 5),
  };
  await db.update(t.documents).set({ understanding, updatedAt: new Date() }).where(eq(t.documents.id, documentId));
  return understanding;
}
