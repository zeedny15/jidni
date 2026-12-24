import type { Metadata } from "next";
import { Assistant } from "@/components/assistant/Assistant";

export const metadata: Metadata = { title: "Asisten" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <Assistant id={(await params).id} />;
}
