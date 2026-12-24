"use client";

import { GraduationCap, Sparkles } from "lucide-react";
import { useState } from "react";
import { useArtifacts } from "@/client/hooks";
import { useT } from "@/client/i18n";
import { useJarvis } from "@/client/store";
import type { ArtifactKind } from "@/lib/types";
import { ArtifactRow } from "@/components/library/ArtifactRow";
import { MATERIALS } from "@/components/shell/GenerateDialog";
import { Button, LinkButton, PageHeader, Panel, Problem, Segmented, SkeletonLines } from "@/components/ui";

type Filter = "all" | ArtifactKind;

export function StudioHome() {
  const tr = useT();
  const { data, error, mutate } = useArtifacts();
  const show = useJarvis((s) => s.show);
  const [filter, setFilter] = useState<Filter>("all");
  const due = data?.reduce((n, a) => n + a.due, 0) ?? 0;
  const shown = data?.filter((a) => filter === "all" || a.kind === filter);
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        name={tr("Studio Belajar", "Learning Studio")}
        description={tr("Tempat dokumen berubah menjadi naskah, modul, kartu, dan soal yang bisa Anda ubah sendiri.", "Where documents become scripts, modules, cards and questions that you can shape yourself.")}
        actions={
          <>
            {due > 0 && (
              <LinkButton variant="gold" icon={GraduationCap} href="/studio/review">
                {tr(`Ulangi ${due} kartu`, `Review ${due} cards`)}
              </LinkButton>
            )}
            <Button variant="strong" icon={Sparkles} onClick={() => show({ type: "generate" })}>
              {tr("Buat materi", "Create material")}
            </Button>
          </>
        }
      />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <Panel bodyClass="!pt-4">
          <Segmented
            className="mb-3"
            label={tr("Jenis materi", "Kind of material")}
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: tr("Semua", "All") },
              { value: "summary", label: tr("Rangkuman", "Summaries") },
              { value: "module", label: tr("Modul", "Modules") },
              { value: "flashcards", label: tr("Kartu", "Cards") },
              { value: "quiz", label: tr("Kuis", "Quizzes") },
              { value: "mindmap", label: tr("Peta pikiran", "Mind maps") },
            ]}
          />
          {error && !data ? (
            <Problem message={(error as Error).message} onRetry={() => void mutate()} />
          ) : !shown ? (
            <SkeletonLines count={6} />
          ) : shown.length ? (
            <ul className="-mx-2.5">
              {shown.map((a) => (
                <li key={a.id}>
                  <ArtifactRow artifact={a} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-8 text-center text-soft">{data?.length ? tr("Belum ada materi jenis ini.", "Nothing of this kind yet.") : tr("Belum ada materi. Pilih jenisnya di samping untuk memulai.", "No materials yet. Choose a kind to begin.")}</p>
          )}
        </Panel>
        <Panel title={tr("Mulai dari", "Start with")} bodyClass="!px-2.5">
          <ul>
            {MATERIALS.map((m) => (
              <li key={m.key}>
                <button type="button" onClick={() => show({ type: "generate", kind: m.kind, mode: m.mode })} className="flex w-full items-start gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors hover:bg-hover">
                  <m.icon className="mt-0.5 size-5 shrink-0 text-gold" strokeWidth={1.4} aria-hidden />
                  <span>
                    <span className="block font-[540]">{tr(...m.name)}</span>
                    <span className="block text-[0.875rem] text-soft">{tr(...m.detail)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
