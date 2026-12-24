import { NextResponse, type NextRequest } from "next/server";

/** Tells the layout which page was asked for, so signing in leads back to it. Who may enter is decided there, not here. */
export function proxy(req: NextRequest) {
  const headers = new Headers(req.headers);
  headers.set("x-jarvis-path", req.nextUrl.pathname + req.nextUrl.search);
  return NextResponse.next({ request: { headers } });
}

// The API is left out: request bodies that pass through a proxy are cut at 10 MB, and uploads are larger.
export const config = { matcher: ["/((?!api/|_next/|.*\\.[a-z0-9]+$).*)"] };
