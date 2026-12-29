import { z } from "zod";
import { testClaudeKey } from "@/server/ai/client";
import { testGeminiKey } from "@/server/ai/gemini";
import { DEFAULT_FREE_MODEL, DEFAULT_MODEL, modelInfo } from "@/lib/models";
import { AppError, notFound } from "@/server/errors";
import { body, route } from "@/server/http";
import { resumeBlocked } from "@/server/pipeline/runner";
import { getSetting, putSecret, putSetting, SECRET_NAMES, type SecretName } from "@/server/settings";
import { testVoiceKey } from "@/server/voice";

const parse = (name: string): SecretName => {
  if (!(SECRET_NAMES as readonly string[]).includes(name)) throw notFound();
  return name as SecretName;
};

/** A key is tried out first and stored encrypted; it is never sent back to the browser. */
export const PUT = route<{ name: string }>(async ({ req, params }) => {
  const name = parse(params.name);
  const { value } = await body(req, z.object({ value: z.string().trim().min(8).max(400).regex(/^[\x21-\x7e]+$/) }));
  if (name === "gemini") await testGeminiKey(value);
  else if (name === "anthropic") {
    const chosen = await getSetting("model");
    await testClaudeKey(value, modelInfo(chosen).provider === "anthropic" ? chosen : DEFAULT_MODEL);
  } else if (name === "openai" || name === "elevenlabs") await testVoiceKey(name, value);
  else {
    const probe = await fetch("https://api.voyageai.com/v1/embeddings", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${value}` },
      body: JSON.stringify({ model: "voyage-4", input: ["uji"], input_type: "query" }),
      signal: AbortSignal.timeout(20_000),
    }).catch(() => null);
    if (!probe?.ok) throw new AppError(409, "bad_key", "Voyage AI menolak kunci ini atau tidak terjangkau.", "Voyage AI rejected this key or cannot be reached.");
  }
  await putSecret(name, value);
  // Whoever adds the free key wants to stop paying: an earlier choice for Claude must not stay in charge.
  if (name === "gemini" && modelInfo(await getSetting("model")).provider !== "gemini") await putSetting("model", DEFAULT_FREE_MODEL);
  return { resumed: name === "anthropic" || name === "gemini" ? await resumeBlocked() : 0 };
});

export const DELETE = route<{ name: string }>(async ({ params }) => putSecret(parse(params.name), null));
