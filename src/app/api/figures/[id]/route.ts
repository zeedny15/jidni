import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, t } from "@/server/db/client";
import { notFound } from "@/server/errors";
import { body, route } from "@/server/http";

export const PATCH = route<{ id: string }>(async ({ req, params }) => {
  const values = await body(req, z.object({ hidden: z.boolean().optional(), caption: z.string().max(600).optional() }).refine((v) => Object.keys(v).length > 0));
  const db = await getDb();
  const [row] = await db.update(t.figures).set(values).where(eq(t.figures.id, params.id)).returning();
  if (!row) throw notFound();
  return row;
});
