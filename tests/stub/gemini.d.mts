export interface GeminiStub {
  url: string;
  // Raw request bodies, inspected freely by the tests.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  requests: any[];
  state: { failNext: { status: number; details?: unknown[] } | null; delay: number; spent: string[]; verify: boolean };
  close(): Promise<void>;
}
export const GEMINI_KEY: string;
export function startGeminiStub(port?: number): Promise<GeminiStub>;
