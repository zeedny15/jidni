"use client";

import { ArrowLeft, ChevronDown, FileText, ImageOff, MessageCircle, Minus, PanelRight, Plus, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import useSWR from "swr";
import { showError } from "@/client/actions";
import { api, fileUrl, type DocumentFull, type Figure } from "@/client/api";
import { askJarvis } from "@/client/chat";
import { isActive, useBrowser, useJobs, useOpenContext } from "@/client/hooks";
import { useFormat, useT } from "@/client/i18n";
import { useJarvis } from "@/client/store";
import { ArtifactRow } from "@/components/library/ArtifactRow";
import { ItemMenu } from "@/components/library/ItemMenu";
import { NoteForm, NoteItem } from "@/components/library/Notes";
import { jobProgress, useJobText } from "@/components/intelligence/JobCard";
import { Button, cx, Dialog, Empty, IconButton, LinkButton, Problem, Progress, Segmented, Skeleton } from "@/components/ui";
import { PdfPages } from "./PdfPages";
import { SelectionBar } from "./SelectionBar";
import { DataTable, TextPages } from "./TextPages";

type View = "original" | "text";
type Tab = "contents" | "visuals" | "notes" | "materials";
const useBefore = typeof window === "undefined" ? useEffect : useLayoutEffect;

export function Reader({ id, startPage }: { id: string; startPage: number | null }) {
  const tr = useT();
  const { data: doc, error, mutate } = useSWR<DocumentFull>(`documents/${id}`);
  if (error)
    return (
      <div className="mx-auto max-w-lg space-y-4 pt-10">
        <Problem message={(error as Error).message} onRetry={() => void mutate()} />
        <LinkButton href="/library" icon={ArrowLeft}>
          {tr("Kembali ke pustaka", "Back to the library")}
        </LinkButton>
      </div>
    );
  if (!doc)
    return (
      <div className="mx-auto max-w-3xl space-y-4" role="status" aria-label={tr("Membuka dokumen", "Opening the document")}>
        <Skeleton className="h-14" />
        <Skeleton className="h-[70dvh]" />
      </div>
    );
  return <Open key={doc.id} doc={doc} startPage={startPage} refresh={() => void mutate()} />;
}

function Open({ doc, startPage, refresh }: { doc: DocumentFull; startPage: number | null; refresh: () => void }) {
  const tr = useT();
  const format = useFormat();
  const router = useRouter();
  const canShow = doc.format === "pdf" || doc.format === "image";
  const kept = useBrowser(() => localStorage.getItem("jarvis.reader"), null);
  const [picked, setPicked] = useState<View | null>(null);
  const view: View = canShow ? (picked ?? (kept === "text" ? "text" : "original")) : "text";
  const [zoom, setZoom] = useState(1);
  const [page, setPage] = useState(startPage ?? doc.lastPage ?? 1);
  const [tab, setTab] = useState<Tab>("contents");
  const [quote, setQuote] = useState("");
  const [sheet, setSheet] = useState(false);
  const [column, setColumn] = useState(0);
  const area = useRef<HTMLDivElement>(null);
  const chatOpen = useJarvis((s) => s.chatOpen);
  const setChatOpen = useJarvis((s) => s.setChatOpen);
  const show = useJarvis((s) => s.show);
  const request = useJarvis((s) => s.pageRequest);
  const { data: jobs } = useJobs();
  const job = jobs?.find((j) => j.documentId === doc.id && j.kind === "pipeline" && (isActive(j) || j.status === "awaiting"));
  useOpenContext({ documentId: doc.id, documentTitle: doc.title });

  useEffect(() => {
    void api(`documents/${doc.id}`, { method: "PATCH", json: { opened: true } }).catch(() => {});
  }, [doc.id]);
  const setView = (v: View) => {
    localStorage.setItem("jarvis.reader", v);
    setPicked(v);
    goTo(page, "auto");
  };

  useBefore(() => {
    const el = area.current!;
    const measure = () => setColumn(el.clientWidth);
    measure();
    const sizes = new ResizeObserver(measure);
    sizes.observe(el);
    return () => sizes.disconnect();
  }, []);

  /** Pages may still be loading in the text view, so the place is looked for until it exists. */
  const goTo = useCallback((target: number, behavior: ScrollBehavior = "smooth") => {
    let tries = 0;
    const find = () => {
      const el = area.current?.querySelector(`[data-page="${target}"]`);
      if (el) el.scrollIntoView({ block: "start", behavior });
      else if (tries++ < 40) setTimeout(find, 100);
    };
    requestAnimationFrame(find);
  }, []);
  const start = useRef(startPage ?? (doc.lastPage > 1 ? doc.lastPage : null));
  useEffect(() => {
    if (!column || !start.current) return;
    goTo(start.current, "auto");
    start.current = null;
  }, [column, goTo]);
  const seen = useRef(request?.nonce);
  useEffect(() => {
    if (!request || request.nonce === seen.current) return;
    seen.current = request.nonce;
    setSheet(false);
    goTo(Math.min(doc.pageCount, Math.max(1, request.page)));
  }, [request, goTo, doc.pageCount]);

  // The page in the middle of the screen is the one being read.
  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      const line = innerHeight * 0.42;
      for (const el of area.current?.querySelectorAll<HTMLElement>("[data-page]") ?? []) {
        if (el.getBoundingClientRect().bottom > line) return setPage(Number(el.dataset.page));
      }
    };
    const on = () => (frame ||= requestAnimationFrame(read));
    addEventListener("scroll", on, { passive: true });
    return () => {
      removeEventListener("scroll", on);
      cancelAnimationFrame(frame);
    };
  }, []);
  const saved = useRef(doc.lastPage);
  useEffect(() => {
    useJarvis.getState().setContext({ page });
    const timer = setTimeout(() => {
      if (saved.current === page) return;
      saved.current = page;
      void api(`documents/${doc.id}`, { method: "PATCH", json: { lastPage: page } }).catch(() => {});
    }, 1200);
    return () => clearTimeout(timer);
  }, [page, doc.id]);

  const note = (text: string) => {
    setQuote(text);
    setTab("notes");
    if (innerWidth < 1024) setSheet(true);
    else setChatOpen(false);
  };
  const side = <Side doc={doc} tab={tab} setTab={setTab} page={page} quote={quote} clearQuote={() => setQuote("")} onPage={(p) => (setSheet(false), goTo(p))} onAsk={(q) => (setSheet(false), askJarvis(q))} refresh={refresh} />;
  const width = Math.round(Math.min(column, 940) * zoom);

  return (
    <div className="mx-auto max-w-[96rem]">
      <header className="glass glass-raised no-print sticky top-[max(0.5rem,env(safe-area-inset-top))] z-20 mb-4 flex items-center gap-1 rounded-[1.25rem] p-1.5 lg:top-4">
        <IconButton icon={ArrowLeft} label={tr("Kembali", "Back")} onClick={() => (history.length > 1 ? router.back() : router.push("/library"))} />
        <h1 className="title min-w-0 flex-1 truncate px-1 text-[1rem] max-sm:sr-only" title={doc.title}>
          {doc.title}
        </h1>
        <span className="flex-1 sm:hidden" />
        <PageBox page={page} count={doc.pageCount} onGo={goTo} label={format.page(doc.pageUnit, page)} />
        {canShow && (
          <>
            <Segmented className="max-md:hidden" label={tr("Tampilan", "View")} value={view} onChange={setView} options={[{ value: "original", label: tr("Asli", "Original") }, { value: "text", label: tr("Teks", "Text") }]} />
            <IconButton icon={FileText} active={view === "text"} label={view === "text" ? tr("Lihat halaman asli", "View the original pages") : tr("Baca sebagai teks", "Read as text")} onClick={() => setView(view === "text" ? "original" : "text")} className="md:hidden" />
          </>
        )}
        {view === "original" && canShow && (
          <span className="flex max-xl:hidden">
            <IconButton icon={Minus} label={tr("Perkecil", "Zoom out")} disabled={zoom <= 0.5} onClick={() => setZoom((z) => Math.max(0.5, z - 0.15))} />
            <IconButton icon={Plus} label={tr("Perbesar", "Zoom in")} disabled={zoom >= 2.5} onClick={() => setZoom((z) => Math.min(2.5, z + 0.15))} />
          </span>
        )}
        <Button className="max-lg:hidden" icon={Sparkles} disabled={doc.status !== "ready"} onClick={() => show({ type: "generate", documentId: doc.id })}>
          {tr("Buat materi", "Create material")}
        </Button>
        <IconButton icon={MessageCircle} active={chatOpen} label={tr("Tanya JARVIS tentang dokumen ini", "Ask JARVIS about this document")} onClick={() => setChatOpen(!chatOpen)} />
        <IconButton icon={PanelRight} label={tr("Isi, gambar, dan catatan", "Contents, pictures and notes")} onClick={() => setSheet(true)} className={cx(chatOpen ? "2xl:hidden" : "lg:hidden")} />
        <ItemMenu
          size={44}
          item={{ type: "document", id: doc.id, title: doc.title, projectId: doc.projectId, file: { key: doc.storageKey, name: doc.fileName } }}
          extra={[{ label: tr("Buat materi belajar", "Create study material"), icon: Sparkles, disabled: doc.status !== "ready", onSelect: () => show({ type: "generate", documentId: doc.id }) }]}
          onDeleted={() => router.replace("/library")}
        />
      </header>

      {job && <JobLine doc={doc} job={job} />}
      {doc.status === "failed" && (
        <div className="mb-4">
          <Problem message={doc.error ?? tr("Dokumen ini tidak dapat dibaca.", "This document could not be read.")} onRetry={() => void api(`documents/${doc.id}/process`, { json: {} }).then(refresh).catch(showError)} />
        </div>
      )}

      <div className="flex items-start gap-5">
        <div ref={area} className="min-w-0 flex-1">
          {view === "original" && doc.format === "pdf" ? (
            <div className={cx(zoom > 1 && "overflow-x-auto")}>{column > 0 && doc.pages.length > 0 && <PdfPages document={doc} width={width} />}</div>
          ) : view === "original" && doc.format === "image" ? (
            <div data-page={1} className={cx("scroll-mt-20", zoom > 1 && "overflow-x-auto")}>
              {/* eslint-disable-next-line @next/next/no-img-element -- a private file served by the API */}
              <img src={fileUrl(`documents/${doc.id}/page-1.png`)} alt={doc.title} style={{ width, maxWidth: "none" }} className="mx-auto rounded-md bg-white shadow-[0_16px_34px_-20px_var(--shade)]" />
            </div>
          ) : (
            <TextPages document={doc} />
          )}
          {!doc.pages.length && doc.status === "processing" && <Skeleton className="h-[60dvh]" />}
        </div>
        <aside aria-label={tr("Tentang dokumen", "About the document")} className={cx("glass sticky top-24 flex max-h-[calc(100dvh-8rem)] w-88 shrink-0 flex-col max-lg:hidden", chatOpen && "max-2xl:hidden")}>
          {side}
        </aside>
      </div>
      <Dialog open={sheet} onClose={() => setSheet(false)} title={doc.title}>
        <div className="-mx-5 flex min-h-[60dvh] flex-col">{side}</div>
      </Dialog>
      <SelectionBar area={area} onNote={note} />
    </div>
  );
}

