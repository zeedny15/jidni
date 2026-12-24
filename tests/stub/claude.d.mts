export interface ClaudeStub {
  url: string;
  // Raw request bodies, inspected freely by the tests.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  requests: any[];
  state: { failNext: { status: number; type: string } | null; delay: number };
  close(): Promise<void>;
}
export function startClaudeStub(port?: number): Promise<ClaudeStub>;
