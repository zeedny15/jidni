// A stand-in for the Gemini API, used by the test suite only. It enforces the
// documented rules JARVIS must respect and gives the same fixed answers as the
// Claude stand-in. It says nothing about answer quality.
import { createServer } from "node:http";
import { answer } from "./claude.mjs";

export const GEMINI_KEY = "AIza-uji-gratis";
const FREE = ["gemini-helium", "gemini-4-hydrogen", "gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];
const signature = (model) => `ttd:${model}`;

function violation(body, model) {
  const config = body.generationConfig ?? {};
  if (config.temperature !== undefined || config.topP !== undefined || config.topK !== undefined) return "sampling parameters are deprecated";
  if (!["low", "medium", "high"].includes(config.thinkingConfig?.thinkingLevel)) return "unsupported thinking level";
  if (config.maxOutputTokens > 65536) return "max output tokens exceeded";
  if (body.contents.at(-1).role !== "user") return "the last turn must come from the user";
  for (const t of body.tools ?? []) for (const f of t.functionDeclarations) if (/"enum":\[[^\]]*""/.test(JSON.stringify(f))) return "enum: cannot be empty";
  const names = (body.tools ?? []).flatMap((t) => t.functionDeclarations.map((f) => f.name));
  for (const n of body.toolConfig?.functionCallingConfig?.allowedFunctionNames ?? []) if (!names.includes(n)) return "unknown allowed function";
  // Every step of the current turn must carry the signature it was given.
  let start = body.contents.length - 1;
  while (start > 0 && !(body.contents[start].role === "user" && body.contents[start].parts.some((p) => p.text))) start--;
  for (const c of body.contents.slice(start)) {
    const first = c.parts.find((p) => p.functionCall);
    if (c.role === "model" && first && ![signature(model), "skip_thought_signature_validator"].includes(first.thoughtSignature)) return "Function call is missing a thought_signature";
  }
  for (let i = 1; i < body.contents.length; i++) {
    const asked = body.contents[i - 1].parts.filter((p) => p.functionCall).map((p) => p.functionCall.id);
    const given = body.contents[i].parts.filter((p) => p.functionResponse).map((p) => p.functionResponse.id);
    if (asked.join() !== given.join()) return "function responses must match the function calls";
  }
  return null;
}

/** The request in the shape the shared answers are written for. */
const PASSAGE = /^<passage ref="(S\d+)" title="([^"]*)">\n([\s\S]*)\n<\/passage>$/;
const blockOf = (text) => {
  const m = PASSAGE.exec(text);
  return m ? { type: "search_result", source: m[1], title: m[2], content: [{ type: "text", text: m[3] }] } : { type: "text", text };
};
const claudeShape = (body) => ({
  messages: body.contents.map((c) => ({
    role: c.role === "model" ? "assistant" : "user",
    content: c.parts.flatMap((p) => {
      if (p.text) return [blockOf(p.text)];
      if (p.functionResponse) return [{ type: "tool_result", content: (p.functionResponse.response.result ?? "").split(/\n\n(?=<passage )/).map(blockOf) }];
      return [];
    }),
  })),
});

export function startGeminiStub(port = 0) {
  const requests = [];
  const state = { failNext: null, delay: 0, spent: [], verify: false };
  const server = createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const fail = (code, status, message, details = []) => res.writeHead(code, { "content-type": "application/json" }).end(JSON.stringify([{ error: { code, message, status, details } }]));
    if (req.headers["x-goog-api-key"] !== GEMINI_KEY) return fail(400, "INVALID_ARGUMENT", "API key not valid. Please pass a valid API key.", [{ reason: "API_KEY_INVALID" }]);
    if (state.verify) return fail(403, "PERMISSION_DENIED", "Your project must be verified. Visit https://aistudio.google.com/verify?project=uji.", [{ reason: "FREE_TIER_VERIFICATION_REQUIRED" }]);
    const model = /\/models\/([^:]+):streamGenerateContent\?alt=sse$/.exec(req.url)?.[1];
    if (!FREE.includes(model)) return fail(404, "NOT_FOUND", "model not found");
    const body = JSON.parse(raw);
    requests.push({ model, ...body });
    const broken = violation(body, model);
    if (broken) return fail(400, "INVALID_ARGUMENT", broken);
    if (state.spent.includes(model)) return fail(429, "RESOURCE_EXHAUSTED", "You exceeded your current quota.", [{ violations: [{ quotaId: "GenerateRequestsPerDayPerProjectPerModel-FreeTier" }] }]);
    if (state.failNext) {
      const { status, details } = state.failNext;
      state.failNext = null;
      return fail(status, "SIMULATED", "simulated", details);
    }
    if (state.delay) await new Promise((r) => setTimeout(r, state.delay));
    const { blocks } = answer(claudeShape(body));
    const parts = [];
    for (const b of blocks) {
      if (b.type === "tool_use") parts.push({ functionCall: { id: `fc_${requests.length}_${parts.length}`, name: b.name, args: b.input }, ...(parts.some((p) => p.functionCall) ? {} : { thoughtSignature: signature(model) }) });
      // Marks arrive cut in the middle, and one refers to a passage that was never sent.
      else for (const text of (b.text + (b.citations ?? []).map((c) => ` [${c.source}] [S99]`).join("")).match(/[\s\S]{1,7}/g) ?? []) parts.push({ text });
    }
    if (!parts.some((p) => p.functionCall)) parts.push({ text: "", thoughtSignature: signature(model) });
    res.writeHead(200, { "content-type": "text/event-stream" });
    parts.forEach((part, i) => {
      const last = i === parts.length - 1;
      const chunk = { candidates: [{ content: { role: "model", parts: [part] }, ...(last ? { finishReason: "STOP" } : {}) }], usageMetadata: { promptTokenCount: 1000, candidatesTokenCount: 200, thoughtsTokenCount: 50, cachedContentTokenCount: 0 } };
      res.write(`data: ${JSON.stringify(chunk)}\r\n\r\n`);
    });
    res.end();
  });
  return new Promise((resolve) =>
    server.listen(port, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${server.address().port}/v1beta`, requests, state, close: () => new Promise((r) => server.close(r)) })),
  );
}
