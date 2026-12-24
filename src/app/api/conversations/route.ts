import { desc, sql } from "drizzle-orm";
import { getDb, t } from "@/server/db/client";
import { route } from "@/server/http";

export const GET = route(async () => {
  const db = await getDb();
  return db
    .select({
      id: t.conversations.id,
      title: t.conversations.title,
      documentId: t.conversations.documentId,
      updatedAt: t.conversations.updatedAt,
      messages: sql<number>`(select count(*)::int from ${t.messages} where ${t.messages.conversationId} = ${t.conversations.id})`,
    })
    .from(t.conversations)
    .orderBy(desc(t.conversations.updatedAt))
    .limit(200);
});
