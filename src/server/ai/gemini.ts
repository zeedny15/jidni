import Anthropic from "@anthropic-ai/sdk";
import type { BetaContentBlockParam, BetaMessage, BetaRawMessageStreamEvent } from "@anthropic-ai/sdk/resources/beta/messages/messages";
import { FREE_CHAIN } from "@/lib/models";
import { env } from "../env";
import { AppError } from "../errors";
import { newId } from "../ids";
import type { Call } from "./client";

/**
 * Runs a request on Google Gemini, which has a free tier. The rest of JARVIS
 * speaks the Claude message format; this file translates both ways, so every
 * feature works the same with either service.
 */

interface Part {
  text?: string;
  thought?: boolean;
  thoughtSignature?: string;
  inlineData?: { mimeType: string; data: string };
  functionCall?: { id?: string; name: string; args?: Record<string, unknown> };
  functionResponse?: { id?: string; name: string; response: Record<string, unknown>; parts?: Part[] };
}
interface Content {
  role: "user" | "model";
  parts: Part[];
}
interface Chunk {
  candidates?: { content?: { parts?: Part[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number; cachedContentTokenCount?: number };
}
interface Failure {
  code?: number;
  message?: string;
  status?: string;
  details?: { reason?: string; retryDelay?: string; violations?: { quotaId?: string }[] }[];
}

/** Gemini wants its own answer back unchanged (with its thought signatures) when a tool result follows. */
const originals = new WeakMap<object, { model: string; parts: Part[] }>();
/** Google's documented stand-in for signatures when a different model carries an answer on. */
const FOREIGN = "skip_thought_signature_validator";

/* ---------- request ---------- */

/** Gives every passage a short label the model can cite; the order never changes within a conversation turn. */
class Passages {
  private readonly labels = new Map<string, string>();
  readonly known = new Map<string, { source: string; text: string }>();
  label(source: string, text: string): string {
    const key = `${source}\n${text}`;
    let label = this.labels.get(key);
    if (!label) {
      label = `S${this.labels.size + 1}`;
      this.labels.set(key, label);
      this.known.set(label, { source, text });
    }
    return label;
  }
}

const CITE_RULE =
  "Citing: passages from the library are tagged <passage ref=\"S1\">. Directly behind each sentence that rests on a passage, write its ref in square brackets, for example [S2]. JARVIS turns it into the real source and page. Use only refs you were given, and never write [S…] for anything else.";

function toParts(blocks: BetaContentBlockParam[], names: Map<string, string>, passages: Passages): Part[] {
  const parts: Part[] = [];
  for (const block of blocks) {
    if (block.type === "text") parts.push({ text: block.text });
    else if (block.type === "image" && block.source.type === "base64") parts.push({ inlineData: { mimeType: block.source.media_type, data: block.source.data } });
    else if (block.type === "search_result") {
      const text = block.content.map((c) => c.text).join("\n");
      parts.push({ text: `<passage ref="${passages.label(block.source, text)}" title="${block.title.replace(/["<>]/g, "'")}">\n${text}\n</passage>` });
    } else if (block.type === "tool_use") {
      names.set(block.id, block.name);
      parts.push({ functionCall: { id: block.id, name: block.name, args: block.input as Record<string, unknown> } });
    } else if (block.type === "tool_result") {
      const inner = typeof block.content === "string" ? [{ text: block.content }] : toParts((block.content ?? []) as BetaContentBlockParam[], names, passages);
      const text = inner.flatMap((p) => p.text ?? []).join("\n\n");
      const media = inner.filter((p) => p.inlineData);
      parts.push({
        functionResponse: { id: block.tool_use_id, name: names.get(block.tool_use_id) ?? "tool", response: block.is_error ? { error: text } : { result: text }, ...(media.length ? { parts: media } : {}) },
      });
    }
  }
  return parts;
}

const NONE = "none";
/** Gemini does not accept an empty string as a choice; it is offered as "none" and turned back below. */
function schemaFor(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(schemaFor);
  if (!node || typeof node !== "object") return node;
  return Object.fromEntries(Object.entries(node).map(([key, value]) => [key, key === "enum" && Array.isArray(value) ? value.map((v) => (v === "" ? NONE : v)) : schemaFor(value)]));
}
function argsBack(args: Record<string, unknown>, schema: unknown): Record<string, unknown> {
  const properties = (schema as { properties?: Record<string, { enum?: unknown[] }> }).properties ?? {};
  return Object.fromEntries(Object.entries(args).map(([key, value]) => [key, value === NONE && properties[key]?.enum?.includes("") ? "" : value]));
}

export function buildRequest(call: Call, model: string) {
  const names = new Map<string, string>();
  const passages = new Passages();
  const contents: Content[] = call.messages.map((m) => {
    if (typeof m.content === "string") return { role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] };
    const blocks = (m.content ?? []) as BetaContentBlockParam[];
    const own = originals.get(blocks);
    // Also walked for its tool names, which the results that follow refer to.
    const parts = toParts(blocks, names, passages);
    return { role: m.role === "assistant" ? "model" : "user", parts: own ? own.parts.map((p) => (p.thoughtSignature && own.model !== model ? { ...p, thoughtSignature: FOREIGN } : p)) : parts };
  });
  // Text tasks declare every tool for Claude's cache; here the one that is wanted is asked for directly.
  const tools = call.expect === null ? [] : (call.tools ?? []).filter((x) => !call.expect || x.name === call.expect);
  const system = [...call.system.map((s) => s.text), ...(passages.known.size || tools.some((x) => x.name === "search_library") ? [CITE_RULE] : [])];
  const body = {
    systemInstruction: { parts: system.map((text) => ({ text })) },
    contents,
    ...(tools.length
      ? {
          tools: [{ functionDeclarations: tools.map((x) => ({ name: x.name, description: x.description, parametersJsonSchema: schemaFor(x.input_schema) })) }],
          toolConfig: { functionCallingConfig: call.expect ? { mode: "ANY", allowedFunctionNames: [call.expect] } : { mode: "AUTO" } },
        }
      : {}),
    generationConfig: { maxOutputTokens: Math.min(65_536, call.maxTokens), thinkingConfig: { thinkingLevel: call.effort } },
  };
  return { body, passages: passages.known };
}

/* ---------- answer ---------- */

/** The sentence of the passage that shares most words with what was just written. Always the document's own words. */
function quoteFor(passage: string, written: string): string {
  const words = (s: string) => new Set(s.toLowerCase().match(/[\p{L}\d]{4,}/gu) ?? []);
  const wanted = words(written.slice(-300));
  let best = "";
  let score = -1;
  for (const sentence of passage.split(/(?<=[.!?])\s+|\n+/)) {
    const hits = [...words(sentence)].filter((w) => wanted.has(w)).length;
    if (sentence.trim() && hits > score) [best, score] = [sentence.trim(), hits];
  }
  return best;
}

const MARK = /\s*\[(S\d+(?:\s*[,;]\s*S\d+)*)\]/;
/** The end of the text so far might still become a mark, so it waits for the next piece. */
const MAYBE = /\s*(?:\[(?:S[\dS,;\s]*)?)?$/;

/** Replays Gemini's text as the events Claude would have sent, with [S1] marks turned into citations. */
export class Replay {
  private buffer = "";
  private index = -1;
  private open = false;
  text = "";
  constructor(
    private readonly passages: Map<string, { source: string; text: string }>,
    private readonly call: Pick<Call, "onEvent" | "onText">,
  ) {}
  push(delta: string) {
    this.buffer += delta;
    for (let m = MARK.exec(this.buffer); m; m = MARK.exec(this.buffer)) {
      this.emit(this.buffer.slice(0, m.index));
      this.buffer = this.buffer.slice(m.index + m[0].length);
      this.cite(m[1]!.split(/[,;]/).map((s) => s.trim()));
    }
    const keep = MAYBE.exec(this.buffer)?.[0].length ?? 0;
    this.emit(this.buffer.slice(0, this.buffer.length - keep));
    this.buffer = this.buffer.slice(this.buffer.length - keep);
  }
  end() {
    this.emit(this.buffer);
    this.buffer = "";
    this.close();
  }
  private event(event: unknown) {
    this.call.onEvent?.(event as BetaRawMessageStreamEvent);
  }
  private emit(text: string) {
    if (!text) return;
    if (!this.open) {
      this.open = true;
      this.event({ type: "content_block_start", index: ++this.index, content_block: { type: "text", text: "", citations: [] } });
    }
    this.text += text;
    this.event({ type: "content_block_delta", index: this.index, delta: { type: "text_delta", text } });
    this.call.onText?.(text);
  }
  private cite(refs: string[]) {
    // A ref that was never handed out is dropped, so no source can be made up.
    const found = refs.flatMap((r) => this.passages.get(r) ?? []);
    if (!found.length || !this.open) return;
    for (const p of found) {
      this.event({ type: "content_block_delta", index: this.index, delta: { type: "citations_delta", citation: { type: "search_result_location", source: p.source, cited_text: quoteFor(p.text, this.text) } } });
    }
    this.close();
  }
  private close() {
    if (this.open) this.event({ type: "content_block_stop", index: this.index });
    this.open = false;
  }
}

async function* chunks(body: ReadableStream<Uint8Array>): AsyncGenerator<Chunk> {
  const decoder = new TextDecoder();
  let rest = "";
  for await (const bytes of body as unknown as AsyncIterable<Uint8Array>) {
    rest += decoder.decode(bytes, { stream: true });
    const lines = rest.split(/\r?\n/);
    rest = lines.pop()!;
    for (const line of lines) if (line.startsWith("data:")) yield JSON.parse(line.slice(5)) as Chunk;
  }
  if (rest.startsWith("data:")) yield JSON.parse(rest.slice(5)) as Chunk;
}

const REFUSED = new Set(["SAFETY", "RECITATION", "BLOCKLIST", "PROHIBITED_CONTENT", "SPII", "LANGUAGE"]);

/* ---------- limits ---------- */

/** Keys and models whose free quota for today is used up, and until when they are skipped. */
const spent = new Map<string, number>();
const MINUTE = 60_000;

/** The free tier allows few requests a minute, so background work goes out two at a time. */
let running = 0;
const queue: (() => void)[] = [];
async function slot<T>(work: () => Promise<T>): Promise<T> {
  if (running >= 2) await new Promise<void>((next) => queue.push(next));
  else running++;
  try {
    return await work();
  } finally {
    const next = queue.shift();
    if (next) next();
    else running--;
  }
}

const pause = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const stop = () => (clearTimeout(timer), reject(new Anthropic.APIUserAbortError()));
    const timer = setTimeout(() => (signal?.removeEventListener("abort", stop), resolve()), ms);
    if (signal?.aborted) stop();
    else signal?.addEventListener("abort", stop, { once: true });
  });

