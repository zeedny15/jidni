import type { PDFDocumentLoadingTask, PDFDocumentProxy } from "pdfjs-dist";

type Library = typeof import("pdfjs-dist");
let library: Promise<Library> | null = null;

/** PDF.js is large, so it is fetched only when a PDF is opened. */
export const pdfLibrary = (): Promise<Library> =>
  (library ??= import("pdfjs-dist").then((lib) => {
    lib.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
    return lib;
  }));

export async function openPdf(url: string, onProgress: (fraction: number) => void): Promise<{ document: PDFDocumentProxy; task: PDFDocumentLoadingTask }> {
  const lib = await pdfLibrary();
  const task = lib.getDocument({
    url,
    cMapUrl: "/pdfjs/cmaps/",
    standardFontDataUrl: "/pdfjs/standard_fonts/",
    wasmUrl: "/pdfjs/wasm/",
    iccUrl: "/pdfjs/iccs/",
    enableXfa: false,
  });
  task.onProgress = ({ loaded, total }: { loaded: number; total: number }) => total && onProgress(Math.min(1, loaded / total));
  return { document: await task.promise, task };
}
