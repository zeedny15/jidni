import type { PhrasingContent, RootContent, Root } from "mdast";
import { toString } from "mdast-util-to-string";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { PAGE_TOKEN } from "@/lib/content";
import { pageLabel } from "@/lib/i18n";
import type { Lang, PageUnit } from "@/lib/types";
import { mathToText } from "./math";

/** One neutral document model; PDF, Word and HTML are all written from it. */
export interface Inline {
  text: string;
  bold?: boolean;
  italic?: boolean;
  code?: boolean;
  strike?: boolean;
  href?: string;
  /** A source page mark such as “(hal. 12)”. */
  source?: boolean;
  /** LaTeX of an inline formula; `text` holds a plain version. */
  tex?: string;
}
export type Callout = "tip" | "important" | "warning" | "note" | "personal";
export type Block =
  | { type: "heading"; level: 1 | 2 | 3 | 4; inlines: Inline[] }
  | { type: "paragraph"; inlines: Inline[] }
  | { type: "list"; ordered: boolean; start: number; items: Block[][] }
  | { type: "quote"; callout?: Callout; blocks: Block[] }
  | { type: "table"; header: Inline[][]; rows: Inline[][][] }
  | { type: "figure"; id: string }
  | { type: "diagram"; code: string }
  | { type: "code"; text: string }
  | { type: "math"; tex: string }
  | { type: "rule" };

const parser = unified().use(remarkParse).use(remarkGfm).use(remarkMath);

export function toBlocks(markdown: string, lang: Lang, unit: PageUnit): Block[] {
  const root = parser.parse(markdown) as Root;
  return root.children.flatMap((node) => block(node, lang, unit));
}

const FIGURE_ONLY = /^\s*\[\[figure:([\w-]+)\]\]\s*$/;
const CALLOUT = /^\s*\[!(TIP|IMPORTANT|WARNING|NOTE|CAUTION)\]\s*/i;

function block(node: RootContent, lang: Lang, unit: PageUnit): Block[] {
  const nested = (children: RootContent[]) => children.flatMap((c) => block(c, lang, unit));
  const inline = (children: PhrasingContent[]) => inlines(children, {}, lang, unit);
  switch (node.type) {
    case "heading":
      return [{ type: "heading", level: Math.min(4, Math.max(3, node.depth)) as 3 | 4, inlines: inline(node.children) }];
    case "paragraph": {
      const figure = FIGURE_ONLY.exec(toString(node));
      if (figure) return [{ type: "figure", id: figure[1]! }];
      const only = node.children[0];
      if (node.children.length === 1 && only?.type === "inlineMath") return [{ type: "math", tex: only.value }];
      return [{ type: "paragraph", inlines: inline(node.children) }];
    }
    case "list":
      return [
        {
          type: "list",
          ordered: Boolean(node.ordered),
          start: node.start ?? 1,
          items: node.children.map((item) => {
            const blocks = nested(item.children);
            if (typeof item.checked === "boolean" && blocks[0]?.type === "paragraph") blocks[0].inlines.unshift({ text: item.checked ? "[x] " : "[ ] " });
            return blocks;
          }),
        },
      ];
    case "blockquote": {
      const blocks = nested(node.children);
      const first = blocks[0];
      if (first?.type === "paragraph" && first.inlines[0]) {
        const match = CALLOUT.exec(first.inlines[0].text);
        if (match) {
          first.inlines[0].text = first.inlines[0].text.slice(match[0].length);
          if (!first.inlines.some((i) => i.text.trim())) blocks.shift();
          const name = match[1]!.toLowerCase();
          return [{ type: "quote", callout: (name === "caution" ? "warning" : name) as Callout, blocks }];
        }
      }
      return [{ type: "quote", blocks }];
    }
    case "table": {
      const [header, ...rows] = node.children.map((row) => row.children.map((cell) => inline(cell.children)));
      return [{ type: "table", header: header ?? [], rows }];
    }
    case "code":
      return [node.lang === "mermaid" ? { type: "diagram", code: node.value.trim() } : { type: "code", text: node.value }];
    case "math":
      return [{ type: "math", tex: node.value }];
    case "thematicBreak":
      return [{ type: "rule" }];
    case "html": {
      const text = node.value.replace(/<(script|style)[\s\S]*?(<\/\1>|$)/gi, "").replace(/<[^>]*>/g, "").trim();
      return text ? [{ type: "paragraph", inlines: [{ text }] }] : [];
    }
    default:
      return [];
  }
}

function inlines(nodes: PhrasingContent[], style: Omit<Inline, "text">, lang: Lang, unit: PageUnit): Inline[] {
  return nodes.flatMap((node): Inline[] => {
    switch (node.type) {
      case "text":
        return splitPages(node.value, style, lang, unit);
      case "strong":
        return inlines(node.children, { ...style, bold: true }, lang, unit);
      case "emphasis":
        return inlines(node.children, { ...style, italic: true }, lang, unit);
      case "delete":
        return inlines(node.children, { ...style, strike: true }, lang, unit);
      case "inlineCode":
        return [{ ...style, code: true, text: node.value }];
      case "inlineMath":
        return [{ ...style, italic: true, tex: node.value, text: mathToText(node.value) }];
      case "break":
        return [{ ...style, text: "\n" }];
      case "link":
        return inlines(node.children, /^(https?:|mailto:)/i.test(node.url) ? { ...style, href: node.url } : style, lang, unit);
      case "html":
        return /^<br\s*\/?>$/i.test(node.value) ? [{ ...style, text: "\n" }] : [];
      default:
        return "value" in node && typeof node.value === "string" ? [{ ...style, text: node.value }] : [];
    }
  });
}

function splitPages(value: string, style: Omit<Inline, "text">, lang: Lang, unit: PageUnit): Inline[] {
  const out: Inline[] = [];
  let at = 0;
  for (const m of value.matchAll(PAGE_TOKEN)) {
    const before = value.slice(at, m.index);
    if (before) out.push({ ...style, text: before });
    const label = `${pageLabel(lang, unit, Number(m[1]))}${m[2] ? `–${m[2]}` : ""}`;
    out.push({ text: `${/\s$/.test(before) || (!before && !out.length) ? "" : " "}(${label.replaceAll(" ", "\u00a0")})`, source: true });
    at = m.index + m[0].length;
  }
  if (at < value.length) out.push({ ...style, text: value.slice(at).replace(/\[\[figure:[\w-]+\]\]/g, "") });
  return out;
}

/** Columns share the width by how much they hold, so short labels do not waste room. */
export function columnShares(table: Extract<Block, { type: "table" }>, columns: number): number[] {
  const weights = Array.from({ length: columns }, (_, i) => {
    const lengths = [table.header, ...table.rows].map((row) => (row[i] ?? []).reduce((n, s) => n + s.text.length, 0));
    return Math.min(90, Math.max(9, ...lengths.map((l) => Math.sqrt(l) * 6)));
  });
  const total = weights.reduce((a, b) => a + b, 0);
  return weights.map((w) => w / total);
}
