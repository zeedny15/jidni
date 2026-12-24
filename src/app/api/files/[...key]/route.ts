import { notFound } from "@/server/errors";
import { route } from "@/server/http";
import { storage, type ByteRange } from "@/server/storage";

/** Only these types are shown in the browser; anything else is downloaded. */
const INLINE: Record<string, string> = { pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" };

export const GET = route<{ key: string[] }>(async ({ req, params, query }) => {
  const key = params.key.map(decodeURIComponent).join("/");
  if (params.key[0] !== "documents" || params.key.some((part) => part === ".." || part === "")) throw notFound();
  const header = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
  const pick = (size: number): ByteRange | undefined => {
    if (!header || (!header[1] && !header[2])) return undefined;
    const start = header[1] ? Number(header[1]) : Math.max(0, size - Number(header[2]));
    const end = header[1] && header[2] ? Math.min(Number(header[2]), size - 1) : size - 1;
    return start <= end ? { start, end } : undefined;
  };
  const { body, size, range } = await storage().open(key, pick);
  const type = INLINE[key.split(".").pop()!.toLowerCase()];
  const name = query.get("name");
  const headers = new Headers({
    "Content-Type": type ?? "application/octet-stream",
    "Content-Length": String(range ? range.end - range.start + 1 : size),
    "Accept-Ranges": "bytes",
    // Stored files never change under the same address.
    "Cache-Control": "private, max-age=31536000, immutable",
    "Content-Security-Policy": "default-src 'none'; sandbox",
    "Content-Disposition": type && !name ? "inline" : `attachment; filename*=UTF-8''${encodeURIComponent(name ?? key.split("/").pop()!)}`,
  });
  if (range) headers.set("Content-Range", `bytes ${range.start}-${range.end}/${size}`);
  return new Response(body, { status: range ? 206 : 200, headers });
});
