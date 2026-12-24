import { z } from "zod";
import { explainPair, findPair } from "@/server/ai/graph";
import { needsKey } from "@/server/ai/client";
import { body, eventStream, route } from "@/server/http";
import { getSecret } from "@/server/settings";

export const POST = route(async ({ req, lang }) => {
  const { a, b } = await body(req, z.object({ a: z.string(), b: z.string() }).refine((v) => v.a !== v.b));
  if (!(await getSecret("anthropic"))) throw needsKey();
  const pair = await findPair(a, b);
  return eventStream(req, lang, async (send, signal) => {
    send({ type: "path", path: pair.path });
    send({ type: "done", ...(await explainPair(pair, lang, signal, (delta) => send({ type: "text", delta }))) });
  });
});
