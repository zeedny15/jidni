"use client";

import { BookOpenText, BrainCircuit, FileText, GraduationCap, ListChecks, Network, ScrollText, Target, Timer, type LucideIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import useSWR from "swr";
import { generate, showError } from "@/client/actions";
import type { DocumentFull } from "@/client/api";
import { useDocuments } from "@/client/hooks";
import { useT } from "@/client/i18n";
import { go, useJarvis } from "@/client/store";
import type { ArtifactKind, ArtifactMode, OutputLanguage } from "@/lib/types";
import { SampleButton } from "./SampleButton";
import { Button, cx, Dialog, Empty, Field, LinkButton, Select, SkeletonLines } from "@/components/ui";

export interface Material {
  key: string;
  kind: ArtifactKind;
  mode?: ArtifactMode;
  icon: LucideIcon;
  name: [string, string];
  detail: [string, string];
}
export const MATERIALS: Material[] = [
  { key: "narrative", kind: "summary", mode: "narrative", icon: ScrollText, name: ["Naskah belajar", "Learning script"], detail: ["Penjelasan mengalir seperti dosen bercerita, dari konsep sampai penerapan", "A flowing lecture, from concept to application"] },
  { key: "comprehensive", kind: "summary", mode: "comprehensive", icon: FileText, name: ["Rangkuman komprehensif", "Comprehensive summary"], detail: ["Lengkap dan runtut, tanpa memangkas inti", "Complete and coherent, nothing essential cut"] },
  { key: "deep", kind: "summary", mode: "deep", icon: BrainCircuit, name: ["Pemahaman mendalam", "Deep understanding"], detail: ["Apa, mengapa, bagaimana, dan akibatnya, dengan analogi", "What, why, how and so what, with analogies"] },
  { key: "exam", kind: "summary", mode: "exam", icon: Target, name: ["Rangkuman ujian", "Exam summary"], detail: ["Poin penting, jembatan keledai, tabel banding, dan jebakan soal", "High-yield points, mnemonics, comparisons and traps"] },
  { key: "condensed", kind: "summary", mode: "condensed", icon: Timer, name: ["Revisi kilat", "Rapid revision"], detail: ["Satu halaman berisi rumus, tabel, dan diagram inti", "One page of formulas, tables and key diagrams"] },
  { key: "module", kind: "module", icon: BookOpenText, name: ["Modul belajar lengkap", "Full learning module"], detail: ["Tiga belas bagian, dari pendahuluan sampai latihan", "Thirteen parts, from introduction to exercises"] },
  { key: "flashcards", kind: "flashcards", icon: GraduationCap, name: ["Kartu hafalan", "Flashcards"], detail: ["Diulang pada waktu yang tepat agar tidak lupa", "Reviewed at the right time so you remember"] },
  { key: "quiz", kind: "quiz", icon: ListChecks, name: ["Kuis", "Quiz"], detail: ["Soal kasus dan konsep dengan pembahasan", "Case and concept questions with explanations"] },
  { key: "mindmap", kind: "mindmap", icon: Network, name: ["Peta pikiran", "Mind map"], detail: ["Seluruh dokumen dalam satu pohon gagasan", "The whole document as one tree of ideas"] },
];

/** The top level of the outline that has something to choose from: chapters, or else the sections of a single chapter. */
function chaptersOf(document: DocumentFull) {
  const levels = [...new Set(document.sections.map((s) => s.level))].sort();
  const level = levels.find((l) => document.sections.filter((s) => s.level === l).length > 1);
  return document.sections.filter((s) => s.level === level).slice(0, 24);
}

/** Names the chosen chapters with their pages, so the request is exact. */
const focusText = (chapters: DocumentFull["sections"], wish: string) =>
  [chapters.length ? `Hanya bagian berikut: ${chapters.map((c) => `“${c.title}” (${c.pageStart}–${c.pageEnd})`).join("; ")}.` : "", wish.trim()].filter(Boolean).join(" ").slice(0, 1000);

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick} className={cx("min-h-10 rounded-full px-3.5 text-left text-[0.9rem] transition-[background-color,box-shadow] pointer-coarse:min-h-11", active ? "bg-gold-wash text-gold shadow-[inset_0_0_0_1.5px_var(--gold-fill)]" : "shadow-[inset_0_0_0_1px_var(--line-strong)] hover:bg-hover")}>
      {children}
    </button>
  );
}

