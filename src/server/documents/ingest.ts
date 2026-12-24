import { createHash } from "node:crypto";
import os from "node:os";
import { and, asc, eq } from "drizzle-orm";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import type { BBox, DocumentFormat, FigureKind } from "@/lib/types";
import { getDb, t } from "../db/client";
import { AppError, notFound } from "../errors";
import { newId } from "../ids";
import { chunkPages } from "../knowledge/chunk";
import { passageText } from "../knowledge/backfill";
import { embed } from "../knowledge/embeddings";
import { storage } from "../storage";
import { detectFormat } from "./detect";
import { FIGURE_CAPTION, clampBox, height, width, type Box } from "./layout";
import { openOcr } from "./ocr";
import { extractDocx, extractImage, extractPptx, extractText } from "./office";
import { extractPdf, openPdf, renderPage } from "./pdf";
import type { Extraction, OutlineEntry, Progress } from "./types";

export type DocumentRow = typeof t.documents.$inferSelect;

const EXTENSION: Record<DocumentFormat, string> = { pdf: "pdf", docx: "docx", pptx: "pptx", text: "txt", image: "img" };

export async function getDocument(id: string): Promise<DocumentRow> {
  const db = await getDb();
  const [row] = await db.select().from(t.documents).where(eq(t.documents.id, id));
  if (!row) throw notFound();
  return row;
}

/* ---------- upload ---------- */

export async function storeUpload(
  data: Buffer,
  fileName: string,
  projectId: string | null,
): Promise<{ document: DocumentRow; duplicate: boolean }> {
  if (!data.length) throw new AppError(422, "empty_file", "Berkas ini kosong.", "This file is empty.");
  const { format, mime } = detectFormat(data, fileName);
  const sha256 = createHash("sha256").update(data).digest("hex");
  const db = await getDb();
  const [same] = await db.select().from(t.documents).where(eq(t.documents.sha256, sha256));
  if (same && same.status !== "failed") return { document: same, duplicate: true };

  const id = newId("doc");
  const storageKey = `documents/${id}/original.${EXTENSION[format]}`;
  await storage().put(storageKey, data, mime);
  const [document] = await db
    .insert(t.documents)
    .values({ id, projectId, title: titleFromName(fileName), fileName, format, mime, size: data.length, sha256, storageKey })
    .returning();
  return { document: document!, duplicate: false };
}

