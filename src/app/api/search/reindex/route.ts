import { route } from "@/server/http";
import { reindexAll } from "@/server/library";

export const POST = route(async () => ({ documents: await reindexAll() }));
