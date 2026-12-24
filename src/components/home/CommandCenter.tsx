"use client";

import { ArrowRight, AudioLines, FileText, FileUp, FolderKanban, GraduationCap, LibraryBig, ListChecks, MessagesSquare, Network, ScrollText, type LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import useSWR from "swr";
import { openSample, perform } from "@/client/actions";
import type { ArtifactItem, Conversation, DocumentItem, Job, Project } from "@/client/api";
import { useBrowser, useJobs } from "@/client/hooks";
import { useFormat, useT } from "@/client/i18n";
import { go, useJarvis } from "@/client/store";
import { voice } from "@/client/voice";
import type { ClientAction } from "@/lib/types";
import { Composer } from "@/components/chat/Chat";
import { Dial } from "@/components/core/Backdrop";
import { Orb } from "@/components/core/Orb";
import { JobRow } from "@/components/intelligence/JobCard";
import { DocumentStatusText } from "@/components/library/DocumentStatus";
import { cx, LIQUID, Panel, Problem, Progress, SkeletonLines } from "@/components/ui";
import { ActivityChart, type Day } from "./ActivityChart";

interface Dashboard {
  aiReady: boolean;
  counts: Record<"documents" | "pages" | "summaries" | "modules" | "mindmaps" | "flashcards" | "quizzes" | "notes" | "concepts", number>;
  documents: DocumentItem[];
  artifacts: ArtifactItem[];
  projects: Project[];
  conversations: Conversation[];
  jobs: Job[];
  learning: { due: number; cards: number; learned: number; streak: number; recall: number | null; quizScore: number | null; days: Day[] };
  suggestions: { id: string; title: string; detail: string; href?: string; action?: ClientAction }[];
}

interface Quick {
  icon: LucideIcon;
  label: [string, string];
  run: () => void;
}
const show = (overlay: Parameters<ReturnType<typeof useJarvis.getState>["show"]>[0]) => useJarvis.getState().show(overlay);
const QUICK: Quick[] = [
  { icon: FileUp, label: ["Unggah PDF", "Upload PDF"], run: () => show({ type: "upload" }) },
  { icon: FileText, label: ["Buat rangkuman", "Generate summary"], run: () => show({ type: "generate", kind: "summary", mode: "comprehensive" }) },
  { icon: ScrollText, label: ["Buat naskah belajar", "Generate learning script"], run: () => show({ type: "generate", kind: "summary", mode: "narrative" }) },
  { icon: Network, label: ["Buat peta pikiran", "Create mind map"], run: () => show({ type: "generate", kind: "mindmap" }) },
  { icon: GraduationCap, label: ["Buat kartu hafalan", "Generate flashcards"], run: () => show({ type: "generate", kind: "flashcards" }) },
  { icon: ListChecks, label: ["Buat kuis", "Generate quiz"], run: () => show({ type: "generate", kind: "quiz" }) },
  { icon: MessagesSquare, label: ["Tanya JARVIS", "Ask JARVIS"], run: () => go("/assistant") },
  { icon: LibraryBig, label: ["Buka pustaka", "Open knowledge library"], run: () => go("/library") },
  { icon: AudioLines, label: ["Aktifkan mode suara", "Activate voice mode"], run: () => voice.open() },
  { icon: FolderKanban, label: ["Kelola proyek", "Manage projects"], run: () => go("/projects") },
];
/** The two columns follow the curve of the dial around JARVIS. */
const CURVE = ["2.6rem", "0.9rem", "0rem", "0.9rem", "2.6rem"];

function QuickAction({ action, index, side }: { action: Quick; index: number; side?: "left" | "right" }) {
  const tr = useT();
  return (
    <motion.button
      type="button"
      onClick={action.run}
      initial={{ opacity: 0, x: side === "left" ? 24 : side === "right" ? -24 : 0, y: side ? 0 : 10 }}
      animate={{ opacity: 1, x: 0, y: 0 }}
      transition={{ ...LIQUID, delay: 0.05 + (index % 5) * 0.045 }}
      style={side && { [side === "left" ? "marginRight" : "marginLeft"]: CURVE[index % 5] }}
      className={cx("glass glass-clear flex min-h-13 items-center gap-3 rounded-full py-1.5 text-left leading-tight transition-[filter] hover:brightness-[1.04] active:scale-[0.98]", side === "left" ? "flex-row-reverse pr-1.5 pl-5" : "pr-5 pl-1.5", !side && "w-full")}
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-gold-wash text-gold">
        <action.icon className="size-[1.15rem]" strokeWidth={1.6} aria-hidden />
      </span>
      {tr(...action.label)}
    </motion.button>
  );
}

const greeting = (hour: number): [string, string] => (hour < 4 ? ["Selamat malam", "Good evening"] : hour < 11 ? ["Selamat pagi", "Good morning"] : hour < 15 ? ["Selamat siang", "Good afternoon"] : hour < 18 ? ["Selamat sore", "Good afternoon"] : ["Selamat malam", "Good evening"]);

export function CommandCenter({ owner }: { owner: string }) {
  const tr = useT();
  const hour = useBrowser<number | null>(() => new Date().getHours(), null);
  const minute = useBrowser(() => Math.floor(Date.now() / 60_000), 0);
  const { data, error, mutate } = useSWR<Dashboard>(hour === null ? null : `dashboard?tz=${-new Date().getTimezoneOffset()}`, { refreshInterval: 60_000 });
  const { data: jobs } = useJobs();
  const recentJobs = jobs?.filter((j) => j.status !== "cancelled" && (j.status !== "done" || minute * 60_000 - new Date(j.updatedAt).getTime() < 86_400_000)).slice(0, 5);
  return (
    <>
      <h1 className="sr-only">{tr("JARVIS Pusat Kendali", "JARVIS Command Center")}</h1>
      <section className="relative mx-auto grid max-w-[82rem] items-center gap-x-6 pb-8 xl:grid-cols-[1fr_minmax(0,38rem)_1fr] xl:pb-12" aria-label={tr("Asisten", "Assistant")}>
        <div className="hidden flex-col items-end gap-3 xl:flex" role="group" aria-label={tr("Tindakan cepat", "Quick actions")}>
          {QUICK.slice(0, 5).map((a, i) => (
            <QuickAction key={a.label[0]} action={a} index={i} side="left" />
          ))}
        </div>
        <div className="flex flex-col items-center">
          <button type="button" onClick={() => voice.open()} aria-label={tr("Bicara dengan JARVIS", "Talk to JARVIS")} className="relative w-[min(18rem,58vw)] rounded-full transition-transform duration-500 hover:scale-[1.025] active:scale-[0.98] xl:w-[19rem]">
            <Dial className="absolute top-1/2 left-1/2 -z-10" />
            <Orb />
          </button>
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: hour === null ? 0 : 1, y: hour === null ? 12 : 0 }} transition={LIQUID} className="mt-3 text-center">
            <p className="display text-[clamp(1.7rem,1.3rem+1.8vw,2.6rem)] text-balance">{hour !== null && `${tr(...greeting(hour))}, ${owner}.`}</p>
            <p className="mt-2 text-lg text-balance text-soft">{tr("JARVIS siap. Ada yang bisa saya bantu hari ini?", "JARVIS is ready. How can I help today?")}</p>
          </motion.div>
          <div className="mt-6 w-full">
            <Composer large />
          </div>
        </div>
        <div className="hidden flex-col items-start gap-3 xl:flex" role="group" aria-label={tr("Tindakan cepat", "Quick actions")}>
          {QUICK.slice(5).map((a, i) => (
            <QuickAction key={a.label[0]} action={a} index={i} side="right" />
          ))}
        </div>
        <div className="mt-7 grid w-full grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-5 xl:hidden" role="group" aria-label={tr("Tindakan cepat", "Quick actions")}>
          {QUICK.map((a, i) => (
            <QuickAction key={a.label[0]} action={a} index={i} />
          ))}
        </div>
      </section>

      {error && !data ? (
        <Problem message={(error as Error).message} onRetry={() => void mutate()} />
      ) : (
        <div className="mx-auto grid max-w-[82rem] items-start gap-5 lg:grid-cols-[1.25fr_1fr]">
          <div className="grid gap-5">
            <Panel title={tr("Saran untuk Anda", "Suggested for you")} bodyClass="pt-1">
              {!data ? <SkeletonLines /> : data.suggestions.length ? <Suggestions items={data.suggestions} /> : <p className="text-soft">{tr("Semua beres. Tidak ada yang menunggu Anda.", "All clear. Nothing is waiting for you.")}</p>}
            </Panel>
            <Panel title={tr("Aktivitas AI", "AI activity")} action={<More href="/intelligence" />} bodyClass="px-2.5 pt-1 pb-3">
              {!recentJobs ? (
                <SkeletonLines count={2} />
              ) : recentJobs.length ? (
                recentJobs.map((job) => <JobRow key={job.id} job={job} />)
              ) : (
                <p className="px-2.5 pb-2 text-soft">{tr("JARVIS sedang siaga. Proses yang berjalan akan terlihat di sini.", "JARVIS is standing by. Running work will show here.")}</p>
              )}
            </Panel>
            <Panel title={tr("Dokumen terakhir", "Recent documents")} action={<More href="/library" />} bodyClass="px-2.5 pt-1 pb-3">
              {!data ? <SkeletonLines /> : data.documents.length ? data.documents.map((d) => <DocumentRow key={d.id} document={d} />) : <Nothing text={tr("Belum ada dokumen. Unggah milik Anda, atau", "No documents yet. Upload your own, or")} action={tr("coba contoh Sistem Pernapasan", "try the Respiratory System example")} run={() => void openSample()} />}
            </Panel>
          </div>
          <div className="grid gap-5">
            <Panel title={tr("Kemajuan belajar", "Learning progress")} action={data?.learning.due ? <More href="/studio/review" text={tr(`Ulangi ${data.learning.due} kartu`, `Review ${data.learning.due} cards`)} /> : undefined} bodyClass="pt-2">
              {!data ? <SkeletonLines /> : <Learning learning={data.learning} />}
            </Panel>
            <Panel title={tr("Isi pustaka", "Your library")} action={<More href="/library" />} bodyClass="pt-1">
              {!data ? <SkeletonLines /> : <Counts counts={data.counts} />}
            </Panel>
            <Panel title={tr("Percakapan terakhir", "Recent conversations")} action={<More href="/assistant" />} bodyClass="px-2.5 pt-1 pb-3">
              {!data ? (
                <SkeletonLines count={2} />
              ) : data.conversations.length ? (
                data.conversations.slice(0, 4).map((c) => <ConversationRow key={c.id} conversation={c} />)
              ) : (
                <p className="px-2.5 pb-2 text-soft">{tr("Percakapan Anda dengan JARVIS tersimpan di sini.", "Your conversations with JARVIS are kept here.")}</p>
              )}
            </Panel>
            <Panel title={tr("Proyek aktif", "Active projects")} action={<More href="/projects" />} bodyClass="pt-1">
              {!data ? <SkeletonLines count={2} /> : data.projects.length ? data.projects.map((p) => <ProjectRow key={p.id} project={p} />) : <Nothing text={tr("Kelompokkan dokumen per mata kuliah atau topik.", "Group documents by course or topic.")} action={tr("Buat proyek", "Create a project")} run={() => go("/projects")} flush />}
            </Panel>
          </div>
        </div>
      )}
    </>
  );
}

