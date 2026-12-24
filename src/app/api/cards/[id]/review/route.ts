import { z } from "zod";
import { body, route } from "@/server/http";
import { gradeCard } from "@/server/library";
import type { GradeNumber } from "@/server/study";

export const POST = route<{ id: string }>(async ({ req, params }) => gradeCard(params.id, (await body(req, z.object({ grade: z.int().min(1).max(4) }))).grade as GradeNumber));
