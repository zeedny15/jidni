import type { Metadata } from "next";
import { Reader } from "@/components/reader/Reader";

export const metadata: Metadata = { title: "Dokumen" };

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ page?: string }> }) {
  const [{ id }, { page }] = await Promise.all([params, searchParams]);
  return <Reader id={id} startPage={Number(page) >= 1 ? Math.floor(Number(page)) : null} />;
}