const reasonOf = (f: Failure) => f.details?.find((d) => d.reason)?.reason;

export function explainGemini(status: number, f: Failure): AppError {
  const reason = reasonOf(f);
  const message = f.message ?? `HTTP ${status}`;
  if (reason === "FREE_TIER_VERIFICATION_REQUIRED" || /must be verified/i.test(message)) {
    const link = /https:\/\/aistudio\.google\.com\/verify\S*?(?=[.,]?\s|$)/.exec(message)?.[0] ?? "https://aistudio.google.com/projects";
    return new AppError(409, "bad_ai_key", `Google meminta proyek Anda diverifikasi dulu dengan HP: ${link}`, `Google wants you to verify your project with a phone first: ${link}`);
  }
  if (status === 401) return new AppError(409, "bad_ai_key", "Google belum mengenali kunci ini. Kunci baru perlu sekitar satu menit untuk aktif; tunggu, lalu coba lagi.", "Google does not know this key yet. A new key takes about a minute to become active; wait, then try again.");
  if (reason === "API_KEY_INVALID" || /API key/i.test(message)) return new AppError(409, "bad_ai_key", "Kunci Gemini ditolak. Periksa atau ganti kuncinya di Pengaturan.", "The Gemini key was rejected. Check or replace it in Settings.");
  if (/location is not supported/i.test(message)) return new AppError(409, "model_unavailable", "Google tidak menyediakan Gemini untuk lokasi server JARVIS ini.", "Google does not offer Gemini at the location of this JARVIS server.");
  if (status === 403) return new AppError(409, "bad_ai_key", `Google menolak akses kunci ini: ${message}`, `Google denied access for this key: ${message}`);
  if (status === 404) return new AppError(409, "model_unavailable", "Model ini tidak tersedia untuk kunci Anda. Pilih model lain di Pengaturan.", "This model is not available for your key. Choose another in Settings.");
  if (status === 429)
    return new AppError(429, "rate_limited", "Kuota gratis Gemini sedang habis. Coba lagi nanti; kuota harian diisi ulang sekitar pukul 14.00–15.00 WIB.", "The free Gemini quota is used up for now. Try again later; the daily quota is refilled at midnight Pacific time.");
  if (status >= 500) return new AppError(503, "ai_busy", "Layanan Gemini sedang sibuk. Coba lagi sebentar lagi.", "Gemini is busy right now. Try again shortly.");
  return new AppError(502, "ai_error", `Gemini menolak permintaan: ${message}`, `Gemini refused the request: ${message}`);
}

