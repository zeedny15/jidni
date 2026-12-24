import { z } from "zod";
import { translator } from "@/lib/i18n";
import { rewriteSection } from "@/server/ai/generate";
import { body, eventStream, route } from "@/server/http";
import { getSection } from "@/server/library";

const Input = z.object({ op: z.enum(["expand", "simplify", "regenerate", "diagram"]), wish: z.string().trim().max(1000).optional(), confirm: z.boolean().default(false) });

export const POST = route<{ id: string }>(async ({ req, params, lang }) => {
  const input = await body(req, Input);
  const { artifactId } = await getSection(params.id);
  const tr = translator(lang);
  const versionLabel = {
    expand: tr("Sebelum diperluas", "Before expanding"),
    simplify: tr("Sebelum disederhanakan", "Before simplifying"),
    regenerate: tr("Sebelum ditulis ulang", "Before rewriting"),
    diagram: tr("Sebelum diagram ditambahkan", "Before adding a diagram"),
  }[input.op];
  return eventStream(req, lang, async (send, signal) => {
    const section = await rewriteSection({ ...input, artifactId, sectionId: params.id, versionLabel, signal, onText: (delta) => send({ type: "text", delta }) });
    send({ type: "done", section });
  });
});