export function GenerateDialog() {
  const tr = useT();
  const overlay = useJarvis((s) => s.overlay);
  const show = useJarvis((s) => s.show);
  const aiReady = useJarvis((s) => s.aiReady);
  const current = useJarvis((s) => s.context.documentId);
  const open = overlay?.type === "generate" ? overlay : null;
  const { data: documents } = useDocuments();
  const ready = documents?.filter((d) => d.status === "ready");
  const [documentId, setDocumentId] = useState("");
  const [material, setMaterial] = useState("narrative");
  const [count, setCount] = useState(20);
  const [focus, setFocus] = useState("");
  const [parts, setParts] = useState<string[]>([]);
  const [language, setLanguage] = useState<OutputLanguage>("id");
  const [busy, setBusy] = useState(false);

  // Each opening starts from what was asked for.
  const [shown, setShown] = useState<typeof open>(null);
  if (open !== shown) {
    setShown(open);
    if (open) {
      setMaterial(open.mode ?? (open.kind && open.kind !== "summary" ? open.kind : "narrative"));
      setDocumentId(open.documentId ?? current ?? "");
      setFocus("");
      setParts([]);
    }
  }

  const chosen = MATERIALS.find((m) => m.key === material)!;
  const target = ready?.some((d) => d.id === documentId) ? documentId : ready?.[0]?.id;
  const { data: detail } = useSWR<DocumentFull>(open && target ? `documents/${target}` : null);
  const chapters = detail && detail.id === target ? chaptersOf(detail) : [];
  const counted = chosen.kind === "quiz" || chosen.kind === "flashcards";
  const start = async () => {
    if (!target) return;
    setBusy(true);
    try {
      const id = await generate({ documentId: target, kind: chosen.kind, mode: chosen.mode, count: counted ? count : undefined, focus: focusText(chapters.filter((c) => parts.includes(c.id)), focus) || undefined, language });
      show(null);
      go(`/studio/${id}`);
    } catch (error) {
      showError(error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      wide
      open={Boolean(open)}
      onClose={() => show(null)}
      title={tr("Buat materi belajar", "Create study material")}
      footer={
        target && (
          <>
            {!aiReady && (
              <LinkButton href="/settings#ai" variant="gold" onClick={() => show(null)}>
                {tr("Hubungkan Claude dulu", "Connect Claude first")}
              </LinkButton>
            )}
            <Button variant="strong" busy={busy} disabled={!aiReady} onClick={start}>
              {tr(`Buat ${chosen.name[0].toLowerCase()}`, `Create ${chosen.name[1].toLowerCase()}`)}
            </Button>
          </>
        )
      }
    >
      {!ready ? (
        <SkeletonLines />
      ) : !ready.length ? (
        <Empty icon={FileText} title={tr("Belum ada dokumen yang siap", "No document is ready yet")} action={<><Button variant="strong" onClick={() => show({ type: "upload" })}>{tr("Unggah dokumen", "Upload a document")}</Button><SampleButton /></>}>
          {tr("Materi belajar dibuat dari dokumen Anda sendiri.", "Study materials are made from your own documents.")}
        </Empty>
      ) : (
        <div className="space-y-5">
          <Field label={tr("Dari dokumen", "From document")}>
            {(props) => (
              <Select {...props} value={target} onChange={(e) => (setDocumentId(e.target.value), setParts([]))}>
                {ready.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <div role="radiogroup" aria-label={tr("Jenis materi", "Kind of material")} className="grid gap-1.5 sm:grid-cols-2">
            {MATERIALS.map((m) => {
              const active = m.key === material;
              return (
                <button key={m.key} type="button" role="radio" aria-checked={active} onClick={() => setMaterial(m.key)} className={cx("flex gap-3 rounded-2xl px-3.5 py-3 text-left transition-[background-color,box-shadow]", active ? "bg-gold-wash shadow-[inset_0_0_0_1.5px_var(--gold-fill)]" : "hover:bg-hover")}>
                  <m.icon className="mt-0.5 size-5 shrink-0 text-gold" strokeWidth={1.4} aria-hidden />
                  <span>
                    <span className="block font-[540]">{tr(...m.name)}</span>
                    <span className="block text-[0.875rem] leading-snug text-soft">{tr(...m.detail)}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {counted && (
              <Field label={chosen.kind === "quiz" ? tr("Jumlah soal", "Number of questions") : tr("Jumlah kartu", "Number of cards")}>
                {(props) => <input {...props} className="input num" type="number" min={5} max={100} value={count} onChange={(e) => setCount(Math.min(100, Math.max(1, Number(e.target.value) || 5)))} />}
              </Field>
            )}
            <Field label={tr("Bahasa", "Language")}>
              {(props) => (
                <Select {...props} value={language} onChange={(e) => setLanguage(e.target.value as OutputLanguage)}>
                  <option value="id">Bahasa Indonesia</option>
                  <option value="en">English</option>
                  <option value="document">{tr("Sama dengan dokumen", "Same as the document")}</option>
                </Select>
              )}
            </Field>
          </div>
          {chapters.length > 1 && (
            <fieldset>
              <legend className="mb-2 font-[540]">{tr("Bagian yang dibahas", "Parts to cover")}</legend>
              <div className="flex flex-wrap gap-2">
                <Chip active={!parts.length} onClick={() => setParts([])}>
                  {tr("Seluruh dokumen", "The whole document")}
                </Chip>
                {chapters.map((c) => (
                  <Chip key={c.id} active={parts.includes(c.id)} onClick={() => setParts((p) => (p.includes(c.id) ? p.filter((x) => x !== c.id) : [...p, c.id]))}>
                    {c.title}
                  </Chip>
                ))}
              </div>
            </fieldset>
          )}
          <Field label={tr("Permintaan khusus (opsional)", "Special wishes (optional)")} hint={tr("Misalnya: tekankan patofisiologinya, atau bandingkan asma dan PPOK", "For example: stress the pathophysiology, or compare asthma and COPD")}>
            {(props) => <input {...props} className="input" maxLength={300} value={focus} onChange={(e) => setFocus(e.target.value)} />}
          </Field>
        </div>
      )}
    </Dialog>
  );
}
