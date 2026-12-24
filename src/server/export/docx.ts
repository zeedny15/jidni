import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  Footer,
  HeadingLevel,
  ImageRun,
  LevelFormat,
  LineRuleType,
  Packer,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
  type IParagraphOptions,
} from "docx";
import sharp from "sharp";
import { translator } from "@/lib/i18n";
import { columnShares, type Block, type Inline } from "./blocks";
import { CALLOUT_LABEL, type ExportDocument, type Picture } from "./collect";
import { drawMath } from "./math";

const INK = "23262B";
const SOFT = "686B70";
const LINE = "D9D4C8";
const GOLD = "7D6029";
const PANEL = "F7F4EC";
/** Usable width of an A4 page with 2.4 cm margins, in pixels at 96 dpi and in twentieths of a point. */
const MAX_PX = 612;
const MAX_TWIP = 9180;
const SANS = "Calibri";
const SERIF = "Cambria";

type Child = Paragraph | Table;
interface Place {
  indent: number;
  shaded?: boolean;
}

export async function toDocx(doc: ExportDocument): Promise<Buffer> {
  const tr = translator(doc.lang);
  let lists = 0;
  const numbering: { reference: string; start: number }[] = [];

  const children: Child[] = [
    new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun(doc.title)] }),
    new Paragraph({ children: [new TextRun({ text: doc.subtitle, font: SANS, size: 20, color: SOFT })], border: { bottom: { style: BorderStyle.SINGLE, size: 5, color: LINE, space: 10 } }, spacing: { after: 160 } }),
  ];

  const runs = (items: Inline[], extra: { bold?: boolean; font?: string; size?: number } = {}) =>
    items.map((i) => {
      const run = new TextRun({
        children: i.text.split("\n").flatMap((part, n) => (n ? ["\n", part] : [part])).filter((p) => p !== "\n"),
        break: i.text === "\n" ? 1 : undefined,
        bold: i.bold || extra.bold,
        italics: i.italic,
        strike: i.strike,
        font: i.code ? "Consolas" : extra.font,
        size: i.source ? 18 : extra.size,
        color: i.source || i.href ? GOLD : undefined,
      });
      return i.href ? new ExternalHyperlink({ link: i.href, children: [run] }) : run;
    });

  const base = (place: Place): Partial<IParagraphOptions> => ({
    indent: place.indent ? { left: place.indent } : undefined,
    ...(place.shaded ? { shading: { type: ShadingType.CLEAR, fill: PANEL, color: "auto" }, border: { left: { style: BorderStyle.SINGLE, size: 12, color: "C9AF77", space: 8 } } } : {}),
  });

  const image = (p: Pick<Picture, "data" | "type" | "width" | "height">, place: Place, alt: string) => {
    const scale = Math.min(1, (MAX_PX - place.indent / 15) / p.width, 440 / p.height);
    return new Paragraph({
      ...base(place),
      alignment: AlignmentType.CENTER,
      keepNext: true,
      spacing: { before: 160, after: 80, line: 240, lineRule: LineRuleType.AUTO },
      children: [
        new ImageRun({
          type: p.type,
          data: p.data,
          transformation: { width: Math.round(p.width * scale), height: Math.round(p.height * scale) },
          altText: { name: alt.slice(0, 60), title: alt.slice(0, 60), description: alt },
        }),
      ],
    });
  };
  const picture = (p: Picture, place: Place): Child[] => [
    image(p, place, p.caption || p.label),
    new Paragraph({
      ...base(place),
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 },
      children: [
        ...(p.caption ? [new TextRun({ text: `${p.caption} — `, font: SANS, size: 18, color: SOFT })] : []),
        new TextRun({ text: p.label, font: SANS, size: 18, color: GOLD }),
      ],
    }),
  ];

  const render = async (block: Block, place: Place): Promise<Child[]> => {
    const nested = async (blocks: Block[], p: Place) => (await Promise.all(blocks.map((b) => render(b, p)))).flat();
    switch (block.type) {
      case "heading":
        return [new Paragraph({ ...base(place), heading: block.level === 4 ? HeadingLevel.HEADING_3 : HeadingLevel.HEADING_2, children: runs(block.inlines) })];
      case "paragraph":
        return [new Paragraph({ ...base(place), children: runs(block.inlines) })];
      case "list": {
        const reference = block.ordered ? `n${++lists}` : "bullets";
        if (block.ordered) numbering.push({ reference, start: block.start });
        const level = Math.min(4, Math.round(place.indent / 400));
        const out: Child[] = [];
        for (const item of block.items) {
          const [first, ...rest] = item;
          const lead = first?.type === "paragraph" ? first.inlines : [];
          out.push(new Paragraph({ ...base({ ...place, indent: 0 }), numbering: { reference, level }, spacing: { after: 60 }, children: runs(lead) }));
          out.push(...(await nested(first?.type === "paragraph" ? rest : item, { ...place, indent: (level + 1) * 400 })));
        }
        return out;
      }
      case "quote": {
        const label = block.callout && tr(...CALLOUT_LABEL[block.callout]!);
        const inner = { indent: place.indent + 200, shaded: true };
        return [
          ...(label ? [new Paragraph({ ...base(inner), keepNext: true, spacing: { before: 120, after: 40 }, children: [new TextRun({ text: label, bold: true, font: SANS, size: 19, color: GOLD })] })] : []),
          ...(await nested(block.blocks, inner)),
        ];
      }
      case "table": {
        const columns = Math.max(block.header.length, ...block.rows.map((r) => r.length), 1);
        const widths = columnShares(block, columns).map((share) => Math.floor(share * MAX_TWIP));
        const row = (cells: Inline[][], head: boolean) =>
          new TableRow({
            tableHeader: head,
            cantSplit: true,
            children: Array.from(
              { length: columns },
              (_, i) =>
                new TableCell({
                  width: { size: widths[i]!, type: WidthType.DXA },
                  margins: { top: 70, bottom: 70, left: 100, right: 100 },
                  shading: head ? { type: ShadingType.CLEAR, fill: PANEL, color: "auto" } : undefined,
                  children: [new Paragraph({ spacing: { after: 0 }, children: runs(cells[i] ?? [], head ? { bold: true, font: SANS, size: 19 } : { size: 20 }) })],
                }),
            ),
          });
        const edge = { style: BorderStyle.SINGLE, size: 4, color: LINE };
        const none = { style: BorderStyle.NONE, size: 0, color: "auto" };
        return [
          new Table({
            width: { size: MAX_TWIP, type: WidthType.DXA },
            columnWidths: widths,
            borders: { top: edge, bottom: edge, insideHorizontal: edge, left: none, right: none, insideVertical: none },
            rows: [row(block.header, true), ...block.rows.map((r) => row(r, false))],
          }),
          new Paragraph({ spacing: { after: 120 }, children: [] }),
        ];
      }
      case "figure": {
        const p = doc.pictures.get(block.id);
        return p ? picture(p, place) : [];
      }
      case "diagram": {
        const p = doc.diagrams.get(block.code);
        return p ? picture(p, place) : code(block.code, place);
      }
      case "code":
        return code(block.text, place);
      case "math": {
        const drawn = await drawMath(block.tex);
        if (!drawn) return [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun(block.tex)] })];
        const data = await sharp(Buffer.from(drawn.svg), { density: 288 }).flatten({ background: "#ffffff" }).png().toBuffer();
        return [image({ data, type: "png", width: drawn.width * 1.33, height: drawn.height * 1.33 }, place, block.tex)];
      }
      case "rule":
        return [new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: LINE } }, children: [] })];
    }
  };
  const code = (text: string, place: Place): Child[] =>
    text.split("\n").map((line) => new Paragraph({ ...base({ ...place, shaded: true }), spacing: { after: 0 }, children: [new TextRun({ text: line, font: "Consolas", size: 18 })] }));

  for (const section of doc.sections) {
    children.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(section.title)] }));
    for (const block of section.blocks) children.push(...(await render(block, { indent: 0 })));
  }

  const levels = (format: (level: number) => { format: (typeof LevelFormat)[keyof typeof LevelFormat]; text: string; start?: number }) =>
    Array.from({ length: 5 }, (_, level) => ({ level, ...format(level), alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: (level + 1) * 400, hanging: 300 } } } }));

  const heading = (size: number, before: number, after: number) => ({ run: { font: SANS, bold: true, size, color: INK }, paragraph: { spacing: { before, after, line: 264, lineRule: LineRuleType.AUTO }, keepNext: true } });
  const file = new Document({
    title: doc.title,
    creator: "JARVIS",
    lastModifiedBy: "JARVIS",
    description: doc.subtitle,
    styles: {
      default: {
        document: { run: { font: SERIF, size: 22, color: INK, language: { value: doc.lang === "en" ? "en-US" : "id-ID" } }, paragraph: { spacing: { after: 130, line: 318, lineRule: LineRuleType.AUTO } } },
        title: { run: { font: SANS, bold: true, size: 50, color: INK }, paragraph: { spacing: { after: 100, line: 252, lineRule: LineRuleType.AUTO } } },
        heading1: heading(32, 460, 150),
        heading2: heading(25, 280, 90),
        heading3: heading(22, 220, 70),
      },
    },
    numbering: {
      config: [
        { reference: "bullets", levels: levels((l) => ({ format: LevelFormat.BULLET, text: l % 2 ? "–" : "•" })) },
        ...numbering.map(({ reference, start }) => ({ reference, levels: levels((l) => ({ format: LevelFormat.DECIMAL, text: `%${l + 1}.`, start })) })),
      ],
    },
    sections: [
      {
        properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1360, bottom: 1360, left: 1360, right: 1360 } } },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [new TextRun({ font: SANS, size: 17, color: SOFT, children: [`${doc.footer} · ${tr("Halaman", "Page")} `, PageNumber.CURRENT, ` ${tr("dari", "of")} `, PageNumber.TOTAL_PAGES] })],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });
  return Packer.toBuffer(file);
}