function PageBox({ page, count, onGo, label }: { page: number; count: number; onGo: (page: number) => void; label: string }) {
  const tr = useT();
  const [typing, setTyping] = useState<string | null>(null);
  if (count < 2) return null;
  const go = () => {
    const n = Math.min(count, Math.max(1, Number(typing)));
    if (typing && Number.isFinite(n)) onGo(n);
    setTyping(null);
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        go();
      }}
      className="num flex shrink-0 items-center gap-1 text-[0.875rem] text-soft"
    >
      <input
        inputMode="numeric"
        aria-label={tr(`Halaman, sekarang ${label}`, `Page, now ${label}`)}
        value={typing ?? String(page)}
        onFocus={(e) => (setTyping(String(page)), e.target.select())}
        onChange={(e) => setTyping(e.target.value.replace(/\D/g, ""))}
        onBlur={go}
        className="h-9 w-11 rounded-lg bg-field text-center text-base text-ink shadow-[inset_0_0_0_1px_var(--line-strong)] lg:text-[0.875rem]"
      />
      <span className="pr-1">/ {count}</span>
    </form>
  );
}

function JobLine({ doc, job }: { doc: DocumentFull; job: NonNullable<ReturnType<typeof useJobs>["data"]>[number] }) {
  const tr = useT();
  const text = useJobText();
  return (
    <Link href={`/intelligence?job=${job.id}`} className="glass mb-4 block rounded-2xl px-4 py-3">
      <span className="flex justify-between gap-3 text-[0.9rem]">
        <span className={cx(job.status === "awaiting" && "text-gold")}>{text(job)}</span>
        <span className="text-soft">{tr("Lihat proses", "View progress")}</span>
      </span>
      {job.status !== "awaiting" && <Progress className="mt-2" value={jobProgress(job)} label={doc.title} />}
    </Link>
  );
}

