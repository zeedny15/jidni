"use client";

import { FileText, FileUp, LayoutGrid, MessagesSquare, NotebookPen, Rows3, Search, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDeferredValue, useEffect, useMemo, useState, type ReactNode } from "react";
import useSWR from "swr";
import { fileUrl, type Conversation, type DocumentItem, type Note, type Project } from "@/client/api";
import { askJarvis } from "@/client/chat";
import { useArtifacts, useDocuments, useProjects } from "@/client/hooks";
import { artifactName, useFormat, useT } from "@/client/i18n";
import { useJarvis } from "@/client/store";
import type { ArtifactKind, ArtifactMode, PageUnit } from "@/lib/types";
import { SampleButton } from "@/components/shell/SampleButton";
import { Button, cx, Empty, IconButton, PageHeader, Panel, Problem, Segmented, Select, Skeleton, SkeletonLines } from "@/components/ui";
import { ArtifactRow, materialIcon } from "./ArtifactRow";
import { DocumentStatusText } from "./DocumentStatus";
import { ItemMenu } from "./ItemMenu";
import { NoteItem } from "./Notes";
import type { Tab } from "./tabs";


/** JARVIS Knowledge Library: everything stored, found by meaning as well as by name. */
export function Library({ tab: first, query }: { tab: Tab; query: string }) {
  const tr = useT();
  const router = useRouter();
  const show = useJarvis((s) => s.show);
  const [tab, setTab] = useState<Tab>(first);
  const [text, setText] = useState(query);
  const [project, setProject] = useState("");
  const { data: projects } = useProjects();
  const words = useDeferredValue(text.trim());
  // Links elsewhere point at a tab or a search; follow them while the page is open too.
  const [came, setCame] = useState(`${first}|${query}`);
  if (came !== `${first}|${query}`) {
    setCame(`${first}|${query}`);
    setTab(first);
    setText(query);
  }
  useEffect(() => {
    const timer = setTimeout(() => {
      const search = new URLSearchParams({ ...(tab !== "documents" ? { tab } : {}), ...(words ? { q: words } : {}) }).toString();
      history.replaceState(null, "", search ? `/library?${search}` : "/library");
    }, 300);
    return () => clearTimeout(timer);
  }, [tab, words]);
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        name={tr("Pustaka", "Knowledge Library")}
        description={tr("Semua dokumen, materi, catatan, dan percakapan Anda. Cari dengan kata sehari-hari; padanan istilah ikut ditemukan.", "All your documents, materials, notes and conversations. Search in everyday words; related terms are found too.")}
        actions={
          <Button variant="strong" icon={FileUp} onClick={() => show({ type: "upload", projectId: project || undefined })}>
            {tr("Unggah dokumen", "Upload documents")}
          </Button>
        }
      />
      <form
        role="search"
        onSubmit={(e) => e.preventDefault()}
        className="glass glass-clear mb-5 flex items-center gap-2 rounded-[1.6rem] p-1.5 pl-4 focus-within:shadow-[inset_0_0_0_1.5px_var(--gold-fill),0_24px_50px_-28px_var(--shade)]"
      >
        <Search className="size-5 shrink-0 text-faint" aria-hidden />
        <input
          type="search"
          enterKeyHint="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-label={tr("Cari di pustaka", "Search the library")}
          placeholder={tr("Cari gagasan, misalnya “mengapa pasien PPOK mudah lelah”", "Search ideas, such as “why COPD patients tire easily”")}
          className="min-h-12 min-w-0 flex-1 bg-transparent text-[1.0625rem] placeholder:text-faint focus:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {text && <IconButton icon={X} label={tr("Hapus pencarian", "Clear the search")} onClick={() => setText("")} />}
      </form>
      {words.length >= 2 ? (
        <Results query={words} />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <Segmented
              className="min-w-0 flex-1"
              label={tr("Isi pustaka", "Library content")}
              value={tab}
              onChange={setTab}
              options={[
                { value: "documents", label: tr("Dokumen", "Documents") },
                { value: "summary", label: tr("Rangkuman", "Summaries") },
                { value: "module", label: tr("Modul", "Modules") },
                { value: "flashcards", label: tr("Kartu", "Cards") },
                { value: "quiz", label: tr("Kuis", "Quizzes") },
                { value: "mindmap", label: tr("Peta pikiran", "Mind maps") },
                { value: "notes", label: tr("Catatan", "Notes") },
                { value: "conversations", label: tr("Percakapan", "Conversations") },
              ]}
            />
            {Boolean(projects?.length) && tab !== "notes" && tab !== "conversations" && (
              <Select className="w-52 max-sm:w-full" aria-label={tr("Saring menurut proyek", "Filter by project")} value={project} onChange={(e) => setProject(e.target.value)}>
                <option value="">{tr("Semua proyek", "Every project")}</option>
                {projects!.map((p: Project) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            )}
          </div>
          {tab === "documents" ? <Documents project={project} /> : tab === "notes" ? <Notes /> : tab === "conversations" ? <Conversations onNew={() => router.push("/assistant")} /> : <Materials kind={tab} project={project} />}
        </>
      )}
    </div>
  );
}

export function DocumentCard({ document: d }: { document: DocumentItem }) {
  return (
    <article className="glass glass-clear group relative flex h-full flex-col overflow-hidden">
      <Link href={`/documents/${d.id}`} className="flex flex-1 flex-col rounded-[inherit] focus-visible:outline-offset-[-3px]">
        <div className="relative h-40 overflow-hidden border-b border-line bg-hover">
          {d.coverKey ? (
            // eslint-disable-next-line @next/next/no-img-element -- a private file served by the API
            <img src={fileUrl(d.coverKey)} alt="" loading="lazy" className="absolute inset-x-6 top-5 w-[calc(100%-3rem)] rounded-t-md bg-white shadow-[0_10px_30px_-8px_var(--shade)] transition-transform duration-500 ease-out group-hover:-translate-y-1.5" />
          ) : (
            <FileText className="absolute inset-0 m-auto size-9 text-faint" strokeWidth={1.1} aria-hidden />
          )}
        </div>
        <div className="flex-1 p-4 pr-13">
          <h3 className="title line-clamp-2 text-[1rem]">{d.title}</h3>
          <DocumentStatusText document={d} />
          {d.subject && <p className="mt-1 line-clamp-1 text-[0.8438rem] text-faint">{d.subject}</p>}
        </div>
      </Link>
      <div className="absolute right-1.5 bottom-1.5">
        <ItemMenu item={{ type: "document", id: d.id, title: d.title, projectId: d.projectId }} />
      </div>
    </article>
  );
}

function Documents({ project }: { project: string }) {
  const tr = useT();
  const format = useFormat();
  const show = useJarvis((s) => s.show);
  const { data, error, mutate } = useDocuments();
  const [rows, setRows] = useState(false);
  if (error && !data) return <Problem message={(error as Error).message} onRetry={() => void mutate()} />;
  if (!data)
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-64 rounded-panel" />
        ))}
      </div>
    );
  const shown = data.filter((d) => !project || d.projectId === project);
  if (!shown.length)
    return (
      <Panel>
        <Empty
          icon={FileUp}
          title={data.length ? tr("Proyek ini belum berisi dokumen", "This project has no documents yet") : tr("Pustaka Anda masih kosong", "Your library is still empty")}
          action={
            <>
              <Button variant="strong" onClick={() => show({ type: "upload", projectId: project || undefined })}>
                {tr("Unggah dokumen", "Upload documents")}
              </Button>
              {!data.length && <SampleButton />}
            </>
          }
        >
          {tr("PDF, Word, PowerPoint, teks, atau foto catatan. JARVIS membaca semuanya, termasuk hasil pindaian.", "PDF, Word, PowerPoint, text or photos of notes. JARVIS reads all of them, scans included.")}
        </Empty>
      </Panel>
    );
  return (
    <>
      <div className="mb-3 flex items-center justify-between px-1 text-[0.875rem] text-soft">
        <span className="num">{tr(`${shown.length} dokumen`, `${shown.length} documents`)}</span>
        <IconButton size={36} icon={rows ? LayoutGrid : Rows3} label={rows ? tr("Tampilkan sebagai sampul", "Show as covers") : tr("Tampilkan sebagai daftar", "Show as a list")} onClick={() => setRows(!rows)} />
      </div>
      {rows ? (
        <Panel bodyClass="!px-2.5 !py-2.5">
          <ul>
            {shown.map((d) => (
              <li key={d.id} className="flex items-center rounded-xl transition-colors hover:bg-hover">
                <Link href={`/documents/${d.id}`} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 px-2.5 py-2">
                  <FileText className="size-5 shrink-0 text-gold" strokeWidth={1.4} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-[540]">{d.title}</span>
                    <DocumentStatusText document={d} />
                  </span>
                  <span className="text-[0.8438rem] text-faint max-sm:hidden">{format.ago(d.lastOpenedAt ?? d.createdAt)}</span>
                </Link>
                <ItemMenu item={{ type: "document", id: d.id, title: d.title, projectId: d.projectId }} />
              </li>
            ))}
          </ul>
        </Panel>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((d) => (
            <li key={d.id}>
              <DocumentCard document={d} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Materials({ kind, project }: { kind: ArtifactKind; project: string }) {
  const tr = useT();
  const show = useJarvis((s) => s.show);
  const { data, error, mutate } = useArtifacts();
  if (error && !data) return <Problem message={(error as Error).message} onRetry={() => void mutate()} />;
  const shown = data?.filter((a) => a.kind === kind && (!project || a.projectId === project));
  const Icon = materialIcon({ kind, mode: null });
  return (
    <Panel bodyClass="!px-2.5 !py-2.5">
      {!shown ? (
        <SkeletonLines count={5} />
      ) : shown.length ? (
        <ul>
          {shown.map((a) => (
            <li key={a.id} className="flex items-center">
              <div className="min-w-0 flex-1">
                <ArtifactRow artifact={a} />
              </div>
              <ItemMenu item={{ type: "artifact", id: a.id, title: a.title, projectId: a.projectId }} />
            </li>
          ))}
        </ul>
      ) : (
        <Empty icon={Icon} title={tr("Belum ada materi di sini", "Nothing here yet")} action={<Button variant="strong" onClick={() => show({ type: "generate", kind })}>{tr("Buat sekarang", "Create one")}</Button>}>
          {tr("JARVIS menyusunnya dari dokumen yang Anda pilih, lengkap dengan rujukan halaman.", "JARVIS writes it from the document you choose, with page references.")}
        </Empty>
      )}
    </Panel>
  );
}

function Notes() {
  const tr = useT();
  const router = useRouter();
  const { data, error, mutate } = useSWR<{ note: Note; document: string | null; artifact: string | null }[]>("notes");
  if (error && !data) return <Problem message={(error as Error).message} onRetry={() => void mutate()} />;
  return (
    <Panel bodyClass="!pt-3">
      {!data ? (
        <SkeletonLines count={5} />
      ) : data.length ? (
        <ul className="divide-y divide-line">
          {data.map(({ note: n, document, artifact }) => (
            <NoteItem key={n.id} note={n} source={artifact ?? document ?? undefined} onPage={n.documentId ? (page) => router.push(`/documents/${n.documentId}?page=${page}`) : undefined} onChange={() => void mutate()} />
          ))}
        </ul>
      ) : (
        <Empty icon={NotebookPen} title={tr("Belum ada catatan", "No notes yet")}>
          {tr("Pilih teks di dokumen atau materi, lalu tekan Catat.", "Select text in a document or a material, then press Note.")}
        </Empty>
      )}
    </Panel>
  );
}

function Conversations({ onNew }: { onNew: () => void }) {
  const tr = useT();
  const format = useFormat();
  const { data, error, mutate } = useSWR<Conversation[]>("conversations");
  if (error && !data) return <Problem message={(error as Error).message} onRetry={() => void mutate()} />;
  return (
    <Panel bodyClass="!px-2.5 !py-2.5">
      {!data ? (
        <SkeletonLines count={5} />
      ) : data.length ? (
        <ul>
          {data.map((c) => (
            <Hit key={c.id} href={`/assistant/${c.id}`} icon={<MessagesSquare className="size-5" strokeWidth={1.4} aria-hidden />} title={c.title} detail={format.ago(c.updatedAt)} />
          ))}
        </ul>
      ) : (
        <Empty icon={MessagesSquare} title={tr("Belum ada percakapan", "No conversations yet")} action={<Button onClick={onNew}>{tr("Mulai percakapan", "Start one")}</Button>} />
      )}
    </Panel>
  );
}

interface Found {
  passages: { id: string; documentId: string; title: string; unit: PageUnit; page: number; heading: string | null; content: string }[];
  documents: { id: string; title: string }[];
  artifacts: { id: string; title: string; kind: ArtifactKind; mode: ArtifactMode | null }[];
  sections: { id: string; artifactId: string; title: string; artifact: string; excerpt: string }[];
  notes: Note[];
  conversations: { id: string; title: string }[];
  concepts: { id: string; name: string; definition: string }[];
}

function Hit({ href, icon, title, detail, children }: { href: string; icon: ReactNode; title: ReactNode; detail?: ReactNode; children?: ReactNode }) {
  return (
    <li>
      <Link href={href} className="flex gap-3 rounded-xl px-2.5 py-2.5 transition-colors hover:bg-hover">
        <span className="mt-0.5 shrink-0 text-gold">{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block font-[540]">{title}</span>
          {detail && <span className="block text-[0.875rem] text-soft">{detail}</span>}
          {children}
        </span>
      </Link>
    </li>
  );
}

/** Shows which words of the search stand in a passage. */
function Marked({ text, query }: { text: string; query: string }) {
  const parts = useMemo(() => {
    const words = query.split(/\s+/).filter((w) => w.length > 2).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    return words.length ? text.split(new RegExp(`(${words.join("|")})`, "gi")) : [text];
  }, [text, query]);
  return parts.map((p, i) => (i % 2 ? <mark key={i} className="rounded bg-gold-wash text-ink">{p}</mark> : p));
}

function Results({ query }: { query: string }) {
  const tr = useT();
  const format = useFormat();
  const { data, error, mutate, isLoading } = useSWR<Found>(`search?q=${encodeURIComponent(query)}`, { keepPreviousData: true });
  if (error && !data) return <Problem message={(error as Error).message} onRetry={() => void mutate()} />;
  if (!data)
    return (
      <Panel>
        <SkeletonLines count={6} />
      </Panel>
    );
  const others = data.documents.length + data.artifacts.length + data.sections.length + data.notes.length + data.conversations.length + data.concepts.length;
  if (!data.passages.length && !others)
    return (
      <Panel>
        <Empty icon={Search} title={tr("Tidak ada yang cocok", "Nothing matches")} action={<Button onClick={() => askJarvis(query)}>{tr("Tanyakan ke JARVIS", "Ask JARVIS")}</Button>}>
          {tr(`Tidak ada isi pustaka tentang “${query}”.`, `Nothing in the library is about “${query}”.`)}
        </Empty>
      </Panel>
    );
  const icon = "size-5";
  return (
    <div className={cx("grid grid-cols-[minmax(0,1fr)] items-start gap-5 transition-opacity", others > 0 && "lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]", isLoading && "opacity-60")} aria-busy={isLoading}>
      <Panel title={tr("Di dalam dokumen", "Inside documents")} action={<Button size="sm" variant="gold" onClick={() => askJarvis(query)}>{tr("Tanyakan ke JARVIS", "Ask JARVIS")}</Button>} bodyClass="!px-2.5 !pt-1">
        {data.passages.length ? (
          <ul>
            {data.passages.map((p) => (
              <Hit key={p.id} href={`/documents/${p.documentId}?page=${p.page}`} icon={<span className="num grid min-w-9 place-items-center rounded-lg bg-gold-wash px-1.5 py-0.5 text-[0.8125rem]">{format.page(p.unit, p.page)}</span>} title={p.heading || p.title} detail={p.heading ? p.title : undefined}>
                <span className="mt-1 line-clamp-3 font-serif text-[0.95rem] text-soft">
                  <Marked text={p.content} query={query} />
                </span>
              </Hit>
            ))}
          </ul>
        ) : (
          <p className="px-2.5 pb-3 text-soft">{tr("Tidak ada bagian dokumen yang cocok.", "No passage matches.")}</p>
        )}
      </Panel>
      {others > 0 && (
        <Panel title={tr("Lainnya di pustaka", "Elsewhere in the library")} bodyClass="!px-2.5 !pt-1">
          <ul>
            {data.documents.map((d) => (
              <Hit key={d.id} href={`/documents/${d.id}`} icon={<FileText className={icon} strokeWidth={1.4} aria-hidden />} title={d.title} detail={tr("Dokumen", "Document")} />
            ))}
            {data.artifacts.map((a) => {
              const Icon = materialIcon(a);
              return <Hit key={a.id} href={`/studio/${a.id}`} icon={<Icon className={icon} strokeWidth={1.4} aria-hidden />} title={a.title} detail={tr(...artifactName(a))} />;
            })}
            {data.concepts.map((c) => (
              <Hit key={c.id} href={`/graph?concept=${c.id}`} icon={<span className="grid size-5 place-items-center"><span className="size-2.5 rounded-full bg-gold-fill" /></span>} title={c.name} detail={c.definition} />
            ))}
            {data.sections.map((s) => (
              <Hit key={s.id} href={`/studio/${s.artifactId}#s-${s.id}`} icon={<FileText className={icon} strokeWidth={1.4} aria-hidden />} title={s.title} detail={s.artifact}>
                <span className="line-clamp-2 text-[0.875rem] text-faint">
                  <Marked text={s.excerpt} query={query} />
                </span>
              </Hit>
            ))}
            {data.notes.map((n) => (
              <Hit key={n.id} href={n.artifactId ? `/studio/${n.artifactId}` : n.documentId ? `/documents/${n.documentId}?page=${n.page ?? 1}` : "/library?tab=notes"} icon={<NotebookPen className={icon} strokeWidth={1.4} aria-hidden />} title={n.content || `“${n.quote}”`} detail={tr("Catatan", "Note")} />
            ))}
            {data.conversations.map((c) => (
              <Hit key={c.id} href={`/assistant/${c.id}`} icon={<MessagesSquare className={icon} strokeWidth={1.4} aria-hidden />} title={c.title} detail={tr("Percakapan", "Conversation")} />
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}
