import path from "node:path";
import { createCanvas } from "@napi-rs/canvas";
import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";
import { AppError } from "../errors";
import {
  area,
  bodySize,
  captionFor,
  clampBox,
  FIGURE_CAPTION,
  findFigures,
  findRunningText,
  findTables,
  headingLevel,
  height,
  overlap,
  runningKey,
  settleScripts,
  TABLE_CAPTION,
  toLines,
  toParagraphs,
  width,
  type Box,
  type FigureRegion,
  type FoundTable,
  type Glyphs,
  type ImageBox,
  type Line,
} from "./layout";
import type { ExtractedFigure, ExtractedPage, Extraction, OutlineEntry, Progress } from "./types";

type Matrix = [number, number, number, number, number, number];
const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];
const multiply = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];
const project = (m: Matrix, x0: number, y0: number, x1: number, y1: number): Box => {
  const xs = [x0, x1].flatMap((x) => [y0, y1].map((y) => m[0] * x + m[2] * y + m[4]));
  const ys = [x0, x1].flatMap((x) => [y0, y1].map((y) => m[1] * x + m[3] * y + m[5]));
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
};

const loadPdfjs = () => import("pdfjs-dist/legacy/build/pdf.mjs");
type Pdfjs = Awaited<ReturnType<typeof loadPdfjs>>;

/** pdf.js insists on a trailing "/", on Windows too. */
const assets = (dir: string) => path.join(process.cwd(), "node_modules", "pdfjs-dist", dir) + "/";

export async function openPdf(data: Uint8Array): Promise<PDFDocumentProxy> {
  const pdfjs = await loadPdfjs();
  try {
    return await pdfjs.getDocument({
      data: new Uint8Array(data),
      cMapUrl: assets("cmaps"),
      cMapPacked: true,
      standardFontDataUrl: assets("standard_fonts"),
      wasmUrl: assets("wasm"),
      iccUrl: assets("iccs"),
      verbosity: 0,
    }).promise;
  } catch (error) {
    if ((error as Error).name === "PasswordException") {
      throw new AppError(
        422,
        "pdf_locked",
        "PDF ini dikunci kata sandi. Simpan salinan tanpa kata sandi, lalu unggah lagi.",
        "This PDF is password-protected. Save a copy without the password and upload it again.",
      );
    }
    throw new AppError(
      422,
      "pdf_damaged",
      "Berkas ini tidak bisa dibaca sebagai PDF. Coba ekspor ulang dari aplikasi asalnya.",
      "This file can't be read as a PDF. Try exporting it again from the original app.",
    );
  }
}

/** Renders a page, or part of it, exactly as the PDF defines it. */
export async function renderPage(page: PDFPageProxy, scale: number, crop?: Box) {
  const viewport = page.getViewport({ scale });
  const box = crop ?? { x0: 0, y0: 0, x1: viewport.width / scale, y1: viewport.height / scale };
  const canvas = createCanvas(Math.max(1, Math.round(width(box) * scale)), Math.max(1, Math.round(height(box) * scale)));
  const context = canvas.getContext("2d");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({
    canvas: null,
    canvasContext: context as unknown as CanvasRenderingContext2D,
    viewport,
    transform: [1, 0, 0, 1, -box.x0 * scale, -box.y0 * scale],
  }).promise;
  return canvas;
}

interface Graphics {
  images: (ImageBox & { key: string })[];
  paths: (Box & { curved: boolean })[];
}

