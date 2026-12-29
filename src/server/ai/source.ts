import { and, asc, eq } from "drizzle-orm";
import type { DocumentUnderstanding } from "@/lib/types";
import { getDb, t } from "../db/client";
import { getAi } from "../settings";
import { getDocument, type DocumentRow } from "../documents/ingest";

type PageRow = typeof t.pages.$inferSelect;
type FigureRow = typeof t.figures.$inferSelect;
type TableRow = typeof t.docTables.$inferSelect;
type SectionRow = typeof t.docSections.$inferSelect;

/** Everything JARVIS knows about one document, ready to be shown to the model. */
export interface Source {
  document: DocumentRow;
  pages: PageRow[];
  figures: FigureRow[];
  tables: TableRow[];
  chapters: SectionRow[];
  /** Most tokens of document text one request may carry. */
  limit?: number;
}

/** Indonesian text averages a little over three characters per token. */
const estimateTokens = (text: string) => Math.ceil(text.length / 3);

/** Above this the whole text no longer fits one request next to its instructions and answer. */
export const WHOLE_LIMIT = 600_000;
/** The free tier also counts tokens per minute, so one request must stay well below what the model could read. */
const FREE_WHOLE_LIMIT = 120_000;

export async function loadSource(documentId: string): Promise<Source> {
  const db = await getDb();
  const document = await getDocument(documentId);
  const [ai, pages, figures, tables, chapters] = await Promise.all([
    getAi(),
    db.select().from(t.pages).where(eq(t.pages.documentId, documentId)).orderBy(asc(t.pages.number)),
    db
      .select()
      .from(t.figures)
      .where(and(eq(t.figures.documentId, documentId), eq(t.figures.hidden, false)))
      .orderBy(asc(t.figures.page), asc(t.figures.position)),
    db.select().from(t.docTables).where(eq(t.docTables.documentId, documentId)).orderBy(asc(t.docTables.page), asc(t.docTables.position)),
    db.select().from(t.docSections).where(eq(t.docSections.documentId, documentId)).orderBy(asc(t.docSections.position)),
  ]);
  return { document, pages, figures, tables, chapters, limit: ai?.provider === "gemini" ? FREE_WHOLE_LIMIT : WHOLE_LIMIT };
}

export function markdownTable(rows: string[][]): string {
  const cell = (c: string) => c.replace(/\s*\n\s*/g, " ").replace(/\|/g, "\\|").trim() || " ";
  const [head = [], ...body] = rows;
  return [head, head.map(() => "---"), ...body].map((r) => `| ${r.map(cell).join(" | ")} |`).join("\n");
}

function pageText(source: Source, page: PageRow): string {
  const parts = [page.text];
  for (const table of source.tables.filter((x) => x.page === page.number)) {
    parts.push(`<table caption="${attr(table.caption)}">\n${markdownTable(table.rows)}\n</table>`);
  }
  for (const f of source.figures.filter((x) => x.page === page.number)) {
    const about = [f.caption, f.description].filter(Boolean).join(" — ");
    parts.push(`<figure id="${f.id}" kind="${f.kind ?? "unknown"}">${about || "(no caption)"}</figure>`);
  }
  return `<page n="${page.number}">\n${parts.filter(Boolean).join("\n\n")}\n</page>`;
}
const attr = (text: string) => text.replace(/["<>]/g, "'");

const header = (source: Source, scope: string) =>
  `<document title="${attr(source.document.title)}" pages="${source.document.pageCount}" unit="${source.document.pageUnit}" scope="${scope}">`;

export function wholeText(source: Source): string {
  return `${header(source, "complete")}\n${source.pages.map((p) => pageText(source, p)).join("\n")}\n</document>`;
}

export const fitsWhole = (source: Source) => estimateTokens(wholeText(source)) <= (source.limit ?? WHOLE_LIMIT);

/** Consecutive page groups, each small enough for one request. */
export function splitSource(source: Source): string[] {
  const parts: string[] = [];
  let current: string[] = [];
  let size = 0;
  let first = 1;
  const flush = (last: number) => {
    if (current.length) parts.push(`${header(source, `pages ${first}-${last}`)}\n${current.join("\n")}\n</document>`);
    current = [];
    size = 0;
    first = last + 1;
  };
  for (const page of source.pages) {
    const text = pageText(source, page);
    const cost = estimateTokens(text);
    if (current.length && size + cost > ((source.limit ?? WHOLE_LIMIT) * 2) / 3) flush(page.number - 1);
    current.push(text);
    size += cost;
  }
  flush(source.pages.at(-1)?.number ?? 1);
  return parts;
}

/** For very long books: the outline JARVIS built while reading everything, without the page text. */
export function outlineText(source: Source): string {
  const u = source.document.understanding as DocumentUnderstanding | null;
  const lines = u
    ? [u.synopsis, ...u.outline.map((o) => `- [${o.pageStart}-${o.pageEnd}] ${o.title}: ${o.gist}`)]
    : source.chapters.map((c) => `${"  ".repeat(c.level - 1)}- [${c.pageStart}-${c.pageEnd}] ${c.title}`);
  return `${header(source, "outline only")}\n${lines.join("\n")}\n</document>`;
}

export function pagesText(source: Source, numbers: Iterable<number>): string {
  const wanted = new Set(numbers);
  return source.pages
    .filter((p) => wanted.has(p.number))
    .map((p) => pageText(source, p))
    .join("\n");
}
