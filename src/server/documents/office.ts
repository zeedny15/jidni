import path from "node:path";
import { loadImage } from "@napi-rs/canvas";
import { XMLParser } from "fast-xml-parser";
import JSZip from "jszip";
import sharp from "sharp";
import { AppError } from "../errors";
import { FIGURE_CAPTION, TABLE_CAPTION } from "./layout";
import type { ExtractedFigure, ExtractedPage, ExtractedTable, Extraction, OutlineEntry, Progress } from "./types";

/** One XML element with its children in document order. */
interface Node {
  tag: string;
  attrs: Record<string, string>;
  children: Node[];
  text: string;
}

const parser = new XMLParser({
  preserveOrder: true,
  ignoreAttributes: false,
  attributeNamePrefix: "",
  trimValues: false,
  parseTagValue: false,
  processEntities: true,
  htmlEntities: false,
});

function toNodes(raw: unknown[]): Node[] {
  return (raw as Record<string, unknown>[]).map((entry) => {
    const tag = Object.keys(entry).find((k) => k !== ":@")!;
    const value = entry[tag];
    return {
      tag,
      attrs: (entry[":@"] as Record<string, string>) ?? {},
      children: Array.isArray(value) ? toNodes(value) : [],
      text: tag === "#text" ? String(value) : "",
    };
  });
}

const find = (nodes: Node[], ...tags: string[]): Node | undefined => {
  let level = nodes;
  let hit: Node | undefined;
  for (const tag of tags) {
    hit = level.find((n) => n.tag === tag);
    if (!hit) return undefined;
    level = hit.children;
  }
  return hit;
};
const findAll = (nodes: Node[], tag: string): Node[] =>
  nodes.flatMap((n) => (n.tag === tag ? [n] : findAll(n.children, tag)));

async function openZip(data: Uint8Array): Promise<JSZip> {
  try {
    return await JSZip.loadAsync(data);
  } catch {
    throw new AppError(
      422,
      "office_damaged",
      "Berkas Office ini rusak atau terkunci. Simpan ulang dari aplikasinya, lalu unggah lagi.",
      "This Office file is damaged or locked. Save it again from its app and re-upload.",
    );
  }
}

async function readXml(zip: JSZip, name: string): Promise<Node[]> {
  const file = zip.file(name);
  return file ? toNodes(parser.parse(await file.async("string"))) : [];
}

async function readRels(zip: JSZip, part: string): Promise<Map<string, string>> {
  const dir = path.posix.dirname(part);
  const rels = await readXml(zip, `${dir}/_rels/${path.posix.basename(part)}.rels`);
  return new Map(
    findAll(rels, "Relationship")
      .filter((r) => r.attrs.TargetMode !== "External")
      .map((r) => [
        r.attrs.Id ?? "",
        (r.attrs.Target ?? "").startsWith("/") ? r.attrs.Target!.slice(1) : path.posix.normalize(`${dir}/${r.attrs.Target}`),
      ]),
  );
}

async function readMeta(zip: JSZip): Promise<Record<string, string>> {
  const core = await readXml(zip, "docProps/core.xml");
  const meta: Record<string, string> = {};
  for (const [tag, key] of [["dc:title", "Title"], ["dc:creator", "Author"], ["dc:subject", "Subject"], ["dcterms:created", "CreationDate"]] as const) {
    const value = findAll(core, tag)[0]?.children.map((c) => c.text).join("").trim();
    if (value) meta[key] = value;
  }
  return meta;
}

/** Loads a picture from the package; vector formats that cannot be shown are skipped. */
async function readPicture(zip: JSZip, target: string | undefined, page: number, caption: string): Promise<ExtractedFigure | undefined> {
  const file = target ? zip.file(target) : null;
  if (!file || !/\.(png|jpe?g|gif|bmp|tiff?|webp|svg)$/i.test(target!)) return;
  try {
    const raw = await file.async("nodebuffer");
    const keep = /\.(png|jpe?g)$/i.test(target!);
    const image = sharp(raw, { density: 200 });
    const info = await image.metadata();
    if (!info.width || !info.height || info.width < 60 || info.height < 60) return;
    const data = keep ? raw : await image.png().toBuffer();
    return {
      page,
      origin: "embedded",
      data,
      contentType: /\.jpe?g$/i.test(target!) ? "image/jpeg" : "image/png",
      width: info.width,
      height: info.height,
      caption,
    };
  } catch {
    return undefined;
  }
}

/* ---------- Word ---------- */

function paragraphText(p: Node): string {
  let out = "";
  const walk = (nodes: Node[]) => {
    for (const n of nodes) {
      if (n.tag === "w:t") out += n.children.map((c) => c.text).join("");
      else if (n.tag === "w:tab") out += " ";
      else if (n.tag === "w:br" && n.attrs["w:type"] !== "page") out += "\n";
      else if (n.tag !== "w:del" && n.tag !== "mc:Fallback" && n.tag !== "w:txbxContent") walk(n.children);
    }
  };
  walk(p.children);
  return out.replace(/[ \t]+/g, " ").trim();
}