/** Walks the drawing operators, tracking the transform, to locate every picture and path. */
async function readGraphics(page: PDFPageProxy, pdfjs: Pdfjs, base: Matrix): Promise<Graphics> {
  const { OPS } = pdfjs;
  const ops = await page.getOperatorList();
  const images: Graphics["images"] = [];
  const paths: Graphics["paths"] = [];
  const stack: Matrix[] = [];
  let ctm: Matrix = IDENTITY;

  const addImage = (m: Matrix, w: number, key: string) => {
    const box = project(multiply(base, m), 0, 0, 1, 1);
    images.push({ ...box, density: w / Math.max(1, width(box)), key });
  };

  for (let i = 0; i < ops.fnArray.length; i++) {
    const args = ops.argsArray[i];
    switch (ops.fnArray[i]) {
      case OPS.save:
        stack.push(ctm);
        break;
      case OPS.restore:
        ctm = stack.pop() ?? IDENTITY;
        break;
      case OPS.transform:
        ctm = multiply(ctm, Array.from(args as ArrayLike<number>) as Matrix);
        break;
      case OPS.paintFormXObjectBegin:
        stack.push(ctm);
        if (args?.[0]) ctm = multiply(ctm, Array.from(args[0] as ArrayLike<number>) as Matrix);
        break;
      case OPS.paintFormXObjectEnd:
        ctm = stack.pop() ?? IDENTITY;
        break;
      case OPS.paintImageXObject:
        addImage(ctm, args[1], String(args[0]));
        break;
      case OPS.paintInlineImageXObject:
        addImage(ctm, args[0]?.width ?? 0, `inline${i}`);
        break;
      case OPS.paintImageMaskXObject:
        addImage(ctm, args[0]?.width ?? 0, `mask${i}`);
        break;
      case OPS.paintImageXObjectRepeat: {
        const [key, sx, sy, positions] = args as [string, number, number, Float32Array];
        for (let p = 0; p < positions.length; p += 2) {
          addImage(multiply(ctm, [sx, 0, 0, sy, positions[p]!, positions[p + 1]!]), 0, key);
        }
        break;
      }
      case OPS.constructPath: {
        const [op, data] = args as [number, [ArrayLike<number> | null]];
        if (op === OPS.endPath || !data?.[0] || typeof data[0].length !== "number") break;
        for (const sub of subPaths(data[0])) {
          paths.push({ ...project(multiply(base, ctm), sub.x0, sub.y0, sub.x1, sub.y1), curved: sub.curved });
        }
        break;
      }
    }
  }
  return { images, paths };
}

function subPaths(data: ArrayLike<number>): (Box & { curved: boolean })[] {
  const out: (Box & { curved: boolean })[] = [];
  let box: (Box & { curved: boolean }) | undefined;
  const reach = (x: number, y: number) => {
    if (!box) box = { x0: x, y0: y, x1: x, y1: y, curved: false };
    else {
      box.x0 = Math.min(box.x0, x);
      box.y0 = Math.min(box.y0, y);
      box.x1 = Math.max(box.x1, x);
      box.y1 = Math.max(box.y1, y);
    }
  };
  let corners = 0;
  const flush = () => {
    if (box && (width(box) > 0 || height(box) > 0)) out.push(box);
    box = undefined;
    corners = 0;
  };
  for (let i = 0; i < data.length; ) {
    const op = data[i++];
    if (op === 0) {
      flush();
      reach(data[i]!, data[i + 1]!);
      i += 2;
    } else if (op === 1) {
      reach(data[i]!, data[i + 1]!);
      i += 2;
      // Plotting programs draw a curve as many short straight pieces.
      if (++corners > 10 && box) box.curved = true;
    } else if (op === 2 || op === 3) {
      const points = op === 2 ? 3 : 2;
      for (let p = 0; p < points; p++, i += 2) reach(data[i]!, data[i + 1]!);
      if (box) box.curved = true;
    }
  }
  flush();
  return out;
}

async function readGlyphs(page: PDFPageProxy, base: Matrix): Promise<Glyphs[]> {
  const content = await page.getTextContent();
  const bold = new Map<string, boolean>();
  const isBold = (font: string) => {
    if (!bold.has(font)) {
      let name = "";
      try {
        name = page.commonObjs.has(font) ? String((page.commonObjs.get(font) as { name?: string })?.name ?? "") : "";
      } catch {
        // The font has not been loaded; treat it as regular weight.
      }
      bold.set(font, /bold|black|heavy|demi|medi$/i.test(name));
    }
    return bold.get(font)!;
  };
  const glyphs: Glyphs[] = [];
  for (const item of content.items) {
    if (!("str" in item) || !item.str) continue;
    const m = multiply(base, item.transform as Matrix);
    const size = Math.hypot(m[2], m[3]) || item.height;
    if (Math.abs(m[1]) > Math.abs(m[0])) continue; // rotated side text, e.g. watermarks
    glyphs.push({
      text: item.str,
      size,
      bold: isBold(item.fontName),
      x0: m[4],
      y0: m[5] - size * 0.8,
      x1: m[4] + item.width,
      y1: m[5] + size * 0.2,
    });
  }
  return settleScripts(glyphs);
}

