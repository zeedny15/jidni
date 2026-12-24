import path from "node:path";
import type { Content, ContentText, TableCell, TDocumentDefinitions } from "pdfmake/interfaces";
import { translator } from "@/lib/i18n";
import { columnShares, type Block, type Inline } from "./blocks";
import { CALLOUT_LABEL, type ExportDocument, type Picture } from "./collect";
import { drawMath } from "./math";

const INK = "#23262b";
const SOFT = "#686b70";
const LINE = "#d9d4c8";
const GOLD = "#7d6029";
const PANEL = "#f7f4ec";
const WIDTH = 595.28 - 2 * 62;

const font = (name: string) => path.join(process.cwd(), "assets/fonts", `${name}.ttf`);
const FONTS = {
  Serif: { normal: font("IBMPlexSerif-Regular"), bold: font("IBMPlexSerif-SemiBold"), italics: font("IBMPlexSerif-Italic"), bolditalics: font("IBMPlexSerif-SemiBoldItalic") },
  // Greek letters, ions and arrows that the text fonts do not have.
  Symbols: { normal: font("STIXTwoMath-Regular"), bold: font("STIXTwoMath-Regular"), italics: font("STIXTwoMath-Regular"), bolditalics: font("STIXTwoMath-Regular") },
  Sans: { normal: font("IBMPlexSans-Regular"), bold: font("IBMPlexSans-SemiBold"), italics: font("IBMPlexSans-Regular"), bolditalics: font("IBMPlexSans-SemiBold") },
};

let maker: Promise<typeof import("pdfmake")> | undefined;
const pdfmake = () =>
  (maker ??= import("pdfmake").then((module) => {
    const make = ((module as { default?: unknown }).default ?? module) as typeof import("pdfmake");
    make.setFonts(FONTS);
    make.setUrlAccessPolicy(() => false);
    make.setLocalAccessPolicy((file) => path.resolve(file).startsWith(path.join(process.cwd(), "assets/fonts") + path.sep));
    return make;
  }));

export async function toPdf(doc: ExportDocument): Promise<Buffer> {
  const tr = translator(doc.lang);
  const content: Content[] = [
    { text: spans([{ text: doc.title, bold: true }]), font: "Sans", bold: true, fontSize: 25, lineHeight: 1.12, margin: [0, 0, 0, 8] },
    { text: doc.subtitle, font: "Sans", fontSize: 10, color: SOFT },
    { canvas: [{ type: "line", x1: 0, y1: 0, x2: WIDTH, y2: 0, lineWidth: 0.7, lineColor: LINE }], margin: [0, 14, 0, 4] },
  ];
  for (const [i, section] of doc.sections.entries()) {
    content.push({ text: spans([{ text: section.title, bold: true }]), style: "h2", id: `s${i + 1}`, headlineLevel: 2 });
    for (const block of section.blocks) content.push(await render(block, doc, WIDTH));
  }
  const definition: TDocumentDefinitions = {
    pageSize: "A4",
    pageMargins: [62, 62, 62, 66],
    info: { title: doc.title, creator: "JARVIS", producer: "JARVIS" },
    defaultStyle: { font: "Serif", fontSize: 10.8, lineHeight: 1.42, color: INK },
    styles: {
      h2: { font: "Sans", bold: true, fontSize: 16, lineHeight: 1.2, margin: [0, 24, 0, 8] },
      h3: { font: "Sans", bold: true, fontSize: 12.2, lineHeight: 1.25, margin: [0, 13, 0, 4] },
      h4: { font: "Sans", bold: true, fontSize: 10.8, lineHeight: 1.25, margin: [0, 10, 0, 3] },
    },
    footer: (page, count) => ({
      margin: [62, 22, 62, 0],
      font: "Sans",
      fontSize: 8.5,
      color: SOFT,
      columns: [{ text: doc.footer }, { text: tr(`Halaman ${page} dari ${count}`, `Page ${page} of ${count}`), alignment: "right", width: "auto" }],
    }),
    // A heading never stays alone at the bottom of a page.
    pageBreakBefore: (node, nodes) => {
      const following = (nodes as unknown as { getFollowingNodesOnPage(): unknown[] }).getFollowingNodesOnPage();
      return Boolean(node.headlineLevel) && following.length === 0 && (node.startPosition?.verticalRatio ?? 0) > 0.5;
    },
    content,
  };
  const make = await pdfmake();
  return Buffer.from(await make.createPdf(definition).getBuffer());
}

/** Letters of the text fonts; anything else is set in the symbol font. */
const COVERED = /^[\u0020-\u024f\u1e00-\u1eff\u2010-\u2026\u2030-\u203a\u2070\u2074-\u2079\u2080-\u2089\u20ac\u2122\u2190-\u2193\u2202\u2206\u220f\u2211\u2212\u221a\u221e\u222b\u2248\u2260\u2264\u2265\n\t]$/;
const splitByFont = (item: Inline): (Inline & { symbols?: boolean })[] => {
  const parts: (Inline & { symbols?: boolean })[] = [];
  for (const c of item.text) {
    const symbols = !COVERED.test(c);
    const last = parts.at(-1);
    if (last && Boolean(last.symbols) === symbols) last.text += c;
    else parts.push({ ...item, text: c, symbols });
  }
  return parts;
};