export async function extractDocx(data: Uint8Array, progress: Progress): Promise<Extraction> {
  const zip = await openZip(data);
  const part = "word/document.xml";
  const body = find(await readXml(zip, part), "w:document", "w:body");
  if (!body) {
    throw new AppError(422, "not_docx", "Berkas ini bukan dokumen Word yang valid.", "This file is not a valid Word document.");
  }
  const rels = await readRels(zip, part);
  const headingStyles = new Map<string, number>();
  for (const style of findAll(await readXml(zip, "word/styles.xml"), "w:style")) {
    const name = find(style.children, "w:name")?.attrs["w:val"]?.toLowerCase() ?? "";
    const outline = find(style.children, "w:pPr", "w:outlineLvl")?.attrs["w:val"];
    const level = /^heading (\d)/.exec(name)?.[1] ?? (name === "title" ? "1" : undefined);
    if (level) headingStyles.set(style.attrs["w:styleId"] ?? "", Number(level));
    else if (outline !== undefined && Number(outline) < 6) headingStyles.set(style.attrs["w:styleId"] ?? "", Number(outline) + 1);
  }

  const pages: ExtractedPage[] = [];
  const figures: ExtractedFigure[] = [];
  const tables: ExtractedTable[] = [];
  const outline: OutlineEntry[] = [];
  let blocks: string[] = [];
  let headings: ExtractedPage["headings"] = [];
  const hasBreaks = findAll(body.children, "w:lastRenderedPageBreak").length > 0 ||
    findAll(body.children, "w:br").some((b) => b.attrs["w:type"] === "page");
  const flush = () => {
    if (!blocks.length && pages.length) return;
    pages.push(makePage(pages.length + 1, blocks.join("\n\n"), headings));
    blocks = [];
    headings = [];
  };

  const items = body.children;
  for (let i = 0; i < items.length; i++) {
    const node = items[i]!;
    if (node.tag === "w:p") {
      const breaks = findAll(node.children, "w:lastRenderedPageBreak").length +
        findAll(node.children, "w:br").filter((b) => b.attrs["w:type"] === "page").length;
      if (breaks && blocks.length) flush();
      const text = paragraphText(node);
      const style = find(node.children, "w:pPr", "w:pStyle")?.attrs["w:val"] ?? "";
      const direct = find(node.children, "w:pPr", "w:outlineLvl")?.attrs["w:val"];
      const level = headingStyles.get(style) ?? (direct !== undefined ? Number(direct) + 1 : 0);
      if (text) {
        if (level > 0 && text.length < 200) {
          // Without page breaks the file has no pages, so split at main headings instead.
          if (!hasBreaks && level === 1 && blocks.length) flush();
          headings.push({ text, level });
          outline.push({ title: text, level, page: pages.length + 1 });
        }
        blocks.push(text);
      }
      for (const blip of findAll(node.children, "a:blip")) {
        const near = [text, ...[1, 2].map((d) => (items[i + d]?.tag === "w:p" ? paragraphText(items[i + d]!) : ""))];
        const caption = near.find((t) => FIGURE_CAPTION.test(t)) ?? "";
        const figure = await readPicture(zip, rels.get(blip.attrs["r:embed"] ?? ""), pages.length + 1, caption);
        if (figure) figures.push(figure);
      }
    } else if (node.tag === "w:tbl") {
      const rows = node.children
        .filter((r) => r.tag === "w:tr")
        .map((r) =>
          r.children
            .filter((c) => c.tag === "w:tc")
            .map((c) => c.children.filter((p) => p.tag === "w:p").map(paragraphText).filter(Boolean).join(" ")),
        );
      const wide = Math.max(0, ...rows.map((r) => r.length));
      if (rows.length > 1 && wide > 1) {
        const before = blocks.at(-1) ?? "";
        const after = items[i + 1]?.tag === "w:p" ? paragraphText(items[i + 1]!) : "";
        tables.push({
          page: pages.length + 1,
          caption: [before, after].find((t) => TABLE_CAPTION.test(t)) ?? "",
          rows: rows.map((r) => [...r, ...Array<string>(wide - r.length).fill("")]),
        });
      }
      blocks.push(rows.map((r) => r.join(" | ")).join("\n"));
    }
    if (!hasBreaks && blocks.join("").length > 6000) flush();
    if (i % 40 === 0) await progress(i / items.length);
  }
  flush();
  return { unit: hasBreaks ? "page" : "section", meta: await readMeta(zip), pages, figures, tables, outline };
}

const makePage = (number: number, text: string, headings: ExtractedPage["headings"]): ExtractedPage => ({
  number,
  text,
  width: 0,
  height: 0,
  headings,
  ocr: false,
  needsOcr: false,
});

/* ---------- PowerPoint ---------- */

const runs = (node: Node): string =>
  findAll(node.children, "a:p")
    .map((p) => findAll(p.children, "a:t").map((t) => t.children.map((c) => c.text).join("")).join("").trim())
    .filter(Boolean)
    .join("\n");

