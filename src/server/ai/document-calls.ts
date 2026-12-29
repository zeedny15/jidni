import type { BetaContentBlockParam, BetaMessageParam, BetaTextBlockParam } from "@anthropic-ai/sdk/resources/beta/messages/messages";
import { AppError } from "../errors";
import { runAi } from "./client";
import { TEACHER } from "./prompts";
import { fitsWhole, outlineText, pagesText, wholeText, type Source } from "./source";
import { DOCUMENT_TOOLS, SUBMIT, type SubmitKey, type Submitted } from "./tools";

const SYSTEM: BetaTextBlockParam[] = [{ type: "text", text: TEACHER }];
/** One level for all document calls; a different one would miss the cached document. */
const EFFORT = "medium" as const;

/** The document as seen by one request: complete when it fits, otherwise its outline plus the pages at hand. */
export function documentBlocks(source: Source, pages: number[] = []): BetaContentBlockParam[] {
  const cache = { type: "ephemeral", ttl: "1h" } as const;
  if (fitsWhole(source)) return [{ type: "text", text: wholeText(source), cache_control: cache }];
  const wanted = new Set(pages.flatMap((p) => [p, p + 1]));
  return [
    { type: "text", text: outlineText(source), cache_control: cache },
    { type: "text", text: `Pages this task draws on:\n${pagesText(source, wanted)}` },
  ];
}

interface Options {
  task: string;
  signal?: AbortSignal;
  maxTokens?: number;
}

/** Asks for a structured result through a submit tool, with one retry when the model answers in prose or with a wrong shape. */
export async function submit<K extends SubmitKey>(
  key: K,
  context: BetaContentBlockParam[],
  instruction: string,
  options: Options,
): Promise<Submitted<K>> {
  const { name, schema } = SUBMIT[key];
  const messages: BetaMessageParam[] = [{ role: "user", content: [...context, { type: "text", text: instruction }] }];
  for (let attempt = 0; ; attempt++) {
    let problem: string;
    try {
      const message = await runAi({
        task: options.task,
        system: SYSTEM,
        messages,
        tools: DOCUMENT_TOOLS,
        expect: name,
        effort: EFFORT,
        maxTokens: options.maxTokens ?? 48_000,
        signal: options.signal,
      });
      const calls = message.content.filter((b) => b.type === "tool_use");
      const call = message.stop_reason === "tool_use" ? calls.find((b) => b.name === name) : undefined;
      const parsed = schema.safeParse(call?.input);
      if (parsed.success) return parsed.data as Submitted<K>;
      if (attempt >= 1) throw badShape();
      problem = call ? `The input did not match the schema: ${parsed.error.issues[0]?.message}. ` : "";
      messages.push({ role: "assistant", content: message.content });
      messages.push({
        role: "user",
        content: [
          ...calls.map((c) => ({ type: "tool_result" as const, tool_use_id: c.id, is_error: true, content: problem || `Use ${name} for this task.` })),
          { type: "text", text: `${problem}Hand in the complete result with ${name} now.` },
        ],
      });
    } catch (error) {
      if (error instanceof AppError && error.code === "bad_shape" && attempt === 0) continue;
      throw error;
    }
  }
}

const badShape = () =>
  new AppError(502, "bad_shape", "Layanan AI mengembalikan data yang tidak lengkap. Coba lagi.", "The AI service returned incomplete data. Try again.");

/** Asks for running text, streamed as it is written. */
export async function write(
  context: BetaContentBlockParam[],
  instruction: string,
  options: Options & { onText?: (delta: string) => void },
): Promise<string> {
  const message = await runAi({
    task: options.task,
    system: SYSTEM,
    messages: [{ role: "user", content: [...context, { type: "text", text: instruction }] }],
    tools: DOCUMENT_TOOLS,
    expect: null,
    effort: EFFORT,
    maxTokens: options.maxTokens ?? 24_000,
    signal: options.signal,
    onText: options.onText,
  });
  const text = message.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("").trim();
  if (!text) throw badShape();
  return text;
}