const offline = () => new AppError(503, "ai_offline", "Tidak dapat menghubungi Gemini. Periksa koneksi internet server JARVIS.", "Can't reach Gemini. Check the internet connection of the JARVIS server.");

async function post(key: string, model: string, body: unknown, signal?: AbortSignal): Promise<Response | { status: number; failure: Failure }> {
  let response: Response;
  try {
    response = await fetch(`${env.geminiBaseUrl}/models/${model}:streamGenerateContent?alt=sse`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify(body),
      signal,
    });
  } catch {
    if (signal?.aborted) throw new Anthropic.APIUserAbortError();
    throw offline();
  }
  if (response.ok && response.body) return response;
  const raw = (await response.json().catch(() => ({}))) as { error?: Failure } | { error?: Failure }[];
  return { status: response.status, failure: (Array.isArray(raw) ? raw[0]?.error : raw.error) ?? {} };
}

/** Finds a model that still has quota. Someone who is waiting for an answer gets the next model at once. */
async function connect(call: Call, key: string, wanted: string): Promise<{ response: Response; model: string; passages: ReturnType<typeof buildRequest>["passages"] }> {
  const waiting = call.task === "chat" || call.task === "voice" || call.task === "relation";
  const chain = [wanted, ...FREE_CHAIN.filter((m) => m !== wanted)];
  let last = new AppError(429, "rate_limited", "", "");
  for (const model of chain) {
    if ((spent.get(key + model) ?? 0) > Date.now()) {
      last = explainGemini(429, {});
      continue;
    }
    const { body, passages } = buildRequest(call, model);
    for (let attempt = 0; ; attempt++) {
      const got = await post(key, model, body, call.signal);
      if (got instanceof Response) return { response: got, model, passages };
      const { status, failure } = got;
      last = explainGemini(status, failure);
      if (status === 429) {
        const daily = failure.details?.some((d) => d.violations?.some((v) => /PerDay/i.test(v.quotaId ?? "")));
        if (daily) {
          spent.set(key + model, Date.now() + 60 * MINUTE);
          break;
        }
        const seconds = Number.parseFloat(failure.details?.find((d) => d.retryDelay)?.retryDelay ?? "") || 2 ** (attempt + 2);
        if (attempt >= (waiting ? 0 : 4) || seconds > 90) break;
        await pause(seconds * 1000 + Math.random() * 1000, call.signal);
      } else if (status >= 500) {
        if (attempt >= 2) break;
        await pause(1000 * 2 ** attempt + Math.random() * 500, call.signal);
      } else if (status === 404) break;
      else throw last;
    }
  }
  throw last;
}

