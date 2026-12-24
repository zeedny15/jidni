import { route } from "@/server/http";
import { graphOf } from "@/server/ai/graph";
import { listDocuments } from "@/server/library";

export const GET = route(async ({ query }) => {
  const only = query.getAll("document");
  const [graph, documents] = await Promise.all([graphOf(only.length ? only : undefined), listDocuments()]);
  return { ...graph, documents: documents.map(({ id, title, pageUnit, status }) => ({ id, title, pageUnit, status })) };
});
