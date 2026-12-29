import Anthropic from "@anthropic-ai/sdk";
import type {
  BetaMessage,
  BetaMessageParam,
  BetaRawMessageStreamEvent,
  BetaTextBlockParam,
  BetaTool,
} from "@anthropic-ai/sdk/resources/beta/messages/messages";
import { getDb, t } from "../db/client";
import { AppError } from "../errors";
import { newId } from "../ids";
import { getAi } from "../settings";
import { runGemini } from "./gemini";

export const needsKey = () =>
  new AppError(
    409,
    "needs_ai_key",
    "Kunci AI belum dipasang. Tambahkan kunci Gemini yang gratis di Pengaturan untuk mengaktifkan kemampuan ini.",
    "No AI key yet. Add a free Gemini key in Settings to turn this on.",
  );

let cached: { key: string; client: Anthropic } | undefined;

function claude(key: string): Anthropic {
  if (cached?.key !== key) cached = { key, client: new Anthropic({ apiKey: key, maxRetries: 4 }) };
  return cached.client;
}

/** Checks a key without spending tokens. */
export async function testClaudeKey(key: string, model: string): Promise<void> {
  try {
    await new Anthropic({ apiKey: key, maxRetries: 1, timeout: 20_000 }).models.retrieve(model);
  } catch (error) {
    throw explain(error);
  }
}

export interface Call {
  /** Label for the usage log, e.g. "quiz". */
  task: string;
  system: BetaTextBlockParam[];
  messages: BetaMessageParam[];
  tools?: BetaTool[];
  /** The one tool this task must end with, or null for plain text. Services that cannot be told by the prompt alone use it. */
  expect?: string | null;
  effort: "low" | "medium" | "high";
  maxTokens: number;
  signal?: AbortSignal;
  onText?: (delta: string) => void;
  onEvent?: (event: BetaRawMessageStreamEvent) => void;
  /** Conversation keeps an answer that hit the length limit; study material does not. */
  acceptTruncated?: boolean;
}

/** One streamed request. Resolves with the finished message, or throws an AppError the owner can act on. */
export async function runAi(call: Call): Promise<BetaMessage> {
  const ai = await getAi();
  if (!ai) throw needsKey();
  if (ai.provider === "anthropic") return runClaude(call, claude(ai.value), ai.model);
  const started = Date.now();
  const message = await runGemini(call, ai.value, ai.model);
  await logUsage(call.task, message, Date.now() - started);
  if (!(call.acceptTruncated && message.stop_reason === "max_tokens")) check(message);
  return message;
}

async function runClaude(call: Call, client: Anthropic, model: string): Promise<BetaMessage> {
  // Anatomy and microbiology can trip safety classifiers; the API then retries on a fallback model.
  const fallback = !model.includes("haiku");
  const started = Date.now();
  try {
    const stream = client.beta.messages.stream(
      {
        model,
        max_tokens: call.maxTokens,
        system: call.system,
        messages: call.messages,
        ...(call.tools ? { tools: call.tools } : {}),
        thinking: { type: "adaptive" },
        output_config: { effort: call.effort },
        ...(fallback ? { betas: ["server-side-fallback-2026-07-01" as const], fallbacks: "default" as const } : {}),
      },
      { signal: call.signal },
    );
    if (call.onText) stream.on("text", call.onText);
    if (call.onEvent) stream.on("streamEvent", call.onEvent);
    const message = await stream.finalMessage();
    await logUsage(call.task, message, Date.now() - started);
    if (!(call.acceptTruncated && message.stop_reason === "max_tokens")) check(message);
    return message;
  } catch (error) {
    throw explain(error);
  }
}

export function check(message: BetaMessage): void {
  if (message.stop_reason === "refusal") {
    throw new AppError(
      422,
      "refused",
      "Layanan AI menolak menjawab bagian ini karena kebijakan keamanan. Coba persempit topik atau ubah instruksinya.",
      "The AI service declined this part for safety reasons. Try narrowing the topic or rewording the instruction.",
    );
  }
  if (message.stop_reason === "max_tokens" || message.stop_reason === "model_context_window_exceeded") {
    throw new AppError(
      422,
      "too_long",
      "Hasilnya terlalu panjang untuk satu kali proses. Coba kurangi jumlah atau cakupannya.",
      "The result was too long for one pass. Try a smaller count or scope.",
    );
  }
  if (message.stop_reason === "schema_enforcement_failed") {
    throw new AppError(502, "bad_shape", "Layanan AI mengembalikan data yang tidak lengkap. Coba lagi.", "The AI service returned incomplete data. Try again.");
  }
}

export async function logUsage(task: string, message: BetaMessage, durationMs: number): Promise<void> {
  const db = await getDb();
  await db.insert(t.aiUsage).values({
    id: newId("use"),
    task,
    model: message.model,
    inputTokens: message.usage.input_tokens,
    outputTokens: message.usage.output_tokens,
    cacheReadTokens: message.usage.cache_read_input_tokens ?? 0,
    cacheWriteTokens: message.usage.cache_creation_input_tokens ?? 0,
    durationMs,
  });
}

/** Turns SDK errors into messages with a next step. Aborts pass through untouched. */
export function explain(error: unknown): unknown {
  if (error instanceof AppError || error instanceof Anthropic.APIUserAbortError) return error;
  if (error instanceof Anthropic.AuthenticationError)
    return new AppError(
      409,
      "bad_ai_key",
      "Kunci API Claude ditolak. Periksa atau ganti kuncinya di Pengaturan.",
      "The Claude API key was rejected. Check or replace it in Settings.",
    );
  if (error instanceof Anthropic.PaymentRequiredError || (error instanceof Anthropic.BadRequestError && /credit balance/i.test(error.message)))
    return new AppError(
      402,
      "no_credit",
      "Saldo Claude API Anda habis. Isi ulang di Claude Console, lalu coba lagi.",
      "Your Claude API credit has run out. Top it up in the Claude Console, then try again.",
    );
  if (error instanceof Anthropic.PermissionDeniedError || error instanceof Anthropic.NotFoundError)
    return new AppError(
      409,
      "model_unavailable",
      "Kunci API ini tidak punya akses ke model yang dipilih. Pilih model lain di Pengaturan.",
      "This API key has no access to the selected model. Choose another model in Settings.",
    );
  if (error instanceof Anthropic.ContentTooLargeError)
    return new AppError(413, "too_large", "Bahan terlalu besar untuk satu permintaan.", "The material is too large for one request.");
  if (error instanceof Anthropic.RateLimitError)
    return new AppError(
      429,
      "rate_limited",
      "Batas kecepatan Claude API tercapai. Tunggu sebentar, lalu coba lagi.",
      "The Claude API rate limit was reached. Wait a moment, then try again.",
    );
  if (error instanceof Anthropic.OverloadedError || error instanceof Anthropic.InternalServerError)
    return new AppError(503, "ai_busy", "Layanan Claude sedang sibuk. Coba lagi sebentar lagi.", "Claude is busy right now. Try again shortly.");
  if (error instanceof Anthropic.APIConnectionError)
    return new AppError(
      503,
      "ai_offline",
      "Tidak dapat menghubungi Claude API. Periksa koneksi internet server JARVIS.",
      "Can't reach the Claude API. Check the internet connection of the JARVIS server.",
    );
  if (error instanceof Anthropic.APIError)
    return new AppError(502, "ai_error", `Claude API menolak permintaan: ${error.message}`, `The Claude API refused the request: ${error.message}`);
  return error;
}
