import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, t } from "@/server/db/client";
import { body, route } from "@/server/http";
import { newId } from "@/server/ids";

export const GET = route(async () => {
  const db = await getDb();
  return db
    .select({ note: t.notes, document: t.documents.title, artifact: t.artifacts.title })
    .from(t.notes)
    .leftJoin(t.documents, eq(t.documents.id, t.notes.documentId))
    .leftJoin(t.artifacts, eq(t.artifacts.id, t.notes.artifactId))
    .orderBy(desc(t.notes.updatedAt))
    .limit(500);
});

const Input = z
  .object({
  documentId: z.string().nullable().default(null),
  artifactId: z.string().nullable().default(null),
  sectionId: z.string().nullable().default(null),
  page: z.int().min(1).nullable().default(null),
  quote: z.string().max(4000).default(""),
  content: z.string().trim().max(20_000),
  })
  .refine((note) => note.content || note.quote, { path: ["content"], message: "Catatan masih kosong." });

export const POST = route(async ({ req }) => {
  const input = await body(req, Input);
  const db = await getDb();
  const [row] = await db.insert(t.notes).values({ id: newId("not"), ...input }).returning();
  return row;
});
