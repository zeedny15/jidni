"use client";

import { create } from "zustand";
import type { ArtifactKind, ArtifactMode, MessageContext, VoiceSettings } from "@/lib/types";

/** What is open on the screen right now, plus the windows floating above it. */
export type Overlay =
  | { type: "command" }
  | { type: "upload"; files?: File[]; projectId?: string }
  | { type: "generate"; documentId?: string; kind?: ArtifactKind; mode?: ArtifactMode }
  | { type: "menu" };

export interface Toast {
  id: number;
  tone: "info" | "success" | "error";
  text: string;
  action?: { label: string; run: () => void };
}

interface JarvisState {
  context: MessageContext;
  /** A page the reader should jump to; the nonce makes repeated requests distinct. */
  pageRequest: { page: number; nonce: number } | null;
  overlay: Overlay | null;
  chatOpen: boolean;
  toasts: Toast[];
  voice: VoiceSettings;
  aiReady: boolean;
  owner: string;
  setContext(patch: Partial<MessageContext>): void;
  clearContext(keys: (keyof MessageContext)[]): void;
  requestPage(page: number): void;
  show(overlay: Overlay | null): void;
  setChatOpen(open: boolean): void;
  toast(toast: Omit<Toast, "id">): void;
  dismiss(id: number): void;
}

let nextToast = 1;

export const useJarvis = create<JarvisState>()((set) => ({
  context: {},
  pageRequest: null,
  overlay: null,
  chatOpen: false,
  toasts: [],
  voice: { recognition: "browser", synthesis: "browser", locale: "id-ID", rate: 1, browserVoice: "", handsFree: true },
  aiReady: false,
  owner: "",
  setContext: (patch) => set((s) => ({ context: { ...s.context, ...patch } })),
  clearContext: (keys) => set((s) => ({ context: Object.fromEntries(Object.entries(s.context).filter(([k]) => !keys.includes(k as keyof MessageContext))) })),
  requestPage: (page) => set({ pageRequest: { page, nonce: Date.now() } }),
  show: (overlay) => set({ overlay }),
  setChatOpen: (chatOpen) => set({ chatOpen }),
  toast: (toast) => {
    const id = nextToast++;
    set((s) => ({ toasts: [...s.toasts.slice(-2), { ...toast, id }] }));
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })), toast.tone === "error" || toast.action ? 9000 : 4500);
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })),
}));

/** Translation outside React components. */
export const say = (id: string, en: string) => (typeof document !== "undefined" && document.documentElement.lang === "en" ? en : id);

let push: (href: string) => void = (href) => location.assign(href);
export const setNavigator = (go: (href: string) => void) => void (push = go);
export const go = (href: string) => push(href);

export function setTheme(theme: "light" | "dark" | "system") {
  const value = theme === "system" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : theme;
  document.cookie = theme === "system" ? "jarvis_theme=; path=/; max-age=0" : `jarvis_theme=${theme}; path=/; max-age=31536000; samesite=lax`;
  document.documentElement.dataset.theme = value;
}