export async function extractPptx(data: Uint8Array, progress: Progress): Promise<Extraction> {
  const zip = await openZip(data);
  const main = "ppt/presentation.xml";
  const presentation = await readXml(zip, main);
  const rels = await readRels(zip, main);
  const order = findAll(presentation, "p:sldId").flatMap((s) => rels.get(s.attrs["r:id"] ?? "") ?? []);
  if (!order.length) {
    throw new AppError(422, "not_pptx", "Presentasi ini tidak berisi slide.", "This presentation has no slides.");
  }
  const pages: ExtractedPage[] = [];
  const figures: ExtractedFigure[] = [];
  const tables: ExtractedTable[] = [];
  const outline: OutlineEntry[] = [];

  for (const [index, part] of order.entries()) {
    const number = index + 1;
    const slide = await readXml(zip, part);
    const slideRels = await readRels(zip, part);
    const headings: ExtractedPage["headings"] = [];
    const blocks: string[] = [];
    for (const shape of findAll(slide, "p:sp")) {
      const text = runs(shape);
      if (!text) continue;
      const holder = find(shape.children, "p:nvSpPr", "p:nvPr", "p:ph")?.attrs.type;
      if ((holder === "title" || holder === "ctrTitle") && !headings.length) {
        const title = text.replace(/\n/g, " ");
        headings.push({ text: title, level: 1 });
        outline.push({ title, level: 1, page: number });
        blocks.unshift(title);
      } else if (holder !== "sldNum" && holder !== "dt" && holder !== "ftr") blocks.push(text);
    }
    for (const table of findAll(slide, "a:tbl")) {
      const rows = findAll(table.children, "a:tr").map((r) =>
        r.children.filter((c) => c.tag === "a:tc").map((c) => runs(c).replace(/\n/g, " ")),
      );
      if (rows.length > 1) {
        tables.push({ page: number, caption: headings[0]?.text ?? "", rows });
        blocks.push(rows.map((r) => r.join(" | ")).join("\n"));
      }
    }
    const caption = blocks.flatMap((b) => b.split("\n")).find((t) => FIGURE_CAPTION.test(t)) ?? headings[0]?.text ?? "";
    for (const blip of findAll(slide, "p:pic").flatMap((p) => findAll(p.children, "a:blip"))) {
      const figure = await readPicture(zip, slideRels.get(blip.attrs["r:embed"] ?? ""), number, caption);
      if (figure) figures.push(figure);
    }
    const notesPart = [...slideRels.values()].find((t) => t.includes("notesSlide"));
    if (notesPart) {
      const notes = findAll(await readXml(zip, notesPart), "p:sp")
        .filter((s) => find(s.children, "p:nvSpPr", "p:nvPr", "p:ph")?.attrs.type === "body")
        .map(runs)
        .join("\n")
        .trim();
      if (notes) blocks.push(`Catatan pembicara: ${notes}`);
    }
    pages.push(makePage(number, blocks.join("\n\n"), headings));
    await progress(number / order.length, `${number}/${order.length}`);
  }
  return { unit: "slide", meta: await readMeta(zip), pages, figures, tables, outline };
}

/* ---------- plain text and single images ---------- */

export function extractText(data: Uint8Array): Extraction {
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(data);
  } catch {
    text = new TextDecoder("windows-1252").decode(data);
  }
  const blocks = text.replace(/\r\n?/g, "\n").split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  const pages: ExtractedPage[] = [];
  const outline: OutlineEntry[] = [];
  let current: string[] = [];
  let headings: ExtractedPage["headings"] = [];
  const flush = () => {
    if (current.length) pages.push(makePage(pages.length + 1, current.join("\n\n"), headings));
    current = [];
    headings = [];
  };
  for (const block of blocks) {
    const mark = /^(#{1,4})\s+(.+)$/.exec(block.split("\n")[0]!);
    const chapter = !mark && /^(bab|chapter)\s+[\dIVX]+\b.{0,100}$/i.test(block);
    const level = mark ? mark[1]!.length : chapter ? 1 : 0;
    if (current.join("").length > 3200 || (level === 1 && current.join("").length > 800)) flush();
    if (level) {
      const title = mark ? mark[2]!.trim() : block;
      headings.push({ text: title, level });
      outline.push({ title, level, page: pages.length + 1 });
    }
    current.push(block);
  }
  flush();
  if (!pages.length) {
    throw new AppError(422, "empty_text", "Berkas teks ini kosong.", "This text file is empty.");
  }
  return { unit: "section", meta: {}, pages, figures: [], tables: [], outline };
}

/** A photo or scan of a page: the picture itself is the page, and OCR supplies its text. */
export async function extractImage(data: Uint8Array): Promise<Extraction & { raster: Buffer }> {
  const raster = await sharp(data).rotate().resize({ width: 2600, height: 3600, fit: "inside", withoutEnlargement: true }).png().toBuffer();
  const image = await loadImage(raster);
  return {
    unit: "page",
    meta: {},
    pages: [{ ...makePage(1, "", []), width: image.width, height: image.height, needsOcr: true }],
    figures: [],
    tables: [],
    outline: [],
    raster,
    cover: await sharp(raster).resize({ width: 520 }).jpeg({ quality: 82 }).toBuffer(),
  };
}
