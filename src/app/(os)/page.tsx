import type { Metadata } from "next";
import { CommandCenter } from "@/components/home/CommandCenter";
import { getOwner } from "@/server/auth";

export const metadata: Metadata = { title: { absolute: "JARVIS · Pusat Kendali" } };

export default async function Page() {
  return <CommandCenter owner={(await getOwner())?.name ?? ""} />;
}
