import { NextResponse, type NextRequest } from "next/server";
import { createSession, SESSION_COOKIE, SESSION_SECONDS } from ".";

/** `Secure` follows the connection, so a plain-HTTP address on the home network still works. */
const secure = (req: NextRequest) => (req.headers.get("x-forwarded-proto") ?? req.nextUrl.protocol).startsWith("https");

export async function signIn(req: NextRequest): Promise<Response> {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, await createSession(), { httpOnly: true, sameSite: "lax", secure: secure(req), path: "/", maxAge: SESSION_SECONDS });
  return response;
}

export function signOut(req: NextRequest): Response {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, "", { httpOnly: true, sameSite: "lax", secure: secure(req), path: "/", maxAge: 0 });
  return response;
}
