import type { Metadata } from "next";
import { Projects } from "@/components/projects/Projects";

export const metadata: Metadata = { title: "Proyek" };

export default function Page() {
  return <Projects />;
}
