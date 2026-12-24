import { z } from "zod";
import { EXPORT_FORMATS, exportArtifact } from "@/server/export";
import { body, route } from "@/server/http";

const Input = z.object({
  format: z.enum(EXPORT_FORMATS),
  /** Mermaid needs a browser to draw, so the page sends its diagrams along as pictures. */
  diagrams: z.array(z.object({ code: z.string().max(20_000), png: z.string().max(12_000_000).startsWith("data:image/png;base64,") })).max(60).default([]),
});

export const POST = route<{ id: string }>(async ({ req, params }) => {
  const { format, diagrams } = await body(req, Input);
  const { data, mime, fileName } = await exportArtifact(params.id, format, diagrams);
  return new Response(new Uint8Array(data), {
    headers: { "Content-Type": mime, "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`, "Cache-Control": "no-store" },
  });
});
