"use client";

import { MotionConfig } from "motion/react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import useSWR, { SWRConfig } from "swr";
import { ApiError, fetcher } from "@/client/api";
import { useJobWatcher } from "@/client/hooks";
import { LangProvider, useT } from "@/client/i18n";
import { setNavigator, useJarvis } from "@/client/store";
import type { Lang, VoiceSettings, WorkflowSettings } from "@/lib/types";
import { Backdrop } from "@/components/core/Backdrop";
import { ChatDock } from "@/components/chat/ChatDock";
import { cx, Dialog } from "@/components/ui";
import { CommandBar } from "./CommandBar";
import { GenerateDialog } from "./GenerateDialog";
import { MobileMenu, Rail, TabBar } from "./Navigation";
import { ReadingBar } from "./ReadingBar";
import { Toasts } from "./Toasts";
import { Uploader } from "./Uploader";
import { VoiceOverlay } from "./VoiceOverlay";

export interface Boot {
  owner: string;
  aiReady: boolean;
  voice: VoiceSettings;
  workflow: WorkflowSettings;
}

const useBefore = typeof window === "undefined" ? useEffect : useLayoutEffect;

export function Shell({ lang, boot, children }: { lang: Lang; boot: Boot; children: ReactNode }) {
  useBefore(() => useJarvis.setState({ owner: boot.owner, aiReady: boot.aiReady, voice: boot.voice }), [boot]);
  return (
    <LangProvider lang={lang}>
      <MotionConfig reducedMotion="user">
        <SWRConfig value={{ fetcher, revalidateOnFocus: true, shouldRetryOnError: (error: unknown) => !(error instanceof ApiError) || error.status === 0 || error.status >= 500, errorRetryCount: 4 }}>
          <Frame mode={boot.workflow.mode}>{children}</Frame>
        </SWRConfig>
      </MotionConfig>
    </LangProvider>
  );
}

function Frame({ mode, children }: { mode: "auto" | "semi"; children: ReactNode }) {
  const tr = useT();
  const path = usePathname();
  const router = useRouter();
  const overlay = useJarvis((s) => s.overlay);
  const show = useJarvis((s) => s.show);
  const chatOpen = useJarvis((s) => s.chatOpen);
  const { data: settings } = useSWR<{ workflow: WorkflowSettings }>("settings", { revalidateOnFocus: false });
  useEffect(() => setNavigator((href) => router.push(href)), [router]);
  useJobWatcher();
  useFileDrop();
  const beside = /^\/(documents|studio)\/./.test(path) && path !== "/studio/review";
  return (
    <>
      <Backdrop dial={path !== "/"} />
      <a href="#isi" className="sr-only z-50 rounded-xl bg-solid px-4 py-2 focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        {tr("Lompat ke isi", "Skip to content")}
      </a>
      <Rail />
      <main
        id="isi"
        tabIndex={-1}
        className={cx("min-h-dvh overflow-clip px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[calc(7.25rem+env(safe-area-inset-bottom))] outline-none sm:px-6 lg:pt-6 lg:pr-6 lg:pb-8 lg:pl-[7.75rem]", chatOpen && beside && "lg:pr-[27.5rem]")}
      >
        {children}
      </main>
      <ChatDock />
      <ReadingBar />
      <TabBar />
      <MobileMenu />
      <CommandBar />
      <GenerateDialog />
      <Dialog open={overlay?.type === "upload"} onClose={() => show(null)} title={tr("Unggah dokumen", "Upload documents")}>
        {overlay?.type === "upload" && <Uploader files={overlay.files} projectId={overlay.projectId} mode={settings?.workflow.mode ?? mode} onOpen={() => show(null)} />}
      </Dialog>
      <VoiceOverlay />
      <Toasts />
    </>
  );
}

/** Files can be dropped anywhere in JARVIS. */
function useFileDrop() {
  const show = useJarvis((s) => s.show);
  const [, setDepth] = useState(0);
  useEffect(() => {
    const files = (e: DragEvent) => e.dataTransfer?.types.includes("Files");
    const over = (e: DragEvent) => files(e) && e.preventDefault();
    const enter = (e: DragEvent) => {
      if (!files(e)) return;
      setDepth((d) => {
        if (d === 0 && useJarvis.getState().overlay?.type !== "upload" && location.pathname !== "/intelligence") queueMicrotask(() => show({ type: "upload" }));
        return d + 1;
      });
    };
    const leave = (e: DragEvent) => files(e) && setDepth((d) => Math.max(0, d - 1));
    const drop = (e: DragEvent) => {
      if (!files(e)) return;
      setDepth(0);
      // The upload area has already taken these files.
      if (e.defaultPrevented) return;
      e.preventDefault();
      const list = [...(e.dataTransfer?.files ?? [])];
      if (list.length) show({ type: "upload", files: list });
    };
    addEventListener("dragover", over);
    addEventListener("dragenter", enter);
    addEventListener("dragleave", leave);
    addEventListener("drop", drop);
    return () => {
      removeEventListener("dragover", over);
      removeEventListener("dragenter", enter);
      removeEventListener("dragleave", leave);
      removeEventListener("drop", drop);
    };
  }, [show]);
}
