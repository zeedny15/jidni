import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { LangProvider } from "@/client/i18n";
import { Backdrop } from "@/components/core/Backdrop";
import { LANG_COOKIE, parseLang } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export default async function GateLayout({ children }: { children: ReactNode }) {
  return (
    <LangProvider lang={parseLang((await cookies()).get(LANG_COOKIE)?.value)}>
      <Backdrop dial={false} />
      <main className="flex min-h-dvh flex-col overflow-clip items-center px-5 py-[max(2.5rem,env(safe-area-inset-top))]">{children}</main>
    </LangProvider>
  );
}
