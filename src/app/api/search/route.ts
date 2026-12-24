import { route } from "@/server/http";
import { searchEverything } from "@/server/library";

export const GET = route(async ({ query }) => {
  const q = (query.get("q") ?? "").trim().slice(0, 300);
  if (q.length < 2) return { passages: [], documents: [], artifacts: [], sections: [], notes: [], conversations: [], concepts: [] };
  return searchEverything(q);
});