function Side({ doc, tab, setTab, page, quote, clearQuote, onPage, onAsk, refresh }: { doc: DocumentFull; tab: Tab; setTab: (t: Tab) => void; page: number; quote: string; clearQuote: () => void; onPage: (page: number) => void; onAsk: (question: string) => void; refresh: () => void }) {
  const tr = useT();
  const format = useFormat();
  const show = useJarvis((s) => s.show);
  return (
    <>
      <div className="px-3 pt-3">
        <Segmented
          label={tr("Bagian", "Part")}
          value={tab}
          onChange={setTab}
          options={[
            { value: "contents", label: tr("Isi", "Contents") },
            { value: "visuals", label: tr("Visual", "Visuals") },
            { value: "notes", label: tr("Catatan", "Notes") },
            { value: "materials", label: tr("Materi", "Materials") },
          ]}
        />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">
        {tab === "contents" && <Contents doc={doc} page={page} onPage={onPage} onAsk={onAsk} />}
        {tab === "visuals" && <Visuals doc={doc} onPage={onPage} refresh={refresh} />}
        {tab === "notes" && (
          <>
            <NoteForm key={quote} autoFocus={Boolean(quote)} target={{ documentId: doc.id, page, quote }} onDone={() => (clearQuote(), refresh())} onCancel={quote ? clearQuote : undefined} />
            {!quote && <p className="mt-1 text-[0.8438rem] text-faint">{tr(`Tersimpan di ${format.page(doc.pageUnit, page)}. Pilih teks lalu “Catat” untuk mengutipnya.`, `Saved at ${format.page(doc.pageUnit, page)}. Select text and “Note” to quote it.`)}</p>}
            <ul className="mt-3 divide-y divide-line">
              {doc.notes.map((n) => (
                <NoteItem key={n.id} note={n} unit={doc.pageUnit} onPage={onPage} onChange={refresh} />
              ))}
            </ul>
          </>
        )}
        {tab === "materials" && (
          <>
            <ul className="-mx-2.5">
              {doc.artifacts.map((a) => (
                <li key={a.id}>
                  <ArtifactRow hideSource artifact={a} />
                </li>
              ))}
            </ul>
            {!doc.artifacts.length && <p className="mb-3 text-soft">{tr("Belum ada materi dari dokumen ini.", "Nothing has been made from this document yet.")}</p>}
            <Button className="mt-2 w-full" variant="gold" icon={Sparkles} disabled={doc.status !== "ready"} onClick={() => show({ type: "generate", documentId: doc.id })}>
              {tr("Buat materi", "Create material")}
            </Button>
          </>
        )}
      </div>
    </>
  );
}

