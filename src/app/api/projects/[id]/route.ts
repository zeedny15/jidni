import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, t } from "@/server/db/client";
import { notFound } from "@/server/errors";
import { body, route } from "@/server/http";
import { listArtifacts, listDocuments, listProjects } from "@/server/library";

export const GET = route<{ id: string }>(async ({ params }) => {
  const project = (await listProjects()).find((p) => p.id === params.id);
  if (!project) throw notFound();
  const [documents, artifacts] = await Promise.all([listDocuments({ projectId: params.id }), listArtifacts({ projectId: params.id })]);
  return { project, documents, artifacts };
});

export const PATCH = route<{ id: string }>(async ({ req, params }) => {
  const values = await body(
    req,
    z.object({ name: z.string().trim().min(1).max(120), description: z.string().max(2000), goal: z.string().max(500), archived: z.boolean() }).partial(),
  );
  const db = await getDb();
  const [row] = await db
    .update(t.projects)
    .set({ ...values, updatedAt: new Date() })
    .where(eq(t.projects.id, params.id))
    .returning();
  if (!row) throw notFound();
  return row;
});

/** Documents and study materials stay in the library. */
export const DELETE = route<{ id: string }>(async ({ params }) => {
  const db = await getDb();
  await db.delete(t.projects).where(eq(t.projects.id, params.id));
});
