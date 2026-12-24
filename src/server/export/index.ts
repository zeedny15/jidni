import { eq } from "drizzle-orm";
import type { PageUnit } from "@/lib/types";
import { getArtifact } from "../ai/generate";
import { getDb, t } from "../db/client";
import { collect, type PostedDiagram } from "./collect";
import { toDocx } from "./docx";
import { toHtml } from "./html";
import { toMarkdown } from "./markdown";
import { toPdf } from "./pdf";

export const EXPORT_FORMATS = ["pdf", "docx", "html", "md"] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];

const MIME: Record<string, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  html: "text/html; charset=utf-8",
  md: "text/markdown; charset=utf-8",
  zip: "application/zip",
};

export async function exportArtifact(id: string, format: ExportFormat, diagrams: PostedDiagram[]): Promise<{ data: Buffer; mime: string; fileName: string }> {
  const doc = await collect(id, diagrams);
  let extension: string = format;
  let data: Buffer;
  if (format === "pdf") data = await toPdf(doc);
  else if (format === "docx") data = await toDocx(doc);
  else if (format === "html") data = Buffer.from(toHtml(doc));
  else ({ data, extension } = await toMarkdown(doc, await unitOf(id)));
  const name = doc.title.replace(/[\\/:*?"<>|\p{Cc}]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 90) || "JARVIS";
  return { data, mime: MIME[extension]!, fileName: `${name}.${extension}` };
}

async function unitOf(id: string): Promise<PageUnit> {
  const { documentId } = await getArtifact(id);
  if (!documentId) return "page";
  const db = await getDb();
  const [row] = await db.select({ unit: t.documents.pageUnit }).from(t.documents).where(eq(t.documents.id, documentId));
  return row?.unit ?? "page";
}
