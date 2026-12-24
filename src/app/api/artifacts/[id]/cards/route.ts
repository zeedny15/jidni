import { z } from "zod";
import { body, route } from "@/server/http";
import { addCard } from "@/server/library";

export const POST = route<{ id: string }>(async ({ req, params }) => {
  const { front, back } = await body(req, z.object({ front: z.string().trim().min(1).max(2000), back: z.string().trim().min(1).max(4000) }));
  return addCard(params.id, front, back);
});
