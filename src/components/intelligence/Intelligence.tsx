"use client";

import { ScanText } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import useSWR from "swr";
import type { Job } from "@/client/api";
import { useJobs } from "@/client/hooks";
import { useT } from "@/client/i18n";
import { useJarvis } from "@/client/store";
import type { WorkflowSettings } from "@/lib/types";
import { Uploader } from "@/components/shell/Uploader";
import { Button, Empty, LinkButton, PageHeader, Panel, Problem, SkeletonLines } from "@/components/ui";
import { SampleButton } from "@/components/shell/SampleButton";
import { JobCard } from "./JobCard";

export function Intelligence({ mode }: { mode: WorkflowSettings["mode"] }) {
  const tr = useT();
  const focused = useSearchParams().get("job");
  const show = useJarvis((s) => s.show);
  const { data: jobs, error, mutate } = useJobs();
  const { data: direct } = useSWR<Job>(focused && jobs && !jobs.some((j) => j.id === focused) ? `jobs/${focused}` : null);
  const list = direct ? [direct, ...(jobs ?? [])] : jobs;
  const loaded = Boolean(jobs);
  useEffect(() => {
    if (focused && loaded) document.getElementById(focused)?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [focused, loaded]);
  return (
    <>
      <PageHeader
        name={tr("Kecerdasan PDF", "PDF Intelligence")}
        description={tr("Unggah dokumen, dan JARVIS membaca setiap halaman, gambar, serta tabelnya sebelum menulis satu kalimat pun.", "Upload a document, and JARVIS reads every page, picture and table before writing a single sentence.")}
        actions={
          <>
            <Button onClick={() => show({ type: "generate" })}>{tr("Buat materi", "Create material")}</Button>
            <LinkButton href="/settings#alur">{tr("Atur alur otomatis", "Configure automation")}</LinkButton>
          </>
        }
      />
      <div className="grid items-start gap-5 xl:grid-cols-[26rem_1fr]">
        <Panel title={tr("Unggah", "Upload")} className="xl:sticky xl:top-6">
          <Uploader mode={mode} />
        </Panel>
        <section aria-label={tr("Aktivitas pemrosesan", "Processing activity")} className="space-y-4">
          {error && !jobs ? (
            <Problem message={(error as Error).message} onRetry={() => void mutate()} />
          ) : !list ? (
            <SkeletonLines count={4} />
          ) : list.length ? (
            list.map((job) => <JobCard key={job.id} job={job} focused={job.id === focused} />)
          ) : (
            <div className="glass px-5">
              <Empty icon={ScanText} title={tr("Belum ada yang diproses", "Nothing has been processed yet")} action={<SampleButton />}>
                {tr("Setiap tahap akan terlihat di sini: teks, OCR, struktur, gambar asli, lalu materi belajar.", "Every stage will show here: text, OCR, structure, original pictures, then study materials.")}
              </Empty>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
