import type { Metadata } from "next";
import { Studio } from "@/components/studio/Studio";

export const metadata: Metadata = { title: "Studio Belajar" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <Studio id={(await params).id} />;
}
