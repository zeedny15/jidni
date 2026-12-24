import { readFile } from "node:fs/promises";
import { asc, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { figureIdsIn, pagesIn } from "@/lib/content";
import type { JobStatus } from "@/lib/types";
import { converse, type ChatEvent } from "@/server/ai/chat";
import { getSections, rewriteSection } from "@/server/ai/generate";
import { findPair, graphOf } from "@/server/ai/graph";
import { getDb, t } from "@/server/db/client";
import { storeUpload } from "@/server/documents/ingest";
import { control, getJob, resumeBlocked, startGeneration, startPipeline } from "@/server/pipeline/runner";
import { putSecret, putSetting } from "@/server/settings";
import { startClaudeStub } from "../stub/claude.mjs";

let stub: Awaited<ReturnType<typeof startClaudeStub>>;
const upload = async (name: string) => (await storeUpload(await readFile(`tests/fixtures/${name}`), name, null)).document;

async function settle(id: string, until: JobStatus[] = ["done", "failed", "blocked", "awaiting", "cancelled"]) {
  for (let i = 0; i < 400; i++) {
    const job = await getJob(id);
    if (until.includes(job.status)) return job;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error("job did not settle");
}

beforeAll(async () => {
  stub = await startClaudeStub();
  process.env.ANTHROPIC_BASE_URL = stub.url;
  await putSetting("search", "off");
});
afterAll(() => stub.close());

describe("automatic mode", () => {
  let documentId = "";
  it("reads the document without a key, then waits; continues once a key is saved", async () => {
    const document = await upload("kardio.pdf");
    documentId = document.id;
    const job = await startPipeline(document.id);
    const blocked = await settle(job.id);
    expect(blocked.status).toBe("blocked");
    expect(blocked.steps.filter((s) => s.status === "done").map((s) => s.key)).toEqual(["extract", "structure", "index"]);
    expect(blocked.steps.find((s) => s.key === "ocr")!.status).toBe("skipped");

    await putSecret("anthropic", "sk-ant-uji");
    expect(await resumeBlocked()).toBe(1);
    const done = await settle(job.id);
    expect(done.error).toBeNull();
    expect(done.status).toBe("done");
    expect(done.steps.every((s) => s.status === "done" || s.status === "skipped")).toBe(true);
  });

  it("creates every study material and never invents figures or pages", async () => {
    const db = await getDb();
    const artifacts = await db.select().from(t.artifacts).where(eq(t.artifacts.documentId, documentId)).orderBy(asc(t.artifacts.createdAt));
    expect(artifacts.map((a) => [a.kind, a.mode, a.status])).toEqual([
      ["summary", "comprehensive", "ready"],
      ["summary", "narrative", "ready"],
      ["mindmap", null, "ready"],
      ["flashcards", null, "ready"],
      ["quiz", null, "ready"],
    ]);
    const figures = new Set((await db.select().from(t.figures).where(eq(t.figures.documentId, documentId))).map((f) => f.id));
    for (const a of artifacts.slice(0, 2)) {
      const sections = await getSections(a.id);
      expect(sections).toHaveLength(3);
      const text = sections.map((s) => s.content).join("\n");
      expect(figureIdsIn(text)).toHaveLength(1);
      for (const id of figureIdsIn(text)) expect(figures.has(id)).toBe(true);
      expect(Math.max(...pagesIn(text))).toBeLessThanOrEqual(4);
    }
    expect(artifacts[4]!.data.questions).toHaveLength(10);
    expect(await db.select().from(t.cards).where(eq(t.cards.artifactId, artifacts[3]!.id))).toHaveLength(20);
  });

  it("sends the same cached document prefix in every request", () => {
    const withDocument = stub.requests.filter((r) => JSON.stringify(r.messages[0]).includes('scope=\\"complete\\"'));
    expect(withDocument.length).toBeGreaterThan(8);
    const prefix = (r: (typeof withDocument)[number]) => JSON.stringify([r.tools, r.system, r.messages[0].content[0], r.output_config, r.model]);
    expect(new Set(withDocument.map(prefix)).size).toBe(1);
    expect(withDocument[0]!.messages[0].content[0].cache_control).toEqual({ type: "ephemeral", ttl: "1h" });
  });

  it("connects concepts across documents", async () => {
    const second = await upload("otot.docx");
    const job = await startPipeline(second.id, { steps: ["graph"] });
    expect((await settle(job.id)).status).toBe("done");
    const graph = await graphOf();
    expect(graph.concepts).toHaveLength(3);
    const ventricle = graph.concepts.find((c) => c.name === "Ventrikel kiri")!;
    expect(new Set(graph.mentions.filter((m) => m.conceptId === ventricle.id).map((m) => m.documentId)).size).toBe(2);
    const far = await findPair(graph.concepts.find((c) => c.name === "Sistol")!.id, graph.concepts.find((c) => c.name === "Tahanan sistemik")!.id);
    expect(far.path).toHaveLength(2);
  });
});

describe("a document about the respiratory system", () => {
  it("is read, understood and taught in full, without borrowing from another organ system", async () => {
    const { document } = await storeUpload(await readFile("assets/samples/sistem-pernapasan.pdf"), "Sistem Pernapasan.pdf", null);
    const before = stub.requests.length;
    const done = await settle((await startPipeline(document.id)).id);
    expect(done.error).toBeNull();
    expect(done.status).toBe("done");

    // Physiology, pathology and disease all reach Claude, with every page, table and picture.
    const sent = stub.requests.slice(before).map((r) => JSON.stringify(r.messages[0])).find((m) => m.includes('scope=\\"complete\\"'))!;
    for (const page of [1, 2, 3, 4, 5, 6, 7, 8]) expect(sent).toContain(`<page n=\\"${page}\\"`);
    for (const part of ["Fisiologi Pernapasan", "Kapasitas residu fungsional", "Vasokonstriksi hipoksik", "Patologi Paru", "Hepatisasi merah", "nekrosis kaseosa", "Penyakit Sistem Pernapasan", "Reversibilitas", "kriteria Light", "Karsinoma sel kecil"]) expect(sent).toContain(part);
    expect(sent.match(/<figure id=/g)!.length).toBeGreaterThanOrEqual(5);

    const db = await getDb();
    const made = await db.select().from(t.artifacts).where(eq(t.artifacts.documentId, document.id));
    expect(made.map((a) => a.kind).sort()).toEqual(["flashcards", "mindmap", "quiz", "summary", "summary"]);
    for (const a of made) expect(a.title.toLowerCase()).not.toContain("jantung");
    const graph = await graphOf([document.id]);
    expect(graph.concepts.map((c) => c.name).sort()).toEqual(["Emfisema", "Pertukaran gas", "Surfaktan"]);
  });

  it("can be limited to one part, such as the pathology", async () => {
    const db = await getDb();
    const document = (await db.select().from(t.documents)).find((d) => d.title.startsWith("Sistem Pernapasan"))!;
    const { job } = await startGeneration({ documentId: document.id, kind: "quiz", count: 5, focus: "Hanya bagian berikut: “BAB III Patologi Paru” (5–6)." });
    expect((await settle(job.id)).status).toBe("done");
    expect(JSON.stringify(stub.requests.at(-1)!.messages)).toContain("BAB III Patologi Paru” (5–6)");
  });
});

describe("semi-automatic mode", () => {
  it("waits for approval twice and makes only what was chosen", async () => {
    const document = await upload("siklus.pptx");
    const job = await startPipeline(document.id, { mode: "semi" });
    const first = await settle(job.id);
    expect(first.status).toBe("awaiting");
    expect(first.steps.find((s) => s.status === "awaiting")!.key).toBe("figures");
    await control(job.id, { action: "approve" });
    const second = await settle(job.id);
    expect(second.steps.find((s) => s.status === "awaiting")!.key).toBe("comprehensive");
    await control(job.id, { action: "approve", steps: ["quiz"], quizCount: 25 });
    const done = await settle(job.id);
    expect(done.status).toBe("done");
    expect(done.steps.filter((s) => s.status === "skipped").map((s) => s.key)).toContain("narrative");
    const db = await getDb();
    const made = await db.select().from(t.artifacts).where(eq(t.artifacts.documentId, document.id));
    expect(made.map((a) => a.kind)).toEqual(["quiz"]);
    expect(made[0]!.data.questions).toHaveLength(25);
  });
});

describe("failures", () => {
  it("reports a rejected request, keeps finished sections and resumes", async () => {
    const db = await getDb();
    const [document] = await db.select().from(t.documents).where(eq(t.documents.format, "pdf"));
    stub.state.failNext = { status: 402, type: "billing_error" };
    const { job, artifactId } = await startGeneration({ documentId: document!.id, kind: "summary", mode: "exam" });
    const failed = await settle(job.id);
    expect(failed.status).toBe("failed");
    expect(failed.error).toContain("Saldo Claude API");
    await control(job.id, { action: "resume" });
    expect((await settle(job.id)).status).toBe("done");
    expect((await getSections(artifactId)).every((s) => s.status === "ready")).toBe(true);
  });

  it("can be cancelled while running", async () => {
    const db = await getDb();
    const [document] = await db.select().from(t.documents).where(eq(t.documents.format, "pdf"));
    stub.state.delay = 400;
    const { job } = await startGeneration({ documentId: document!.id, kind: "module" });
    await settle(job.id, ["running"]);
    await new Promise((r) => setTimeout(r, 100));
    await control(job.id, { action: "cancel" });
    expect((await settle(job.id, ["cancelled", "done"])).status).toBe("cancelled");
    stub.state.delay = 0;
  });
});

describe("editing with JARVIS", () => {
  it("never overwrites the owner's edits without permission, and keeps a version", async () => {
    const db = await getDb();
    const [artifact] = await db.select().from(t.artifacts).where(eq(t.artifacts.mode, "narrative"));
    const [section] = await getSections(artifact!.id);
    await db.update(t.sections).set({ content: "Tulisan saya sendiri.", editedByUser: true }).where(eq(t.sections.id, section!.id));
    const input = { artifactId: artifact!.id, sectionId: section!.id, op: "simplify" as const, versionLabel: "uji", signal: new AbortController().signal, onText: () => {} };
    await expect(rewriteSection({ ...input, confirm: false })).rejects.toMatchObject({ code: "edited_by_user" });
    expect((await getSections(artifact!.id))[0]!.content).toBe("Tulisan saya sendiri.");
    const updated = await rewriteSection({ ...input, confirm: true });
    expect(updated.content).toContain("Versi baru");
    const [version] = await db.select().from(t.versions).where(eq(t.versions.artifactId, artifact!.id));
    expect(version!.snapshot[0]!.content).toBe("Tulisan saya sendiri.");
  });
});

describe("conversation", () => {
  const talk = async (text: string, extra: Partial<Parameters<typeof converse>[0]> = {}) => {
    const events: ChatEvent[] = [];
    await converse({ text, context: {}, voice: false, signal: new AbortController().signal, send: (e) => events.push(e), ...extra });
    const done = events.find((e) => e.type === "done");
    if (done?.type !== "done") throw new Error("no answer");
    return { events, message: done.message };
  };

  it("answers with verified citations and follow-up questions", async () => {
    const { message, events } = await talk("mengapa ventrikel kiri lebih tebal?");
    expect(message.content).toContain("[[cite:1]]");
    expect(message.content).not.toContain("followups");
    expect(message.citations[0]).toMatchObject({ page: expect.any(Number), title: expect.any(String) });
    expect(message.suggestions).toHaveLength(2);
    const streamed = events.flatMap((e) => (e.type === "text" ? [e.delta] : [])).join("");
    expect(streamed.trim()).toBe(message.content);
  });

  it("uses library search and app actions as tools", async () => {
    const found = await talk("cari di perpustakaan soal ventrikel");
    expect(found.events.some((e) => e.type === "activity" && e.tool === "search_library")).toBe(true);
    const acted = await talk("buatkan soal tentang katup");
    expect(acted.message.actions).toEqual([{ type: "generate_quiz", count: 5, focus: "katup jantung" }]);
  });

  it("knows the open page and selection, and can answer again", async () => {
    const db = await getDb();
    const [document] = await db.select().from(t.documents).where(eq(t.documents.format, "pdf"));
    const first = await talk("jelaskan bagian ini", { context: { documentId: document!.id, page: 2, selection: "katup atrioventrikular" } });
    const request = stub.requests.at(-1)!;
    const sent = JSON.stringify(request.messages.at(-1));
    expect(sent).toContain("katup atrioventrikular");
    expect(sent).toContain("showing page 2");
    expect(request.messages.at(-1).content[0]).toMatchObject({ type: "search_result", source: `jarvis://${document!.id}/2` });
    const again = await talk("", { conversationId: first.message.conversationId, retry: true });
    const rows = await db.select().from(t.messages).where(eq(t.messages.conversationId, first.message.conversationId));
    expect(rows.map((r) => r.role).sort()).toEqual(["assistant", "user"]);
    expect(again.message.id).not.toBe(first.message.id);
  });
});
