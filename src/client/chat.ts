"use client";

import { mutate } from "swr";
import { create } from "zustand";
import type { ClientAction } from "@/lib/types";
import { perform } from "./actions";
import { api, ApiError, stream, type Figure, type Message } from "./api";
import { say, useJarvis } from "./store";

type ChatEvent =
  | { type: "start"; conversationId: string; user: Message }
  | { type: "text"; delta: string }
  | { type: "activity"; tool: string }
  | { type: "action"; action: ClientAction }
  | { type: "done"; message: Message; figures: Figure[] };

interface ChatState {
  conversationId: string | null;
  title: string;
  messages: Message[];
  figures: Record<string, Figure>;
  status: "idle" | "loading" | "waiting" | "writing";
  /** The answer as it is being written. */
  live: string;
  activity: string | null;
  error: { code: string; message: string } | null;
  load(id: string): Promise<void>;
  reset(): void;
  send(text: string, options?: SendOptions): Promise<Message | null>;
  retry(): Promise<void>;
  stop(): void;
}
export interface SendOptions {
  voice?: boolean;
  onText?: (delta: string) => void;
}

let controller: AbortController | null = null;
const toMap = (figures: Figure[]) => Object.fromEntries(figures.map((f) => [f.id, f]));

export const useChat = create<ChatState>()((set, get) => {
  async function run(text: string, retry: boolean, options: SendOptions): Promise<Message | null> {
    controller?.abort();
    const mine = (controller = new AbortController());
    const { context } = useJarvis.getState();
    const { conversationId, messages } = get();
    const local: Message = { id: "local", conversationId: conversationId ?? "", role: "user", content: text, citations: [], context, actions: [], suggestions: [], createdAt: new Date().toISOString() };
    const shown = retry ? messages.slice(0, messages.findLastIndex((m) => m.role === "user") + 1) : [...messages, local];
    set({ messages: shown, status: "waiting", live: "", activity: null, error: null });
    let answer: Message | null = null;
    try {
      await stream<ChatEvent>(
        "chat",
        { conversationId: conversationId ?? undefined, text, context, voice: options.voice ?? false, retry },
        (event) => {
          if (event.type === "start") {
            set((s) => ({ conversationId: event.conversationId, messages: [...s.messages.filter((m) => m.id !== "local" && m.id !== event.user.id), event.user] }));
          } else if (event.type === "text") {
            options.onText?.(event.delta);
            set((s) => ({ status: "writing", activity: null, live: s.live + event.delta }));
          } else if (event.type === "activity") set({ activity: event.tool });
          else if (event.type === "action") void perform(event.action, { quiet: true });
          else {
            answer = event.message;
            set((s) => ({ messages: [...s.messages, event.message], figures: { ...s.figures, ...toMap(event.figures) }, live: "" }));
          }
        },
        mine.signal,
      );
    } catch (error) {
      if (mine.signal.aborted) {
        // The server keeps what was already said; show the same here.
        const { live, conversationId: id } = get();
        if (controller === mine && live.trim() && id) {
          set((s) => ({ messages: [...s.messages, { ...local, id: `cut-${Date.now()}`, role: "assistant", content: live.trim(), context: null }], live: "" }));
        }
      } else {
        const { code, message } = error instanceof ApiError ? error : { code: "unknown", message: (error as Error).message };
        set({ error: { code, message } });
        if (options.voice) throw error;
      }
    } finally {
      if (controller === mine) {
        controller = null;
        set({ status: "idle", activity: null, live: "" });
        void mutate("conversations");
      }
    }
    return answer;
  }

  return {
    conversationId: null,
    title: "",
    messages: [],
    figures: {},
    status: "idle",
    live: "",
    activity: null,
    error: null,
    async load(id) {
      if (get().conversationId === id && get().messages.length) return;
      controller?.abort();
      controller = null;
      set({ conversationId: id, messages: [], status: "loading", error: null, live: "" });
      try {
        const c = await api<{ title: string; messages: Message[]; figures: Figure[] }>(`conversations/${id}`);
        if (get().conversationId === id) set({ title: c.title, messages: c.messages, figures: toMap(c.figures), status: "idle" });
      } catch (error) {
        set({ status: "idle", conversationId: null, error: { code: (error as ApiError).code ?? "unknown", message: (error as Error).message } });
      }
    },
    reset() {
      controller?.abort();
      controller = null;
      set({ conversationId: null, title: "", messages: [], live: "", status: "idle", error: null, activity: null });
    },
    send: (text, options = {}) => (text.trim() ? run(text.trim(), false, options) : Promise.resolve(null)),
    async retry() {
      const last = get().messages.findLast((m) => m.role === "user");
      if (!last) return;
      // A question that never reached the server is sent again as a new one.
      if (last.id === "local" || !get().conversationId) {
        set((s) => ({ messages: s.messages.filter((m) => m !== last) }));
        await run(last.content, false, {});
      } else await run("", true, {});
    },
    stop() {
      controller?.abort();
    },
  };
});

/** Sends a question from anywhere: beside an open document or module, otherwise in the assistant. */
export function askJarvis(text: string) {
  if (/^\/(documents|studio)\/(?!review)./.test(location.pathname)) useJarvis.getState().setChatOpen(true);
  else if (!location.pathname.startsWith("/assistant")) void perform({ type: "navigate", to: "assistant" }, { quiet: true });
  void useChat.getState().send(text);
}

export const ACTIVITY: Record<string, [string, string]> = {
  search_library: ["Menelusuri perpustakaan", "Searching the library"],
  read_pages: ["Membaca halaman dokumen", "Reading document pages"],
  list_library: ["Memeriksa isi perpustakaan", "Checking the library"],
  view_figures: ["Mengamati gambar asli", "Looking at original figures"],
  do_in_app: ["Menjalankan perintah", "Carrying out the command"],
};
export const activityText = (tool: string) => say(...(ACTIVITY[tool] ?? ["Bekerja", "Working"]));
