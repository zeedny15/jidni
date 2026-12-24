import { asc, eq, inArray } from "drizzle-orm";
import sharp from "sharp";
import { figureIdsIn } from "@/lib/content";
import { pageLabel, translator } from "@/lib/i18n";
import type { Lang, MindNode, PageUnit } from "@/lib/types";
import { getArtifact, getSections } from "../ai/generate";
import { getDb, t } from "../db/client";
import { storage } from "../storage";
import { toBlocks, type Block, type Inline } from "./blocks";

export interface Picture {
  data: Buffer;
  type: "png" | "jpg";
  width: number;
  height: number;
  caption: string;
  /** Original pictures and JARVIS illustrations are always labelled apart. */
  label: string;
}

export interface ExportSection {
  title: string;
  blocks: Block[];
  markdown: string;
}

export interface ExportDocument {
  title: string;
  /** “Naskah Belajar · dari Kardio.pdf” */
  subtitle: string;
  lang: Lang;
  sections: ExportSection[];
  pictures: Map<string, Picture>;
  /** Drawn mermaid diagrams by their source code. */
  diagrams: Map<string, Picture>;
  footer: string;
}

export interface PostedDiagram {
  code: string;
  png: string;
}

const KIND: Record<string, [string, string]> = {
  comprehensive: ["Rangkuman Komprehensif", "Comprehensive Summary"],
  narrative: ["Naskah Belajar", "Learning Script"],
  deep: ["Pemahaman Mendalam", "Deep Understanding"],
  exam: ["Rangkuman Ujian", "Exam Summary"],
  condensed: ["Revisi Kilat", "Rapid Revision"],
  module: ["Modul Belajar", "Learning Module"],
  flashcards: ["Kartu Hafalan", "Flashcards"],
  quiz: ["Kuis", "Quiz"],
  mindmap: ["Peta Pikiran", "Mind Map"],
};

