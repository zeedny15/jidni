import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Setup } from "@/components/gate/Gate";
import { getOwner } from "@/server/auth";
import { getSecret } from "@/server/settings";

export const metadata: Metadata = { title: "Penyiapan" };

export default async function SetupPage() {
  if (await getOwner()) redirect("/");
  return <Setup keyInEnvironment={(await getSecret("anthropic"))?.source === "environment"} />;
}
