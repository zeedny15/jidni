import { dashboard } from "@/server/dashboard";
import { route } from "@/server/http";

export const GET = route(async ({ lang, query }) => dashboard(lang, Math.max(-840, Math.min(840, Number(query.get("tz")) || 0))));
