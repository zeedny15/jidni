import { eq } from "drizzle-orm";
import { z } from "zod";
import { OPTIONAL_STEPS } from "@/lib/types";
import { getDb, t } from "@/server/db/client";
import { body, route } from "@/server/http";
import { control, getJob, type JobCommand } from "@/server/pipeline/runner";

const Input = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("approve"),
    steps: z.array(z.enum(OPTIONAL_STEPS)).optional(),
    language: z.enum(["id", "en", "document"]).optional(),
    cardCount: z.int().min(5).max(100).optional(),
    quizCount: z.int().min(5).max(100).optional(),
  }),
  z.object({ action: z.literal("skip") }),
  z.object({ action: z.literal("cancel") }),
  z.object({ action: z.literal("resume") }),
]);

export const GET = route<{ id: string }>(async ({ params }) => getJob(params.id));

export const POST = route<{ id: string }>(async ({ req, params }) => control(params.id, (await body(req, Input)) as JobCommand));

/** Clears a finished entry from the activity list; its results stay. */
export const DELETE = route<{ id: string }>(async ({ params }) => {
  await control(params.id, { action: "cancel" });
  const db = await getDb();
  await db.delete(t.jobs).where(eq(t.jobs.id, params.id));
});
