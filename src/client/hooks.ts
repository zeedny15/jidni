"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import useSWR, { mutate } from "swr";
import type { ArtifactItem, DocumentItem, Job, Project } from "./api";
import type { MessageContext } from "@/lib/types";
import { go, say, useJarvis } from "./store";

const ACTIVE = new Set(["queued", "running"]);
export const isActive = (job: Job) => ACTIVE.has(job.status);

/** Background work, refreshed quickly while something is running. */
export const useJobs = () => useSWR<Job[]>("jobs", { refreshInterval: (jobs) => (jobs?.some(isActive) ? 1200 : 12_000), keepPreviousData: true });
export const useDocuments = () => useSWR<DocumentItem[]>("documents");
export const useArtifacts = (query = "") => useSWR<ArtifactItem[]>(`artifacts${query}`);
export const useProjects = () => useSWR<Project[]>("projects");

/** Everything that shows documents or materials reads again. */
export const refreshLibrary = () => mutate((key) => typeof key === "string" && /^(documents|artifacts|dashboard|projects|graph|review)/.test(key));

/** Watches background work from every page and says when it needs the owner or has finished. */
export function useJobWatcher() {
  const { data: jobs } = useJobs();
  const seen = useRef<Map<string, string> | null>(null);
  useEffect(() => {
    if (!jobs) return;
    const before = seen.current;
    seen.current = new Map(jobs.map((j) => [j.id, `${j.status}:${j.steps.filter((s) => s.status === "done").length}`]));
    if (!before) return;
    let changed = false;
    for (const job of jobs) {
      const was = before.get(job.id);
      const now = seen.current.get(job.id)!;
      if (was === now) continue;
      changed = true;
      const status = was?.split(":")[0];
      if (status === job.status || location.pathname === "/intelligence") continue;
      const { toast } = useJarvis.getState();
      const open = { label: say("Lihat", "View"), run: () => go(job.kind === "generate" && job.artifactId ? `/studio/${job.artifactId}` : `/intelligence?job=${job.id}`) };
      if (job.status === "done" && status) toast({ tone: "success", text: say(`Selesai: ${job.title}`, `Finished: ${job.title}`), action: open });
      else if (job.status === "failed") toast({ tone: "error", text: job.error || say(`Terhenti: ${job.title}`, `Stopped: ${job.title}`), action: open });
      else if (job.status === "awaiting") toast({ tone: "info", text: say(`Menunggu persetujuan Anda: ${job.title}`, `Waiting for your approval: ${job.title}`), action: open });
      else if (job.status === "blocked") toast({ tone: "info", text: say("Teks sudah dibaca. Hubungkan Claude untuk melanjutkan.", "The text has been read. Connect Claude to continue."), action: { label: say("Hubungkan", "Connect"), run: () => go("/settings#ai") } });
    }
    if (changed) void refreshLibrary();
  }, [jobs]);
}

/**
 * Tells JARVIS what is open. The assistant page keeps it, so a conversation moved
 * there still knows the document; anywhere else it is released on leaving.
 */
export function useOpenContext(context: MessageContext) {
  const key = JSON.stringify(context);
  useEffect(() => {
    const own = JSON.parse(key) as MessageContext;
    const keys = Object.keys(own) as (keyof MessageContext)[];
    useJarvis.getState().setContext(own);
    return () => {
      const path = location.pathname;
      setTimeout(() => {
        const now = useJarvis.getState().context;
        if (location.pathname === path || location.pathname.startsWith("/assistant")) return;
        useJarvis.getState().clearContext([...keys.filter((k) => now[k] === own[k]), "page", "selection", "sectionId", "sectionTitle"]);
      });
    };
  }, [key]);
}

const never = () => () => {};
/** Something only the browser knows (its clock, its storage, its abilities), without upsetting the first paint. */
export const useBrowser = <T extends string | number | boolean | null>(read: () => T, before: T): T => useSyncExternalStore(never, read, () => before);

/** Ctrl/⌘ shortcuts and similar global keys. */
export function useKey(test: (e: KeyboardEvent) => boolean, run: () => void) {
  const latest = useRef({ test, run });
  useEffect(() => void (latest.current = { test, run }));
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (!latest.current.test(e)) return;
      e.preventDefault();
      latest.current.run();
    };
    addEventListener("keydown", on);
    return () => removeEventListener("keydown", on);
  }, []);
}
