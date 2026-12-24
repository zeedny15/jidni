import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, t } from "@/server/db/client";
import { notFound } from "@/server/errors";
import { body, route } from "@/server/http";

export const PATCH = route<{ id: string }>(async ({ req, params }) => {
  const { content } = await body(req, z.object({ content: z.string().trim().max(20_000) }));
  const db = await getDb();
  const [row] = await db.update(t.notes).set({ content, updatedAt: new Date() }).where(eq(t.notes.id, params.id)).returning();
  if (!row) throw notFound();
  return row;
});

export const DELETE = route<{ id: string }>(async ({ params }) => {
  const db = await getDb();
  await db.delete(t.notes).where(eq(t.notes.id, params.id));
});
