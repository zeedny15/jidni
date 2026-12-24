import { eq, sql } from "drizzle-orm";
import { getDb, t } from "../db/client";
import { embed } from "./embeddings";

const store = globalThis as { __jarvisBackfill?: Promise<number> };

/** What a passage is known by: its text under its heading. */
export const passageText = (p: { heading: string; content: string }) => (p.heading ? `${p.heading}\n${p.content}` : p.content);

/**
 * Documents read while the local model was out of reach have no vectors yet.
 * Once it answers, they get theirs in the background, one run at a time.
 */
export function fillMissingVectors(model: string): Promise<number> {
  store.__jarvisBackfill ??= fill(model)
    .catch((error: Error) => {
      console.warn("[jarvis] could not complete the search index:", error.message);
      return 0;
    })
    .finally(() => {
      store.__jarvisBackfill = undefined;
    });
  return store.__jarvisBackfill;
}

async function fill(model: string): Promise<number> {
  const db = await getDb();
  let filled = 0;
  for (;;) {
    const rows = await db
      .select({ id: t.chunks.id, heading: t.chunks.heading, content: t.chunks.content })
      .from(t.chunks)
      .where(sql`${t.chunks.embeddingModel} is distinct from ${model}`)
      .limit(24);
    if (!rows.length) return filled;
    const embedded = await embed(rows.map(passageText), "document");
    // The service was changed or lost in the meantime: leave the rest for another time.
    if (embedded?.model !== model) return filled;
    for (const [i, row] of rows.entries()) {
      await db.update(t.chunks).set({ embedding: embedded.vectors[i]!, embeddingModel: model }).where(eq(t.chunks.id, row.id));
    }
    filled += rows.length;
  }
}
