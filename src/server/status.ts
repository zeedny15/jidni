import { readFile } from "node:fs/promises";
import path from "node:path";
import { gte } from "drizzle-orm";
import { estimateCost } from "@/lib/models";
import type { ServiceStatus } from "@/lib/types";
import { getDb, t } from "./db/client";
import { env } from "./env";
import { searchStatus } from "./knowledge/embeddings";
import { getAi, getSecret, getSetting, maskSecret, SECRET_NAMES, type SecretName } from "./settings";
import { storage } from "./storage";

/** Written by scripts/mulai.mjs after the address has answered. */
async function deviceLink(): Promise<string | null> {
  try {
    const { url } = JSON.parse(await readFile(path.join(env.dataDir, "link.json"), "utf8"));
    return new URL(url).protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

export async function serviceStatus(): Promise<ServiceStatus> {
  const [ai, model, search, openai, elevenlabs, link] = await Promise.all([getAi(), getSetting("model"), searchStatus(), getSecret("openai"), getSecret("elevenlabs"), deviceLink()]);
  const files = storage();
  return {
    ai: { configured: Boolean(ai), source: ai?.source ?? null, model: ai?.model ?? model, hint: ai ? maskSecret(ai.value) : null },
    search,
    voice: { openai: Boolean(openai), elevenlabs: Boolean(elevenlabs) },
    storage: { kind: files.kind, detail: files.detail },
    database: { kind: env.databaseUrl ? "postgres" : "embedded", detail: env.databaseUrl ? new URL(env.databaseUrl).host : `${env.dataDir}/db` },
    link,
  };
}

export async function secretList() {
  const list = {} as Record<SecretName, { source: "environment" | "vault"; hint: string } | null>;
  for (const name of SECRET_NAMES) {
    const secret = await getSecret(name);
    list[name] = secret && { source: secret.source, hint: maskSecret(secret.value) };
  }
  return list;
}

/** Tokens and estimated cost of the last 30 days, per model. */
export async function usage() {
  const db = await getDb();
  const rows = await db.select().from(t.aiUsage).where(gte(t.aiUsage.createdAt, new Date(Date.now() - 30 * 86_400_000)));
  const models = new Map<string, { model: string; requests: number; input: number; cached: number; output: number; cost: number }>();
  for (const r of rows) {
    const m = models.get(r.model) ?? { model: r.model, requests: 0, input: 0, cached: 0, output: 0, cost: 0 };
    m.requests++;
    m.input += r.inputTokens + r.cacheWriteTokens;
    m.cached += r.cacheReadTokens;
    m.output += r.outputTokens;
    // Priced per request, because long prompts can have their own rate.
    m.cost += estimateCost(r.model, r);
    models.set(r.model, m);
  }
  return [...models.values()].sort((a, b) => b.cost - a.cost);
}
