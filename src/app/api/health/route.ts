import { NextResponse } from "next/server";
import { getDb } from "@/server/db/client";
import { route } from "@/server/http";

/** The header lets the launcher tell JARVIS apart from another program on the same port. */
export const GET = route(
  async () => {
    await getDb();
    return NextResponse.json({ ok: true }, { headers: { "x-jarvis": "1" } });
  },
  { public: true },
);
