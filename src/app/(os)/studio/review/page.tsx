import type { Metadata } from "next";
import { Review } from "@/components/studio/Review";

export const metadata: Metadata = { title: "Ulangi kartu" };

export default async function Page({ searchParams }: { searchParams: Promise<{ artifact?: string; all?: string }> }) {
  const { artifact, all } = await searchParams;
  return <Review key={`${artifact}${all}`} artifactId={artifact} all={all === "1"} />;
}
