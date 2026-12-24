"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { LANG_COOKIE, pageCountLabel, pageLabel, translator, type Translate } from "@/lib/i18n";
import type { ArtifactKind, ArtifactMode, Lang, PageUnit, PipelineStep } from "@/lib/types";

const LangContext = createContext<Lang>("id");
export const LangProvider = ({ lang, children }: { lang: Lang; children: ReactNode }) => <LangContext.Provider value={lang}>{children}</LangContext.Provider>;

export const useLang = () => useContext(LangContext);
export const useT = (): Translate => {
  const lang = useLang();
  return useMemo(() => translator(lang), [lang]);
};

export function setLanguage(lang: Lang) {
  document.cookie = `${LANG_COOKIE}=${lang}; path=/; max-age=31536000; samesite=lax`;
  location.reload();
}

export function useFormat() {
  const lang = useLang();
  return useMemo(() => {
    const locale = lang === "en" ? "en-GB" : "id-ID";
    const relative = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
    const number = new Intl.NumberFormat(locale);
    return {
      number: (n: number) => number.format(n),
      page: (unit: PageUnit, page: number) => pageLabel(lang, unit, page),
      pages: (unit: PageUnit, count: number) => pageCountLabel(lang, unit, count),
      size: (bytes: number) => (bytes > 1_048_576 ? `${(bytes / 1_048_576).toLocaleString(locale, { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`),
      date: (value: string | Date) => new Date(value).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" }),
      dateTime: (value: string | Date) => new Date(value).toLocaleString(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }),
      ago: (value: string | Date) => {
        const seconds = (new Date(value).getTime() - Date.now()) / 1000;
        const abs = Math.abs(seconds);
        if (abs < 45) return lang === "en" ? (seconds > 0 ? "in a moment" : "just now") : seconds > 0 ? "sebentar lagi" : "baru saja";
        if (abs < 3600) return relative.format(Math.round(seconds / 60), "minute");
        if (abs < 86_400) return relative.format(Math.round(seconds / 3600), "hour");
        if (abs < 2_592_000) return relative.format(Math.round(seconds / 86_400), "day");
        return new Date(value).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" });
      },
    };
  }, [lang]);
}

export const MODE_NAMES: Record<ArtifactMode, [string, string]> = {
  comprehensive: ["Rangkuman komprehensif", "Comprehensive summary"],
  narrative: ["Naskah belajar", "Learning script"],
  deep: ["Pemahaman mendalam", "Deep understanding"],
  exam: ["Rangkuman ujian", "Exam summary"],
  condensed: ["Revisi kilat", "Rapid revision"],
};
export const KIND_NAMES: Record<ArtifactKind, [string, string]> = {
  summary: ["Rangkuman", "Summary"],
  module: ["Modul belajar", "Learning module"],
  flashcards: ["Kartu hafalan", "Flashcards"],
  quiz: ["Kuis", "Quiz"],
  mindmap: ["Peta pikiran", "Mind map"],
};
export const STEP_NAMES: Record<PipelineStep | "generate", [string, string]> = {
  extract: ["Mengambil teks, gambar, dan tabel", "Extracting text, pictures and tables"],
  ocr: ["Membaca halaman hasil pindai", "Reading scanned pages"],
  structure: ["Mengenali bab dan struktur", "Recognising chapters and structure"],
  index: ["Mengindeks untuk pencarian", "Indexing for search"],
  figures: ["Memeriksa gambar asli", "Examining original figures"],
  analyze: ["Memahami seluruh dokumen", "Understanding the whole document"],
  comprehensive: ["Rangkuman komprehensif", "Comprehensive summary"],
  narrative: ["Naskah belajar", "Learning script"],
  mindmap: ["Peta pikiran", "Mind map"],
  flashcards: ["Kartu hafalan", "Flashcards"],
  quiz: ["Kuis", "Quiz"],
  graph: ["Hubungan pengetahuan", "Knowledge connections"],
  generate: ["Menyusun materi", "Writing the material"],
};
export const artifactName = (a: { kind: ArtifactKind; mode: ArtifactMode | null }): [string, string] => (a.mode ? MODE_NAMES[a.mode] : KIND_NAMES[a.kind]);
