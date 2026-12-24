import { request, type ArtifactFull } from "@/client/api";
import { diagramPicture, diagramsIn } from "@/components/prose/mermaid";

export type ExportFormat = "pdf" | "docx" | "html" | "md";

/** Saves a material as a file. The browser draws the diagrams, the server lays out the document. */
export async function exportMaterial(artifact: ArtifactFull, format: ExportFormat): Promise<void> {
  const codes = format === "md" ? [] : [...new Set(artifact.sections.flatMap((s) => diagramsIn(s.content)))].slice(0, 60);
  const diagrams = [];
  for (const code of codes) {
    const png = await diagramPicture(code);
    if (png) diagrams.push({ code, png });
  }
  const response = await request(`artifacts/${artifact.id}/export`, { json: { format, diagrams } });
  const name = /filename\*=UTF-8''(.+)$/.exec(response.headers.get("content-disposition") ?? "")?.[1];
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = name ? decodeURIComponent(name) : `${artifact.title}.${format}`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
