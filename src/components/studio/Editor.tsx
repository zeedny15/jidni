"use client";

import { ArrowDown, ArrowUp, GripVertical, ListPlus, MoreHorizontal, NotebookPen, Pencil, Plus, RotateCcw, Shrink, StretchVertical, Trash2, Volume2, Workflow } from "lucide-react";
import { Reorder, useDragControls } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { showError } from "@/client/actions";
import { api, ApiError, stream, type ArtifactFull, type Figure, type Section, type Version } from "@/client/api";
import { useFormat, useT } from "@/client/i18n";
import { useJarvis } from "@/client/store";
import { readAloud } from "@/client/voice";
import { toSpeech } from "@/lib/content";
import type { PageUnit } from "@/lib/types";
import { openSource } from "@/components/chat/Chat";
import { NoteForm, NoteItem, type NoteTarget } from "@/components/library/Notes";
import { Prose } from "@/components/prose/Prose";
import { SelectionBar } from "@/components/reader/SelectionBar";
import { Button, Confirm, cx, Dialog, Empty, Field, Menu, Problem, Progress, Skeleton, Spinner } from "@/components/ui";
import { SectionText } from "./SectionText";
import { StudioBar, StudioStatus, type StudioProps } from "./Studio";
import { Versions } from "./Versions";

type Op = "expand" | "simplify" | "regenerate" | "diagram";

