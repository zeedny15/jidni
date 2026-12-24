import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";
import { LANG_COOKIE, parseLang } from "@/lib/i18n";
import type { Lang } from "@/lib/types";
import { isValidSession, SESSION_COOKIE } from "./auth";
import { AppError, badRequest, errorText } from "./errors";

interface Context<P> {
  req: NextRequest;
  params: P;
  query: URLSearchParams;
  lang: Lang;
}

/**
 * Wraps every API handler: checks the owner's session, blocks cross-site
 * writes, and turns errors into JSON the interface can show.
 */
export function route<P = Record<string, string>>(
  handler: (ctx: Context<P>) => Promise<unknown>,
  options: { public?: boolean } = {},
) {
  return async (req: NextRequest, segment: { params: Promise<unknown> }): Promise<Response> => {
    const lang = parseLang(req.cookies.get(LANG_COOKIE)?.value);
    try {
      if (req.method !== "GET" && !sameOrigin(req)) {
        throw new AppError(403, "cross_site", "Permintaan lintas situs ditolak.", "Cross-site request refused.");
      }
      if (!options.public && !(await isValidSession(req.cookies.get(SESSION_COOKIE)?.value))) {
        throw new AppError(401, "signed_out", "Sesi berakhir. Silakan masuk lagi.", "Your session ended. Sign in again.");
      }
      const params = (await segment.params) as P;
      const result = await handler({ req, params, query: req.nextUrl.searchParams, lang });
      return result instanceof Response ? result : NextResponse.json(result ?? { ok: true });
    } catch (error) {
      if (error instanceof AppError) {
        return NextResponse.json({ error: { code: error.code, message: error.text(lang) } }, { status: error.status });
      }
      console.error(`[jarvis] ${req.method} ${req.nextUrl.pathname}`, error);
      const message =
        lang === "en"
          ? "Something failed on the server. Check the JARVIS log for details."
          : "Terjadi kegagalan di server. Lihat log JARVIS untuk rinciannya.";
      return NextResponse.json({ error: { code: "internal", message } }, { status: 500 });
    }
  };
}

function sameOrigin(req: NextRequest): boolean {
  const site = req.headers.get("sec-fetch-site");
  if (site) return site === "same-origin" || site === "none";
  const origin = req.headers.get("origin");
  if (!origin) return true;
  return new URL(origin).host === (req.headers.get("x-forwarded-host") ?? req.headers.get("host"));
}

export async function body<T extends z.ZodType>(req: NextRequest, schema: T): Promise<z.output<T>> {
  const json = await req.json().catch(() => undefined);
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    const where = parsed.error.issues[0]?.path.join(".") || "body";
    throw badRequest(`Data tidak valid pada “${where}”.`, `Invalid data in “${where}”.`);
  }
  return parsed.data;
}

/** Server-sent events: `send` writes one JSON event, the stream closes when `run` settles. */
export function eventStream(req: Request, lang: Lang, run: (send: (event: unknown) => void, signal: AbortSignal) => Promise<void>) {
  const abort = new AbortController();
  req.signal.addEventListener("abort", () => abort.abort());
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: unknown) => {
        if (!abort.signal.aborted) controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      };
      const heartbeat = setInterval(() => {
        if (!abort.signal.aborted) controller.enqueue(encoder.encode(": ping\n\n"));
      }, 15_000);
      try {
        await run(send, abort.signal);
      } catch (error) {
        if (!(error instanceof AppError) && !abort.signal.aborted) console.error("[jarvis] stream", error);
        const code = error instanceof AppError ? error.code : "internal";
        send({ type: "error", code, message: errorText(error, lang) });
      } finally {
        clearInterval(heartbeat);
        if (!abort.signal.aborted) controller.close();
      }
    },
    cancel() {
      abort.abort();
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
