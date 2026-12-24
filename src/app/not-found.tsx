import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { LANG_COOKIE, parseLang, translator } from "@/lib/i18n";

export const metadata: Metadata = { title: "Tidak ditemukan" };

export default async function NotFound() {
  const tr = translator(parseLang((await cookies()).get(LANG_COOKIE)?.value));
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="glass max-w-md p-8 text-center">
        <h1 className="display text-[1.75rem]">{tr("Halaman ini tidak ada", "This page does not exist")}</h1>
        <p className="mt-2 text-soft">{tr("Mungkin sudah dipindahkan atau dihapus.", "It may have been moved or deleted.")}</p>
        <Link href="/" className="mt-6 inline-flex min-h-11 items-center rounded-control bg-strong px-5 font-[540] text-on-strong">
          {tr("Buka Pusat Kendali", "Open the Command Center")}
        </Link>
      </div>
    </main>
  );
}
