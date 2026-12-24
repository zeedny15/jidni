"use client";

import { MessagesSquare, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import useSWR from "swr";
import { showError } from "@/client/actions";
import { api, type Conversation as Item } from "@/client/api";
import { useChat } from "@/client/chat";
import { useFormat, useT } from "@/client/i18n";
import { go } from "@/client/store";
import { Composer, ContextChips, Conversation, Openers, VoiceHint } from "@/components/chat/Chat";
import { Button, Confirm, cx, Dialog, Field, IconButton, Menu, Problem, SkeletonLines } from "@/components/ui";

/** JARVIS Assistant: the full conversation, with every earlier one beside it. */
export function Assistant({ id }: { id?: string }) {
  const tr = useT();
  const load = useChat((s) => s.load);
  const reset = useChat((s) => s.reset);
  const current = useChat((s) => s.conversationId);
  const [list, setList] = useState(false);
  useEffect(() => {
    if (id) void load(id);
  }, [id, load]);
  // A conversation that has begun gets its own address, so it can be reopened and shared between tabs.
  useEffect(() => {
    if (current && location.pathname.startsWith("/assistant") && location.pathname !== `/assistant/${current}` && !id) history.replaceState(null, "", `/assistant/${current}`);
  }, [current, id]);
  const fresh = () => {
    reset();
    setList(false);
    go("/assistant");
  };
  const conversations = <Conversations current={current} onOpen={() => setList(false)} onGone={fresh} />;
  return (
    <div className="mx-auto flex h-[calc(100dvh-8.75rem-env(safe-area-inset-bottom)-env(safe-area-inset-top))] max-w-6xl gap-5 lg:h-[calc(100dvh-3.5rem)]">
      <h1 className="sr-only">{tr("Asisten JARVIS", "JARVIS Assistant")}</h1>
      <aside aria-label={tr("Percakapan", "Conversations")} className="glass flex w-72 shrink-0 flex-col overflow-hidden max-lg:hidden">
        <div className="p-3">
          <Button variant="gold" icon={Plus} className="w-full" onClick={fresh}>
            {tr("Percakapan baru", "New conversation")}
          </Button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">{conversations}</div>
      </aside>
      <section aria-label="JARVIS" className="flex min-w-0 flex-1 flex-col">
        <div className="mb-1 flex items-center justify-between lg:justify-end">
          <IconButton className="lg:hidden" icon={MessagesSquare} label={tr("Percakapan sebelumnya", "Earlier conversations")} onClick={() => setList(true)} />
          <VoiceHint />
          <IconButton className="lg:hidden" icon={Plus} label={tr("Percakapan baru", "New conversation")} onClick={fresh} />
        </div>
        <Conversation empty={<Openers />} className="min-h-0 flex-1 px-1 [&>div]:mx-auto [&>div]:w-full [&>div]:max-w-3xl" />
        <div className="mx-auto w-full max-w-3xl space-y-2 pt-3">
          <ContextChips />
          <Composer large autoFocus />
        </div>
      </section>
      <Dialog open={list} onClose={() => setList(false)} title={tr("Percakapan", "Conversations")}>
        <div className="-mx-2">{conversations}</div>
      </Dialog>
    </div>
  );
}

function Conversations({ current, onOpen, onGone }: { current: string | null; onOpen: () => void; onGone: () => void }) {
  const tr = useT();
  const format = useFormat();
  const { data, error, mutate } = useSWR<Item[]>("conversations");
  const [renaming, setRenaming] = useState<Item | null>(null);
  const [removing, setRemoving] = useState<Item | null>(null);
  const [title, setTitle] = useState("");
  const run = async (work: () => Promise<unknown>) => {
    try {
      await work();
      await mutate();
    } catch (e) {
      showError(e);
    }
  };
  if (error && !data) return <Problem message={(error as Error).message} onRetry={() => void mutate()} />;
  if (!data) return <SkeletonLines count={5} />;
  if (!data.length) return <p className="px-2 py-3 text-soft">{tr("Percakapan Anda dengan JARVIS tersimpan di sini.", "Your conversations with JARVIS are kept here.")}</p>;
  return (
    <>
      <ul>
        {data.map((c) => (
          <li key={c.id} className={cx("flex items-center rounded-xl transition-colors", c.id === current ? "bg-gold-wash" : "hover:bg-hover")}>
            <Link href={`/assistant/${c.id}`} onClick={onOpen} aria-current={c.id === current ? "page" : undefined} className="min-w-0 flex-1 px-3 py-2">
              <span className={cx("line-clamp-2 leading-snug", c.id === current && "text-gold")}>{c.title}</span>
              <span className="text-[0.8125rem] text-faint">{format.ago(c.updatedAt)}</span>
            </Link>
            <Menu
              icon={MoreHorizontal}
              size={36}
              label={tr(`Tindakan untuk ${c.title}`, `Actions for ${c.title}`)}
              items={[
                { label: tr("Ganti judul", "Rename"), icon: Pencil, onSelect: () => (setTitle(c.title), setRenaming(c)) },
                { label: tr("Hapus", "Delete"), icon: Trash2, danger: true, onSelect: () => setRemoving(c) },
              ]}
            />
          </li>
        ))}
      </ul>
      <Dialog
        open={renaming !== null}
        onClose={() => setRenaming(null)}
        title={tr("Ganti judul percakapan", "Rename the conversation")}
        footer={
          <Button
            variant="strong"
            disabled={!title.trim()}
            onClick={() => {
              const { id } = renaming!;
              setRenaming(null);
              void run(() => api(`conversations/${id}`, { method: "PATCH", json: { title: title.trim() } }));
            }}
          >
            {tr("Simpan", "Save")}
          </Button>
        }
      >
        <Field label={tr("Judul", "Title")}>{(p) => <input {...p} autoFocus className="input" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />}</Field>
      </Dialog>
      <Confirm
        danger
        open={removing !== null}
        onClose={() => setRemoving(null)}
        title={tr("Hapus percakapan ini?", "Delete this conversation?")}
        confirm={tr("Hapus percakapan", "Delete the conversation")}
        onConfirm={() => {
          const { id } = removing!;
          setRemoving(null);
          void run(() => api(`conversations/${id}`, { method: "DELETE" }));
          if (id === current) onGone();
        }}
      >
        {tr(`“${removing?.title}” beserta semua jawabannya akan hilang. Dokumen dan materi tetap ada.`, `“${removing?.title}” and its answers will be gone. Documents and materials stay.`)}
      </Confirm>
    </>
  );
}
