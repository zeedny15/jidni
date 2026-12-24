"use client";

import { ArrowLeft, Download, FileCode, FileText, History, MessageCircle, PanelRight, Volume2, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import useSWR from "swr";
import { perform, showError } from "@/client/actions";
import type { ArtifactFull } from "@/client/api";
import { useOpenContext } from "@/client/hooks";
import { artifactName, useT } from "@/client/i18n";
import { useJarvis } from "@/client/store";
import { ItemMenu } from "@/components/library/ItemMenu";
import { cx, IconButton, LinkButton, Menu, Problem, Skeleton, SkeletonLines, Spinner, type MenuItem } from "@/components/ui";
import { Cards } from "./Cards";
import { Editor } from "./Editor";
import { exportMaterial, type ExportFormat } from "./export";
import { MindMap } from "./MindMap";
import { Quiz } from "./Quiz";

/** Opens a study material with the tool that fits it. */
export function Studio({ id }: { id: string }) {
  const tr = useT();
  const { data, error, mutate } = useSWR<ArtifactFull>(`artifacts/${id}`, { refreshInterval: (a) => (a?.status === "generating" ? 1300 : 0) });
  if (error && !data)
    return (
      <div className="mx-auto max-w-lg space-y-4 pt-10">
        <Problem message={(error as Error).message} onRetry={() => void mutate()} />
        <LinkButton href="/studio" icon={ArrowLeft}>
          {tr("Kembali ke studio", "Back to the studio")}
        </LinkButton>
      </div>
    );
  if (!data)
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <Skeleton className="h-14" />
        <SkeletonLines count={6} />
      </div>
    );
  const refresh = () => mutate();
  const props = { artifact: data, refresh };
  if (data.kind === "flashcards") return <Cards {...props} key={data.id} />;
  if (data.kind === "quiz") return <Quiz {...props} key={data.id} />;
  if (data.kind === "mindmap") return <MindMap {...props} key={data.id} />;
  return <Editor {...props} key={data.id} />;
}

export interface StudioProps {
  artifact: ArtifactFull;
  refresh: () => Promise<unknown>;
}

const FORMATS: { value: ExportFormat; label: string; icon: LucideIcon }[] = [
  { value: "pdf", label: "PDF", icon: FileText },
  { value: "docx", label: "Word (DOCX)", icon: FileText },
  { value: "html", label: "HTML", icon: FileCode },
  { value: "md", label: "Markdown", icon: FileCode },
];

/** The bar above every material: where it comes from, and what can be done with all of it. */
export function StudioBar({ artifact: a, children, onVersions, onPanel, extra }: { artifact: ArtifactFull; children?: ReactNode; onVersions?: () => void; onPanel?: () => void; extra?: (MenuItem | false | null)[] }) {
  const tr = useT();
  const router = useRouter();
  const chatOpen = useJarvis((s) => s.chatOpen);
  const setChatOpen = useJarvis((s) => s.setChatOpen);
  const toast = useJarvis((s) => s.toast);
  const [exporting, setExporting] = useState(false);
  const written = a.kind === "summary" || a.kind === "module";
  useOpenContext({ artifactId: a.id, artifactTitle: a.title, ...(a.document ? { documentId: a.document.id, documentTitle: a.document.title } : {}) });
  const save = async (format: ExportFormat) => {
    setExporting(true);
    try {
      await exportMaterial(a, format);
      toast({ tone: "success", text: tr("Berkas ekspor sudah diunduh.", "The exported file has been downloaded.") });
    } catch (error) {
      showError(error);
    } finally {
      setExporting(false);
    }
  };
  const ready = a.status === "ready";
  return (
    <header className="glass glass-raised no-print sticky top-[max(0.5rem,env(safe-area-inset-top))] z-20 mb-5 flex items-center gap-1 rounded-[1.25rem] p-1.5 lg:top-4">
      <IconButton icon={ArrowLeft} label={tr("Kembali", "Back")} onClick={() => (history.length > 1 ? router.back() : router.push("/studio"))} />
      <div className="min-w-0 flex-1 px-1">
        <p className="title truncate text-[1rem]">{tr(...artifactName(a))}</p>
        {a.document && <p className="truncate text-[0.8125rem] text-soft">{a.document.title}</p>}
      </div>
      {children}
      {written && <IconButton className="max-sm:hidden" icon={Volume2} label={tr("Bacakan", "Read aloud")} disabled={!ready} onClick={() => void perform({ type: "read_aloud" })} />}
      {exporting ? (
        <span className="grid size-11 place-items-center">
          <Spinner label="" />
        </span>
      ) : (
        <Menu icon={Download} size={44} label={tr("Ekspor", "Export")} items={FORMATS.map((f) => ({ label: f.label, icon: f.icon, disabled: !ready, onSelect: () => void save(f.value) }))} />
      )}
      <IconButton icon={MessageCircle} active={chatOpen} label={tr("Tanya JARVIS tentang materi ini", "Ask JARVIS about this material")} onClick={() => setChatOpen(!chatOpen)} />
      {onPanel && <IconButton icon={PanelRight} label={tr("Daftar bagian dan catatan", "Sections and notes")} onClick={onPanel} className={cx(chatOpen ? "2xl:hidden" : "lg:hidden")} />}
      <ItemMenu
        size={44}
        item={{ type: "artifact", id: a.id, title: a.title, projectId: a.projectId }}
        extra={[
          ...(extra ?? []),
          written && ready ? { label: tr("Bacakan", "Read aloud"), icon: Volume2, onSelect: () => void perform({ type: "read_aloud" }) } : null,
          onVersions ? { label: tr("Riwayat versi", "Version history"), icon: History, onSelect: onVersions } : null,
          a.document ? { label: tr("Buka dokumen sumber", "Open the source document"), icon: FileText, onSelect: () => router.push(`/documents/${a.document!.id}`) } : null,
        ]}
        onDeleted={() => router.replace("/studio")}
      />
    </header>
  );
}

/** What is shown while a material is being written, or when writing stopped. */
export function StudioStatus({ artifact: a }: { artifact: ArtifactFull }) {
  const tr = useT();
  const show = useJarvis((s) => s.show);
  if (a.status === "failed")
    return (
      <div className="mb-5">
        <Problem message={a.error ?? tr("Penyusunan terhenti.", "Writing stopped.")} onRetry={a.document ? () => show({ type: "generate", documentId: a.document!.id, kind: a.kind, mode: a.mode ?? undefined }) : undefined} />
      </div>
    );
  return null;
}
