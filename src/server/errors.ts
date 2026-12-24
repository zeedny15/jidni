import type { Lang } from "@/lib/types";

/** An error whose message is safe to show to the owner, in both interface languages. */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly id: string,
    readonly en: string,
  ) {
    super(en);
    this.name = "AppError";
  }
  text(lang: Lang) {
    return lang === "en" ? this.en : this.id;
  }
}

export const notFound = () => new AppError(404, "not_found", "Data tidak ditemukan.", "Not found.");
export const badRequest = (id: string, en: string) => new AppError(400, "bad_request", id, en);

export function errorText(error: unknown, lang: Lang = "id"): string {
  if (error instanceof AppError) return error.text(lang);
  return error instanceof Error ? error.message : String(error);
}
