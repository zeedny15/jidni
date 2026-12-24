import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Settings } from "@/components/settings/Settings";

export const metadata: Metadata = { title: "Pengaturan" };

export default async function Page() {
  const theme = (await cookies()).get("jarvis_theme")?.value;
  return <Settings theme={theme === "light" || theme === "dark" ? theme : "system"} />;
}
