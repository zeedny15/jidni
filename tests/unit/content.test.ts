import { describe, expect, it } from "vitest";
import { cleanSection, figureIdsIn, pagesIn, toSpeech } from "@/lib/content";
import { CitationWriter } from "@/server/ai/citations";
import { historyParams, splitFollowups, toAction, VisibleText } from "@/server/ai/chat";
import { splitBrief, toQuestion, toTree } from "@/server/ai/generate";
import { shortestPath } from "@/server/ai/graph";

const options = { title: "Siklus Jantung", figureIds: new Set(["fig_a", "fig_b"]), pageCount: 10 };

describe("generated text is checked against the document", () => {
  it("drops pictures that do not exist and repeats of the same picture", () => {
    const out = cleanSection("Teks. [[figure:fig_a]]\n\nLagi [[figure:fig_palsu]] dan [[figure:fig_a]].", options);
    expect(figureIdsIn(out)).toEqual(["fig_a"]);
    expect(out).toContain("Teks.\n\n[[figure:fig_a]]\n\nLagi");
  });
  it("drops pages outside the document and splits lists", () => {
    const out = cleanSection("Fakta [p:3, 5-6]. Karangan [p:99]. Rentang [p:9-40].", options);
    expect(out).toBe("Fakta [p:3][p:5-6]. Karangan. Rentang [p:9].");
    expect(pagesIn(out)).toEqual([3, 5, 6, 9]);
  });
  it("removes a repeated title, lowers headings and leaves code alone", () => {
    const out = cleanSection('## Siklus jantung\n\nIsi.\n\n# Sub\n\n```mermaid\nflowchart TD\n  A["x [p:99]"] --> B\n```', options);
    expect(out.startsWith("Isi.")).toBe(true);
    expect(out).toContain("### Sub");
    expect(out).toContain("[p:99]");
  });
  it("closes an unfinished diagram", () => {
    expect(cleanSection("```mermaid\nflowchart TD", options).match(/```/g)).toHaveLength(2);
  });
});

describe("speech", () => {
  it("reads text without marks, tables or diagrams", () => {
    const parts = toSpeech("### Judul\n\n**Atrium** menerima darah [p:2].\n\n[[figure:fig_a]]\n\n| a | b |\n|---|---|\n\n```mermaid\nx\n```\n\n> [!TIP]\n> Ingat ini[[cite:1]].");
    expect(parts.join(" ")).toBe("Judul. Atrium menerima darah. Ingat ini.");
  });
});

describe("citations", () => {
  const passage = { documentId: "doc_1", title: "Kardio", unit: "page" as const, page: 4, content: "…" };
  const delta = (text: string) => ({ type: "content_block_delta", index: 0, delta: { type: "text_delta", text } }) as never;
  const cite = (source: string) =>
    ({ type: "content_block_delta", index: 0, delta: { type: "citations_delta", citation: { type: "search_result_location", source, cited_text: "Katup  menutup" } } }) as never;
  const start = { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } } as never;
  const stop = { type: "content_block_stop", index: 0 } as never;

  it("puts marks behind the sentence and ignores sources that were never given", () => {
    let shown = "";
    const writer = new CitationWriter([passage], (d) => (shown += d));
    for (const e of [start, delta("Katup menutup. "), cite("jarvis://doc_1/4"), cite("jarvis://doc_1/9"), cite("https://palsu"), stop, start, delta("Lalu diam."), stop]) writer.handle(e);
    const { text, citations } = writer.result();
    expect(text).toBe("Katup menutup.[[cite:1]] Lalu diam.");
    expect(shown).toBe(text);
    expect(citations).toEqual([{ documentId: "doc_1", title: "Kardio", unit: "page", page: 4, quote: "Katup menutup" }]);
  });
});

describe("conversation helpers", () => {
  it("hides the follow-up block while streaming, even in pieces", () => {
    let shown = "";
    const visible = new VisibleText((d) => (shown += d));
    for (const part of ["Jawaban < 5 ", "selesai.\n<foll", "owups>\nLalu apa?", "\n</followups>"]) visible.push(part);
    expect(shown).toBe("Jawaban < 5 selesai.\n");
    expect(splitFollowups("Jawab.\n<followups>\n- Lalu apa?\n2. Mengapa begitu?\n</followups>")).toEqual({ answer: "Jawab.", suggestions: ["Lalu apa?", "Mengapa begitu?"] });
  });
  it("replays history as alternating plain text", () => {
    const rows = [
      { role: "assistant", content: "Halo", context: null },
      { role: "user", content: "A", context: null },
      { role: "user", content: "B", context: null },
      { role: "assistant", content: "C[[cite:1]]", context: null },
      { role: "user", content: "D", context: null },
    ] as never;
    expect(historyParams(rows).map((m) => [m.role, m.content])).toEqual([
      ["user", "A\n\nB"],
      ["assistant", "C"],
      ["user", "D"],
      ["assistant", "(no answer was given)"],
    ]);
  });
  it("only accepts complete actions", () => {
    const base = { destination: "", document_id: "", artifact_id: "", page: 0, mode: "", count: 0, focus: "" } as const;
    expect(toAction({ ...base, action: "generate_quiz", count: 500 })).toEqual({ type: "generate_quiz", count: 100, documentId: undefined, focus: undefined });
    expect(toAction({ ...base, action: "navigate" })).toBeNull();
    expect(toAction({ ...base, action: "go_to_page" })).toBeNull();
  });
});

describe("structures", () => {
  it("keeps the right answer right wherever it is placed", () => {
    for (const r of [0, 0.3, 0.99]) {
      const q = toQuestion({ type: "case", stem: "s", correct: "benar", distractors: ["a", "b", "benar", "c", "d", "a"], explanation: "" }, 1, () => r);
      expect(q.options).toHaveLength(5);
      expect(q.options[q.answer]).toBe("benar");
    }
  });
  it("repairs mind maps with unknown parents or loops", () => {
    const nodes = toTree("Pusat", [
      { id: "a", parent: "", label: "A", note: "", page: 1 },
      { id: "b", parent: "hilang", label: "B", note: "", page: 0 },
      { id: "c", parent: "d", label: "C", note: "", page: 0 },
      { id: "d", parent: "c", label: "D", note: "", page: 0 },
      { id: "e", parent: "a", label: "E", note: "", page: 0 },
    ]);
    expect(Object.fromEntries(nodes.map((n) => [n.id, n.parentId]))).toEqual({ root: null, a: "root", b: "root", c: "root", d: "root", e: "a" });
  });
  it("finds the shortest path between concepts", () => {
    const edge = (fromId: string, toId: string) => ({ fromId, toId });
    const edges = [edge("a", "b"), edge("b", "c"), edge("c", "d"), edge("a", "x"), edge("x", "d")];
    expect(shortestPath(edges, "a", "d")).toEqual([edge("a", "x"), edge("x", "d")]);
    expect(shortestPath(edges, "a", "tidak-ada")).toEqual([]);
  });
  it("keeps figure assignments in the brief", () => {
    expect(splitBrief("Isi ringkas.\n[[figure:fig_a]] [[figure:fig_b]]")).toEqual({ brief: "Isi ringkas.", figureIds: ["fig_a", "fig_b"] });
  });
});
