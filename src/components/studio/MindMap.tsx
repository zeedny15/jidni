"use client";

import { motion } from "motion/react";
import { ChevronsDownUp, ChevronsUpDown, Maximize, MessageCircle, Minus, Pencil, Plus, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { showError } from "@/client/actions";
import { api } from "@/client/api";
import { askJarvis } from "@/client/chat";
import { useFormat, useT } from "@/client/i18n";
import { usePanZoom } from "@/client/panzoom";
import { useJarvis } from "@/client/store";
import type { MindNode } from "@/lib/types";
import { openSource } from "@/components/chat/Chat";
import { Button, cx, Field, IconButton, LIQUID, Spinner } from "@/components/ui";
import { boundsOf, layoutMindmap, type Placed } from "./mindmap-layout";
import { StudioBar, StudioStatus, type StudioProps } from "./Studio";

/** The mind map: open and close branches, read what each idea means, change it. */
export function MindMap({ artifact: a, refresh }: StudioProps) {
  const tr = useT();
  const nodes = useMemo(() => a.data.nodes ?? [], [a.data.nodes]);
  const chatOpen = useJarvis((s) => s.chatOpen);
  const [wide, setWide] = useState(true);
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const [chosen, setChosen] = useState<string | null>(null);
  const { surface, view, zoomAt, fit } = usePanZoom();
  const placed = useMemo(() => layoutMindmap(nodes, closed, wide), [nodes, closed, wide]);
  const at = new Map(placed.map((p) => [p.node.id, p]));
  const parents = useMemo(() => new Set(nodes.map((n) => n.parentId).filter((id): id is string => Boolean(id))), [nodes]);
  const node = nodes.find((n) => n.id === chosen);

  useEffect(() => {
    const media = matchMedia("(min-width: 48rem)");
    const read = () => setWide(media.matches);
    read();
    media.addEventListener("change", read);
    return () => media.removeEventListener("change", read);
  }, []);
  // The whole map is shown once, when it is first drawn; afterwards the view belongs to the reader.
  const shown = useRef("");
  useEffect(() => {
    const key = `${wide}${nodes.length > 0}`;
    if (!placed.length || shown.current === key) return;
    shown.current = key;
    // A phone starts at the trunk, at a size that can be read; the rest is one drag away.
    requestAnimationFrame(() => fit(boundsOf(placed), 1.1, wide ? 0.6 : 0.8));
  }, [placed, wide, nodes.length, fit]);

  const [fresh, setFresh] = useState("");
  const save = async (next: MindNode[]) => {
    try {
      await api(`artifacts/${a.id}/mindmap`, { method: "PUT", json: { nodes: next } });
      await refresh();
    } catch (error) {
      showError(error);
    }
  };
  const toggle = (id: string) =>
    setClosed((s) => {
      const next = new Set(s);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const collapseAll = () => setClosed(new Set(nodes.filter((n) => n.parentId !== null && parents.has(n.id)).map((n) => n.id)));
  return (
    <div className="mx-auto max-w-[96rem]">
      <StudioBar artifact={a}>
        <span className="flex">
          <IconButton className="max-md:hidden" icon={ChevronsUpDown} label={tr("Buka semua cabang", "Open every branch")} onClick={() => setClosed(new Set())} />
          <IconButton className="max-md:hidden" icon={ChevronsDownUp} label={tr("Tutup semua cabang", "Close every branch")} onClick={collapseAll} />
        </span>
      </StudioBar>
      <StudioStatus artifact={a} />
      <section aria-label={a.title} className="glass relative h-[calc(100dvh-13.5rem-env(safe-area-inset-bottom))] min-h-96 overflow-hidden lg:h-[calc(100dvh-8rem)]">
        {a.status === "generating" && (
          <div className="absolute inset-0 grid place-items-center">
            <Spinner label={tr("Menyusun cabang gagasan", "Arranging the branches")} />
          </div>
        )}
        <div ref={surface} data-canvas className="absolute inset-0 cursor-grab touch-none active:cursor-grabbing">
          <div className="absolute top-0 left-0 origin-top-left" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}>
            <svg className="pointer-events-none absolute overflow-visible" width="1" height="1" aria-hidden>
              {placed.map((p) => {
                const parent = p.node.parentId && at.get(p.node.parentId);
                if (!parent) return null;
                const x1 = p.side === 1 ? parent.x + parent.width : parent.x;
                const x2 = p.side === 1 ? p.x : p.x + p.width;
                const y1 = parent.y + parent.height / 2;
                const y2 = p.y + p.height / 2;
                const mid = (x1 + x2) / 2;
                return <motion.path key={p.node.id} initial={false} animate={{ d: `M${x1} ${y1}C${mid} ${y1} ${mid} ${y2} ${x2} ${y2}` }} transition={LIQUID} fill="none" stroke={p.branch % 2 ? "var(--ice-fill)" : "var(--gold-fill)"} strokeOpacity={0.85} strokeWidth={p.depth === 1 ? 2.2 : 1.5} />;
              })}
            </svg>
            <ul aria-label={tr("Gagasan", "Ideas")}>
              {placed.map((p) => (
                <Idea key={p.node.id} placed={p} chosen={p.node.id === chosen} branches={parents.has(p.node.id)} open={!closed.has(p.node.id)} onChoose={() => setChosen(p.node.id)} onToggle={() => toggle(p.node.id)} />
              ))}
            </ul>
          </div>
        </div>
        <p className="pointer-events-none absolute top-3 left-3 rounded-lg bg-ice-wash sm:top-auto sm:bottom-3 sm:left-4 px-2 py-0.5 text-[0.8125rem] text-ice">{tr("Peta buatan JARVIS dari dokumen", "Map drawn by JARVIS from the document")}</p>
        <div className="glass glass-raised absolute right-3 bottom-3 flex rounded-2xl p-1">
          <IconButton size={40} icon={Minus} label={tr("Perkecil", "Zoom out")} onClick={() => zoomAt(0.8)} />
          <IconButton size={40} icon={Plus} label={tr("Perbesar", "Zoom in")} onClick={() => zoomAt(1.25)} />
          <IconButton size={40} icon={Maximize} label={tr("Tampilkan semuanya", "Show everything")} onClick={() => fit(boundsOf(placed))} />
        </div>
        {node && <Detail key={node.id} node={node} fresh={fresh === node.id} root={node.parentId === null} unit={a.document?.pageUnit ?? "page"} narrow={chatOpen} onClose={() => setChosen(null)} onPage={a.documentId ? (p) => openSource(p, a.documentId!) : undefined} onSave={(change) => save(nodes.map((n) => (n.id === node.id ? { ...n, ...change } : n)))}
          onAdd={async () => {
            const id = `n${Date.now().toString(36)}`;
            await save([...nodes, { id, parentId: node.id, label: tr("Gagasan baru", "New idea"), note: "", page: null }]);
            setClosed((s) => new Set([...s].filter((x) => x !== node.id)));
            setFresh(id);
            setChosen(id);
          }}
          onDelete={() => {
            const gone = new Set([node.id]);
            for (let grown = true; grown; ) {
              grown = false;
              for (const n of nodes) if (n.parentId && gone.has(n.parentId) && !gone.has(n.id)) grown = Boolean(gone.add(n.id));
            }
            if (gone.size > 1 && !confirm(tr(`Hapus gagasan ini beserta ${gone.size - 1} cabangnya?`, `Delete this idea and its ${gone.size - 1} branches?`))) return;
            setChosen(null);
            void save(nodes.filter((n) => !gone.has(n.id)));
          }}
        />}
      </section>
    </div>
  );
}

function Idea({ placed: p, chosen, branches, open, onChoose, onToggle }: { placed: Placed; chosen: boolean; branches: boolean; open: boolean; onChoose: () => void; onToggle: () => void }) {
  const tr = useT();
  return (
    <motion.li initial={{ opacity: 0, x: p.x, y: p.y }} animate={{ opacity: 1, x: p.x, y: p.y }} transition={LIQUID} style={{ width: p.width, height: p.height }} className="absolute top-0 left-0">
      <button
        type="button"
        onClick={onChoose}
        aria-pressed={chosen}
        className={cx(
          "flex h-full w-full items-center justify-center rounded-2xl px-4 text-center transition-[box-shadow,background-color]",
          p.depth === 0 ? "title bg-strong text-[1.06rem] leading-6 text-on-strong" : p.depth === 1 ? "bg-solid text-[0.9rem] leading-5 font-[560]" : "bg-solid text-[0.875rem] leading-5",
          p.depth > 0 && (chosen ? "shadow-[inset_0_0_0_2px_var(--gold)]" : p.branch % 2 ? "shadow-[inset_0_0_0_1.5px_var(--ice-fill)] hover:bg-ice-wash" : "shadow-[inset_0_0_0_1.5px_var(--gold-fill)] hover:bg-gold-wash"),
        )}
      >
        {p.node.label}
      </button>
      {branches && p.depth > 0 && (
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-label={open ? tr(`Tutup cabang ${p.node.label}`, `Close branch ${p.node.label}`) : tr(`Buka cabang ${p.node.label}`, `Open branch ${p.node.label}`)}
          className={cx("num absolute top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-full bg-solid text-[0.75rem] font-[600] text-gold shadow-[inset_0_0_0_1.5px_var(--gold-fill)] after:absolute after:-inset-2.5", p.side === 1 ? "-right-3" : "-left-3")}
        >
          {open ? <Minus className="size-3" aria-hidden /> : p.hidden}
        </button>
      )}
    </motion.li>
  );
}

function Detail({ node, fresh, root, unit, narrow, onClose, onPage, onSave, onAdd, onDelete }: { node: MindNode; fresh: boolean; root: boolean; unit: "page" | "slide" | "section"; narrow: boolean; onClose: () => void; onPage?: (page: number) => void; onSave: (change: Partial<MindNode>) => Promise<void>; onAdd: () => Promise<void>; onDelete: () => void }) {
  const tr = useT();
  const format = useFormat();
  const [editing, setEditing] = useState(fresh);
  const [label, setLabel] = useState(fresh ? "" : node.label);
  const [note, setNote] = useState(node.note);
  return (
    <motion.aside initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={LIQUID} aria-label={node.label} className={cx("glass glass-raised absolute inset-x-3 bottom-3 max-h-[70%] overflow-y-auto rounded-[1.25rem] p-4 sm:inset-x-auto sm:top-3 sm:right-3 sm:bottom-auto sm:w-80", narrow && "lg:w-72")}>
      <div className="flex items-start gap-2">
        <h2 className="title min-w-0 flex-1 pt-2">{node.label}</h2>
        <IconButton size={36} icon={X} label={tr("Tutup", "Close")} onClick={onClose} />
      </div>
      {editing ? (
        <form
          className="mt-2 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void onSave({ label: label.trim(), note: note.trim() }).then(() => setEditing(false));
          }}
        >
          <Field label={tr("Gagasan", "Idea")}>{(p) => <input {...p} autoFocus className="input" maxLength={160} value={label} onChange={(e) => setLabel(e.target.value)} />}</Field>
          <Field label={tr("Penjelasan", "Explanation")}>{(p) => <textarea {...p} rows={4} className="input" maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="quiet" onClick={() => setEditing(false)}>
              {tr("Batal", "Cancel")}
            </Button>
            <Button size="sm" variant="strong" type="submit" disabled={!label.trim()}>
              {tr("Simpan", "Save")}
            </Button>
          </div>
        </form>
      ) : (
        <>
          <p className="mt-1 font-serif leading-relaxed text-soft">{node.note || tr("Belum ada penjelasan.", "No explanation yet.")}</p>
          {node.page && onPage && (
            <button type="button" onClick={() => onPage(node.page!)} className="mt-1 min-h-9 text-[0.875rem] text-gold hover:underline">
              {tr(`Lihat ${format.page(unit, node.page)}`, `See ${format.page(unit, node.page)}`)}
            </button>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-1 border-t border-line pt-3">
            <Button size="sm" variant="gold" icon={MessageCircle} onClick={() => askJarvis(tr(`Jelaskan “${node.label}” dan kaitannya dengan gagasan di sekitarnya.`, `Explain “${node.label}” and how it relates to the ideas around it.`))}>
              {tr("Jelaskan", "Explain")}
            </Button>
            <span className="flex-1" />
            <IconButton size={36} icon={Pencil} label={tr("Ubah gagasan", "Edit the idea")} onClick={() => setEditing(true)} />
            <IconButton size={36} icon={Plus} label={tr("Tambah cabang", "Add a branch")} onClick={() => void onAdd()} />
            {!root && <IconButton size={36} icon={Trash2} label={tr("Hapus gagasan", "Delete the idea")} onClick={onDelete} />}
          </div>
        </>
      )}
    </motion.aside>
  );
}
