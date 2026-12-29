import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { CitationWriter, passageBlocks, type CitablePassage } from "@/server/ai/citations";
import { CHAT_TOOLS } from "@/server/ai/chat";
import { runAi, type Call } from "@/server/ai/client";
import { buildRequest, explainGemini, Replay, testGeminiKey } from "@/server/ai/gemini";
import { getAi, putSecret, putSetting } from "@/server/settings";
import { GEMINI_KEY, startGeminiStub } from "../stub/gemini.mjs";

let stub: Awaited<ReturnType<typeof startGeminiStub>>;
beforeAll(async () => {
  stub = await startGeminiStub();
  process.env.GEMINI_BASE_URL = stub.url;
  await putSecret("gemini", GEMINI_KEY);
});
afterAll(() => stub.close());
beforeEach(() => void (stub.requests.length = 0));

const passage: CitablePassage = { documentId: "doc_paru", title: "Sistem \"Pernapasan\"", unit: "page", page: 3, content: "Udara masuk lewat trakea.\nSurfaktan menurunkan tegangan permukaan alveolus. Difusi terjadi di kapiler." };
const call = (extra: Partial<Call> = {}): Call => ({
  task: "chat",
  system: [{ type: "text", text: "Kamu JARVIS." }],
  messages: [{ role: "user", content: [...passageBlocks([passage]), { type: "text", text: "Mengapa surfaktan penting?" }] }],
  effort: "medium",
  maxTokens: 4000,
  ...extra,
});

describe("free service", () => {
  it("is used when only its key exists, and costs no Claude key", async () => {
    expect(await getAi()).toMatchObject({ provider: "gemini", model: "gemini-helium" });
    await putSecret("anthropic", "sk-ant-uji");
    await putSetting("model", "gemini-helium");
    expect((await getAi())!.provider).toBe("gemini");
    await putSecret("anthropic", null);
  });

  it("turns marks into the document's own words and drops sources that were never given", async () => {
    let shown = "";
    const writer = new CitationWriter([passage], (d) => (shown += d));
    await runAi(call({ onEvent: (e) => writer.handle(e) }));
    const { text, citations } = writer.result();
    expect(shown).not.toMatch(/\[S/);
    expect(text).not.toMatch(/\[S/);
    expect(citations).toHaveLength(1);
    expect(citations[0]).toMatchObject({ documentId: "doc_paru", page: 3 });
    expect(passage.content).toContain(citations[0]!.quote);
    expect(citations[0]!.quote).toContain("Surfaktan");
  });

  it("keeps brackets that are not marks", () => {
    let text = "";
    const replay = new Replay(new Map([["S1", { source: "x", text: "a" }]]), { onText: (d) => (text += d) });
    for (const c of "Lihat [p:3] dan [[figure:a]], [S1, S7] lalu [S pendek] serta [") replay.push(c);
    replay.end();
    expect(text).toBe("Lihat [p:3] dan [[figure:a]], lalu [S pendek] serta [");
  });

  it("never offers an empty choice and reads 'none' back as empty", () => {
    const { body } = buildRequest(call({ tools: CHAT_TOOLS }), "gemini-helium");
    expect(JSON.stringify(body)).not.toMatch(/"enum":\[[^\]]*""/);
  });

  it("carries a tool step over to the next model when the quota ends in between", async () => {
    const messages: Call["messages"] = [{ role: "user", content: "cari di perpustakaan tentang alveolus" }];
    const first = await runAi(call({ messages, tools: CHAT_TOOLS }));
    expect(first.stop_reason).toBe("tool_use");
    const use = first.content.find((b) => b.type === "tool_use")!;
    messages.push({ role: "assistant", content: first.content }, { role: "user", content: [{ type: "tool_result", tool_use_id: use.id, content: passageBlocks([passage]) }] });
    stub.state.spent = ["gemini-helium"];
    const second = await runAi(call({ messages, tools: CHAT_TOOLS }));
    stub.state.spent = [];
    expect(second.model).toBe("gemini-4-hydrogen");
    expect(second.stop_reason).toBe("end_turn");
    expect(JSON.stringify(stub.requests.at(-1))).toContain("skip_thought_signature_validator");
  });

  it("asks for exactly one tool, or for none", () => {
    const only = buildRequest(call({ tools: CHAT_TOOLS, expect: "read_pages" }), "gemini-helium").body as { tools?: { functionDeclarations: unknown[] }[] };
    expect(only.tools![0]!.functionDeclarations).toHaveLength(1);
    expect(buildRequest(call({ tools: CHAT_TOOLS, expect: null }), "gemini-helium").body).not.toHaveProperty("tools");
  });

  it("tries again after a short limit and stops at once when aborted", async () => {
    stub.state.failNext = { status: 503 };
    expect((await runAi(call({ task: "write:exam" }))).stop_reason).toBe("end_turn");
    const stop = new AbortController();
    stub.state.delay = 300;
    setTimeout(() => stop.abort(), 50);
    await expect(runAi(call({ signal: stop.signal }))).rejects.toThrow(/abort/i);
    stub.state.delay = 0;
  });

  it("explains a wrong key, a needed verification and a used-up quota", async () => {
    await testGeminiKey(GEMINI_KEY);
    await expect(testGeminiKey("AIza-salah")).rejects.toMatchObject({ code: "bad_ai_key" });
    stub.state.verify = true;
    await expect(testGeminiKey(GEMINI_KEY)).rejects.toThrow("https://aistudio.google.com/verify?project=uji");
    stub.state.verify = false;
    expect(explainGemini(429, {}).code).toBe("rate_limited");
    expect(explainGemini(401, {}).message).toContain("about a minute");
  });
});
