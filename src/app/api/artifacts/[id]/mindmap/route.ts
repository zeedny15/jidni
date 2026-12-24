import { z } from "zod";
import { body, route } from "@/server/http";
import { saveMindmap } from "@/server/library";

const Node = z.object({ id: z.string().max(40), parentId: z.string().max(40).nullable(), label: z.string().trim().min(1).max(160), note: z.string().max(1000), page: z.int().nullable() });

export const PUT = route<{ id: string }>(async ({ req, params }) => saveMindmap(params.id, (await body(req, z.object({ nodes: z.array(Node).min(1).max(400) }))).nodes));
