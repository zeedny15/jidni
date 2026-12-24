import { z } from "zod";
import { translator } from "@/lib/i18n";
import { body, route } from "@/server/http";
import { editSection, removeSection } from "@/server/library";

export const PATCH = route<{ id: string }>(async ({ req, params }) =>
  editSection(params.id, await body(req, z.object({ title: z.string().trim().min(1).max(200).optional(), content: z.string().max(200_000).optional() }))),
);

export const DELETE = route<{ id: string }>(async ({ params, lang }) => removeSection(params.id, translator(lang)("Sebelum bagian dihapus", "Before a section was deleted")));
