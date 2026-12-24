import { z } from "zod";
import { OPTIONAL_STEPS } from "@/lib/types";
import { body, route } from "@/server/http";
import { startPipeline } from "@/server/pipeline/runner";

const Input = z.object({ mode: z.enum(["auto", "semi"]).optional(), steps: z.array(z.enum(OPTIONAL_STEPS)).optional() });

/** Runs the workflow again for a stored document, e.g. to add what was skipped at first. */
export const POST = route<{ id: string }>(async ({ req, params }) => startPipeline(params.id, await body(req, Input)));
