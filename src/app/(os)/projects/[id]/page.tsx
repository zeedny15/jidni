import type { Metadata } from "next";
import { ProjectPage } from "@/components/projects/Projects";

export const metadata: Metadata = { title: "Proyek" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <ProjectPage id={(await params).id} />;
}
