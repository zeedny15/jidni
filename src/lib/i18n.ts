import type { Lang, PageUnit } from "./types";

export const LANG_COOKIE = "jarvis_lang";
export type Translate = (id: string, en: string) => string;

export const translator =
  (lang: Lang): Translate =>
  (id, en) =>
    lang === "en" ? en : id;

export const parseLang = (value: string | undefined | null): Lang => (value === "en" ? "en" : "id");

/** "hal. 12", "slide 3", "bagian 2" — or their English forms. */
export function pageLabel(lang: Lang, unit: PageUnit, page: number): string {
  const word = {
    page: lang === "en" ? "p." : "hal.",
    slide: "slide",
    section: lang === "en" ? "part" : "bagian",
  }[unit];
  return `${word} ${page}`;
}

export function pageCountLabel(lang: Lang, unit: PageUnit, count: number): string {
  const plural = lang === "en" && count !== 1 ? "s" : "";
  const word = {
    page: lang === "en" ? "page" : "halaman",
    slide: "slide",
    section: lang === "en" ? "part" : "bagian",
  }[unit];
  return `${count} ${word}${plural}`;
}