function Contents({ doc, page, onPage, onAsk }: { doc: DocumentFull; page: number; onPage: (page: number) => void; onAsk: (question: string) => void }) {
  const tr = useT();
  const format = useFormat();
  const u = doc.understanding;
  const current = (doc.sections.find((s) => s.pageStart === page) ?? [...doc.sections].reverse().find((s) => s.pageStart <= page && s.pageEnd >= page))?.id;
  const meta = [doc.meta.Author, doc.meta.Subject].filter(Boolean).join(" · ");
  return (
    <div className="space-y-6">
      {u && (
        <section>
          <h2 className="title">{u.subject}</h2>
          <p className="mt-1.5 font-serif leading-relaxed text-soft">{u.synopsis}</p>
        </section>
      )}
      {doc.sections.length > 0 && (
        <nav aria-label={tr("Daftar isi", "Table of contents")}>
          <ul className="-mx-2">
            {doc.sections.map((s) => (
              <li key={s.id}>
                <button type="button" aria-current={s.id === current || undefined} onClick={() => onPage(s.pageStart)} style={{ paddingLeft: `${0.5 + (s.level - 1) * 0.85}rem` }} className={cx("flex min-h-9 w-full items-baseline gap-3 rounded-lg py-1.5 pr-2 text-left transition-colors hover:bg-hover pointer-coarse:min-h-11", s.level === 1 ? "font-[560]" : "text-soft", s.id === current && "bg-gold-wash text-gold")}>
                  <span className="min-w-0 flex-1">{s.title}</span>
                  <span className="num shrink-0 text-[0.8438rem] text-faint">{s.pageStart}</span>
                </button>
              </li>
            ))}
          </ul>
        </nav>
      )}
      {u && u.keyConcepts.length > 0 && (
        <section>
          <h2 className="title mb-2">{tr("Konsep kunci", "Key concepts")}</h2>
          <dl className="space-y-3">
            {u.keyConcepts.map((c) => (
              <div key={c.name}>
                <dt>
                  <button type="button" onClick={() => onPage(c.page)} className="text-left font-[540] hover:text-gold hover:underline">
                    {c.name} <span className="num text-[0.8438rem] font-normal text-faint">{format.page(doc.pageUnit, c.page)}</span>
                  </button>
                </dt>
                <dd className="text-soft">{c.gist}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      {u && u.questions.length > 0 && (
        <section>
          <h2 className="title mb-1">{tr("Tanyakan kepada JARVIS", "Ask JARVIS")}</h2>
          <ul className="-mx-2">
            {u.questions.map((q) => (
              <li key={q}>
                <button type="button" onClick={() => onAsk(q)} className="min-h-10 w-full rounded-lg px-2 py-2 text-left text-soft transition-colors hover:bg-gold-wash hover:text-ink">
                  {q}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="text-[0.8438rem] text-faint">
        {[format.pages(doc.pageUnit, doc.pageCount), format.size(doc.size), meta].filter(Boolean).join(" · ")}
        {doc.pages.some((p) => p.ocr) && ` · ${tr("sebagian dibaca dengan OCR", "partly read with OCR")}`}
      </p>
      {!u && !doc.sections.length && doc.status === "ready" && <p className="text-soft">{tr("Dokumen ini tidak memiliki judul bagian.", "This document has no headings.")}</p>}
    </div>
  );
}

const FIGURE_NAMES: Record<string, [string, string]> = {
  anatomy: ["Anatomi", "Anatomy"],
  histology: ["Histologi", "Histology"],
  pathology: ["Patologi", "Pathology"],
  radiology: ["Radiologi", "Radiology"],
  diagram: ["Diagram", "Diagram"],
  chart: ["Grafik", "Chart"],
  table: ["Tabel", "Table"],
  illustration: ["Ilustrasi", "Illustration"],
  photo: ["Foto", "Photo"],
};

function Visuals({ doc, onPage, refresh }: { doc: DocumentFull; onPage: (page: number) => void; refresh: () => void }) {
  const tr = useT();
  const format = useFormat();
  const [large, setLarge] = useState<Figure | null>(null);
  const shown = doc.figures.filter((f) => !f.hidden);
  const hidden = doc.figures.filter((f) => f.hidden && f.kind !== "decorative");
  const hide = (f: Figure, value: boolean) => void api(`figures/${f.id}`, { method: "PATCH", json: { hidden: value } }).then(refresh).catch(showError);
  if (!shown.length && !doc.tables.length && !hidden.length) return <Empty icon={ImageOff} title={tr("Tidak ada gambar atau tabel", "No pictures or tables")} />;
  return (
    <div className="space-y-6">
      {shown.length > 0 && (
        <section>
          <h2 className="title mb-3">{tr(`${shown.length} gambar asli`, `${shown.length} original pictures`)}</h2>
          <ul className="space-y-5">
            {shown.map((f) => (
              <li key={f.id}>
                <button type="button" onClick={() => setLarge(f)} aria-label={tr("Perbesar gambar", "Enlarge picture")} className="block w-full overflow-hidden rounded-xl bg-white p-2 shadow-[inset_0_0_0_1px_var(--line)]">
                  {/* eslint-disable-next-line @next/next/no-img-element -- a private file served by the API */}
                  <img src={fileUrl(f.storageKey)} alt={f.caption || f.description || ""} width={f.width} height={f.height} loading="lazy" className="mx-auto h-auto max-h-56 w-auto object-contain" />
                </button>
                <p className="mt-2 line-clamp-3">{f.caption || f.description}</p>
                <div className="flex items-center text-[0.8438rem] text-soft">
                  <button type="button" onClick={() => onPage(f.page)} className="min-h-9 flex-1 text-left text-gold hover:underline">
                    {f.kind && FIGURE_NAMES[f.kind] && `${tr(...FIGURE_NAMES[f.kind]!)} · `}
                    {format.page(doc.pageUnit, f.page)}
                  </button>
                  <button type="button" onClick={() => hide(f, true)} className="min-h-9 rounded-lg px-2 hover:bg-hover">
                    {tr("Sembunyikan", "Hide")}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {doc.tables.length > 0 && (
        <section>
          <h2 className="title mb-1">{tr(`${doc.tables.length} tabel`, `${doc.tables.length} tables`)}</h2>
          {doc.tables.map((t) => (
            <details key={t.id} className="group border-b border-line">
              <summary className="flex min-h-12 items-center gap-2 py-2">
                <span className="min-w-0 flex-1">
                  {t.caption || t.rows[0]?.join(", ").slice(0, 80)} <span className="num text-[0.8438rem] text-faint">{format.page(doc.pageUnit, t.page)}</span>
                </span>
                <ChevronDown className="size-4 shrink-0 text-faint transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <div className="pb-4 text-[0.875rem]">
                <DataTable table={t} />
              </div>
            </details>
          ))}
        </section>
      )}
      {hidden.length > 0 && (
        <details>
          <summary className="flex min-h-11 items-center text-soft">{tr(`${hidden.length} gambar disembunyikan`, `${hidden.length} hidden pictures`)}</summary>
          <ul className="space-y-2">
            {hidden.map((f) => (
              <li key={f.id} className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element -- a private file served by the API */}
                <img src={fileUrl(f.storageKey)} alt="" className="size-12 rounded-lg bg-white object-contain" />
                <span className="line-clamp-2 min-w-0 flex-1 text-soft">{f.caption || format.page(doc.pageUnit, f.page)}</span>
                <Button size="sm" variant="quiet" onClick={() => hide(f, false)}>
                  {tr("Tampilkan", "Show")}
                </Button>
              </li>
            ))}
          </ul>
        </details>
      )}
      <Dialog wide open={Boolean(large)} onClose={() => setLarge(null)} title={large ? `${tr("Gambar asli", "Original figure")} · ${format.page(doc.pageUnit, large.page)}` : ""}>
        {large && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- a private file served by the API */}
            <img src={fileUrl(large.storageKey)} alt={large.caption} className="mx-auto max-h-[66dvh] w-auto max-w-full rounded-xl bg-white" />
            <p className="mt-3">{large.caption}</p>
            {large.description && large.description !== large.caption && <p className="mt-1 text-soft">{large.description}</p>}
          </>
        )}
      </Dialog>
    </div>
  );
}
