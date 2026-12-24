import type { VoiceSettings } from "@/lib/types";
import { env } from "../env";
import { AppError } from "../errors";
import { getSecret, type SecretName } from "../settings";

/**
 * Hosted speech for places where the browser's own voices are missing or
 * unnatural. Keys stay on the server; the browser only sends and receives audio.
 */
export type HostedVoice = Exclude<VoiceSettings["synthesis"], "browser">;

const OPENAI_SPEECH = "gpt-4o-mini-tts";
const OPENAI_TRANSCRIBE = "gpt-transcribe";
const OPENAI_VOICE = "cedar";
const ELEVEN_SPEECH = "eleven_flash_v2_5";
const ELEVEN_TRANSCRIBE = "scribe_v3";
/** “George”, one of the default voices every ElevenLabs account has. */
const ELEVEN_VOICE = "JBFqnCBsd6RMkjVDRZzb";
const TIMEOUT = 60_000;

async function keyFor(provider: HostedVoice): Promise<string> {
  const secret = await getSecret(provider satisfies SecretName);
  if (secret) return secret.value;
  const name = provider === "openai" ? "OpenAI" : "ElevenLabs";
  throw new AppError(409, "needs_voice_key", `Kunci ${name} belum diatur. Tambahkan di Pengaturan atau pakai suara peramban.`, `No ${name} key is set. Add it in Settings or use the browser voice.`);
}

async function call(url: string, init: RequestInit): Promise<Response> {
  const response = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT) }).catch((error: Error) => {
    throw new AppError(502, "voice_unreachable", `Layanan suara tidak terjangkau: ${error.message}`, `The voice service cannot be reached: ${error.message}`);
  });
  if (response.ok) return response;
  if (response.status === 401 || response.status === 403) {
    throw new AppError(409, "bad_voice_key", "Kunci layanan suara ditolak. Periksa di Pengaturan.", "The voice service rejected its key. Check it in Settings.");
  }
  if (response.status === 429) {
    throw new AppError(429, "voice_limit", "Kuota layanan suara habis atau terlalu sering dipakai. Coba lagi nanti.", "The voice service is out of quota or rate limited. Try again later.");
  }
  throw new AppError(502, "voice_failed", `Layanan suara menjawab ${response.status}.`, `The voice service answered ${response.status}.`);
}

export async function speak(provider: HostedVoice, text: string, locale: VoiceSettings["locale"]): Promise<ReadableStream<Uint8Array>> {
  const key = await keyFor(provider);
  const response =
    provider === "openai"
      ? await call(`${env.openaiBaseUrl}/audio/speech`, {
          method: "POST",
          headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            model: OPENAI_SPEECH,
            voice: OPENAI_VOICE,
            input: text,
            response_format: "mp3",
            instructions:
              locale === "id-ID"
                ? "Berbicaralah dalam bahasa Indonesia baku dengan lafal penutur asli: tenang, jernih, hangat, seperti asisten yang sangat cakap."
                : "Speak calm, clear, warm British English, like a highly capable assistant.",
          }),
        })
      : await call(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(env.elevenlabsVoice ?? ELEVEN_VOICE)}/stream?output_format=mp3_44100_128`, {
          method: "POST",
          headers: { "xi-api-key": key, "Content-Type": "application/json" },
          body: JSON.stringify({ text, model_id: ELEVEN_SPEECH, language_code: locale.slice(0, 2) }),
        });
  return response.body!;
}

export async function transcribe(provider: HostedVoice, audio: Buffer, mime: string, locale: VoiceSettings["locale"]): Promise<string> {
  const key = await keyFor(provider);
  const extension = mime.includes("mp4") ? "m4a" : mime.includes("ogg") ? "ogg" : mime.includes("wav") ? "wav" : "webm";
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(audio)], { type: mime }), `suara.${extension}`);
  const language = locale.slice(0, 2);
  let response: Response;
  if (provider === "openai") {
    form.append("model", OPENAI_TRANSCRIBE);
    form.append("language", language);
    form.append("prompt", "JARVIS");
    response = await call(`${env.openaiBaseUrl}/audio/transcriptions`, { method: "POST", headers: { Authorization: `Bearer ${key}` }, body: form });
  } else {
    form.append("model_id", ELEVEN_TRANSCRIBE);
    form.append("language_code", language);
    response = await call("https://api.elevenlabs.io/v1/speech-to-text", { method: "POST", headers: { "xi-api-key": key }, body: form });
  }
  const { text } = (await response.json()) as { text?: string };
  return (text ?? "").trim();
}

/** A cheap request that proves a key works before it is saved. */
export async function testVoiceKey(provider: HostedVoice, key: string): Promise<void> {
  if (provider === "openai") await call(`${env.openaiBaseUrl}/models`, { headers: { Authorization: `Bearer ${key}` } });
  else await call("https://api.elevenlabs.io/v1/models", { headers: { "xi-api-key": key } });
}
