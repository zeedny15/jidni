"use client";

import { GraduationCap, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useState } from "react";
import { showError } from "@/client/actions";
import { api, type FlashCard } from "@/client/api";
import { useFormat, useT } from "@/client/i18n";
import type { PageUnit } from "@/lib/types";
import { openSource } from "@/components/chat/Chat";
import { Prose } from "@/components/prose/Prose";
import { Button, Field, IconButton, LinkButton, Panel, Spinner } from "@/components/ui";
import { StudioBar, StudioStatus, type StudioProps } from "./Studio";

/** A deck of flashcards: what is due, and every card, open to change. */
export function Cards({ artifact: a, refresh }: StudioProps) {
  const tr = useT();
  const format = useFormat();
  const [now] = useState(() => Date.now());
  const [adding, setAdding] = useState(false);
  const [filter, setFilter] = useState("");
  const due = a.cards.filter((c) => new Date(c.due).getTime() <= now).length;
  const learned = a.cards.filter((c) => c.state.state === 2).length;
  const next = a.cards.map((c) => new Date(c.due).getTime()).filter((t) => t > now).sort((x, y) => x - y)[0];
  const words = filter.trim().toLowerCase();
  const shown = words ? a.cards.filter((c) => `${c.front} ${c.back}`.toLowerCase().includes(words)) : a.cards;
  return (
    <div className="mx-auto max-w-4xl">
      <StudioBar artifact={a} />
      <StudioStatus artifact={a} />
      <Panel bodyClass="sm:!p-8">
        <h1 className="display text-[clamp(1.6rem,1.2rem+1.8vw,2.2rem)]">{a.title}</h1>
        {a.status === "generating" ? (
          <div className="mt-5">
            <Spinner label={tr("Memilih hal yang perlu diingat dan menulis kartunya", "Choosing what to remember and writing the cards")} />
          </div>
        ) : (
          <>
            <dl className="mt-5 flex flex-wrap gap-x-10 gap-y-4">
              {[
                [due, tr("jatuh tempo", "due")],
                [learned, tr("sudah dikuasai", "learned")],
                [a.cards.length, tr("kartu", "cards")],
              ].map(([n, label]) => (
                <div key={label} className="flex flex-col-reverse">
                  <dt className="text-[0.875rem] text-soft">{label}</dt>
                  <dd className="num title text-[1.65rem]">{n}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-6 flex flex-wrap items-center gap-2">
              <LinkButton variant={due ? "strong" : "glass"} icon={GraduationCap} href={`/studio/review?artifact=${a.id}${due ? "" : "&all=1"}`}>
                {due ? tr(`Ulangi ${due} kartu`, `Review ${due} cards`) : tr("Latih semua kartu", "Practise every card")}
              </LinkButton>
              <Button variant="quiet" icon={Plus} onClick={() => setAdding(true)}>
                {tr("Tambah kartu", "Add a card")}
              </Button>
              {!due && next && <span className="px-2 text-[0.875rem] text-soft">{tr(`Ulangan berikutnya ${format.ago(new Date(next))}`, `Next review ${format.ago(new Date(next))}`)}</span>}
            </div>
            {adding && (
              <div className="mt-5 rounded-2xl bg-hover p-4">
                <CardForm onCancel={() => setAdding(false)} onSave={(card) => api(`artifacts/${a.id}/cards`, { json: card }).then(refresh).then(() => setAdding(false))} />
              </div>
            )}
          </>
        )}
      </Panel>
      {a.cards.length > 0 && (
        <Panel className="mt-5" bodyClass="!pt-4">
          {a.cards.length > 8 && (
            <label className="relative mb-2 block">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-faint" aria-hidden />
              <input className="input pl-10" type="search" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={tr("Cari di dalam kartu", "Search the cards")} aria-label={tr("Cari di dalam kartu", "Search the cards")} />
            </label>
          )}
          <ol className="divide-y divide-line">
            {shown.map((c) => (
              <CardRow key={c.id} card={c} unit={a.document?.pageUnit ?? "page"} onPage={a.documentId ? (p) => openSource(p, a.documentId!) : undefined} refresh={refresh} />
            ))}
          </ol>
          {!shown.length && <p className="py-6 text-center text-soft">{tr("Tidak ada kartu yang cocok.", "No card matches.")}</p>}
        </Panel>
      )}
    </div>
  );
}

function CardRow({ card: c, unit, onPage, refresh }: { card: FlashCard; unit: PageUnit; onPage?: (page: number) => void; refresh: () => Promise<unknown> }) {
  const tr = useT();
  const format = useFormat();
  const [editing, setEditing] = useState(false);
  if (editing)
    return (
      <li className="py-4">
        <CardForm card={c} onCancel={() => setEditing(false)} onSave={(card) => api(`cards/${c.id}`, { method: "PATCH", json: card }).then(refresh).then(() => setEditing(false))} />
      </li>
    );
  return (
    <li className="flex gap-2 py-4">
      <div className="grid min-w-0 flex-1 gap-x-8 gap-y-1.5 md:grid-cols-2">
        <Prose chat text={c.front} className="font-[540]" />
        <Prose chat text={c.back} className="text-soft" />
        <p className="text-[0.8438rem] text-faint md:col-span-2">
          {c.page && (
            <>
              <button type="button" disabled={!onPage} onClick={() => onPage?.(c.page!)} className="relative text-gold after:absolute after:-inset-2.5 hover:underline">
                {format.page(unit, c.page)}
              </button>
              {" · "}
            </>
          )}
          {c.state.reps ? tr(`diulang ${c.state.reps} kali, berikutnya ${format.ago(c.due)}`, `reviewed ${c.state.reps} times, next ${format.ago(c.due)}`) : tr("belum pernah diulang", "never reviewed")}
        </p>
      </div>
      <div className="flex shrink-0">
        <IconButton size={36} icon={Pencil} label={tr("Ubah kartu", "Edit the card")} onClick={() => setEditing(true)} />
        <IconButton size={36} icon={Trash2} label={tr("Hapus kartu", "Delete the card")} onClick={() => confirm(tr("Hapus kartu ini?", "Delete this card?")) && void api(`cards/${c.id}`, { method: "DELETE" }).then(refresh).catch(showError)} />
      </div>
    </li>
  );
}

function CardForm({ card, onSave, onCancel }: { card?: FlashCard; onSave: (card: { front: string; back: string }) => Promise<unknown>; onCancel: () => void }) {
  const tr = useT();
  const [front, setFront] = useState(card?.front ?? "");
  const [back, setBack] = useState(card?.back ?? "");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        setBusy(true);
        void onSave({ front: front.trim(), back: back.trim() })
          .catch(showError)
          .finally(() => setBusy(false));
      }}
    >
      <Field label={tr("Depan", "Front")}>{(p) => <textarea {...p} autoFocus rows={2} className="input" maxLength={2000} value={front} onChange={(e) => setFront(e.target.value)} />}</Field>
      <Field label={tr("Belakang", "Back")}>{(p) => <textarea {...p} rows={3} className="input" maxLength={4000} value={back} onChange={(e) => setBack(e.target.value)} />}</Field>
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="quiet" onClick={onCancel}>
          {tr("Batal", "Cancel")}
        </Button>
        <Button size="sm" variant="strong" type="submit" busy={busy} disabled={!front.trim() || !back.trim()}>
          {tr("Simpan kartu", "Save the card")}
        </Button>
      </div>
    </form>
  );
}
