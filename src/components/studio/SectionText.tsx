"use client";

import { Bold, Heading3, ImagePlus, List, Sigma, Table2, Workflow, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { fileUrl, type Figure, type Section } from "@/client/api";
import { useFormat, useT } from "@/client/i18n";
import type { PageUnit } from "@/lib/types";
import { Prose } from "@/components/prose/Prose";
import { Button, cx, Dialog, IconButton, Segmented } from "@/components/ui";

/** Editing one section. Nothing is lost by accident: leaving with unsaved words asks first. */
export function SectionText({ section, figures, unit, onSave, onCancel, busy }: { section: Pick<Section, "id" | "title" | "content">; figures: Figure[]; unit: PageUnit; onSave: (change: { title: string; content: string }) => void; onCancel: () => void; busy: boolean }) {
  const tr = useT();
  const format = useFormat();
  const [title, setTitle] = useState(section.title);
  const [content, setContent] = useState(section.content);
  const [view, setView] = useState<"write" | "preview">("write");
  const [pictures, setPictures] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const changed = title !== section.title || content !== section.content;
  useEffect(() => {
    if (!changed) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [changed]);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + 4}px`;
  }, [content, view]);
  const wrap = (before: string, after = "", sample = "") => {
    const el = box.current!;
    const { selectionStart: a, selectionEnd: b } = el;
    const chosen = content.slice(a, b) || sample;
    setContent(content.slice(0, a) + before + chosen + after + content.slice(b));
    requestAnimationFrame(() => {
      el.focus({ preventScroll: true });
      el.setSelectionRange(a + before.length, a + before.length + chosen.length);
    });
  };
  const usable = figures.filter((f) => !f.hidden);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave({ title: title.trim(), content });
      }}
      onKeyDown={(e) => {
        if ((e.metaKey || e.ctrlKey) && e.key === "s") {
          e.preventDefault();
          if (title.trim()) onSave({ title: title.trim(), content });
        }
      }}
    >
      <input aria-label={tr("Judul bagian", "Section title")} className="input title !text-[1.2rem]" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
      <div className="mt-3 flex flex-wrap items-center gap-1">
        <Segmented className="mr-2" label={tr("Tampilan", "View")} value={view} onChange={setView} options={[{ value: "write", label: tr("Tulis", "Write") }, { value: "preview", label: tr("Pratinjau", "Preview") }]} />
        {view === "write" && <Tools onInsert={wrap} />}
        {view === "write" && usable.length > 0 && <IconButton size={36} icon={ImagePlus} label={tr("Sisipkan gambar asli dari dokumen", "Insert an original picture from the document")} onClick={() => setPictures(true)} />}
      </div>
      {view === "write" ? (
        <textarea ref={box} aria-label={tr("Isi bagian", "Section content")} spellCheck={false} className="input mt-3 min-h-64 resize-none overflow-hidden font-serif !text-[1.03rem] leading-relaxed" value={content} onChange={(e) => setContent(e.target.value)} />
      ) : (
        <div className="mt-4 min-h-64">
          <Prose text={content} unit={unit} figures={Object.fromEntries(figures.map((f) => [f.id, f]))} />
        </div>
      )}
      <div className="sticky bottom-[calc(6.4rem+env(safe-area-inset-bottom))] mt-3 flex justify-end gap-2 lg:bottom-4">
        <div className="glass glass-raised flex gap-2 rounded-2xl p-1.5">
          <Button variant="quiet" onClick={() => (!changed || confirm(tr("Buang perubahan yang belum disimpan?", "Discard unsaved changes?"))) && onCancel()}>
            {tr("Batal", "Cancel")}
          </Button>
          <Button type="submit" variant="strong" busy={busy} disabled={!title.trim() || !changed}>
            {tr("Simpan perubahan", "Save changes")}
          </Button>
        </div>
      </div>
      <Dialog wide open={pictures} onClose={() => setPictures(false)} title={tr("Gambar asli dari dokumen", "Original pictures from the document")}>
        <ul className="grid gap-3 sm:grid-cols-2">
          {usable.map((f) => (
            <li key={f.id}>
              <button
                type="button"
                onClick={() => {
                  setPictures(false);
                  setTimeout(() => wrap(`\n\n[[figure:${f.id}]]\n\n`), 60);
                }}
                className={cx("w-full rounded-2xl p-2 text-left transition-colors hover:bg-hover")}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- a private file served by the API */}
                <img src={fileUrl(f.storageKey)} alt="" className="h-40 w-full rounded-xl bg-white object-contain" />
                <span className="mt-2 line-clamp-2 block text-[0.875rem]">{f.caption || f.description}</span>
                <span className="text-[0.8125rem] text-gold">{format.page(unit, f.page)}</span>
              </button>
            </li>
          ))}
        </ul>
      </Dialog>
    </form>
  );
}

function Tools({ onInsert }: { onInsert: (before: string, after: string, sample: string) => void }) {
  const tr = useT();
  const tools: { icon: LucideIcon; label: string; insert: [string, string, string] }[] = [
    { icon: Bold, label: tr("Tebal", "Bold"), insert: ["**", "**", tr("teks", "text")] },
    { icon: Heading3, label: tr("Subjudul", "Subheading"), insert: ["\n\n### ", "\n\n", tr("Subjudul", "Subheading")] },
    { icon: List, label: tr("Daftar", "List"), insert: ["\n\n- ", "\n", tr("butir", "item")] },
    { icon: Table2, label: tr("Tabel", "Table"), insert: [tr("\n\n| Kolom A | Kolom B |\n| --- | --- |\n| ", "\n\n| Column A | Column B |\n| --- | --- |\n| "), " |  |\n\n", tr("isi", "value")] },
    { icon: Sigma, label: tr("Rumus", "Formula"), insert: ["$", "$", "P_AO_2"] },
    { icon: Workflow, label: tr("Diagram", "Diagram"), insert: ["\n\n```mermaid\nflowchart LR\n  ", "\n```\n\n", 'A["Sebab"] --> B["Akibat"]'] },
  ];
  return tools.map((t) => <IconButton key={t.label} size={36} icon={t.icon} label={t.label} onClick={() => onInsert(...t.insert)} />);
}
