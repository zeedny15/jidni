import { readFile } from "node:fs/promises";
import { asc, eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { getDb, t } from "@/server/db/client";
import { buildStructure, extractDocument, getDocument, guessKind, indexDocument, storeUpload } from "@/server/documents/ingest";
import { merge, searchPassages } from "@/server/knowledge/search";
import { ideasIn } from "@/server/knowledge/synonyms";
import { putSetting } from "@/server/settings";

const quiet = () => {};
let id = "";

beforeAll(async () => {
  await putSetting("search", "off");
  const add = async (bytes: Buffer, name: string) => {
    const { document } = await storeUpload(bytes, name, null);
    await extractDocument(document.id, quiet);
    await buildStructure(document.id);
    await indexDocument(document.id, quiet);
    return document.id;
  };
  id = await add(await readFile("assets/samples/sistem-pernapasan.pdf"), "Sistem Pernapasan.pdf");
  // A second subject in the library, so a search has something wrong to find.
  await add(await readFile("tests/fixtures/kardio.pdf"), "kardio.pdf");
}, 60_000);

describe("respiratory system", () => {
  it("reads every chapter, table and original picture", async () => {
    const db = await getDb();
    expect(await getDocument(id)).toMatchObject({ status: "ready", pageCount: 8, language: "id" });
    const sections = await db.select().from(t.docSections).where(eq(t.docSections.documentId, id)).orderBy(asc(t.docSections.position));
    expect(sections.filter((s) => s.level === 1).map((s) => [s.title, s.pageStart, s.pageEnd])).toEqual([
      ["BAB I Struktur Saluran Napas dan Paru", 1, 2],
      ["BAB II Fisiologi Pernapasan", 3, 4],
      ["BAB III Patologi Paru", 5, 6],
      ["BAB IV Penyakit Sistem Pernapasan", 7, 8],
    ]);
    const figures = await db.select().from(t.figures).where(eq(t.figures.documentId, id)).orderBy(asc(t.figures.page), asc(t.figures.position));
    expect(figures.map((f) => [f.page, f.caption.slice(0, 10), f.kind])).toEqual([
      [1, "Gambar 1.1", "anatomy"],
      [2, "Gambar 1.2", "anatomy"],
      [2, "Gambar 1.3", "histology"],
      [4, "Gambar 2.1", "chart"],
      [6, "Gambar 3.1", "diagram"],
    ]);
    const tables = await db.select().from(t.docTables).where(eq(t.docTables.documentId, id)).orderBy(asc(t.docTables.page));
    expect(tables.map((x) => x.page)).toEqual([3, 4, 5, 6, 7, 8]);
    expect(JSON.stringify(tables[0]!.rows)).toContain("Volume residu");
  });

  it("keeps the notation of gases, ions and lung function in one piece", async () => {
    const db = await getDb();
    const text = (await db.select().from(t.pages).where(eq(t.pages.documentId, id)).orderBy(asc(t.pages.number))).map((p) => p.text);
    expect(text[2]).toContain("PAO2 = FiO2 × (Patm − PH2O) − PaCO2 / R");
    expect(text[3]).toContain("penurunan PO2 dari 100 ke 60 mmHg");
    expect(text[3]).toContain("reaksi CO2 + H2O menjadi H2CO3, yang terurai menjadi H⁺ dan HCO3⁻. Sisanya");
    expect(text[4]).toContain("VEP1/KVP");
    expect(text[7]).toContain("rasio PaO2/FiO2 tidak lebih dari 300 mmHg");
    // The numbers along the axes of the curve are not part of the reading text.
    expect(text[3]).not.toMatch(/\n0 20 40/);
    const [gases] = (await db.select().from(t.docTables).where(eq(t.docTables.documentId, id))).filter((x) => x.page === 4);
    expect(gases!.rows.map((r) => r[0])).toEqual(["Parameter", "pH", "PaCO2", "PaO2", "HCO3⁻", "SaO2"]);
  });

  // What someone types, and the page that answers it.
  it.each([
    ["fisiologi pernafasan", [3, 4]],
    ["mengapa kurva disosiasi bergeser ke kanan", [4]],
    ["compliance dan surfactant", [2, 3]],
    ["dead space", [3, 8]],
    ["nilai FEV1 pada obstruksi", [5, 7]],
    ["patologi pneumonia lobaris", [5, 6]],
    ["stadium radang paru", [5, 6, 7]],
    ["granuloma TBC", [6, 7]],
    ["emphysema", [5, 7, 8]],
    ["COPD", [7]],
    ["asthma treatment", [7]],
    ["obat tuberculosis", [6, 7]],
    ["kolaps paru", [6, 8]],
    ["pleural effusion", [8]],
    ["pulmonary embolism", [8]],
    ["hypercapnia", [4, 7]],
    ["kenapa bisa batuk darah", [7, 8]],
    ["lung cancer", [8]],
  ])("finds “%s”", async (question, pages) => {
    const [first] = await searchPassages(question, { limit: 5 });
    expect(first, question).toBeDefined();
    expect(first!.documentId).toBe(id);
    expect(pages).toContain(first!.page);
  });

  it("still answers questions about other organ systems from their own document", async () => {
    const [first] = await searchPassages("gagal jantung", { limit: 3 });
    expect(first!.documentId).not.toBe(id);
  });

  it("splits a question into ideas with safe search expressions", () => {
    const none = new Set<string>();
    expect(ideasIn("sesak nafas", none)).toEqual([{ word: "", same: expect.arrayContaining(["dispne:*", "(sesak <-> (napas | nafas))"]) }]);
    expect(ideasIn("stadium radang paru", none).map((i) => i.word)).toEqual(["", "stadium"]);
    expect(ideasIn("fotosintesis", none)).toEqual([{ word: "fotosintesis", same: [] }]);
    for (const q of ["'; drop table x; --", "paru & | ! ( ) :*", "asma's \\ <->"])
      for (const idea of ideasIn(q, none)) for (const e of [idea.word, ...idea.same]) expect(e).toMatch(/^[\p{L}\d\s|()<>:*-]*$/u);
  });

  it("does not let one recognised word outvote the meaning of the sentence", () => {
    const row = (page: number) => ({ id: `c${page}`, documentId: id, title: "", unit: "page" as const, page, heading: "", content: "" });
    const [words, meaning] = [[row(9), row(8)], [row(1), row(2), row(3)]];
    expect(merge(words, 1 / 6, meaning, 3).map((p) => p.page)).toEqual([1, 2, 3]);
    expect(merge([row(2)], 1, meaning, 3).map((p) => [p.page, p.match])).toEqual([[2, "both"], [1, "meaning"], [3, "meaning"]]);
    expect(merge(words, 1, [], 3).map((p) => p.page)).toEqual([9, 8]);
  });

  it("recognises the kinds of pictures lung books use", () => {
    expect(guessKind("Gambar 4. Foto toraks pneumonia lobus kanan", "embedded")).toBe("radiology");
    expect(guessKind("Gambar 7. Emfisema sentriasinar, potongan paru", "embedded")).toBe("pathology");
    expect(guessKind("Figure 2. Spirogram of a healthy adult", "region")).toBe("chart");
    expect(guessKind("Gambar 9. Percabangan bronkus", "embedded")).toBe("anatomy");
  });
});
