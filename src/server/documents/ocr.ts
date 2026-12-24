import path from "node:path";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { OEM, PSM, createWorker, type Worker } from "tesseract.js";
import { AppError } from "../errors";
import { area, height, inflate, intersects, overlap, union, width, type Box } from "./layout";

export interface OcrResult {
  text: string;
  confidence: number;
  headings: { text: string; level: number }[];
  /** Picture areas found on the scan, in pixels of the given image. */
  pictures: Box[];
}

/**
 * Tesseract with Indonesian and English data that ships in assets/ocr, so
 * scans never leave the machine.
 */
export interface Ocr {
  read(image: Buffer): Promise<OcrResult>;
  close(): Promise<void>;
}

/** The engine lives in its own thread; when that thread dies it says nothing, so every wait has an end. */
async function within<T>(seconds: number, work: Promise<T>): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new AppError(500, "ocr_stuck", "Mesin OCR tidak menjawab. Coba lagi, atau mulai ulang JARVIS bila terulang.", "The OCR engine does not answer. Try again, or restart JARVIS if it happens again.")),
      seconds * 1000,
    );
  });
  try {
    return await Promise.race([work, late]);
  } finally {
    clearTimeout(timer);
  }
}

export async function openOcr(): Promise<Ocr> {
  const worker = await within(
    60,
    createWorker(["ind", "eng"], OEM.LSTM_ONLY, {
      langPath: path.join(process.cwd(), "assets", "ocr"),
      gzip: true,
      cacheMethod: "none",
    }),
  );
  await worker.setParameters({ tessedit_pageseg_mode: PSM.AUTO });
  return {
    read: (image) => within(240, readPage(worker, image)),
    close: async () => void (await worker.terminate()),
  };
}

async function readPage(worker: Worker, image: Buffer): Promise<OcrResult> {
  const { data } = await worker.recognize(image, {}, { text: true, blocks: true });
  const all = (data.blocks ?? []).flatMap((b) =>
    b.paragraphs.flatMap((p) =>
      p.lines
        .filter((l) => l.confidence > 45 && /[\p{L}\d]{2}/u.test(l.text))
        .map((l) => ({ text: clean(l.text), box: l.bbox as Box, confidence: l.confidence, paragraph: p })),
    ),
  );
  const pictures = await findPictures(
    image,
    all.filter((l) => l.confidence > 60).map((l) => l.box),
  );
  // Labels printed inside a plate belong to the picture, not to the running text.
  const lines = all.filter((l) => !pictures.some((p) => overlap(l.box, p) > area(l.box) * 0.6));
  const heights = lines.map((l) => height(l.box)).sort((a, b) => a - b);
  const typical = heights[Math.floor(heights.length / 2)] ?? 0;

  const paragraphs = new Map<unknown, string[]>();
  for (const l of lines) paragraphs.set(l.paragraph, [...(paragraphs.get(l.paragraph) ?? []), l.text]);

  return {
    text: [...paragraphs.values()].map((p) => p.join(" ").replace(/(\p{L})- (\p{Ll})/gu, "$1$2")).join("\n\n"),
    confidence: lines.length ? lines.reduce((n, l) => n + l.confidence, 0) / lines.length : 0,
    headings: lines
      .filter((l) => {
        const tall = height(l.box) > typical * 1.18 && paragraphs.get(l.paragraph)!.length === 1;
        return l.text.length > 3 && l.text.length < 110 && (tall || /^(bab|chapter|unit)\s+[\dIVX]+/i.test(l.text));
      })
      .map((l) => ({ text: l.text, level: height(l.box) > typical * 1.6 ? 1 : 2 })),
    pictures,
  };
}

/** A capital I standing alone is often read as a vertical bar. */
const clean = (text: string) => text.trim().replace(/(^|\s)\|(?=\s)/g, "$1I");

/** Inked areas of a scan that hold no recognised text: photographs, plates and drawings. */
async function findPictures(image: Buffer, text: Box[]): Promise<Box[]> {
  const source = await loadImage(image);
  const cell = Math.max(8, Math.round(source.width / 90));
  const cols = Math.floor(source.width / cell);
  const rows = Math.floor(source.height / cell);
  const canvas = createCanvas(cols * 4, rows * 4);
  const context = canvas.getContext("2d");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;

  const inked = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const box = { x0: c * cell, y0: r * cell, x1: (c + 1) * cell, y1: (r + 1) * cell };
      if (text.some((t) => intersects(inflate(t, 2), box))) continue;
      let dark = 0;
      for (let y = 0; y < 4; y++) {
        for (let x = 0; x < 4; x++) {
          const i = ((r * 4 + y) * canvas.width + c * 4 + x) * 4;
          if ((pixels[i]! + pixels[i + 1]! + pixels[i + 2]!) / 3 < 205) dark++;
        }
      }
      if (dark >= 2) inked[r * cols + c] = 1;
    }
  }

  const found: { box: Box; cells: number }[] = [];
  const queue: number[] = [];
  for (let start = 0; start < inked.length; start++) {
    if (!inked[start]) continue;
    queue.push(start);
    inked[start] = 0;
    let box: Box | undefined;
    let cells = 0;
    while (queue.length) {
      const at = queue.pop()!;
      const [r, c] = [Math.floor(at / cols), at % cols];
      const here = { x0: c * cell, y0: r * cell, x1: (c + 1) * cell, y1: (r + 1) * cell };
      box = box ? union(box, here) : here;
      cells++;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const [nr, nc] = [r + dr, c + dc];
          const next = nr * cols + nc;
          if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && inked[next]) {
            inked[next] = 0;
            queue.push(next);
          }
        }
      }
    }
    found.push({ box: box!, cells });
  }
  const pageArea = source.width * source.height;
  return found
    .filter(({ box, cells }) => {
      const share = area(box) / pageArea;
      const density = (cells * cell * cell) / area(box);
      return share > 0.035 && share < 0.85 && density > 0.18 && width(box) > source.width * 0.14 && height(box) > source.height * 0.06;
    })
    .map(({ box }) => inflate(box, cell));
}
