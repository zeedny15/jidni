import { z } from "zod";
import { converse } from "@/server/ai/chat";
import { needsKey } from "@/server/ai/client";
import { body, eventStream, route } from "@/server/http";
import { figuresFor } from "@/server/library";
import { getSecret } from "@/server/settings";

const Input = z
  .object({
    conversationId: z.string().optional(),
    text: z.string().trim().max(20_000).default(""),
    context: z
      .object({
        documentId: z.string(),
        documentTitle: z.string().max(300),
        page: z.int().min(1),
        selection: z.string().max(8000),
        artifactId: z.string(),
        artifactTitle: z.string().max(300),
        sectionId: z.string(),
        sectionTitle: z.string().max(300),
      })
      .partial()
      .default({}),
    voice: z.boolean().default(false),
    retry: z.boolean().default(false),
  })
  .refine((v) => v.text || (v.retry && v.conversationId), { path: ["text"] });

export const POST = route(async ({ req, lang }) => {
  const input = await body(req, Input);
  if (!(await getSecret("anthropic"))) throw needsKey();
  return eventStream(req, lang, (send, signal) =>
    converse({
      ...input,
      signal,
      send: async (event) => {
        if (event.type === "done") send({ ...event, figures: await figuresFor([event.message.content]) });
        else send(event);
      },
    }),
  );
});