const titleFromName = (name: string) =>
  name
    .replace(/\.[a-z0-9]{2,5}$/i, "")
    .replace(/[_]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim()
    .slice(0, 160) || "Dokumen";

/** File metadata often holds "Microsoft Word - draft3.doc"; keep it only when it reads like a title. */
const usableTitle = (title?: string) =>
  title && title.length > 5 && title.length < 160 && /\s/.test(title) && !/^(microsoft|untitled|presentation|slide|document)\b|\.(docx?|pptx?|pdf|indd)\b/i.test(title)
    ? title
    : undefined;

/* ---------- step 1: text, pictures, tables ---------- */

export async function extractDocument(documentId: string, progress: Progress): Promise<string> {
  const document = await getDocument(documentId);
  const db = await getDb();
  const files = storage();
  const data = await files.read(document.storageKey);

  let result: Extraction;
  if (document.format === "pdf") result = await extractPdf(data, progress);
  else if (document.format === "docx") result = await extractDocx(data, progress);
  else if (document.format === "pptx") result = await extractPptx(data, progress);
  else if (document.format === "text") result = extractText(data);
  else {
    const image = await extractImage(data);
    await files.put(pageImageKey(documentId), image.raster, "image/png");
    result = image;
  }

  // A retry after a crash starts clean; nothing refers to these rows yet.
  await db.delete(t.pages).where(eq(t.pages.documentId, documentId));
  await db.delete(t.figures).where(eq(t.figures.documentId, documentId));
  await db.delete(t.docTables).where(eq(t.docTables.documentId, documentId));

  for (const batch of batches(result.pages, 50)) {
    await db.insert(t.pages).values(batch.map((p) => ({ id: newId("pg"), documentId, ...p })));
  }
  for (const [position, figure] of result.figures.entries()) {
    const { data: bytes, contentType, ...rest } = figure;
    await saveFigure(documentId, position, bytes, contentType, rest);
  }
  for (const batch of batches(result.tables, 50)) {
    await db.insert(t.docTables).values(batch.map((table, i) => ({ id: newId("tab"), documentId, position: i, ...table })));
  }
  let coverKey: string | null = null;
  if (result.cover) {
    coverKey = `documents/${documentId}/cover.jpg`;
    await files.put(coverKey, result.cover, "image/jpeg");
  }
  await db
    .update(t.documents)
    .set({
      title: usableTitle(result.meta.Title) ?? document.title,
      pageCount: result.pages.length,
      pageUnit: result.unit,
      meta: { ...result.meta, ...(result.outline.length ? { outline: JSON.stringify(result.outline) } : {}) },
      coverKey,
      updatedAt: new Date(),
    })
    .where(eq(t.documents.id, documentId));
  return `${result.pages.length} · ${result.figures.length} · ${result.tables.length}`;
}

export const pageImageKey = (documentId: string) => `documents/${documentId}/page-1.png`;

async function saveFigure(
  documentId: string,
  position: number,
  bytes: Buffer,
  contentType: string,
  row: { page: number; origin: "embedded" | "region"; width: number; height: number; bbox?: BBox; caption: string },
) {
  const db = await getDb();
  const id = newId("fig");
  const storageKey = `documents/${documentId}/figures/${id}.${contentType.split("/")[1]}`;
  await storage().put(storageKey, bytes, contentType);
  await db.insert(t.figures).values({ id, documentId, position, storageKey, ...row, kind: guessKind(row.caption, row.origin) });
}

const KIND_WORDS: [FigureKind, RegExp][] = [
  ["histology", /histolog|mikroskop|microscop|pewarnaan|sediaan|preparat|\bH\s?&\s?E\b|hematoxylin|micrograph|mikrograf/i],
  ["radiology", /radiolog|rontgen|x-?ray|\bCT\b|\bMRI\b|ultraso|ekokardiogra|echocardio|angiogra|foto (toraks|dada|polos)|\bCXR\b|chest film|bronkogra|bronchogra/i],
  ["chart", /grafik|kurva|chart|graph|curve|histogram|\bplot\b|spirogra|kapnogra|capnogra|elektrokardiogra|electrocardiogra/i],
  ["diagram", /diagram|skema|bagan|alur|siklus|jalur|mekanisme|schema|flowchart|pathway|cycle|cascade/i],
  [
    "pathology",
    /patolog|patholog|makroskopik|lesi\b|lesion|nekrosis|necrosis|tumor|infark|infarct|emfisema|emphysema|granuloma|tuberkel|tubercle|kavitas|cavit|konsolidasi|consolidation|hepatisasi|hepatization|fibrosis|sirosis|cirrhosis|karsinoma|carcinoma|abses|abscess|atelektasis|atelectasis/i,
  ],
  [
    "anatomy",
    /anatomi|anatomy|permukaan|penampang|potongan|otot|tulang|saraf|arteri|vena|jantung|paru|lobus|bronk|bronch|trakea|trachea|laring|larynx|pleura|diafragma|diaphragm|hilus|ginjal|hati\b|lambung|usus|otak|muscle|bone|nerve|artery|lung|heart|kidney|liver|brain|section of|surface/i,
  ],
];

/** A first guess from the caption; the vision step replaces it when a Claude key is present. */
export function guessKind(caption: string, origin: "embedded" | "region"): FigureKind | null {
  for (const [kind, pattern] of KIND_WORDS) if (pattern.test(caption)) return kind;
  return origin === "region" ? "diagram" : null;
}

/* ---------- step 2: OCR ---------- */

export async function readScannedPages(documentId: string, progress: Progress): Promise<string | null> {
  const db = await getDb();
  const document = await getDocument(documentId);
  const waiting = await db
    .select()
    .from(t.pages)
    .where(and(eq(t.pages.documentId, documentId), eq(t.pages.needsOcr, true)))
    .orderBy(asc(t.pages.number));
  if (!waiting.length) return null;

  const pdf = document.format === "pdf" ? await openPdf(await storage().read(document.storageKey)) : undefined;
  const render = async (number: number): Promise<Buffer> => {
    if (!pdf) return storage().read(pageImageKey(documentId));
    const page = await pdf.getPage(number);
    const canvas = await renderPage(page, Math.min(3.2, 1750 / page.getViewport({ scale: 1 }).width));
    page.cleanup();
    return canvas.toBuffer("image/png");
  };

  let done = 0;
  let figures = (await db.select({ id: t.figures.id }).from(t.figures).where(eq(t.figures.documentId, documentId))).length;
  const queue = [...waiting];
  const work = async () => {
    const ocr = await openOcr();
    try {
      for (let row = queue.shift(); row; row = queue.shift()) {
        const image = await render(row.number);
        const result = await ocr.read(image);
        await db
          .update(t.pages)
          .set({ text: result.text, headings: result.headings, ocr: true, ocrConfidence: Math.round(result.confidence), needsOcr: false })
          .where(eq(t.pages.id, row.id));
        const captions = result.text.split("\n\n").filter((b) => FIGURE_CAPTION.test(b));
        for (const [i, box] of result.pictures.entries()) {
          await saveScanPicture(documentId, row.number, figures++, image, box, captions[i] ?? "");
        }
        await progress(++done / waiting.length, `${done}/${waiting.length}`);
      }
    } finally {
      await ocr.close();
    }
  };
  try {
    const workers = Math.min(3, waiting.length, Math.max(1, os.availableParallelism() - 1));
    await Promise.all(Array.from({ length: workers }, work));
    await dropRepeatedLines(documentId);
  } finally {
    await pdf?.loadingTask.destroy();
  }
  return `${waiting.length}`;
}

async function saveScanPicture(documentId: string, page: number, position: number, image: Buffer, box: Box, caption: string) {
  const source = await loadImage(image);
  const area = clampBox(box, source.width, source.height);
  const canvas = createCanvas(Math.round(width(area)), Math.round(height(area)));
  canvas.getContext("2d").drawImage(source, -area.x0, -area.y0);
  await saveFigure(documentId, position, canvas.toBuffer("image/png"), "image/png", {
    page,
    origin: "embedded",
    width: canvas.width,
    height: canvas.height,
    caption: caption.slice(0, 600),
    bbox: { x: area.x0 / source.width, y: area.y0 / source.height, w: width(area) / source.width, h: height(area) / source.height },
  });
}

/** Headers and footers on scans: the first or last block repeating on many pages. */
async function dropRepeatedLines(documentId: string) {
  const db = await getDb();
  const rows = await db.select().from(t.pages).where(and(eq(t.pages.documentId, documentId), eq(t.pages.ocr, true)));
  const key = (block?: string) => (block && block.length < 120 ? block.replace(/\d+/g, "#").toLowerCase() : "");
  const count = new Map<string, number>();
  const blocks = rows.map((r) => r.text.split("\n\n"));
  for (const b of blocks) for (const k of new Set([key(b[0]), key(b.at(-1))])) if (k) count.set(k, (count.get(k) ?? 0) + 1);
  const repeated = new Set([...count].filter(([, n]) => n >= Math.max(3, rows.length * 0.3)).map(([k]) => k));
  if (!repeated.size) return;
  for (const [i, row] of rows.entries()) {
    const kept = blocks[i]!.filter((b, at, all) => !((at === 0 || at === all.length - 1) && repeated.has(key(b))));
    if (kept.length !== blocks[i]!.length) {
      const headings = row.headings.filter((h) => !repeated.has(key(h.text)));
      await db.update(t.pages).set({ text: kept.join("\n\n"), headings }).where(eq(t.pages.id, row.id));
    }
  }
}

/* ---------- step 3: chapters and language ---------- */

export async function buildStructure(documentId: string): Promise<string> {
  const db = await getDb();
  const document = await getDocument(documentId);
  const pages = await db.select().from(t.pages).where(eq(t.pages.documentId, documentId)).orderBy(asc(t.pages.number));
  if (!pages.some((p) => p.text.trim())) {
    throw new AppError(
      422,
      "no_text",
      "Tidak ada teks yang dapat dibaca pada dokumen ini, termasuk melalui OCR. Coba unggah pindaian yang lebih tajam.",
      "No readable text was found in this document, even with OCR. Try uploading a sharper scan.",
    );
  }
  const stored = document.meta.outline ? (JSON.parse(document.meta.outline) as OutlineEntry[]) : [];
  const found = pages.flatMap((p) => p.headings.map((h) => ({ title: h.text, level: h.level, page: p.number })));
  const outline = tidyOutline(stored.length >= 2 ? stored : found, pages.length);

  const rows = outline.map((entry, position) => {
    const next = outline.slice(position + 1).find((o) => o.level <= entry.level);
    return {
      id: newId("sec"),
      documentId,
      position,
      title: entry.title,
      level: entry.level,
      pageStart: entry.page,
      pageEnd: next ? lastPageBefore(entry.page, next, pages) : pages.length,
    };
  });
  await db.delete(t.docSections).where(eq(t.docSections.documentId, documentId));
  for (const batch of batches(rows, 100)) await db.insert(t.docSections).values(batch);

  const { outline: _drop, ...meta } = document.meta;
  await db
    .update(t.documents)
    .set({ language: detectLanguage(pages.map((p) => p.text).join(" ")), meta, updatedAt: new Date() })
    .where(eq(t.documents.id, documentId));
  return `${rows.length}`;
}

function tidyOutline(entries: OutlineEntry[], pageCount: number): OutlineEntry[] {
  const clean = entries
    .map((e) => ({ ...e, title: e.title.replace(/\s+/g, " ").trim().slice(0, 200) }))
    .filter((e) => e.title && e.page >= 1 && e.page <= pageCount)
    .filter((e, i, all) => i === 0 || e.title !== all[i - 1]!.title);
  const top = Math.min(...clean.map((e) => e.level));
  const kept = clean.map((e) => ({ ...e, level: Math.min(3, e.level - top + 1) }));
  // A book with hundreds of small headings is easier to navigate by its upper levels.
  return kept.length > 160 ? kept.filter((e) => e.level <= 2).slice(0, 240) : kept;
}

/** The next section may start halfway down a page, in which case the page belongs to both. */
function lastPageBefore(start: number, next: OutlineEntry, pages: { number: number; text: string }[]): number {
  if (next.page <= start) return start;
  const text = pages.find((p) => p.number === next.page)?.text ?? "";
  return text.trimStart().toLowerCase().startsWith(next.title.toLowerCase().slice(0, 30)) ? next.page - 1 : next.page;
}

export function detectLanguage(text: string): "id" | "en" {
  const words = text.toLowerCase().match(/\p{L}+/gu)?.slice(0, 20_000) ?? [];
  const count = (list: string) => {
    const set = new Set(list.split(" "));
    return words.filter((w) => set.has(w)).length;
  };
  const id = count("yang dan di ke dari untuk dengan pada adalah ini itu oleh dalam tidak dapat akan sebagai atau karena");
  const en = count("the of and to in is are that with for as by was from this which be can or because");
  return en > id ? "en" : "id";
}

/* ---------- step 4: search index ---------- */

export async function indexDocument(documentId: string, progress: Progress): Promise<string> {
  const db = await getDb();
  const pages = await db.select().from(t.pages).where(eq(t.pages.documentId, documentId)).orderBy(asc(t.pages.number));
  const passages = chunkPages(pages);
  await db.delete(t.chunks).where(eq(t.chunks.documentId, documentId));
  const inputs = passages.map(passageText);
  await progress(0.05);
  const embedded = await embed(inputs, "document", (done) => {
    Promise.resolve(progress(done / inputs.length)).catch(() => {});
  });
  const rows = passages.map((p, position) => ({
    id: newId("chk"),
    documentId,
    position,
    ...p,
    embedding: embedded?.vectors[position] ?? null,
    embeddingModel: embedded?.model ?? null,
  }));
  for (const batch of batches(rows, 40)) await db.insert(t.chunks).values(batch);
  await db.update(t.documents).set({ status: "ready", error: null, updatedAt: new Date() }).where(eq(t.documents.id, documentId));
  return `${rows.length}`;
}

export function* batches<T>(items: T[], size: number): Generator<T[]> {
  for (let i = 0; i < items.length; i += size) yield items.slice(i, i + size);
}
