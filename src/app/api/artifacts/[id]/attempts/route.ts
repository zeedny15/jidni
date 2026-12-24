import { z } from "zod";
import { body, route } from "@/server/http";
import { submitQuiz } from "@/server/library";

export const POST = route<{ id: string }>(async ({ req, params }) => submitQuiz(params.id, (await body(req, z.object({ answers: z.record(z.string(), z.int().min(0).max(10)) }))).answers));
