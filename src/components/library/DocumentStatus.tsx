"use client";

import type { DocumentItem } from "@/client/api";
import { useJobs } from "@/client/hooks";
import { useFormat, useT } from "@/client/i18n";
import { useJobText } from "@/components/intelligence/JobCard";

export function DocumentStatusText({ document: d }: { document: Pick<DocumentItem, "id" | "status" | "error" | "pageCount" | "pageUnit" | "lastPage" | "size"> }) {
  const tr = useT();
  const format = useFormat();
  const text = useJobText();
  const { data: jobs } = useJobs();
  const job = jobs?.find((j) => j.documentId === d.id && ["queued", "running", "awaiting"].includes(j.status));
  if (d.status === "failed") return <span className="block truncate text-[0.875rem] text-alert">{d.error ?? tr("Gagal dibaca", "Could not be read")}</span>;
  if (job) return <span className="block truncate text-[0.875rem] text-gold">{text(job)}</span>;
  if (d.status === "processing") return <span className="block text-[0.875rem] text-gold">{tr("Sedang dibaca", "Being read")}</span>;
  return (
    <span className="num block truncate text-[0.875rem] text-soft">
      {format.pages(d.pageUnit, d.pageCount)}
      {d.lastPage > 1 && ` · ${tr("terakhir di", "last at")} ${format.page(d.pageUnit, d.lastPage)}`}
    </span>
  );
}
