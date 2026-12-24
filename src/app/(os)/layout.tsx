import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { Shell } from "@/components/shell/Shell";
import { LANG_COOKIE, parseLang } from "@/lib/i18n";
import { getOwner, isValidSession, SESSION_COOKIE } from "@/server/auth";
import { getSecret, getSetting } from "@/server/settings";

export const dynamic = "force-dynamic";

/** Everything inside JARVIS: only the signed-in owner gets past this point. */
export default async function OsLayout({ children }: { children: ReactNode }) {
  const [owner, jar] = await Promise.all([getOwner(), cookies()]);
  if (!owner) redirect("/setup");
  if (!(await isValidSession(jar.get(SESSION_COOKIE)?.value))) {
    const path = (await headers()).get("x-jarvis-path") ?? "/";
    redirect(path === "/" ? "/login" : `/login?next=${encodeURIComponent(path)}`);
  }
  const [key, voice, workflow] = await Promise.all([getSecret("anthropic"), getSetting("voice"), getSetting("workflow")]);
  return (
    <Shell lang={parseLang(jar.get(LANG_COOKIE)?.value)} boot={{ owner: owner.name, aiReady: Boolean(key), voice, workflow }}>
      {children}
    </Shell>
  );
}
