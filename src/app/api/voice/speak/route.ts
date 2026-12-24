import { z } from "zod";
import { body, route } from "@/server/http";
import { getSetting } from "@/server/settings";
import { speak } from "@/server/voice";

export const POST = route(async ({ req }) => {
  const { text, provider } = await body(req, z.object({ text: z.string().trim().min(1).max(2000), provider: z.enum(["openai", "elevenlabs"]) }));
  const { locale } = await getSetting("voice");
  return new Response(await speak(provider, text, locale), { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" } });
});