/** The learning studio for written materials: every section can be edited, moved or rewritten on its own. */
export function Editor({ artifact: a, refresh }: StudioProps) {
  const tr = useT();
  const format = useFormat();
  const [versions, setVersions] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [note, setNote] = useState<NoteTarget | null>(null);
  const [adding, setAdding] = useState<{ afterId: string | null } | null>(null);
  const [active, setActive] = useState(a.sections[0]?.id ?? "");
  const area = useRef<HTMLDivElement>(null);
  const chatOpen = useJarvis((s) => s.chatOpen);
  const setChatOpen = useJarvis((s) => s.setChatOpen);
  const figures = useMemo(() => Object.fromEntries(a.figures.map((f) => [f.id, f])), [a.figures]);
  const generating = a.status === "generating";

  // The section being read is what “bagian ini” means while nothing is selected.
  const current = a.sections.find((s) => s.id === active);
  useEffect(() => {
    useJarvis.getState().setContext({ sectionId: current?.id, sectionTitle: current?.title });
  }, [current?.id, current?.title]);
  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      const line = innerHeight * 0.38;
      for (const el of area.current?.querySelectorAll<HTMLElement>("[data-section]") ?? []) if (el.getBoundingClientRect().bottom > line) return setActive(el.dataset.section!);
    };
    const on = () => (frame ||= requestAnimationFrame(read));
    addEventListener("scroll", on, { passive: true });
    read();
    return () => {
      removeEventListener("scroll", on);
      cancelAnimationFrame(frame);
    };
  }, [a.sections.length]);

  const reorder = async (order: string[]) => {
    try {
      await api(`artifacts/${a.id}/sections`, { method: "PUT", json: { order } });
      await refresh();
    } catch (error) {
      showError(error);
      await refresh();
    }
  };
  const move = (id: string, by: number) => {
    const order = a.sections.map((s) => s.id);
    const from = order.indexOf(id);
    order.splice(from, 1);
    order.splice(from + by, 0, id);
    void reorder(order);
  };
  const jump = (id: string) => {
    setSheet(false);
    document.getElementById(`s-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const startNote = (target: NoteTarget) => {
    setNote(target);
    if (innerWidth < 1024) setSheet(true);
    else setChatOpen(false);
  };
  const written = a.sections.filter((s) => s.status === "ready").length;
  const side = (
    <Side
      artifact={a}
      active={active}
      onJump={jump}
      onOrder={(order) => void reorder(order)}
      onAdd={() => (setSheet(false), setAdding({ afterId: a.sections.at(-1)?.id ?? null }))}
      note={note}
      onNote={setNote}
      refresh={() => void refresh()}
    />
  );
  return (
    <div className="mx-auto max-w-[78rem]">
      <StudioBar artifact={a} onVersions={() => setVersions(true)} onPanel={() => setSheet(true)} />
      <StudioStatus artifact={a} />
      <div className="flex items-start gap-6">
        <div ref={area} className="mx-auto w-full max-w-[46rem] min-w-0 flex-1">
          <div className="glass px-5 py-8 sm:px-10 sm:py-12">
            <h1 className="display text-[clamp(1.75rem,1.2rem+2.2vw,2.5rem)]">{a.title}</h1>
            {generating && (
              <div className="mt-6 space-y-3">
                <Spinner label={a.sections.length ? tr(`Menulis bagian ${Math.min(written + 1, a.sections.length)} dari ${a.sections.length}`, `Writing section ${Math.min(written + 1, a.sections.length)} of ${a.sections.length}`) : tr("Membaca seluruh dokumen dan menyusun kerangka", "Reading the whole document and planning")} />
                <Progress value={a.sections.length ? written / a.sections.length : null} label={a.title} />
              </div>
            )}
            {a.sections.map((s, i) => (
              <SectionBlock
                key={s.id}
                section={s}
                artifact={a}
                figures={figures}
                first={i === 0}
                last={i === a.sections.length - 1}
                locked={generating}
                refresh={refresh}
                onMove={(by) => move(s.id, by)}
                onNote={() => startNote({ artifactId: a.id, sectionId: s.id })}
                onAddAfter={() => setAdding({ afterId: s.id })}
              />
            ))}
            {!a.sections.length && !generating && (
              <Empty icon={ListPlus} title={tr("Belum ada bagian", "No sections yet")} action={<Button onClick={() => setAdding({ afterId: null })}>{tr("Tambah bagian", "Add a section")}</Button>} />
            )}
            {a.sections.length > 0 && !generating && (
              <div className="no-print mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-[0.875rem] text-faint">
                <span>{tr(`Diperbarui ${format.ago(a.updatedAt)}. Periksa kembali dengan sumber asli sebelum dipakai untuk keputusan klinis.`, `Updated ${format.ago(a.updatedAt)}. Check against the original source before clinical use.`)}</span>
              </div>
            )}
          </div>
        </div>
        <aside aria-label={tr("Daftar bagian dan catatan", "Sections and notes")} className={cx("glass no-print sticky top-24 max-h-[calc(100dvh-8rem)] w-76 shrink-0 overflow-y-auto max-lg:hidden", chatOpen && "max-2xl:hidden")}>
          {side}
        </aside>
      </div>
      <Dialog open={sheet} onClose={() => setSheet(false)} title={tr("Daftar bagian dan catatan", "Sections and notes")}>
        <div className="-mx-5">{side}</div>
      </Dialog>
      <AddSection artifactId={a.id} at={adding} onClose={() => setAdding(null)} onDone={refresh} figures={a.figures} unit={a.document?.pageUnit ?? "page"} />
      <Versions artifactId={a.id} open={versions} onClose={() => setVersions(false)} onRestored={() => void refresh()} />
      <SelectionBar area={area} onNote={(quote) => startNote({ artifactId: a.id, sectionId: active, quote })} />
    </div>
  );
}

function SectionBlock({ section: s, artifact: a, figures, first, last, locked, refresh, onMove, onNote, onAddAfter }: { section: Section; artifact: ArtifactFull; figures: Record<string, Figure>; first: boolean; last: boolean; locked: boolean; refresh: () => Promise<unknown>; onMove: (by: number) => void; onNote: () => void; onAddAfter: () => void }) {
  const tr = useT();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [live, setLive] = useState<{ op: Op; text: string } | null>(null);
  const [asking, setAsking] = useState<Op | null>(null);
  const [wish, setWish] = useState("");
  const [permission, setPermission] = useState<{ op: Op; wish: string } | null>(null);
  const [removing, setRemoving] = useState(false);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);
  const unit = a.document?.pageUnit ?? "page";
  const toast = useJarvis((x) => x.toast);

  const save = async (change: { title: string; content: string }) => {
    setSaving(true);
    try {
      await api(`sections/${s.id}`, { method: "PATCH", json: change });
      await refresh();
      setEditing(false);
    } catch (error) {
      showError(error);
    } finally {
      setSaving(false);
    }
  };
  const undo = async () => {
    try {
      const [latest] = await api<Version[]>(`artifacts/${a.id}/versions`);
      if (latest) await api(`versions/${latest.id}/restore`, { method: "POST" });
      await refresh();
    } catch (error) {
      showError(error);
    }
  };
  const rewrite = async (op: Op, words = "", confirm = false) => {
    setPermission(null);
    abort.current = new AbortController();
    setLive({ op, text: "" });
    try {
      await stream<{ type: "text"; delta: string } | { type: "done" }>(`sections/${s.id}/rewrite`, { op, wish: words || undefined, confirm }, (e) => e.type === "text" && setLive((l) => l && { ...l, text: l.text + e.delta }), abort.current.signal);
      await refresh();
      toast({ tone: "success", text: tr("Bagian diperbarui. Versi sebelumnya tersimpan.", "The section was updated. The earlier version is saved."), action: { label: tr("Urungkan", "Undo"), run: () => void undo() } });
    } catch (error) {
      if (error instanceof ApiError && error.code === "edited_by_user") setPermission({ op, wish: words });
      else showError(error);
    } finally {
      setLive(null);
    }
  };
  const remove = async () => {
    setRemoving(false);
    try {
      await api(`sections/${s.id}`, { method: "DELETE" });
      await refresh();
      toast({ tone: "success", text: tr(`“${s.title}” dihapus.`, `“${s.title}” was deleted.`), action: { label: tr("Urungkan", "Undo"), run: () => void undo() } });
    } catch (error) {
      showError(error);
    }
  };
  const busy = Boolean(live) || locked;
  const quick = [
    { op: "expand" as const, icon: StretchVertical, label: tr("Perluas", "Expand") },
    { op: "simplify" as const, icon: Shrink, label: tr("Sederhanakan", "Simplify") },
  ];
  const OP_TEXT: Record<Op, string> = { expand: tr("Memperluas penjelasan", "Expanding the explanation"), simplify: tr("Menyederhanakan", "Simplifying"), regenerate: tr("Menulis ulang", "Rewriting"), diagram: tr("Menggambar diagram", "Drawing a diagram") };
  return (
    <section id={`s-${s.id}`} data-section={s.id} aria-label={s.title} className="scroll-mt-24 pt-10">
      {editing ? (
        <SectionText section={s} figures={a.figures} unit={unit} busy={saving} onSave={(c) => void save(c)} onCancel={() => setEditing(false)} />
      ) : (
        <>
          <h2 className="title text-[1.4rem]">{s.title}</h2>
          {!locked && (
            <div className="no-print mt-1.5 -ml-2.5 flex flex-wrap items-center text-[0.875rem]">
              {live ? (
                <span className="flex min-h-11 items-center gap-3 pl-2.5">
                  <Spinner label={OP_TEXT[live.op]} />
                  <Button size="sm" variant="quiet" onClick={() => abort.current?.abort()}>
                    {tr("Hentikan", "Stop")}
                  </Button>
                </span>
              ) : (
                <>
                  <Button size="sm" variant="quiet" icon={Pencil} className="!px-2.5 max-sm:!px-2 max-sm:[&_svg]:hidden" onClick={() => setEditing(true)}>
                    {tr("Sunting", "Edit")}
                  </Button>
                  {quick.map((q) => (
                    <Button key={q.op} size="sm" variant="quiet" icon={q.icon} className="!px-2.5 max-sm:!px-2 max-sm:[&_svg]:hidden" onClick={() => void rewrite(q.op)}>
                      {q.label}
                    </Button>
                  ))}
                  <Menu
                    size={36}
                    icon={MoreHorizontal}
                    label={tr("Tindakan lain untuk bagian ini", "More for this section")}
                    items={[
                      { label: tr("Tulis ulang", "Rewrite"), icon: RotateCcw, onSelect: () => (setWish(""), setAsking("regenerate")) },
                      { label: tr("Tambah diagram", "Add a diagram"), icon: Workflow, onSelect: () => (setWish(""), setAsking("diagram")) },
                      { label: tr("Tambah catatan", "Add a note"), icon: NotebookPen, onSelect: onNote },
                      { label: tr("Bacakan bagian ini", "Read this section aloud"), icon: Volume2, onSelect: () => void readAloud([`${s.title}.`, ...toSpeech(s.content)], s.title) },
                      { label: tr("Pindah ke atas", "Move up"), icon: ArrowUp, disabled: first, onSelect: () => onMove(-1) },
                      { label: tr("Pindah ke bawah", "Move down"), icon: ArrowDown, disabled: last, onSelect: () => onMove(1) },
                      { label: tr("Bagian baru setelah ini", "New section after this"), icon: Plus, onSelect: onAddAfter },
                      { label: tr("Hapus bagian", "Delete the section"), icon: Trash2, danger: true, onSelect: () => setRemoving(true) },
                    ]}
                  />
                  {s.editedByUser && <span className="px-2 text-[0.8125rem] text-faint">{tr("Disunting Anda", "Edited by you")}</span>}
                </>
              )}
            </div>
          )}
          <div className={cx("mt-4 transition-opacity", live && !live.text && "opacity-50")} aria-busy={busy}>
            {live?.op === "diagram" && <Prose text={s.content} figures={figures} documentId={a.documentId} unit={unit} onPage={openSource} />}
            {live?.text ? (
              <Prose live text={live.text} figures={figures} documentId={a.documentId} unit={unit} />
            ) : s.status === "failed" ? (
              <Problem message={tr("Bagian ini belum berhasil ditulis.", "This section could not be written.")} onRetry={() => void rewrite("regenerate", "", true)} />
            ) : s.content ? (
              live?.op !== "diagram" && <Prose live={s.status === "writing"} text={s.content} figures={figures} documentId={a.documentId} unit={unit} onPage={a.documentId ? openSource : undefined} />
            ) : s.status === "ready" ? (
              <p className="text-faint">{tr("Bagian ini masih kosong.", "This section is still empty.")}</p>
            ) : (
              <div className="space-y-3" aria-label={tr("Menunggu ditulis", "Waiting to be written")}>
                <Skeleton className="h-4" />
                <Skeleton className="h-4 w-11/12" />
                <Skeleton className="h-4 w-3/5" />
              </div>
            )}
          </div>
        </>
      )}
      <Dialog
        open={asking !== null}
        onClose={() => setAsking(null)}
        title={asking === "diagram" ? tr("Tambah diagram", "Add a diagram") : tr("Tulis ulang bagian", "Rewrite the section")}
        footer={
          <Button
            variant="strong"
            onClick={() => {
              const op = asking!;
              setAsking(null);
              void rewrite(op, wish.trim());
            }}
          >
            {asking === "diagram" ? tr("Gambar diagram", "Draw the diagram") : tr("Tulis ulang", "Rewrite")}
          </Button>
        }
      >
        <Field label={tr("Permintaan khusus (opsional)", "Special request (optional)")} hint={asking === "diagram" ? tr("Diagram ditambahkan di akhir bagian dan ditandai sebagai ilustrasi buatan JARVIS.", "The diagram is added at the end and marked as drawn by JARVIS.") : tr("Isi sekarang disimpan sebagai versi, jadi selalu bisa dikembalikan.", "The current text is saved as a version, so it can always come back.")}>
          {(props) => <textarea {...props} autoFocus rows={3} maxLength={1000} className="input" value={wish} onChange={(e) => setWish(e.target.value)} placeholder={asking === "diagram" ? tr("Misalnya: alur kompensasi asidosis respiratorik", "For example: how respiratory acidosis is compensated") : tr("Misalnya: tambahkan contoh pasien PPOK", "For example: add a patient with COPD")} />}
        </Field>
      </Dialog>
      <Confirm open={permission !== null} onClose={() => setPermission(null)} title={tr("Bagian ini berisi suntingan Anda", "This section holds your own edits")} confirm={tr("Ya, tulis ulang", "Yes, rewrite")} onConfirm={() => void rewrite(permission!.op, permission!.wish, true)}>
        {tr("JARVIS akan mengganti isi yang sudah Anda sunting. Suntingan Anda disimpan sebagai versi dan dapat dipulihkan.", "JARVIS will replace what you edited. Your text is saved as a version and can be restored.")}
      </Confirm>
      <Confirm danger open={removing} onClose={() => setRemoving(false)} title={tr("Hapus bagian ini?", "Delete this section?")} confirm={tr("Hapus bagian", "Delete the section")} onConfirm={() => void remove()}>
        {tr(`“${s.title}” akan dihapus dari materi. Versi sebelumnya tetap tersimpan.`, `“${s.title}” will be removed. The earlier version stays saved.`)}
      </Confirm>
    </section>
  );
}

function Side({ artifact: a, active, onJump, onOrder, onAdd, note, onNote, refresh }: { artifact: ArtifactFull; active: string; onJump: (id: string) => void; onOrder: (order: string[]) => void; onAdd: () => void; note: NoteTarget | null; onNote: (n: NoteTarget | null) => void; refresh: () => void }) {
  const tr = useT();
  const ids = a.sections.map((s) => s.id);
  const key = ids.join();
  const [order, setOrder] = useState(ids);
  const [known, setKnown] = useState(key);
  if (known !== key) {
    setKnown(key);
    setOrder(ids);
  }
  const byId = new Map(a.sections.map((s) => [s.id, s]));
  const drop = () => order.join() !== key && onOrder(order);
  return (
    <div className="space-y-6 p-4">
      <nav aria-label={tr("Bagian", "Sections")}>
        <h2 className="title mb-2 px-1">{tr("Bagian", "Sections")}</h2>
        <Reorder.Group axis="y" values={order} onReorder={setOrder} className="space-y-0.5">
          {order.map((id) => byId.has(id) && <OutlineItem key={id} section={byId.get(id)!} active={id === active} locked={a.status === "generating"} onJump={() => onJump(id)} onDrop={drop} />)}
        </Reorder.Group>
        {a.status !== "generating" && (
          <Button size="sm" variant="quiet" icon={Plus} className="mt-1" onClick={onAdd}>
            {tr("Tambah bagian", "Add a section")}
          </Button>
        )}
      </nav>
      <section>
        <h2 className="title mb-2 px-1">{tr("Catatan pribadi", "Personal notes")}</h2>
        {note ? (
          <NoteForm key={`${note.sectionId}${note.quote}`} autoFocus target={{ ...note, documentId: a.documentId }} onDone={() => (onNote(null), refresh())} onCancel={() => onNote(null)} />
        ) : (
          <Button size="sm" variant="quiet" icon={NotebookPen} onClick={() => onNote({ artifactId: a.id, sectionId: active || null })}>
            {tr("Tulis catatan", "Write a note")}
          </Button>
        )}
        <ul className="divide-y divide-line px-1">
          {a.notes.map((n) => (
            <NoteItem key={n.id} note={n} unit={a.document?.pageUnit} source={n.sectionId ? byId.get(n.sectionId)?.title : undefined} onPage={(p) => openSource(p, a.documentId ?? undefined)} onChange={refresh} />
          ))}
        </ul>
      </section>
    </div>
  );
}

function OutlineItem({ section: s, active, locked, onJump, onDrop }: { section: Section; active: boolean; locked: boolean; onJump: () => void; onDrop: () => void }) {
  const tr = useT();
  const controls = useDragControls();
  return (
    <Reorder.Item value={s.id} dragListener={false} dragControls={controls} onDragEnd={onDrop} className={cx("group flex items-center rounded-xl transition-colors", active ? "bg-gold-wash text-gold" : "text-soft hover:bg-hover hover:text-ink")}>
      <button type="button" onClick={onJump} aria-current={active || undefined} className="min-h-10 min-w-0 flex-1 py-2 pl-2.5 text-left leading-snug pointer-coarse:min-h-11">
        {s.title}
      </button>
      {!locked && (
        <span role="presentation" title={tr("Seret untuk memindahkan", "Drag to move")} onPointerDown={(e) => controls.start(e)} className="grid size-9 shrink-0 cursor-grab touch-none place-items-center text-faint active:cursor-grabbing">
          <GripVertical className="size-4" aria-hidden />
        </span>
      )}
    </Reorder.Item>
  );
}

function AddSection({ artifactId, at, onClose, onDone, figures, unit }: { unit: PageUnit; artifactId: string; at: { afterId: string | null } | null; onClose: () => void; onDone: () => Promise<unknown>; figures: Figure[] }) {
  const tr = useT();
  const [busy, setBusy] = useState(false);
  const save = async (change: { title: string; content: string }) => {
    setBusy(true);
    try {
      const section = await api<Section>(`artifacts/${artifactId}/sections`, { json: { ...change, afterId: at?.afterId ?? null } });
      await onDone();
      onClose();
      setTimeout(() => document.getElementById(`s-${section.id}`)?.scrollIntoView({ behavior: "smooth" }), 250);
    } catch (error) {
      showError(error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog wide open={at !== null} onClose={onClose} title={tr("Bagian baru", "New section")}>
      {at && <SectionText section={{ id: "new", title: "", content: "" }} figures={figures} unit={unit} busy={busy} onSave={(c) => void save(c)} onCancel={onClose} />}
    </Dialog>
  );
}

