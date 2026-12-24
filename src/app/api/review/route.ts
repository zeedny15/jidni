import { route } from "@/server/http";
import { dueCards } from "@/server/library";

export const GET = route(async ({ query }) => dueCards(query.get("artifact") ?? undefined, query.get("all") === "1"));
