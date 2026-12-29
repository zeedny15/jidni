export type Provider = "gemini" | "anthropic";

/** Models JARVIS can run on, with list prices in USD per million tokens. */
export interface ModelInfo {
  id: string;
  provider: Provider;
  name: string;
  input: number;
  output: number;
  cacheRead: number;
  /** Prompts above 100K tokens cost this many times more. */
  longPromptFactor?: number;
  id_note: string;
  en_note: string;
}

/** Gemini models Google lists as free of charge, best first. Each has its own quota, so the next one takes over when one runs out. */
export const FREE_CHAIN = ["gemini-helium", "gemini-4-hydrogen", "gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];
const free = { provider: "gemini" as const, input: 0, output: 0, cacheRead: 0 };

export const MODELS: ModelInfo[] = [
  { ...free, id: "gemini-helium", name: "Gemini Helium", id_note: "Gratis dan paling cerdas di paket gratis Google. Disarankan.", en_note: "Free, and the smartest on Google's free tier. Recommended." },
  { ...free, id: "gemini-4-hydrogen", name: "Gemini Hydrogen", id_note: "Gratis; cadangan bila kuota Helium habis.", en_note: "Free; the reserve for when Helium's quota runs out." },
  { ...free, id: "gemini-3.5-flash-lite", name: "Gemini 3.5 Flash-Lite", id_note: "Gratis dan paling ringan; penjelasan lebih ringkas.", en_note: "Free and lightest; explanations are thinner." },
  {
    provider: "anthropic",
    id: "claude-opus-5-6",
    name: "Claude Opus 5.6",
    input: 4,
    output: 20,
    cacheRead: 0.2,
    id_note: "Kualitas tulisan dan penalaran terbaik untuk modul. Disarankan.",
    en_note: "Best writing and reasoning for study modules. Recommended.",
  },
  {
    provider: "anthropic",
    id: "claude-sonnet-5-6",
    name: "Claude Sonnet 5.6",
    input: 2,
    output: 10,
    cacheRead: 0.1,
    id_note: "Separuh biaya Opus, tetap kuat untuk rangkuman panjang.",
    en_note: "Half the cost of Opus, still strong on long summaries.",
  },
  {
    provider: "anthropic",
    id: "claude-haiku-5-5",
    name: "Claude Haiku 5.5",
    input: 0.1,
    output: 0.5,
    cacheRead: 0.01,
    longPromptFactor: 5,
    id_note: "Paling hemat dan cepat; penjelasan lebih ringkas.",
    en_note: "Cheapest and fastest; explanations are thinner.",
  },
];

export const DEFAULT_MODEL = "claude-opus-5-6";
export const DEFAULT_FREE_MODEL = "gemini-helium";
export const isKnownModel = (id: string) => MODELS.some((m) => m.id === id);
export const modelInfo = (id: string): ModelInfo =>
  MODELS.find((m) => m.id === id) ?? (id.startsWith("gemini") ? { ...free, id, name: id, id_note: "", en_note: "" } : MODELS.find((m) => m.id === DEFAULT_MODEL)!);

export interface TokenCounts {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
}

/** Estimate from list prices; cache writes with a one-hour lifetime cost twice the input rate. */
export function estimateCost(model: string, u: TokenCounts): number {
  const m = modelInfo(model);
  const prompt = u.inputTokens + u.cacheReadTokens + u.cacheWriteTokens;
  const factor = prompt > 100_000 ? (m.longPromptFactor ?? 1) : 1;
  return (
    (factor * (u.inputTokens * m.input + u.outputTokens * m.output + u.cacheReadTokens * m.cacheRead + u.cacheWriteTokens * m.input * 2)) /
    1_000_000
  );
}