export async function runGemini(call: Call, key: string, wanted: string): Promise<BetaMessage> {
  const work = () => request(call, key, wanted);
  return call.task === "chat" || call.task === "voice" ? work() : slot(work);
}

async function request(call: Call, key: string, wanted: string): Promise<BetaMessage> {
  const { response, model, passages } = await connect(call, key, wanted);
  const replay = new Replay(passages, call);
  const parts: Part[] = [];
  let finish = "";
  let usage: NonNullable<Chunk["usageMetadata"]> = {};
  try {
    for await (const chunk of chunks(response.body!)) {
      usage = chunk.usageMetadata ?? usage;
      if (chunk.promptFeedback?.blockReason) finish = "SAFETY";
      const candidate = chunk.candidates?.[0];
      finish = candidate?.finishReason ?? finish;
      for (const part of candidate?.content?.parts ?? []) {
        parts.push(part);
        if (part.text && !part.thought) replay.push(part.text);
      }
    }
  } catch {
    if (call.signal?.aborted) throw new Anthropic.APIUserAbortError();
    throw offline();
  }
  replay.end();

  const schemas = new Map(call.tools?.map((x) => [x.name, x.input_schema]));
  const calls = parts.flatMap((p) => (p.functionCall ? [p.functionCall] : []));
  // Results refer to a call by its id, so one without gets its own.
  for (const c of calls) c.id ??= newId("call");
  const content = [
    ...(replay.text ? [{ type: "text", text: replay.text, citations: null }] : []),
    ...calls.map((c) => ({ type: "tool_use", id: c.id!, name: c.name, input: argsBack(c.args ?? {}, schemas.get(c.name)) })),
  ] as BetaMessage["content"];
  originals.set(content, { model, parts });
  const stop = REFUSED.has(finish) ? "refusal" : finish === "MAX_TOKENS" ? "max_tokens" : finish === "MALFORMED_FUNCTION_CALL" ? "schema_enforcement_failed" : calls.length ? "tool_use" : "end_turn";
  if (!finish && !content.length) throw offline();
  const cached = usage.cachedContentTokenCount ?? 0;
  return {
    id: newId("msg"),
    type: "message",
    role: "assistant",
    model,
    content,
    stop_reason: stop,
    usage: {
      input_tokens: Math.max(0, (usage.promptTokenCount ?? 0) - cached),
      output_tokens: (usage.candidatesTokenCount ?? 0) + (usage.thoughtsTokenCount ?? 0),
      cache_read_input_tokens: cached,
      cache_creation_input_tokens: 0,
    },
  } as unknown as BetaMessage;
}

/** Looking up a model does not show whether the free tier is open to this key, so a very small question is asked. */
export async function testGeminiKey(key: string): Promise<void> {
  const body = { contents: [{ role: "user", parts: [{ text: "Balas: siap" }] }], generationConfig: { maxOutputTokens: 200, thinkingConfig: { thinkingLevel: "low" } } };
  let result = await post(key, FREE_CHAIN[0]!, body, AbortSignal.timeout(30_000)).catch(() => {
    throw offline();
  });
  // One model may be busy or missing while the key itself is fine.
  if (!(result instanceof Response) && (result.status === 404 || result.status >= 500)) result = await post(key, FREE_CHAIN.at(-1)!, body, AbortSignal.timeout(30_000));
  if (result instanceof Response) return void (await result.body?.cancel());
  if (result.status !== 429) throw explainGemini(result.status, result.failure);
}
