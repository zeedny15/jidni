import { readFile } from "node:fs/promises";
import path from "node:path";
import { storeUpload } from "@/server/documents/ingest";
import { route } from "@/server/http";
import { startPipeline } from "@/server/pipeline/runner";

/** Adds the example document that ships with JARVIS, so everything can be tried without a file of one's own. */
export const POST = route(async () => {
  const bytes = await readFile(path.join(process.cwd(), "assets/samples/sistem-pernapasan.pdf"));
  const { document, duplicate } = await storeUpload(bytes, "Sistem Pernapasan (contoh).pdf", null);
  return { document, duplicate, job: duplicate ? null : await startPipeline(document.id) };
});