async function readOutline(pdf: PDFDocumentProxy): Promise<OutlineEntry[]> {
  type Node = { title: string; dest: string | unknown[] | null; items: Node[] };
  const entries: OutlineEntry[] = [];
  const walk = async (nodes: Node[], level: number): Promise<void> => {
    for (const node of nodes) {
      try {
        const dest = typeof node.dest === "string" ? await pdf.getDestination(node.dest) : node.dest;
        const ref = dest?.[0];
        const index = typeof ref === "number" ? ref : ref ? await pdf.getPageIndex(ref as never) : undefined;
        if (index !== undefined && node.title.trim()) entries.push({ title: node.title.trim(), level, page: index + 1 });
      } catch {
        // A bookmark that points nowhere is skipped.
      }
      if (level < 3 && entries.length < 600) await walk(node.items, level + 1);
    }
  };
  await walk(((await pdf.getOutline().catch(() => null)) ?? []) as Node[], 1);
  return entries;
}

interface PageScan {
  number: number;
  width: number;
  height: number;
  glyphs: Glyphs[];
  lines: Line[];
  tables: FoundTable[];
  graphics: Graphics;
}

export async function extractPdf(data: Uint8Array, progress: Progress): Promise<Extraction> {
  const pdfjs = await loadPdfjs();
  const pdf = await openPdf(data);
  try {
    const scans: PageScan[] = [];
    for (let number = 1; number <= pdf.numPages; number++) {
      const page = await pdf.getPage(number);
      const viewport = page.getViewport({ scale: 1 });
      const base = viewport.transform as Matrix;
      const graphics = await readGraphics(page, pdfjs, base);
      const glyphs = await readGlyphs(page, base);
      const lines = toLines(glyphs);
      const size = { width: viewport.width, height: viewport.height };
      const tables = findTables(glyphs, lines, graphics.paths, size);
      scans.push({ number, ...size, glyphs, lines, tables, graphics });
      page.cleanup();
      await progress((number / pdf.numPages) * 0.6, `${number}/${pdf.numPages}`);
    }

    const body = bodySize(scans.flatMap((s) => s.lines));
    const running = scans.length >= 4 ? findRunningText(scans) : new Set<string>();
    const repeated = repeatedImages(scans);

    const pages: ExtractedPage[] = [];
    const figures: ExtractedFigure[] = [];
    let cover: Buffer | undefined;

    for (const scan of scans) {
      const kept = scan.lines.filter(
        (l) => !running.has(runningKey(l, scan.height)) && !(/^\W*\d{1,4}\W*$/.test(l.text) && (l.y0 < scan.height * 0.08 || l.y1 > scan.height * 0.92)),
      );
      const letters = kept.reduce((n, l) => n + l.text.replace(/\s/g, "").length, 0);
      const pageArea = scan.width * scan.height;
      const biggest = Math.max(0, ...scan.graphics.images.map((i) => area(clampBox(i, scan.width, scan.height)) / pageArea));
      const needsOcr = letters < 40 && biggest > 0.35;

      const candidates = scan.graphics.images.filter((i) => {
        const share = area(clampBox(i, scan.width, scan.height)) / pageArea;
        return !repeated.has(imageKey(i)) && share < 0.88;
      });
      const regions = needsOcr
        ? []
        : findFigures(candidates, scan.graphics.paths, scan.glyphs, scan.tables, scan, scan.lines.filter((l) => FIGURE_CAPTION.test(l.text))).filter(
            (r) => !coversText(r, scan.lines, r.raster),
          );

      // Numbers along the axes of a chart are not sentences.
      const text = toParagraphs(
        kept.filter((l) => !(/^[\d\s.,%–-]+$/.test(l.text) && regions.some((r) => !r.raster && overlap(l, r) > area(l) * 0.6))),
        body,
      );

      if (scan.number === 1 || regions.length) {
        const page = await pdf.getPage(scan.number);
        if (scan.number === 1) cover = (await renderPage(page, 520 / scan.width)).toBuffer("image/jpeg", 82);
        for (const region of regions) figures.push(await cropFigure(page, scan, region));
        page.cleanup();
      }

      pages.push({
        number: scan.number,
        text,
        width: scan.width,
        height: scan.height,
        headings: mergeHeadings(kept, body),
        ocr: false,
        needsOcr,
      });
      await progress(0.6 + (scan.number / scans.length) * 0.4, `${scan.number}/${scans.length}`);
    }

    const info = (await pdf.getMetadata().catch(() => undefined))?.info as Record<string, unknown> | undefined;
    const meta: Record<string, string> = {};
    for (const key of ["Title", "Author", "Subject", "Keywords", "Creator", "CreationDate"]) {
      const value = info?.[key];
      if (typeof value === "string" && value.trim()) meta[key] = value.trim();
    }
    return {
      unit: "page",
      meta,
      pages,
      figures,
      tables: scans.flatMap((s) =>
        s.tables.map((t) => ({ page: s.number, rows: t.rows, caption: captionFor(t, s.lines, TABLE_CAPTION, 44) })),
      ),
      outline: await readOutline(pdf),
      cover,
    };
  } finally {
    await pdf.loadingTask.destroy();
  }
}

