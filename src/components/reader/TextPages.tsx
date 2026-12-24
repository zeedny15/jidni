"use client";

import useSWR from "swr";
import type { DocTable, DocumentFull } from "@/client/api";
import { useFormat, useT } from "@/client/i18n";
import { OriginalFigure } from "@/components/prose/Prose";
import { cx, Problem, SkeletonLines } from "@/components/ui";

interface PageText {
  number: number;
  text: string;
  headings: { title: string; level: number }[] | string[] | null;
  ocr: boolean;
}

export function DataTable({ table }: { table: DocTable }) {
  const [head, ...rows] = table.rows;
  return (
    <div className="prose-jarvis overflow-x-auto font-sans">
      <table>
        <thead>
          <tr>
            {head?.map((cell, i) => (
              <th key={i}>{cell}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            <tr key={r}>
              {row.map((cell, i) => (
                <td key={i}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const plain = (s: string) => s.replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();

/** The text of the document in a comfortable reading size, with its own pictures and tables on their pages. */
export function TextPages({ document: doc }: { document: DocumentFull }) {
  const tr = useT();
  const format = useFormat();
  const { data: pages, error, mutate } = useSWR<PageText[]>(`documents/${doc.id}/pages`, { revalidateOnFocus: false });
  if (error) return <Problem message={(error as Error).message} onRetry={() => void mutate()} />;
  if (!pages) return <SkeletonLines count={8} />;
  return (
    <div className="glass mx-auto max-w-3xl divide-y divide-line px-5 sm:px-10">
      {pages.map((page) => {
        const titles = new Map(doc.sections.filter((s) => s.pageStart <= page.number && s.pageEnd >= page.number).map((s) => [plain(s.title), s.level]));
        const tables = doc.tables.filter((t) => t.page === page.number);
        // Rows that a table already shows are not repeated as loose lines.
        const inTables = plain(tables.flatMap((t) => t.rows.flat()).join(""));
        const figures = doc.figures.filter((f) => f.page === page.number && !f.hidden);
        const blocks = page.text
          .split(/\n{2,}/)
          .map((b) => b.replace(/\s*\n\s*/g, " ").trim())
          .filter((b) => b && !(tables.length && b.length < 400 && plain(b).length > 2 && inTables.includes(plain(b))));
        return (
          <section key={page.number} data-page={page.number} aria-label={format.page(doc.pageUnit, page.number)} className="prose-jarvis scroll-mt-20 py-8">
            <p className="font-sans text-[0.8125rem] text-faint">
              {format.page(doc.pageUnit, page.number)}
              {page.ocr && ` · ${tr("dibaca dengan OCR", "read with OCR")}`}
            </p>
            {blocks.map((block, i) => {
              const level = titles.get(plain(block));
              return level ? <h3 key={i} className={cx(level === 1 && "!text-[1.35rem]")}>{block}</h3> : <p key={i}>{block}</p>;
            })}
            {tables.map((t) => (
              <figure key={t.id}>
                <DataTable table={t} />
                {t.caption && <figcaption className="mt-2 font-sans text-[0.875rem] text-soft">{t.caption}</figcaption>}
              </figure>
            ))}
            {figures.map((f) => (
              <OriginalFigure key={f.id} figure={f} unit={doc.pageUnit} />
            ))}
            {!blocks.length && !figures.length && !tables.length && <p className="font-sans text-faint">{tr("Tidak ada teks di sini.", "There is no text here.")}</p>}
          </section>
        );
      })}
    </div>
  );
}
