/**
 * JARVIS texts are Markdown with two extra marks:
 *   [[figure:fig_x]]  an original picture from the document, on its own line
 *   [p:12], [p:12-14] the source page of a statement
 * and in conversations [[cite:1]], a pointer to a verified passage.
 */
export const FIGURE_TOKEN = /\[\[figure:([\w-]+)\]\]/g;
export const PAGE_TOKEN = /\[p:(\d+)(?:-(\d+))?\]/g;
export const CITE_TOKEN = /\[\[cite:(\d+)\]\]/g;

const LOOSE_FIGURE = /[ \t]*!?\[{1,2}\s*figure\s*:\s*([\w-]+)\s*\]{1,2}(?:\([^)]*\))?[ \t]*/gi;
const LOOSE_PAGES = /\[p\s*[:.]\s*([\d\s,;–—-]+)\]/gi;

/** Applies a change to everything outside fenced code blocks. */
export function outsideFences(markdown: string, change: (text: string) => string): string {
  return markdown
    .split(/(^```[\s\S]*?^```[ \t]*$)/m)
    .map((part, i) => (i % 2 ? part : change(part)))
    .join("");
}

export interface CleanOptions {
  title: string;
  figureIds: ReadonlySet<string>;
  pageCount: number;
}

/**
 * Checks generated text against the document: pictures that do not exist and
 * pages outside the document are removed, so no reference can be invented.
 */
export function cleanSection(raw: string, options: CleanOptions): string {
  let text = raw.trim().replace(/^```(?:markdown|md)\n([\s\S]*)\n```$/, "$1");
  if ((text.match(/^```/gm)?.length ?? 0) % 2) text += "\n```";
  const shown = new Set<string>();
  text = outsideFences(text, (part) =>
    part
      .replace(LOOSE_FIGURE, (_all, id: string) => {
        if (!options.figureIds.has(id) || shown.has(id)) return " ";
        shown.add(id);
        return `\n\n[[figure:${id}]]\n\n`;
      })
      .replace(LOOSE_PAGES, (_all, list: string) => pageTokens(list, options.pageCount))
      .replace(/^[ \t]*\$\$[ \t]*(\S.*?)[ \t]*\$\$[ \t]*$/gm, "$$$$\n$1\n$$$$")
      .replace(/^#{1,2}\s+(.+)$/gm, "### $1")
      .replace(/^(#{3,6})\s+/gm, "$1 ")
      .replace(/[ \t]+$/gm, "")
      .replace(/ ([.,;])(?=\s|$)/g, "$1")
      .replace(/\n{3,}/g, "\n\n"),
  ).trim();
  const first = /^### (.+)\n+/.exec(text);
  if (first && same(first[1]!, options.title)) text = text.slice(first[0].length);
  return text.trim();
}

const same = (a: string, b: string) => {
  const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\d]+/gu, "");
  return norm(a) === norm(b);
};

function pageTokens(list: string, pageCount: number): string {
  return list
    .split(/[,;]/)
    .map((item) => {
      const [from, to] = item.split(/[-–—]/).map((n) => Number(n.trim()));
      if (!from || from > pageCount) return "";
      return to && to > from && to <= pageCount ? `[p:${from}-${to}]` : `[p:${from}]`;
    })
    .join("");
}

export const figureIdsIn = (markdown: string) => [...markdown.matchAll(FIGURE_TOKEN)].map((m) => m[1]!);

export function pagesIn(markdown: string): number[] {
  const pages = new Set<number>();
  for (const m of markdown.matchAll(PAGE_TOKEN)) {
    for (let p = Number(m[1]); p <= Math.min(Number(m[2] ?? m[1]), Number(m[1]) + 50); p++) pages.add(p);
  }
  return [...pages].sort((a, b) => a - b);
}

/** Turns Markdown into sentences that sound right when read aloud. */
export function toSpeech(markdown: string): string[] {
  const text = markdown
    .replace(/^```[\s\S]*?^```[ \t]*$/gm, "")
    .replace(/^\|.*\|\s*$/gm, "")
    .replace(FIGURE_TOKEN, "")
    .replace(PAGE_TOKEN, "")
    .replace(CITE_TOKEN, "")
    .replace(/^>\s*\[!\w+\]\s*/gm, "")
    .replace(/^>\s?/gm, "")
    .replace(/^#{1,6}\s+(.+)$/gm, "$1.")
    .replace(/^\s*(?:[-*+]|\d+[.)])\s+(.+?)([.!?:;])?$/gm, "$1$2.")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\$\$?([^$]+)\$\$?/g, "$1")
    .replace(/[*_`~]+/g, "")
    .replace(/→/g, ", ")
    .replace(/ +([.,;:!?])/g, "$1")
    .replace(/([.!?:;])\./g, "$1")
    .replace(/\s+/g, " ")
    .trim();
  const sentences = text.match(/[^.!?]+(?:[.!?]+(?=\s|$)|$|[.!?]+)/g) ?? [];
  const out: string[] = [];
  for (const piece of sentences) {
    const last = out.at(-1);
    // Short sentences are spoken together; long pauses between them sound robotic.
    if (last !== undefined && (last.length + piece.length < 180 || !/[.!?]\s*$/.test(last))) out[out.length - 1] = last + piece;
    else out.push(piece);
  }
  return out.map((s) => s.trim()).filter((s) => /[\p{L}\d]/u.test(s));
}