const spans = (items: Inline[]): ContentText["text"] =>
  items.flatMap(splitByFont).map((i) => ({
    text: i.text,
    bold: i.bold,
    italics: i.italic,
    ...(i.code ? { font: "Sans", fontSize: 9.6 } : {}),
    ...(i.source ? { color: GOLD, fontSize: 9 } : {}),
    ...(i.strike ? { decoration: "lineThrough" as const } : {}),
    ...(i.href ? { link: i.href, color: GOLD } : {}),
    ...(i.symbols ? { font: "Symbols" } : {}),
  }));

function picture(p: Picture, available: number): Content {
  // At most the page width and about half a page; small pictures are not blown up.
  const scale = Math.min(1, available / (p.width * 0.75), 330 / (p.height * 0.75));
  return {
    unbreakable: true,
    margin: [0, 10, 0, 12],
    stack: [
      { image: `data:image/${p.type === "jpg" ? "jpeg" : "png"};base64,${p.data.toString("base64")}`, width: p.width * 0.75 * scale, alignment: "center" },
      ...(p.caption ? [{ text: spans([{ text: p.caption }]), font: "Sans", fontSize: 8.8, color: SOFT, alignment: "center" as const, margin: [0, 6, 0, 0] as [number, number, number, number], lineHeight: 1.3 }] : []),
      { text: p.label, font: "Sans", fontSize: 8.4, color: GOLD, alignment: "center", margin: [0, p.caption ? 1 : 6, 0, 0], lineHeight: 1.3 },
    ],
  };
}

async function render(block: Block, doc: ExportDocument, width: number): Promise<Content> {
  const nested = (blocks: Block[], w: number) => Promise.all(blocks.map((b) => render(b, doc, w)));
  switch (block.type) {
    case "heading":
      return { text: spans(block.inlines), style: `h${block.level}`, headlineLevel: block.level };
    case "paragraph":
      return { text: spans(block.inlines), margin: [0, 0, 0, 7] };
    case "list": {
      const items: Content[] = await Promise.all(
        block.items.map(async (item) => {
          const stack = await nested(item, width - 14);
          return stack.length === 1 ? { ...(stack[0] as object), margin: [0, 0, 0, 3] } as Content : { stack, margin: [0, 0, 0, 1] };
        }),
      );
      return block.ordered ? { ol: items, start: block.start, margin: [0, 1, 0, 6], markerColor: SOFT } : { ul: items, margin: [0, 1, 0, 6], markerColor: GOLD };
    }
    case "quote": {
      const label = block.callout && translator(doc.lang)(...CALLOUT_LABEL[block.callout]!);
      return {
        margin: [0, 5, 0, 11],
        table: {
          widths: ["*"],
          body: [
            [
              {
                border: [false, false, false, false],
                fillColor: PANEL,
                margin: [9, 7, 9, 2],
                stack: [...(label ? [{ text: label, font: "Sans", bold: true, fontSize: 9, color: GOLD, margin: [0, 0, 0, 3] as [number, number, number, number] }] : []), ...(await nested(block.blocks, width - 26))],
              },
            ],
          ],
        },
      };
    }
    case "table": {
      const columns = Math.max(block.header.length, ...block.rows.map((r) => r.length), 1);
      const row = (cells: Inline[][], head: boolean): TableCell[] =>
        Array.from({ length: columns }, (_, i) => ({ text: spans(cells[i] ?? []), ...(head ? { font: "Sans", bold: true, fontSize: 9 } : { fontSize: 9.8 }), lineHeight: 1.28 }));
      return {
        margin: [0, 6, 0, 12],
        table: { headerRows: 1, dontBreakRows: true, widths: columnShares(block, columns).map((share, i, all) => (i === all.length - 1 ? "*" : `${Math.floor(share * 1000) / 10}%`)), body: [row(block.header, true), ...block.rows.map((r) => row(r, false))] },
        layout: {
          hLineWidth: (i) => (i === 0 ? 0 : i === 1 ? 0.9 : 0.5),
          vLineWidth: () => 0,
          hLineColor: (i) => (i === 1 ? SOFT : LINE),
          paddingLeft: (i) => (i === 0 ? 0 : 7),
          paddingRight: () => 7,
          paddingTop: () => 5,
          paddingBottom: () => 4,
        },
      };
    }
    case "figure": {
      const p = doc.pictures.get(block.id);
      return p ? picture(p, width) : { text: "" };
    }
    case "diagram": {
      const p = doc.diagrams.get(block.code);
      return p ? picture(p, width) : code(block.code);
    }
    case "code":
      return code(block.text);
    case "math": {
      const drawn = await drawMath(block.tex);
      if (!drawn) return { text: block.tex, alignment: "center", margin: [0, 6, 0, 10] };
      const scale = Math.min(1.05, width / drawn.width);
      return { svg: drawn.svg, width: drawn.width * scale, alignment: "center", margin: [0, 6, 0, 12] };
    }
    case "rule":
      return { canvas: [{ type: "line", x1: 0, y1: 0, x2: width, y2: 0, lineWidth: 0.5, lineColor: LINE }], margin: [0, 8, 0, 12] };
  }
}

const code = (text: string): Content => ({ text, font: "Sans", fontSize: 8.6, preserveLeadingSpaces: true, background: PANEL, margin: [0, 4, 0, 10], lineHeight: 1.3 });
