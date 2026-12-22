"use client";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { Suspense } from "react";
import { BookOpen, FlaskConical } from "lucide-react";
import { LESSONS } from "@/data/lessons";
import { navOf } from "@/data/nav";
import { LungLoader } from "@/components/ui/misc";
import { Segmented } from "@/components/ui/controls";
import { LessonView } from "./lesson";

/** Kerangka halaman laboratorium: area kerja penuh, dengan materi pada tab kedua. */
function Inner({ module, children, tools }: { module: string; children: React.ReactNode; tools?: React.ReactNode }) {
  const sp = useSearchParams(), router = useRouter(), path = usePathname();
  const tab = sp.get("tab") === "materi" ? "materi" : "lab";
  const lessons = LESSONS.filter((l) => l.module === module);
  const cur = lessons.find((l) => l.id === sp.get("m")) ?? lessons[0];
  const go = (t: string, m?: string) => router.replace(t === "lab" ? path : `${path}?tab=materi${m ? `&m=${m}` : ""}`, { scroll: false });
  return (
    <>
      <div className="flex flex-wrap items-center gap-3 px-3 py-2.5 sm:px-5">
        <Segmented label="Tampilan" size="sm" value={tab} onChange={(t) => go(t)} options={[{ value: "lab", label: <><FlaskConical className="size-3.5" />Laboratorium</> }, { value: "materi", label: <><BookOpen className="size-3.5" />Materi</> }]} />
        {tab === "lab" && tools}
      </div>
      {tab === "lab" ? children : (
        <div className="mx-auto max-w-[1180px] px-4 pb-16 pt-6 sm:px-6">
          {lessons.length > 1 && <Segmented wrap label="Pilih materi" className="mb-8" value={cur.id} onChange={(m) => go("materi", m)} options={lessons.map((l) => ({ value: l.id, label: l.title }))} />}
          <LessonView key={cur.id} lesson={cur} href={`${path}?tab=materi&m=${cur.id}`} />
        </div>
      )}
    </>
  );
}
export const LabPage = (p: React.ComponentProps<typeof Inner>) => (
  <><h1 className="sr-only">{navOf(p.module).title}</h1><Suspense fallback={<div className="h-[70dvh]"><LungLoader /></div>}><Inner {...p} /></Suspense></>
);
