import type { Lesson } from "../types";
import { anatomi, fisiologi } from "./dasar";
import { radiologi, suara } from "./klinis";
import { gas, ventilator } from "./gas";
import { farmakologi, histopatologi } from "./jaringan";
import { LANJUT } from "./lanjut";
/** Lama membaca dihitung dari jumlah kata (sekitar 160 kata per menit untuk teks teknis). */
const words = (x: unknown): number => (typeof x === "string" ? x.split(/\s+/).length : x && typeof x === "object" ? Object.entries(x).reduce((n, [k, v]) => n + (["id", "module", "refs", "href"].includes(k) ? 0 : words(v)), 0) : 0);
const deepen = (l: Omit<Lesson, "minutes">): Omit<Lesson, "minutes"> => ({ ...l, detail: [...l.detail, ...(LANJUT[l.id]?.b ?? [])], refs: [...new Set([...l.refs, ...(LANJUT[l.id]?.refs ?? [])])] });
const timed = (l: Omit<Lesson, "minutes">): Lesson => ({ ...l, minutes: Math.max(1, Math.round(words(l) / 160)) });
export const LESSONS: Lesson[] = [anatomi, fisiologi, suara, radiologi, gas, ventilator, histopatologi, farmakologi].map(deepen).map(timed);
