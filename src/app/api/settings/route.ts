import { z } from "zod";
import { isKnownModel } from "@/lib/models";
import { OPTIONAL_STEPS } from "@/lib/types";
import { getOwner } from "@/server/auth";
import { badRequest } from "@/server/errors";
import { body, route } from "@/server/http";
import { getSetting, putSetting, readSetting } from "@/server/settings";
import { secretList, serviceStatus, usage } from "@/server/status";

export const GET = route(async () => {
  const [owner, status, secrets, workflow, voice, spent] = await Promise.all([getOwner(), serviceStatus(), secretList(), getSetting("workflow"), getSetting("voice"), usage()]);
  return { name: owner?.name ?? "", status, secrets, workflow, voice, usage: spent };
});

const Input = z
  .object({
    name: z.string().trim().min(1).max(60),
    model: z.string().refine(isKnownModel),
    search: z.enum(["local", "voyage", "openai", "off"]),
    workflow: z
      .object({
        mode: z.enum(["auto", "semi"]),
        steps: z.array(z.enum(OPTIONAL_STEPS)),
        language: z.enum(["id", "en", "document"]),
        cardCount: z.int().min(5).max(100),
        quizCount: z.int().min(5).max(100),
      })
      .partial(),
    voice: z
      .object({
        recognition: z.enum(["browser", "openai", "elevenlabs"]),
        synthesis: z.enum(["browser", "openai", "elevenlabs"]),
        locale: z.enum(["id-ID", "en-US"]),
        rate: z.number().min(0.5).max(2),
        browserVoice: z.string().max(200),
        handsFree: z.boolean(),
      })
      .partial(),
  })
  .partial();

export const PATCH = route(async ({ req }) => {
  const input = await body(req, Input);
  if (!Object.keys(input).length) throw badRequest("Tidak ada yang diubah.", "Nothing to change.");
  if (input.name) {
    const owner = await readSetting("owner");
    if (owner) await putSetting("owner", { ...owner, name: input.name });
  }
  if (input.model) await putSetting("model", input.model);
  if (input.search) await putSetting("search", input.search);
  if (input.workflow) await putSetting("workflow", { ...(await getSetting("workflow")), ...input.workflow });
  if (input.voice) await putSetting("voice", { ...(await getSetting("voice")), ...input.voice });
});
