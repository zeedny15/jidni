import type { Metadata } from "next";
import { StudioHome } from "@/components/studio/StudioHome";

export const metadata: Metadata = { title: "Studio Belajar" };

export default function Page() {
  return <StudioHome />;
}
