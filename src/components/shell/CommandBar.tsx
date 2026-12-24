"use client";

import { ArrowRight, BookOpenText, FileText, FolderPlus, MessagesSquare, Mic, Moon, Search, Sparkles, SunMedium, Upload, type LucideIcon } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { command, perform, showError } from "@/client/actions";
import { askJarvis } from "@/client/chat";
import { useArtifacts, useDocuments, useKey } from "@/client/hooks";
import { artifactName, useT } from "@/client/i18n";
import { go, setTheme, useJarvis } from "@/client/store";
import { voice } from "@/client/voice";
import { parseIntent } from "@/lib/intents";
import { cx, Dialog } from "@/components/ui";
import { PLACES } from "./nav";

interface Row {
  id: string;
  icon: LucideIcon;
  label: string;
  detail?: string;
  run: () => void;
}

const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

/** Ctrl K: find a place, a document or a material, give a command, or just ask. */
export function CommandBar() {
  const tr = useT();
  const overlay = useJarvis((s) => s.overlay);
  const show = useJarvis((s) => s.show);
  const open = overlay?.type === "command";
  useKey(
    (e) => (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k",
    () => show(useJarvis.getState().overlay?.type === "command" ? null : { type: "command" }),
  );
  return (
    <Dialog open={open} onClose={() => show(null)} title={tr("Perintah JARVIS", "JARVIS commands")}>
      {open && <Commands close={() => show(null)} />}
    </Dialog>
  );
}

function Commands({ close }: { close: () => void }) {
  const tr = useT();
  const [text, setText] = useState("");
  const query = useDeferredValue(text.trim());
  const [active, setActive] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const { data: documents } = useDocuments();
  const { data: artifacts } = useArtifacts();
  useEffect(() => input.current?.focus(), []);

  const rows = useMemo<Row[]>(() => {
    const fits = (label: string) => !query || plain(query).split(/\s+/).every((word) => plain(label).includes(word));
    const out: Row[] = [];
    if (query) {
      if (parseIntent(query)) out.push({ id: "run", icon: Sparkles, label: tr(`Jalankan: ${query}`, `Run: ${query}`), run: () => void command(query).catch(showError) });
      else out.push({ id: "ask", icon: MessagesSquare, label: tr(`Tanyakan: ${query}`, `Ask: ${query}`), run: () => askJarvis(query) });
      if (query.length > 1) out.push({ id: "search", icon: Search, label: tr(`Cari “${query}” di seluruh pustaka`, `Search the whole library for “${query}”`), run: () => go(`/library?q=${encodeURIComponent(query)}`) });
    }
    const actions: Row[] = [
      { id: "upload", icon: Upload, label: tr("Unggah dokumen", "Upload a document"), run: () => useJarvis.getState().show({ type: "upload" }) },
      { id: "make", icon: BookOpenText, label: tr("Buat materi belajar", "Create study material"), run: () => useJarvis.getState().show({ type: "generate" }) },
      { id: "voice", icon: Mic, label: tr("Aktifkan mode suara", "Start voice mode"), run: () => voice.open() },
      { id: "chat", icon: MessagesSquare, label: tr("Mulai percakapan baru", "Start a new conversation"), run: () => void perform({ type: "new_conversation" }) },
      { id: "project", icon: FolderPlus, label: tr("Kelola proyek", "Manage projects"), run: () => go("/projects") },
      { id: "dark", icon: Moon, label: tr("Mode gelap", "Dark mode"), run: () => setTheme("dark") },
      { id: "light", icon: SunMedium, label: tr("Mode terang", "Light mode"), run: () => setTheme("light") },
    ];
    out.push(...actions.filter((a) => fits(a.label)));
    out.push(...PLACES.map((p) => ({ id: p.to, icon: p.icon, label: tr(...p.name), run: () => go(p.href) })).filter((p) => query && fits(p.label)));
    out.push(...(documents ?? []).filter((d) => fits(`${d.title} ${d.subject ?? ""}`)).slice(0, query ? 6 : 3).map((d) => ({ id: d.id, icon: FileText, label: d.title, detail: tr("Dokumen", "Document"), run: () => go(`/documents/${d.id}`) })));
    if (query) out.push(...(artifacts ?? []).filter((a) => fits(a.title)).slice(0, 6).map((a) => ({ id: a.id, icon: BookOpenText, label: a.title, detail: tr(...artifactName(a)), run: () => go(`/studio/${a.id}`) })));
    return out;
  }, [query, documents, artifacts, tr]);

  const choose = (row: Row | undefined) => {
    if (!row) return;
    close();
    row.run();
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const next = (active + (e.key === "ArrowDown" ? 1 : -1) + rows.length) % Math.max(1, rows.length);
      setActive(next);
      list.current?.children[next]?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter" && !e.nativeEvent.isComposing) {
      e.preventDefault();
      choose(rows[active]);
    }
  };
  return (
    <div className="sm:min-h-[24rem]">
      <input
        ref={input}
        className="input text-base"
        role="combobox"
        aria-expanded
        aria-controls="command-rows"
        aria-activedescendant={rows[active] ? `row-${rows[active].id}` : undefined}
        aria-label={tr("Cari atau beri perintah", "Search or give a command")}
        placeholder={tr("Cari, tanya, atau perintahkan: “buatkan 20 soal”", "Search, ask or command: “create 20 questions”")}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setActive(0);
        }}
        onKeyDown={onKeyDown}
      />
      <ul id="command-rows" ref={list} role="listbox" aria-label={tr("Hasil", "Results")} className="mt-3 -mx-2">
        {rows.map((row, i) => (
          <li
            key={row.id}
            id={`row-${row.id}`}
            role="option"
            aria-selected={i === active}
            onPointerMove={() => setActive(i)}
            onClick={() => choose(row)}
            className={cx("flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3", i === active && "bg-hover")}
          >
            <row.icon className="size-[1.1rem] shrink-0 text-gold" strokeWidth={1.6} aria-hidden />
            <span className="min-w-0 flex-1 truncate">{row.label}</span>
            {row.detail && <span className="shrink-0 text-[0.8438rem] text-faint">{row.detail}</span>}
            {i === active && <ArrowRight className="size-4 shrink-0 text-faint" aria-hidden />}
          </li>
        ))}
      </ul>
    </div>
  );
}
