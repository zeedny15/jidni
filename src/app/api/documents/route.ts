import { storeUpload } from "@/server/documents/ingest";
import { env } from "@/server/env";
import { AppError } from "@/server/errors";
import { route } from "@/server/http";
import { listDocuments } from "@/server/library";
import { startPipeline } from "@/server/pipeline/runner";

export const GET = route(async ({ query }) => listDocuments({ projectId: query.get("project") ?? undefined }));

/** The file is the request body; its name travels in the address. */
export const POST = route(async ({ req, query }) => {
  const limit = env.maxUploadBytes;
  const tooLarge = () =>
    new AppError(413, "too_large", `Berkas melebihi batas ${Math.round(limit / 1024 / 1024)} MB.`, `The file is larger than ${Math.round(limit / 1024 / 1024)} MB.`);
  if (Number(req.headers.get("content-length") ?? 0) > limit) throw tooLarge();
  const parts: Uint8Array[] = [];
  let size = 0;
  for await (const part of (req.body ?? new ReadableStream()) as unknown as AsyncIterable<Uint8Array>) {
    size += part.length;
    if (size > limit) throw tooLarge();
    parts.push(part);
  }
  const name = (query.get("name") ?? "dokumen").split(/[\\/]/).pop()!.slice(0, 200);
  const { document, duplicate } = await storeUpload(Buffer.concat(parts), name, query.get("project"));
  if (duplicate) return { document, duplicate, job: null };
  const mode = query.get("mode");
  const job = await startPipeline(document.id, mode === "auto" || mode === "semi" ? { mode } : {});
  return { document, duplicate, job };
});