function More({ href, text }: { href: string; text?: string }) {
  const tr = useT();
  return (
    <Link href={href} className="-mr-2 inline-flex min-h-10 items-center gap-1 rounded-xl px-2.5 text-[0.875rem] text-soft transition-colors hover:bg-hover hover:text-ink">
      {text ?? tr("Buka", "Open")}
      <ArrowRight className="size-3.5" aria-hidden />
    </Link>
  );
}

function Nothing({ text, action, run, flush }: { text: string; action: string; run: () => void; flush?: boolean }) {
  return (
    <p className={cx("pb-1 text-soft", !flush && "px-2.5")}>
      {text}{" "}
      <button type="button" onClick={run} className="min-h-9 text-gold underline underline-offset-3">
        {action}
      </button>
    </p>
  );
}

function Suggestions({ items }: { items: Dashboard["suggestions"] }) {
  return (
    <ul className="-mx-2.5">
      {items.map((s) => {
        const body = (
          <>
            <span className="min-w-0 flex-1">
              <span className="block font-[540]">{s.title}</span>
              <span className="block truncate text-[0.875rem] text-soft">{s.detail}</span>
            </span>
            <ArrowRight className="size-4 shrink-0 text-gold transition-transform group-hover:translate-x-0.5" aria-hidden />
          </>
        );
        const look = "group flex min-h-13 w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-hover";
        return (
          <li key={s.id}>
            {s.href ? (
              <Link href={s.href} className={look}>
                {body}
              </Link>
            ) : (
              <button type="button" onClick={() => void perform(s.action!)} className={look}>
                {body}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function DocumentRow({ document: d }: { document: DocumentItem }) {
  const format = useFormat();
  return (
    <Link href={`/documents/${d.id}`} className="flex min-h-13 items-center gap-3 rounded-xl px-2.5 py-2 transition-colors hover:bg-hover">
      <FileText className="size-5 shrink-0 text-gold" strokeWidth={1.4} aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-[540]">{d.title}</span>
        <DocumentStatusText document={d} />
      </span>
      <span className="shrink-0 text-[0.8438rem] text-faint max-sm:hidden">{format.ago(d.lastOpenedAt ?? d.createdAt)}</span>
    </Link>
  );
}

function ConversationRow({ conversation: c }: { conversation: Conversation }) {
  const format = useFormat();
  return (
    <Link href={`/assistant/${c.id}`} className="flex min-h-11 items-center gap-3 rounded-xl px-2.5 transition-colors hover:bg-hover">
      <span className="min-w-0 flex-1 truncate">{c.title}</span>
      <span className="shrink-0 text-[0.8438rem] text-faint">{format.ago(c.updatedAt)}</span>
    </Link>
  );
}

function ProjectRow({ project: p }: { project: Project }) {
  const tr = useT();
  const share = p.pages ? p.pagesRead / p.pages : 0;
  return (
    <Link href={`/projects/${p.id}`} className="-mx-2.5 block rounded-xl px-2.5 py-2.5 transition-colors hover:bg-hover">
      <span className="flex justify-between gap-3">
        <span className="truncate font-[540]">{p.name}</span>
        <span className="num shrink-0 text-[0.875rem] text-soft">{p.pages ? tr(`${Math.round(share * 100)}% dibaca`, `${Math.round(share * 100)}% read`) : tr("Kosong", "Empty")}</span>
      </span>
      {p.pages > 0 && <Progress className="mt-2" value={share} label={p.name} />}
    </Link>
  );
}

function Learning({ learning: l }: { learning: Dashboard["learning"] }) {
  const tr = useT();
  const active = l.days.some((d) => d.reviews || d.questions);
  const facts = [
    { value: String(l.due), label: tr("kartu jatuh tempo", "cards due") },
    { value: l.cards ? `${l.learned}/${l.cards}` : "0", label: tr("kartu dikuasai", "cards learned") },
    ...(l.recall !== null ? [{ value: `${l.recall}%`, label: tr("teringat saat diulang", "recalled in review") }] : []),
    ...(l.quizScore !== null ? [{ value: `${l.quizScore}%`, label: tr("jawaban kuis benar", "quiz answers right") }] : []),
  ];
  return (
    <>
      <dl className="mb-5 grid grid-cols-2 gap-x-4 gap-y-3">
        {facts.map((f) => (
          <div key={f.label} className="flex flex-col-reverse">
            <dt className="text-[0.875rem] text-soft">{f.label}</dt>
            <dd className="num text-2xl font-[560]">{f.value}</dd>
          </div>
        ))}
      </dl>
      {active ? (
        <>
          <ActivityChart days={l.days} />
          {l.streak > 1 && <p className="mt-1 text-soft">{tr(`${l.streak} hari berturut-turut belajar.`, `${l.streak} days of study in a row.`)}</p>}
        </>
      ) : (
        <p className="text-soft">{tr("Grafik kegiatan muncul setelah Anda mengulang kartu atau mengerjakan kuis pertama.", "The activity chart appears after your first card review or quiz.")}</p>
      )}
    </>
  );
}

function Counts({ counts: c }: { counts: Dashboard["counts"] }) {
  const tr = useT();
  const format = useFormat();
  const rows: [string, number, string][] = [
    [tr("Dokumen", "Documents"), c.documents, "/library?tab=documents"],
    [tr("Halaman terbaca", "Pages read in"), c.pages, "/library?tab=documents"],
    [tr("Rangkuman", "Summaries"), c.summaries, "/library?tab=summary"],
    [tr("Modul", "Modules"), c.modules, "/library?tab=module"],
    [tr("Kartu hafalan", "Flashcards"), c.flashcards, "/library?tab=flashcards"],
    [tr("Kuis", "Quizzes"), c.quizzes, "/library?tab=quiz"],
    [tr("Peta pikiran", "Mind maps"), c.mindmaps, "/library?tab=mindmap"],
    [tr("Konsep terhubung", "Connected concepts"), c.concepts, "/graph"],
    [tr("Catatan", "Notes"), c.notes, "/library?tab=notes"],
  ];
  return (
    <ul className="-mx-2.5 grid grid-cols-2 gap-x-3">
      {rows.map(([label, n, href]) => (
        <li key={label}>
          <Link href={href} className="flex min-h-10 items-center justify-between gap-2 rounded-xl px-2.5 transition-colors hover:bg-hover pointer-coarse:min-h-11">
            <span className="text-soft">{label}</span>
            <span className="num font-[560]">{format.number(n)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

