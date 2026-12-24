import { readFile } from "node:fs/promises";
import { asc, eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { getDb, t } from "@/server/db/client";
import { buildStructure, extractDocument, getDocument, indexDocument, readScannedPages, storeUpload } from "@/server/documents/ingest";
import { searchPassages } from "@/server/knowledge/search";
import { putSetting } from "@/server/settings";
import { storage } from "@/server/storage";

const quiet = () => {};

async function ingest(name: string) {
  const { document } = await storeUpload(await readFile(`tests/fixtures/${name}`), name, null);
  await extractDocument(document.id, quiet);
  await readScannedPages(document.id, quiet);
  await buildStructure(document.id);
  await indexDocument(document.id, quiet);
  const db = await getDb();
  return {
    document: await getDocument(document.id),
    pages: await db.select().from(t.pages).where(eq(t.pages.documentId, document.id)).orderBy(asc(t.pages.number)),
    figures: await db.select().from(t.figures).where(eq(t.figures.documentId, document.id)).orderBy(asc(t.figures.position)),
    tables: await db.select().from(t.docTables).where(eq(t.docTables.documentId, document.id)),
    sections: await db.select().from(t.docSections).where(eq(t.docSections.documentId, document.id)).orderBy(asc(t.docSections.position)),
  };
}

beforeAll(() => putSetting("search", "off"));

describe("document ingestion", () => {
  it("reads a PDF: text, original figures, tables and chapters", async () => {
    const r = await ingest("kardio.pdf");
    expect(r.document).toMatchObject({ status: "ready", pageCount: 4, format: "pdf", language: "id" });
    expect(r.figures.map((f) => [f.page, f.origin])).toEqual([
      [1, "embedded"],
      [expect.any(Number), "region"],
    ]);
    expect(r.figures[0]!.caption).toMatch(/^Gambar 1\.1/);
    const image = await storage().read(r.figures[0]!.storageKey);
    expect(image.subarray(1, 4).toString()).toBe("PNG");
    expect(r.tables).toHaveLength(2);
    expect(r.sections.map((s) => s.title).join()).toContain("Struktur Jantung");
    for (const s of r.sections) expect(s.pageEnd).toBeGreaterThanOrEqual(s.pageStart);
  });

  it("reads a scan with OCR and keeps the scanned plate as an original figure", async () => {
    const r = await ingest("scan.pdf");
    expect(r.pages.every((p) => p.ocr && !p.needsOcr)).toBe(true);
    expect(r.pages[0]!.text).toContain("Jantung manusia memiliki empat ruang");
    expect(r.pages[0]!.headings[0]).toEqual({ text: "BAB I Struktur Jantung", level: 1 });
    expect(r.figures[0]).toMatchObject({ page: 1, origin: "embedded" });
    expect(r.figures[0]!.caption).toContain("Gambar 1.1");
  });

  it("reads DOCX, PPTX, images and plain text", async () => {
    const docx = await ingest("otot.docx");
    expect(docx.document).toMatchObject({ pageUnit: "section", title: "Histologi Otot" });
    expect(docx.figures).toHaveLength(1);
    const pptx = await ingest("siklus.pptx");
    expect(pptx.document.pageUnit).toBe("slide");
    expect(pptx.pages[0]!.text).toContain("Catatan pembicara");
    const image = await ingest("scan.jpg");
    expect(image.pages[0]!.text).toContain("Ruang jantung");
    const { document } = await storeUpload(Buffer.from("# Ginjal\n\nNefron menyaring darah di glomerulus."), "ginjal.md", null);
    await extractDocument(document.id, quiet);
    await buildStructure(document.id);
    await indexDocument(document.id, quiet);
    expect((await getDocument(document.id)).status).toBe("ready");
  });

  it("recognises a file that was uploaded before", async () => {
    const again = await storeUpload(await readFile("tests/fixtures/kardio.pdf"), "salinan.pdf", null);
    expect(again.duplicate).toBe(true);
  });

  it("refuses unsupported and empty files with a clear message", async () => {
    await expect(storeUpload(Buffer.from([1, 2, 3, 4]), "a.exe", null)).rejects.toMatchObject({ status: 415 });
    await expect(storeUpload(Buffer.alloc(0), "a.pdf", null)).rejects.toMatchObject({ code: "empty_file" });
  });

  it("finds passages by words across documents, with exact pages", async () => {
    const hits = await searchPassages("mengapa dinding ventrikel kiri lebih tebal?");
    expect(hits.length).toBeGreaterThan(2);
    expect(hits[0]!.content).toMatch(/ventrikel kiri/i);
    expect(new Set(hits.map((h) => h.documentId)).size).toBeGreaterThan(1);
    const scoped = await searchPassages("glomerulus", { documentIds: [hits[0]!.documentId] });
    expect(scoped).toHaveLength(0);
  });
});
