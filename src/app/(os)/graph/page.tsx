import type { Metadata } from "next";
import { KnowledgeGraph } from "@/components/graph/KnowledgeGraph";

export const metadata: Metadata = { title: "Peta Pengetahuan" };

export default async function Page({ searchParams }: { searchParams: Promise<{ concept?: string; document?: string }> }) {
  const { concept, document } = await searchParams;
  return <KnowledgeGraph key={`${concept}${document}`} concept={concept} document={document} />;
}