/** Reads one study material with everything it shows, ready for any file format. */
export async function collect(artifactId: string, posted: PostedDiagram[]): Promise<ExportDocument> {
  const db = await getDb();
  const artifact = await getArtifact(artifactId);
  const lang = artifact.language as Lang;
  const tr = translator(lang);
  const [document] = artifact.documentId ? await db.select().from(t.documents).where(eq(t.documents.id, artifact.documentId)) : [];
  const unit: PageUnit = document?.pageUnit ?? "page";
  const at = (page: number | null): Inline[] => (page ? [{ text: ` (${pageLabel(lang, unit, page)})`, source: true }] : []);

  let sections: ExportSection[] = [];
  if (artifact.kind === "summary" || artifact.kind === "module") {
    const [rows, notes] = await Promise.all([
      getSections(artifact.id),
      db.select().from(t.notes).where(eq(t.notes.artifactId, artifact.id)).orderBy(asc(t.notes.createdAt)),
    ]);
    sections = rows.map((row) => {
      const own = notes.filter((n) => n.sectionId === row.id);
      const quote = own.map((n) => `> **${tr("Catatan saya", "My note")}**\n>\n${n.content.replace(/^/gm, "> ")}`).join("\n\n");
      return {
        title: row.title,
        markdown: [row.content, quote].filter(Boolean).join("\n\n"),
        blocks: [...toBlocks(row.content, lang, unit), ...own.map((n): Block => ({ type: "quote", callout: "personal", blocks: toBlocks(n.content, lang, unit) }))],
      };
    });
  } else if (artifact.kind === "flashcards") {
    const cards = await db.select().from(t.cards).where(eq(t.cards.artifactId, artifact.id)).orderBy(asc(t.cards.position));
    const inline = (text: string): Inline[] => {
      const [first] = toBlocks(text, lang, unit);
      return first?.type === "paragraph" ? first.inlines : [{ text }];
    };
    sections = [
      {
        title: tr(`${cards.length} kartu`, `${cards.length} cards`),
        markdown: `| ${tr("Pertanyaan", "Question")} | ${tr("Jawaban", "Answer")} |\n| --- | --- |\n${cards.map((c) => `| ${cell(c.front)} | ${cell(c.back)}${c.page ? ` (${pageLabel(lang, unit, c.page)})` : ""} |`).join("\n")}`,
        blocks: [
          {
            type: "table",
            header: [[{ text: tr("Pertanyaan", "Question") }], [{ text: tr("Jawaban", "Answer") }]],
            rows: cards.map((c) => [inline(c.front), [...inline(c.back), ...at(c.page)]]),
          },
        ],
      },
    ];
  } else if (artifact.kind === "quiz") {
    const questions = artifact.data.questions ?? [];
    const letter = (i: number) => String.fromCharCode(65 + i);
    const ask = questions.map((q, i) => `**${i + 1}.** ${q.stem}\n\n${q.options.map((o, k) => `- **${letter(k)}.** ${o}`).join("\n")}`).join("\n\n");
    const key = questions.map((q, i) => `**${i + 1}. ${letter(q.answer)}** — ${q.explanation}${q.page ? ` [p:${q.page}]` : ""}`).join("\n\n");
    sections = [
      { title: tr("Soal", "Questions"), markdown: ask, blocks: toBlocks(ask, lang, unit) },
      { title: tr("Kunci dan pembahasan", "Answers and explanations"), markdown: key, blocks: toBlocks(key, lang, unit) },
    ];
  } else {
    const nodes = artifact.data.nodes ?? [];
    const root = nodes.find((n) => !n.parentId);
    const md = (parent: string, depth: number): string =>
      children(nodes, parent)
        .map((n) => `${"  ".repeat(depth)}- **${n.label}**${n.note ? ` — ${n.note}` : ""}${n.page ? ` [p:${n.page}]` : ""}\n${md(n.id, depth + 1)}`)
        .join("");
    const outline = root ? md(root.id, 0) : "";
    sections = [{ title: root?.label ?? artifact.title, markdown: outline, blocks: toBlocks(outline, lang, unit) }];
  }

  const ids = [...new Set(sections.flatMap((s) => figureIdsIn(s.markdown)))];
  const pictures = new Map<string, Picture>();
  if (ids.length) {
    const rows = await db.select().from(t.figures).where(inArray(t.figures.id, ids));
    await Promise.all(
      rows.map(async (f) => {
        const image = await sharp(await storage().read(f.storageKey))
          .flatten({ background: "#ffffff" })
          .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
          .jpeg({ quality: 88 })
          .toBuffer({ resolveWithObject: true });
        pictures.set(f.id, {
          data: image.data,
          type: "jpg",
          width: image.info.width,
          height: image.info.height,
          caption: f.caption || f.description || "",
          label: `${tr("Gambar asli", "Original figure")} · ${document?.title ?? ""} · ${pageLabel(lang, unit, f.page)}`,
        });
      }),
    );
  }

  const diagrams = new Map<string, Picture>();
  for (const { code, png } of posted) {
    try {
      const image = await sharp(Buffer.from(png.replace(/^data:image\/png;base64,/, ""), "base64"), { limitInputPixels: 40_000_000 })
        .flatten({ background: "#ffffff" })
        .png()
        .toBuffer({ resolveWithObject: true });
      diagrams.set(code.trim(), {
        data: image.data,
        type: "png",
        width: image.info.width / 2,
        height: image.info.height / 2,
        caption: "",
        label: tr("Ilustrasi buatan JARVIS", "Illustration made by JARVIS"),
      });
    } catch {
      // A diagram that did not arrive as a picture is exported as its source text.
    }
  }

  const kind = KIND[artifact.mode ?? artifact.kind]!;
  return {
    title: artifact.title,
    subtitle: [tr(...kind), document && `${tr("dari", "from")} ${document.title}`].filter(Boolean).join(" · "),
    lang,
    sections,
    pictures,
    diagrams,
    footer: tr("Disusun dengan JARVIS", "Prepared with JARVIS"),
  };
}

export const children = (nodes: MindNode[], parent: string) => nodes.filter((n) => n.parentId === parent);
const cell = (text: string) => text.replace(/\|/g, "\\|").replace(/\s*\n+\s*/g, "<br>");

export const CALLOUT_LABEL: Record<string, [string, string]> = {
  tip: ["Tips", "Tip"],
  important: ["Penting", "Important"],
  warning: ["Awas keliru", "Watch out"],
  note: ["Catatan", "Note"],
  personal: ["Catatan saya", "My note"],
};
