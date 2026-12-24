import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, t } from "@/server/db/client";
import { notFound } from "@/server/errors";
import { body, route } from "@/server/http";

export const PATCH = route<{ id: string }>(async ({ req, params }) => {
  const values = await body(req, z.object({ front: z.string().trim().min(1).max(2000), back: z.string().trim().min(1).max(4000) }));
  const db = await getDb();
  const [row] = await db.update(t.cards).set(values).where(eq(t.cards.id, params.id)).returning();
  if (!row) throw notFound();
  return row;
});

export const DELETE = route<{ id: string }>(async ({ params }) => {
  const db = await getDb();
  await db.delete(t.cards).where(eq(t.cards.id, params.id));
});
