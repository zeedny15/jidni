import type { BBox, FigureOrigin, PageUnit } from "@/lib/types";

export interface ExtractedPage {
  number: number;
  text: string;
  width: number;
  height: number;
  headings: { text: string; level: number }[];
  ocr: boolean;
  ocrConfidence?: number;
  /** Page has a picture but almost no text: it needs OCR. */
  needsOcr: boolean;
}

export interface ExtractedFigure {
  page: number;
  origin: FigureOrigin;
  data: Buffer;
  contentType: "image/png" | "image/jpeg" | "image/webp";
  width: number;
  height: number;
  bbox?: BBox;
  caption: string;
}

export interface ExtractedTable {
  page: number;
  caption: string;
  rows: string[][];
}

export interface OutlineEntry {
  title: string;
  level: number;
  page: number;
}

export interface Extraction {
  unit: PageUnit;
  meta: Record<string, string>;
  pages: ExtractedPage[];
  figures: ExtractedFigure[];
  tables: ExtractedTable[];
  /** Bookmarks or heading styles stored in the file, when it has them. */
  outline: OutlineEntry[];
  cover?: Buffer;
}

export type Progress = (fraction: number, detail?: string) => void | Promise<void>;
