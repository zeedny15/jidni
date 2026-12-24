import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { saveVersion } from "@/server/ai/generate";
import { getDb, t } from "@/server/db/client";
import { body, route } from "@/server/http";

export const GET = route<{ id: string }>(async ({ params }) => {
  const db = await getDb();
  return db.select().from(t.versions).where(eq(t.versions.artifactId, params.id)).orderBy(desc(t.versions.createdAt)).limit(60);
});

export const POST = route<{ id: string }>(async ({ req, params }) => saveVersion(params.id, (await body(req, z.object({ label: z.string().trim().min(1).max(120) }))).label));
