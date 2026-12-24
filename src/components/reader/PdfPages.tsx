"use client";

import type { PDFDocumentLoadingTask, PDFDocumentProxy } from "pdfjs-dist";
import { memo, useEffect, useRef, useState } from "react";
import { fileUrl, type DocumentFull } from "@/client/api";
import { useFormat, useT } from "@/client/i18n";
import { Problem, Progress } from "@/components/ui";
import { openPdf, pdfLibrary } from "./pdf";

/** The document exactly as it was made. Only pages near the screen are drawn; the rest keep their size. */
export function PdfPages({ document: doc, width }: { document: DocumentFull; width: number }) {
  const tr = useT();
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [loaded, setLoaded] = useState(0);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let task: PDFDocumentLoadingTask | undefined;
    let gone = false;
    openPdf(fileUrl(doc.storageKey), (f) => !gone && setLoaded(f)).then(
      (opened) => {
        task = opened.task;
        if (gone) void task.destroy();
        else setPdf(opened.document);
      },
      () => !gone && setError(true),
    );
    return () => {
      gone = true;
      void task?.destroy();
    };
  }, [doc.storageKey, attempt]);
  if (error) return <Problem message={tr("Berkas PDF tidak dapat ditampilkan.", "The PDF file could not be shown.")} onRetry={() => (setError(false), setAttempt((n) => n + 1))} />;
  return (
    <>
      {!pdf && <Progress className="mb-4" value={loaded || null} label={tr("Memuat PDF", "Loading the PDF")} />}
      <div className="space-y-4">
        {doc.pages.map((p) => (
          <PdfPage key={p.number} pdf={pdf} number={p.number} width={width} ratio={p.height / p.width || 1.414} />
        ))}
      </div>
    </>
  );
}

const PdfPage = memo(function PdfPage({ pdf, number, width, ratio }: { pdf: PDFDocumentProxy | null; number: number; width: number; ratio: number }) {
  const format = useFormat();
  const box = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const sight = new IntersectionObserver(([entry]) => setNear(entry!.isIntersecting), { rootMargin: "120% 0px" });
    sight.observe(box.current!);
    return () => sight.disconnect();
  }, []);
  useEffect(() => {
    const holder = sheet.current!;
    if (!pdf || !near || !width) return;
    let gone = false;
    let stop = () => {};
    void (async () => {
      const [{ TextLayer }, page] = await Promise.all([pdfLibrary(), pdf.getPage(number)]);
      if (gone) return;
      const scale = width / page.getViewport({ scale: 1 }).width;
      const viewport = page.getViewport({ scale });
      // Sharp on every screen, within what a phone can hold in memory.
      const density = Math.min(devicePixelRatio || 1, Math.sqrt(9_000_000 / (viewport.width * viewport.height)), 3);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(viewport.width * density);
      canvas.height = Math.round(viewport.height * density);
      canvas.className = "block h-full w-full";
      const drawing = page.render({ canvas, viewport, transform: [density, 0, 0, density, 0, 0] });
      stop = () => drawing.cancel();
      await drawing.promise;
      const layer = document.createElement("div");
      layer.className = "pdf-text";
      layer.style.setProperty("--total-scale-factor", String(scale));
      layer.style.setProperty("--scale-factor", String(scale));
      const text = new TextLayer({ textContentSource: page.streamTextContent(), container: layer, viewport });
      stop = () => text.cancel();
      await text.render();
      if (!gone) holder.replaceChildren(canvas, layer);
    })().catch((e: Error) => {
      if (!/cancel|abort/i.test(`${e?.name} ${e?.message}`)) console.warn("page", number, e);
    });
    return () => {
      gone = true;
      stop();
    };
  }, [pdf, near, number, width]);
  // A page far away gives its memory back.
  useEffect(() => {
    if (!near) sheet.current?.replaceChildren();
  }, [near]);
  return (
    <div
      ref={box}
      data-page={number}
      aria-label={format.page("page", number)}
      role="region"
      style={{ width, height: width * ratio }}
      className="relative mx-auto scroll-mt-20 overflow-hidden rounded-[0.35rem] bg-white shadow-[0_1px_3px_var(--shade-near),0_16px_34px_-20px_var(--shade)]"
    >
      <span className="absolute inset-0 grid place-items-center text-[#8a8d92]" aria-hidden>
        {number}
      </span>
      <div ref={sheet} className="absolute inset-0" />
    </div>
  );
});
