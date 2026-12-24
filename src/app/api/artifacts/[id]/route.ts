import { z } from "zod";
import { getArtifact, updateArtifact } from "@/server/ai/generate";
import { body, route } from "@/server/http";
import { deleteArtifact, readArtifact } from "@/server/library";

export const GET = route<{ id: string }>(async ({ params }) => readArtifact(params.id));

export const PATCH = route<{ id: string }>(async ({ req, params }) => {
  const values = await body(req, z.object({ title: z.string().trim().min(1).max(200).optional(), projectId: z.string().nullable().optional() }));
  await getArtifact(params.id);
  await updateArtifact(params.id, values);
});

export const DELETE = route<{ id: string }>(async ({ params }) => deleteArtifact(params.id));
