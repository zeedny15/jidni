import { and, eq, inArray, sql, type SQL } from "drizzle-orm";
import type { PageUnit } from "@/lib/types";
import { getDb, t } from "../db/client";
import { fillMissingVectors } from "./backfill";
import { embed } from "./embeddings";
import { ideasIn, type Idea } from "./synonyms";

export interface Passage {
  id: string;
  documentId: string;
  title: string;
  unit: PageUnit;
  page: number;
  heading: string;
  content: string;
  /** How this passage was found: by meaning, by words, or both. */
  match: "meaning" | "words" | "both";
}

/** Smaller values favour the first few places of each ranking. */
const RANK_OFFSET = 20;

const STOP = new Set(
  (
    "yang dan di ke dari untuk dengan pada adalah itu ini apa apakah bagaimana mengapa kenapa jelaskan sebutkan tolong saya aku kamu jarvis atau oleh dalam sebagai akan tidak juga " +
    "mana siapa kapan berapa bisa dapat biasa biasanya sering selalu lebih paling sangat sekali saja lagi masih sudah belum jika kalau bila ketika saat agar supaya karena sehingga maka tetapi tapi namun antara setiap semua ada bukan jadi menjadi terjadi disebut gimana kok sih dong ya nya " +
    "the of and to in is are what how why a an on for with does do explain please me my " +
    "that which who when where this these those it its be been was were has have had can could may not or as at by from than then so if after before always often usually most more very there their they we you i get gets"
  ).split(" "),
);

/** Matches an idea in any form: as typed, by its Indonesian or English stem, or by a word of the same meaning. */
const ideaQuery = ({ word, same }: Idea): SQL => {
  const parts = word ? (["simple", "indonesian", "english"] as const).map((dictionary) => sql`to_tsquery(${dictionary}::regconfig, ${word})`) : [];
  if (same.length) parts.push(sql`to_tsquery('simple', ${same.join(" | ")})`);
  return sql`(${sql.join(parts, sql` || `)})`;
};

/**
 * Word ranking. An idea that few passages mention says more than one found on
 * every page, so “stadium pneumonia” in a book about lungs is decided by those
 * two words and not by “paru”.
 */
async function rankByWords(query: string, scope: SQL | undefined, limit: number): Promise<{ rows: Row[]; known: number }> {
  const ideas = ideasIn(query, STOP).map(ideaQuery);
  if (!ideas.length) return { rows: [], known: 0 };
  const db = await getDb();
  const counted = await db
    .select({ total: sql<number>`count(*)::int`, ...Object.fromEntries(ideas.map((q, i) => [`i${i}`, sql<number>`(count(*) filter (where ${t.chunks.search} @@ ${q}))::int`])) })
    .from(t.chunks)
    .where(scope);
  const counts = counted[0] as Record<string, number>;
  const known = ideas.flatMap((q, i) => (counts[`i${i}`] ? [{ q, weight: Math.log(1 + (counts.total! - counts[`i${i}`]! + 0.5) / (counts[`i${i}`]! + 0.5)) }] : []));
  if (!known.length) return { rows: [], known: 0 };
  // Mentioned at all counts most; more often, or in the heading, adds up to as much again.
  const score = sql.join(
    known.map(({ q, weight }) => sql`(case when ${t.chunks.search} @@ ${q} then ${weight}::float8 * (1 + least(1, 2 * ts_rank(${t.chunks.search}, ${q}, 1))) else 0 end)`),
    sql` + `,
  );
  const rows = await db
    .select(fields)
    .from(t.chunks)
    .innerJoin(t.documents, eq(t.documents.id, t.chunks.documentId))
    .where(and(scope, sql`(${sql.join(known.map(({ q }) => sql`${t.chunks.search} @@ ${q}`), sql` or `)})`))
    .orderBy(sql`${score} desc`, t.chunks.documentId, t.chunks.position)
    .limit(limit);
  return { rows, known: known.length / ideas.length };
}

const fields = {
  id: t.chunks.id,
  documentId: t.chunks.documentId,
  title: t.documents.title,
  unit: t.documents.pageUnit,
  page: t.chunks.page,
  heading: t.chunks.heading,
  content: t.chunks.content,
};

type Row = Omit<Passage, "match">;

/**
 * Merges both rankings by reciprocal rank. The word ranking speaks as loudly as
 * the part of the question it recognised (`known`, 0 to 1): when the library knows
 * one word out of six, that word must not outvote the meaning of the sentence.
 */
export function merge(byWords: Row[], known: number, byMeaning: Row[], limit: number): Passage[] {
  const merged = new Map<string, { passage: Passage; score: number }>();
  const add = (rows: Row[], match: "meaning" | "words", weight: number) =>
    rows.forEach((row, rank) => {
      const score = weight / (RANK_OFFSET + rank);
      const seen = merged.get(row.id);
      if (seen) {
        seen.score += score;
        seen.passage.match = "both";
      } else merged.set(row.id, { passage: { ...row, match }, score });
    });
  add(byWords, "words", known);
  add(byMeaning, "meaning", 1);
  return [...merged.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((m) => m.passage);
}

/** Hybrid retrieval: by the words of the question and by its meaning. */
export async function searchPassages(query: string, options: { documentIds?: string[]; limit?: number } = {}): Promise<Passage[]> {
  const db = await getDb();
  const limit = options.limit ?? 10;
  const scope: SQL | undefined = options.documentIds?.length ? inArray(t.chunks.documentId, options.documentIds) : undefined;
  const { rows: byWords, known } = await rankByWords(query, scope, limit * 3);

  const vector = await embed([query], "query");
  if (vector?.local) void fillMissingVectors(vector.model);
  const byMeaning = vector
    ? await db
        .select(fields)
        .from(t.chunks)
        .innerJoin(t.documents, eq(t.documents.id, t.chunks.documentId))
        .where(and(scope, eq(t.chunks.embeddingModel, vector.model)))
        .orderBy(sql`${t.chunks.embedding} <=> ${`[${vector.vectors[0]!.join(",")}]`}::vector`)
        .limit(limit * 3)
    : [];

  return merge(byWords, known, byMeaning, limit);
}
