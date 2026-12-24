import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, t } from "@/server/db/client";
import { notFound } from "@/server/errors";
import { body, route } from "@/server/http";
import { figuresFor } from "@/server/library";

export const GET = route<{ id: string }>(async ({ params }) => {
  const db = await getDb();
  const [conversation] = await db.select().from(t.conversations).where(eq(t.conversations.id, params.id));
  if (!conversation) throw notFound();
  const messages = await db.select().from(t.messages).where(eq(t.messages.conversationId, params.id)).orderBy(asc(t.messages.createdAt));
  return { ...conversation, messages, figures: await figuresFor(messages.map((m) => m.content)) };
});

export const PATCH = route<{ id: string }>(async ({ req, params }) => {
  const { title } = await body(req, z.object({ title: z.string().trim().min(1).max(120) }));
  const db = await getDb();
  await db.update(t.conversations).set({ title }).where(eq(t.conversations.id, params.id));
});

export const DELETE = route<{ id: string }>(async ({ params }) => {
  const db = await getDb();
  await db.delete(t.conversations).where(eq(t.conversations.id, params.id));
});
