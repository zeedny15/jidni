import { getDb } from "@/server/db/client";
import { route } from "@/server/http";

export const GET = route(
  async () => {
    await getDb();
  },
  { public: true },
);