const imageKey = (i: Box) => [i.x0, i.y0, i.x1, i.y1].map((v) => Math.round(v / 3)).join(",");

/** Logos and page backgrounds: the same picture box on many pages. */
function repeatedImages(scans: PageScan[]): Set<string> {
  const count = new Map<string, number>();
  for (const s of scans) for (const key of new Set(s.graphics.images.map(imageKey))) count.set(key, (count.get(key) ?? 0) + 1);
  const need = Math.max(3, scans.length * 0.3);
  return new Set([...count].filter(([, n]) => n >= need).map(([key]) => key));
}

/** A region full of running text is a boxed paragraph, not a figure. */
function coversText(region: FigureRegion, lines: Line[], raster: boolean): boolean {
  const inside = lines.filter((l) => overlap(l, region) > area(l) * 0.7);
  const covered = inside.reduce((n, l) => n + area(l), 0) / area(region);
  const long = inside.filter((l) => l.text.length > 60).length;
  return raster ? covered > 0.6 : covered > 0.38 || long >= 3;
}

function mergeHeadings(lines: Line[], body: number): { text: string; level: number }[] {
  const out: { text: string; level: number; line: Line }[] = [];
  for (const line of lines) {
    const level = headingLevel(line, body);
    if (!level) continue;
    const last = out.at(-1);
    const wraps = last && last.level === level && line.y0 - last.line.y1 < line.size * 0.7 && line.y0 >= last.line.y0;
    if (wraps && Math.abs(line.size - last.line.size) < 0.6) {
      last.text += ` ${line.text}`;
      last.line = line;
    } else out.push({ text: line.text, level, line });
  }
  return out.map(({ text, level }) => ({ text, level }));
}

async function cropFigure(page: PDFPageProxy, scan: PageScan, region: FigureRegion): Promise<ExtractedFigure> {
  const wanted = region.raster ? Math.min(Math.max(region.density, 2), 4) : 3;
  const scale = Math.min(wanted, 2200 / Math.max(width(region), height(region)));
  const canvas = await renderPage(page, scale, region);
  return {
    page: scan.number,
    origin: region.raster ? "embedded" : "region",
    data: canvas.toBuffer("image/png"),
    contentType: "image/png",
    width: canvas.width,
    height: canvas.height,
    bbox: {
      x: region.x0 / scan.width,
      y: region.y0 / scan.height,
      w: width(region) / scan.width,
      h: height(region) / scan.height,
    },
    caption: captionFor(region, scan.lines, FIGURE_CAPTION),
  };
}
