"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { showError } from "@/client/actions";
import { api, type Note } from "@/client/api";
import { useFormat, useT } from "@/client/i18n";
import type { PageUnit } from "@/lib/types";
import { Button, IconButton } from "@/components/ui";

export interface NoteTarget {
  documentId?: string | null;
  artifactId?: string | null;
  sectionId?: string | null;
  page?: number | null;
  quote?: string;
}

/** A place to write, attached to a page, a section or a quoted sentence. */
export function NoteForm({ target, note, onDone, onCancel, autoFocus }: { target?: NoteTarget; note?: Note; onDone: () => void; onCancel?: () => void; autoFocus?: boolean }) {
  const tr = useT();
  const [text, setText] = useState(note?.content ?? "");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      if (note) await api(`notes/${note.id}`, { method: "PATCH", json: { content: text.trim() } });
      else await api("notes", { json: { ...target, quote: target?.quote ?? "", content: text.trim() } });
      setText("");
      onDone();
    } catch (error) {
      showError(error);
    } finally {
      setBusy(false);
    }
  };
  const quote = target?.quote ?? note?.quote;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      {quote && <blockquote className="mb-2 line-clamp-4 border-l border-line-strong pl-3 font-serif text-[0.9375rem] text-soft italic">{quote}</blockquote>}
      <textarea autoFocus={autoFocus} aria-label={tr("Isi catatan", "Note")} placeholder={tr("Tulis dengan kata-kata Anda sendiri", "Write it in your own words")} rows={3} maxLength={20_000} value={text} onChange={(e) => setText(e.target.value)} className="input resize-y" />
      <div className="mt-2 flex justify-end gap-2">
        {onCancel && (
          <Button size="sm" variant="quiet" onClick={onCancel}>
            {tr("Batal", "Cancel")}
          </Button>
        )}
        <Button type="submit" size="sm" variant="gold" busy={busy} disabled={!text.trim() && !quote}>
          {tr("Simpan catatan", "Save note")}
        </Button>
      </div>
    </form>
  );
}

export function NoteItem({ note, unit = "page", onPage, onChange, source }: { note: Note; unit?: PageUnit; onPage?: (page: number) => void; onChange: () => void; source?: string }) {
  const tr = useT();
  const format = useFormat();
  const [editing, setEditing] = useState(false);
  if (editing)
    return (
      <li className="py-4">
        <NoteForm autoFocus note={note} onCancel={() => setEditing(false)} onDone={() => (setEditing(false), onChange())} />
      </li>
    );
  return (
    <li className="py-4">
      {note.quote && <blockquote className="mb-2 line-clamp-5 border-l border-line-strong pl-3 font-serif text-[0.9375rem] text-soft italic">{note.quote}</blockquote>}
      {note.content && <p className="whitespace-pre-wrap">{note.content}</p>}
      <div className="mt-1 flex items-center gap-1 text-[0.8438rem] text-faint">
        <span className="min-w-0 flex-1 truncate">
          {source && `${source} · `}
          {note.page && (onPage ? <button type="button" className="text-gold hover:underline pointer-coarse:min-h-11" onClick={() => onPage(note.page!)}>{format.page(unit, note.page)}</button> : format.page(unit, note.page))}
          {note.page && " · "}
          {format.ago(note.updatedAt)}
        </span>
        <IconButton size={36} icon={Pencil} label={tr("Ubah catatan", "Edit the note")} onClick={() => setEditing(true)} />
        <IconButton
          size={36}
          icon={Trash2}
          label={tr("Hapus catatan", "Delete the note")}
          onClick={() =>
            void api(`notes/${note.id}`, { method: "DELETE" })
              .then(onChange)
              .catch(showError)
          }
        />
      </div>
    </li>
  );
}
