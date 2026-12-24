import type { Metadata } from "next";
import { Intelligence } from "@/components/intelligence/Intelligence";
import { getSetting } from "@/server/settings";

export const metadata: Metadata = { title: "Kecerdasan PDF" };

export default async function Page() {
  return <Intelligence mode={(await getSetting("workflow")).mode} />;
}
