import type { Metadata } from "next";
import { Library } from "@/components/library/Library";
import { TABS, type Tab } from "@/components/library/tabs";

export const metadata: Metadata = { title: "Pustaka" };

export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string }> }) {
  const { tab, q } = await searchParams;
  return <Library tab={TABS.includes(tab as Tab) ? (tab as Tab) : "documents"} query={typeof q === "string" ? q.slice(0, 300) : ""} />;
}
