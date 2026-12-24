import { z } from "zod";
import { body, route } from "@/server/http";
import { addSection, getSection, reorderSections } from "@/server/library";

export const POST = route<{ id: string }>(async ({ req, params }) => {
  const input = await body(req, z.object({ title: z.string().trim().min(1).max(200), content: z.string().max(200_000).default(""), afterId: z.string().nullable().default(null) }));
  return getSection(await addSection(params.id, input.title, input.content, input.afterId));
});

export const PUT = route<{ id: string }>(async ({ req, params }) => reorderSections(params.id, (await body(req, z.object({ order: z.array(z.string()) }))).order));
