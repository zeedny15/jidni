import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, t } from "@/server/db/client";
import { getDocument } from "@/server/documents/ingest";
import { body, route } from "@/server/http";
import { deleteDocument, readDocument } from "@/server/library";

export const GET = route<{ id: string }>(async ({ params }) => readDocument(params.id));

const Input = z
  .object({
    title: z.string().trim().min(1).max(200),
    projectId: z.string().nullable(),
    lastPage: z.int().min(1),
    opened: z.literal(true),
  })
  .partial();

export const PATCH = route<{ id: string }>(async ({ req, params }) => {
  const { opened, lastPage, ...values } = await body(req, Input);
  const document = await getDocument(params.id);
  const db = await getDb();
  await db
    .update(t.documents)
    .set({
      ...values,
      ...(lastPage ? { lastPage: Math.min(lastPage, Math.max(1, document.pageCount)) } : {}),
      ...(opened || lastPage ? { lastOpenedAt: new Date() } : { updatedAt: new Date() }),
    })
    .where(eq(t.documents.id, params.id));
});

export const DELETE = route<{ id: string }>(async ({ params }) => deleteDocument(params.id));
