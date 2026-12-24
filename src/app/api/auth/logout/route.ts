import { signOut } from "@/server/auth/cookie";
import { route } from "@/server/http";

export const POST = route(async ({ req }) => signOut(req), { public: true });
