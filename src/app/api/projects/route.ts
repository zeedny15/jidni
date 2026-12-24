import { z } from "zod";
import { getDb, t } from "@/server/db/client";
import { body, route } from "@/server/http";
import { newId } from "@/server/ids";
import { listProjects } from "@/server/library";

export const GET = route(async () => listProjects());

export const POST = route(async ({ req }) => {
  const input = await body(req, z.object({ name: z.string().trim().min(1).max(120), description: z.string().max(2000).default(""), goal: z.string().max(500).default("") }));
  const db = await getDb();
  const [row] = await db.insert(t.projects).values({ id: newId("prj"), ...input }).returning();
  return row;
});
