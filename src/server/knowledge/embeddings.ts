import path from "node:path";
import type { SearchMode, ServiceStatus } from "@/lib/types";
import { env } from "../env";
import { getSecret, getSetting } from "../settings";

/**
 * Meaning-based search vectors. "local" runs a multilingual model on this
 * machine; "voyage" and "openai" call a hosted service. When none is available
 * JARVIS still searches by words, so retrieval never stops working.
 */
type Purpose = "query" | "document";
type Extractor = (texts: string[], options: { pooling: "mean"; normalize: true }) => Promise<{ tolist(): number[][] }>;

interface LocalState {
  model?: Promise<Extractor>;
  state: "idle" | "loading" | "ready" | "failed";
  detail: string | null;
  failedAt: number;
}
const store = globalThis as { __jarvisEmbedder?: LocalState };
const local = (store.__jarvisEmbedder ??= { state: "idle", detail: null, failedAt: 0 });

const RETRY_AFTER_MS = 10 * 60_000;
const VOYAGE_MODEL = "voyage-4";
const OPENAI_MODEL = "text-embedding-3-small";

async function loadLocal(): Promise<Extractor> {
  if (local.state === "failed" && Date.now() - local.failedAt < RETRY_AFTER_MS) throw new Error(local.detail ?? "unavailable");
  if (local.state === "failed") local.model = undefined;
  local.model ??= (async () => {
    local.state = "loading";
    const { env: hub, pipeline } = await import("@huggingface/transformers");
    hub.cacheDir = path.join(env.dataDir, "models");
    if (env.embeddingsModelPath) {
      hub.localModelPath = env.embeddingsModelPath;
      hub.allowRemoteModels = false;
    }
    const extractor = await pipeline("feature-extraction", env.embeddingsModel, { dtype: "q8" });
    local.state = "ready";
    local.detail = null;
    return extractor as unknown as Extractor;
  })().catch((error: Error) => {
    local.state = "failed";
    local.failedAt = Date.now();
    local.detail = error.message.slice(0, 200);
    throw error;
  });
  return local.model;
}

async function embedLocal(texts: string[], purpose: Purpose): Promise<number[][]> {
  const model = await loadLocal();
  // E5 models are trained with these prefixes and lose accuracy without them.
  const prefix = /e5/i.test(env.embeddingsModel) ? (purpose === "query" ? "query: " : "passage: ") : "";
  const output = await model(texts.map((t) => prefix + t), { pooling: "mean", normalize: true });
  return output.tolist();
}

async function embedHosted(url: string, key: string, payload: object): Promise<number[][]> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(60_000),
  });
  if (!response.ok) throw new Error(`Embedding service answered ${response.status}`);
  const json = (await response.json()) as { data: { index: number; embedding: number[] }[] };
  return json.data.sort((a, b) => a.index - b.index).map((d) => d.embedding);
}

async function resolve(): Promise<{ mode: SearchMode; model: string | null }> {
  const mode = await getSetting("search");
  if (mode === "voyage" && (await getSecret("voyage"))) return { mode, model: VOYAGE_MODEL };
  if (mode === "openai" && (await getSecret("openai"))) return { mode, model: OPENAI_MODEL };
  if (mode === "off") return { mode, model: null };
  return { mode: "local", model: env.embeddingsModel };
}

const BATCH = 24;

export interface Embedded {
  model: string;
  /** Computed on this machine, at no cost. */
  local: boolean;
  vectors: number[][];
}

/** Returns null when no model is reachable; callers fall back to word search. */
export async function embed(texts: string[], purpose: Purpose, onProgress?: (done: number) => void): Promise<Embedded | null> {
  const { mode, model } = await resolve();
  if (!model || !texts.length) return null;
  try {
    const vectors: number[][] = [];
    for (let i = 0; i < texts.length; i += BATCH) {
      const batch = texts.slice(i, i + BATCH);
      if (mode === "voyage") {
        const key = (await getSecret("voyage"))!.value;
        vectors.push(...(await embedHosted("https://api.voyageai.com/v1/embeddings", key, { model, input: batch, input_type: purpose })));
      } else if (mode === "openai") {
        const key = (await getSecret("openai"))!.value;
        vectors.push(...(await embedHosted(`${env.openaiBaseUrl}/embeddings`, key, { model, input: batch })));
      } else {
        vectors.push(...(await embedLocal(batch, purpose)));
      }
      onProgress?.(vectors.length);
    }
    return { model, vectors, local: mode === "local" };
  } catch (error) {
    console.warn("[jarvis] embeddings unavailable, using word search:", (error as Error).message);
    return null;
  }
}

export async function searchStatus(): Promise<ServiceStatus["search"]> {
  const { mode, model } = await resolve();
  if (mode === "off") return { mode, model, state: "off", detail: null };
  if (mode !== "local") return { mode, model, state: "ready", detail: null };
  const state = local.state === "failed" ? "unavailable" : local.state === "loading" ? "loading" : "ready";
  return { mode, model, state, detail: local.detail };
}
