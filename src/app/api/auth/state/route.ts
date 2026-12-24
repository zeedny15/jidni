import { cookies } from "next/headers";
import { getOwner, isValidSession, SESSION_COOKIE } from "@/server/auth";
import { route } from "@/server/http";

export const GET = route(
  async () => ({ claimed: Boolean(await getOwner()), signedIn: await isValidSession((await cookies()).get(SESSION_COOKIE)?.value) }),
  { public: true },
);
