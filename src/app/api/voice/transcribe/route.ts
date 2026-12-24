import { AppError, badRequest } from "@/server/errors";
import { route } from "@/server/http";
import { getSetting } from "@/server/settings";
import { transcribe } from "@/server/voice";

const LIMIT = 20 * 1024 * 1024;

export const POST = route(async ({ req, query }) => {
  const provider = query.get("provider");
  if (provider !== "openai" && provider !== "elevenlabs") throw badRequest("Layanan suara tidak dikenal.", "Unknown voice service.");
  const audio = Buffer.from(await req.arrayBuffer());
  if (audio.length > LIMIT) throw new AppError(413, "too_large", "Rekaman terlalu panjang.", "The recording is too long.");
  if (audio.length < 800) return { text: "" };
  const { locale } = await getSetting("voice");
  return { text: await transcribe(provider, audio, req.headers.get("content-type") ?? "audio/webm", locale) };
});
