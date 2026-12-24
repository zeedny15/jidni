import JSZip from "jszip";
import { FIGURE_TOKEN, outsideFences, PAGE_TOKEN } from "@/lib/content";
import { pageLabel } from "@/lib/i18n";
import type { PageUnit } from "@/lib/types";
import type { ExportDocument } from "./collect";

/** Plain Markdown when there are no pictures, otherwise a zip with the text and an images folder. */
export async function toMarkdown(doc: ExportDocument, unit: PageUnit): Promise<{ data: Buffer; extension: "md" | "zip" }> {
  const names = new Map([...doc.pictures.entries()].map(([id, p], i) => [id, `gambar/asli-${i + 1}.${p.type}`]));
  const text = [
    `# ${doc.title}`,
    `*${doc.subtitle}*`,
    ...doc.sections.map(
      (s) =>
        `## ${s.title}\n\n${outsideFences(s.markdown, (part) =>
          part
            .replace(FIGURE_TOKEN, (_all, id: string) => {
              const p = doc.pictures.get(id);
              return p ? `![${(p.caption || p.label).replace(/[[\]\n]/g, " ")}](${names.get(id)})\n\n*${[p.caption, p.label].filter(Boolean).join(" — ")}*` : "";
            })
            .replace(PAGE_TOKEN, (_all, from: string, to?: string) => ` (${pageLabel(doc.lang, unit, Number(from))}${to ? `–${to}` : ""})`)
            .replace(/ {2,}\(/g, " ("),
        )}`,
    ),
    `---\n\n${doc.footer}`,
  ].join("\n\n");
  if (!names.size) return { data: Buffer.from(`${text}\n`), extension: "md" };
  const zip = new JSZip();
  zip.file("materi.md", `${text}\n`);
  for (const [id, name] of names) zip.file(name, doc.pictures.get(id)!.data);
  return { data: await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }), extension: "zip" };
}
