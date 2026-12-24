/** Claude models JARVIS can run on, with list prices in USD per million tokens. */
export interface ModelInfo {
  id: string;
  name: string;
  input: number;
  output: number;
  cacheRead: number;
  /** Prompts above 100K tokens cost this many times more. */
  longPromptFactor?: number;
  id_note: string;
  en_note: string;
}

export const MODELS: ModelInfo[] = [
  {
    id: "claude-opus-5-6",
    name: "Claude Opus 5.6",
    input: 4,
    output: 20,
    cacheRead: 0.2,
    id_note: "Kualitas tulisan dan penalaran terbaik untuk modul. Disarankan.",
    en_note: "Best writing and reasoning for study modules. Recommended.",
  },
  {
    id: "claude-sonnet-5-6",
    name: "Claude Sonnet 5.6",
    input: 2,
    output: 10,
    cacheRead: 0.1,
    id_note: "Separuh biaya Opus, tetap kuat untuk rangkuman panjang.",
    en_note: "Half the cost of Opus, still strong on long summaries.",
  },
  {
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
export const isKnownModel = (id: string) => MODELS.some((m) => m.id === id);
export const modelInfo = (id: string) => MODELS.find((m) => m.id === id) ?? MODELS[0]!;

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
