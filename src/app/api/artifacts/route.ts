import { z } from "zod";
import { ARTIFACT_MODES, type ArtifactKind } from "@/lib/types";
import { needsKey } from "@/server/ai/client";
import { badRequest } from "@/server/errors";
import { body, route } from "@/server/http";
import { listArtifacts } from "@/server/library";
import { startGeneration } from "@/server/pipeline/runner";
import { getSecret } from "@/server/settings";

export const GET = route(async ({ query }) =>
  listArtifacts({
    documentId: query.get("document") ?? undefined,
    projectId: query.get("project") ?? undefined,
    kind: (query.get("kind") as ArtifactKind | null) ?? undefined,
  }),
);

const Input = z.object({
  documentId: z.string(),
  kind: z.enum(["summary", "module", "flashcards", "quiz", "mindmap"]),
  mode: z.enum(ARTIFACT_MODES).optional(),
  language: z.enum(["id", "en", "document"]).optional(),
  count: z.int().min(1).max(100).optional(),
  focus: z.string().trim().max(1000).optional(),
});

export const POST = route(async ({ req }) => {
  const input = await body(req, Input);
  if (input.kind === "summary" && !input.mode) throw badRequest("Pilih gaya rangkuman.", "Choose a summary style.");
  if (!(await getSecret("anthropic"))) throw needsKey();
  return startGeneration(input);
});
