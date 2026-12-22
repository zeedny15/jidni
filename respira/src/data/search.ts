import { NAV } from "./nav";
export interface SearchItem { title: string; sub: string; href: string; kind: string; keys: string }
export function buildSearch(): SearchItem[] {
  return NAV.map((n) => ({ title: n.title, sub: n.desc, href: n.href, kind: n.group === "lab" ? "Laboratorium" : "Halaman", keys: n.en }));
}
