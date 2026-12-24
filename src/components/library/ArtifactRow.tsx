"use client";

import { BookOpenText, FileText, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { createElement } from "react";
import type { ArtifactItem } from "@/client/api";
import { artifactName, useFormat, useT } from "@/client/i18n";
import { MATERIALS } from "@/components/shell/GenerateDialog";
import { cx } from "@/components/ui";

export const materialIcon = (a: Pick<ArtifactItem, "kind" | "mode">) => (a.kind === "module" ? BookOpenText : (MATERIALS.find((m) => m.kind === a.kind && m.mode === (a.mode ?? undefined))?.icon ?? FileText));

/** What a study material holds, in a few words. */
export function useArtifactDetail() {
  const tr = useT();
  return (a: ArtifactItem): string => {
    if (a.status === "generating") return tr("Sedang disusun", "Being written");
    if (a.status === "failed") return a.error ?? tr("Penyusunan terhenti", "Writing stopped");
    if (a.kind === "flashcards") return a.due ? tr(`${a.cards} kartu · ${a.due} jatuh tempo`, `${a.cards} cards · ${a.due} due`) : tr(`${a.cards} kartu`, `${a.cards} cards`);
    if (a.kind === "quiz") return a.lastScore === null ? tr(`${a.questions} soal`, `${a.questions} questions`) : tr(`${a.questions} soal · nilai terakhir ${Math.round(a.lastScore * 100)}`, `${a.questions} questions · last score ${Math.round(a.lastScore * 100)}`);
    if (a.kind === "mindmap") return tr(`${a.nodes} gagasan`, `${a.nodes} ideas`);
    return tr(`${a.sections} bagian`, `${a.sections} sections`);
  };
}

export function ArtifactRow({ artifact: a, hideSource }: { artifact: ArtifactItem; hideSource?: boolean }) {
  const tr = useT();
  const format = useFormat();
  const detail = useArtifactDetail();
  const name = tr(...artifactName(a));
  return (
    <Link href={`/studio/${a.id}`} className="flex min-h-14 items-center gap-3 rounded-xl px-2.5 py-2 transition-colors hover:bg-hover">
      {createElement(a.status === "generating" ? LoaderCircle : materialIcon(a), { className: cx("size-5 shrink-0 text-gold", a.status === "generating" && "animate-spin"), strokeWidth: 1.4, "aria-hidden": true })}
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 font-[540]">{a.title}</span>
        <span className={cx("num line-clamp-2 text-[0.875rem]", a.status === "failed" ? "text-alert" : "text-soft")}>
          {!a.title.toLowerCase().startsWith(name.toLowerCase().split(" ")[0]!) && `${name} · `}
          {detail(a)}
          {!hideSource && a.documentTitle && !a.title.includes(a.documentTitle) && ` · ${a.documentTitle}`}
        </span>
      </span>
      <span className="shrink-0 text-[0.8438rem] text-faint max-sm:hidden">{format.ago(a.updatedAt)}</span>
    </Link>
  );
}
