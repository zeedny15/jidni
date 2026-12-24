"use client";

import { mutate } from "swr";
import { parseIntent } from "@/lib/intents";
import { toSpeech } from "@/lib/content";
import type { ArtifactKind, ArtifactMode, ClientAction, Destination } from "@/lib/types";
import { api, ApiError, type ArtifactFull, type ArtifactItem, type Conversation, type DocumentItem, type Job } from "./api";
import { askJarvis, useChat } from "./chat";
import { refreshLibrary } from "./hooks";
import { MODE_NAMES, KIND_NAMES } from "./i18n";
import { go, say, setTheme, useJarvis } from "./store";
import { readAloud, useVoice, voice } from "./voice";

export const PLACES: Record<Destination, string> = {
  "command-center": "/",
  assistant: "/assistant",
  intelligence: "/intelligence",
  library: "/library",
  studio: "/studio",
  graph: "/graph",
  projects: "/projects",
  settings: "/settings",
};

const PLACE_NAMES: Record<Destination, [string, string]> = {
  "command-center": ["pusat kendali", "the command center"],
  assistant: ["asisten", "the assistant"],
  intelligence: ["kecerdasan PDF", "PDF intelligence"],
  library: ["pustaka", "the library"],
  studio: ["studio belajar", "the learning studio"],
  graph: ["peta pengetahuan", "the knowledge graph"],
  projects: ["proyek", "projects"],
  settings: ["pengaturan", "settings"],
};

export function showError(error: unknown) {
  if ((error as Error)?.name === "AbortError") return;
  const code = error instanceof ApiError ? error.code : "";
  useJarvis.getState().toast({
    tone: "error",
    text: (error as Error).message,
    action: code === "needs_ai_key" || code === "bad_ai_key" ? { label: say("Buka pengaturan", "Open settings"), run: () => go("/settings#ai") } : undefined,
  });
}

/** Adds the example document about the respiratory system and shows it being read. */
export async function openSample() {
  try {
    const { document, job } = await api<{ document: DocumentItem; job: Job | null }>("documents/sample", { method: "POST" });
    await Promise.all([mutate("jobs"), refreshLibrary()]);
    useJarvis.getState().show(null);
    go(job ? `/intelligence?job=${job.id}` : `/documents/${document.id}`);
  } catch (error) {
    showError(error);
  }
}

/** The document a command refers to when it names none: the open one, else the last one read. */
export async function currentDocument(): Promise<DocumentItem | null> {
  const documents = await api<DocumentItem[]>("documents");
  const { documentId } = useJarvis.getState().context;
  const open = documents.find((d) => d.id === documentId);
  if (open) return open;
  const time = (d: DocumentItem) => new Date(d.lastOpenedAt ?? d.createdAt).getTime();
  return documents.filter((d) => d.status === "ready").sort((a, b) => time(b) - time(a))[0] ?? null;
}

export async function generate(input: { documentId: string; kind: ArtifactKind; mode?: ArtifactMode; count?: number; focus?: string; language?: string }): Promise<string> {
  const { artifactId } = await api<{ artifactId: string; job: Job }>("artifacts", { json: input });
  void mutate("jobs");
  void mutate((key) => typeof key === "string" && /^(artifacts|dashboard|documents\/)/.test(key));
  return artifactId;
}

interface Options {
  /** The model already told the person what it is doing. */
  quiet?: boolean;
}

/**
 * Carries out one action, whoever asked for it: a button, a typed or spoken
 * command, or JARVIS in a conversation. Returns what to say aloud, if anything.
 */
export async function perform(action: ClientAction, options: Options = {}): Promise<string | null> {
  const state = useJarvis.getState();
  try {
    switch (action.type) {
      case "navigate":
        go(PLACES[action.to]);
        return say(`Membuka ${PLACE_NAMES[action.to][0]}.`, `Opening ${PLACE_NAMES[action.to][1]}.`);

      case "open_document": {
        const id = action.documentId ?? (await latestDocument())?.id;
        if (!id) return nothingYet();
        go(`/documents/${id}${action.page ? `?page=${action.page}` : ""}`);
        return action.documentId ? null : say("Membuka dokumen terakhir Anda.", "Opening your last document.");
      }
      case "open_artifact":
        go(`/studio/${action.artifactId}`);
        return null;

      case "go_to_page": {
        const { documentId } = state.context;
        if (documentId && location.pathname.startsWith("/documents/")) state.requestPage(action.page);
        else {
          const document = await currentDocument();
          if (!document) return nothingYet();
          go(`/documents/${document.id}?page=${action.page}`);
        }
        return say(`Halaman ${action.page}.`, `Page ${action.page}.`);
      }

      case "generate_text":
      case "generate_quiz":
      case "generate_flashcards":
      case "generate_mindmap": {
        const document = action.documentId ? { id: action.documentId, title: "" } : await currentDocument();
        if (!document) return nothingYet();
        const kind: ArtifactKind =
          action.type === "generate_quiz" ? "quiz" : action.type === "generate_flashcards" ? "flashcards" : action.type === "generate_mindmap" ? "mindmap" : action.mode === "module" ? "module" : "summary";
        const mode = action.type === "generate_text" && action.mode !== "module" ? action.mode : undefined;
        const id = await generate({ documentId: document.id, kind, mode, count: "count" in action ? action.count : undefined, focus: "focus" in action ? action.focus : undefined });
        const name = say(...(mode ? MODE_NAMES[mode] : KIND_NAMES[kind])).toLowerCase();
        if (options.quiet) {
          state.toast({ tone: "info", text: say(`Menyusun ${name}…`, `Writing the ${name}…`), action: { label: say("Lihat", "View"), run: () => go(`/studio/${id}`) } });
          return null;
        }
        go(`/studio/${id}`);
        return say(`Baik. Saya menyusun ${name}${document.title ? ` dari ${document.title}` : ""}.`, `Very well. I am writing the ${name}${document.title ? ` from ${document.title}` : ""}.`);
      }

      case "explain_selection": {
        const { documentId, artifactId } = state.context;
        if (!documentId && !artifactId) return say("Buka dulu dokumen atau materi yang ingin dijelaskan.", "Open the document or material you want explained first.");
        askJarvis(say("Jelaskan bagian ini.", "Explain this part."));
        return null;
      }

      case "read_aloud":
        return (await startReading()) ?? null;
      case "stop_speaking":
        voice.stopSpeaking();
        return null;
      case "continue_conversation": {
        if (useVoice.getState().paused) {
          voice.resume();
          return null;
        }
        const [latest] = await api<Conversation[]>("conversations");
        if (!latest) return say("Belum ada percakapan sebelumnya. Silakan mulai bertanya.", "There is no earlier conversation yet. Go ahead and ask.");
        go(`/assistant/${latest.id}`);
        return say(`Kita lanjutkan: ${latest.title}`, `Let us continue: ${latest.title}`);
      }
      case "new_conversation":
        useChat.getState().reset();
        go("/assistant");
        return say("Percakapan baru dimulai.", "A new conversation has started.");
      case "voice_mode":
        if (action.on) voice.open();
        else voice.close();
        return null;
      case "upload":
        state.show({ type: "upload" });
        return say("Silakan pilih berkasnya.", "Please choose the file.");
      case "set_theme":
        setTheme(action.theme);
        return action.theme === "dark" ? say("Mode gelap aktif.", "Dark mode is on.") : say("Mode terang aktif.", "Light mode is on.");
    }
  } catch (error) {
    showError(error);
    return (error as Error).message;
  }
}

async function latestDocument(): Promise<DocumentItem | undefined> {
  const time = (d: DocumentItem) => new Date(d.lastOpenedAt ?? d.createdAt).getTime();
  return (await api<DocumentItem[]>("documents")).sort((a, b) => time(b) - time(a))[0];
}

function nothingYet() {
  const text = say("Belum ada dokumen yang siap. Unggah satu dulu, ya.", "There is no document ready yet. Upload one first.");
  useJarvis.getState().show({ type: "upload" });
  useJarvis.getState().toast({ tone: "info", text });
  return text;
}

/** Reads what is open: a study material from its current section, otherwise the document's latest summary, otherwise the page. */
async function startReading(): Promise<string | void> {
  const { context } = useJarvis.getState();
  let artifactId = context.artifactId;
  if (!artifactId) {
    const document = await currentDocument();
    const materials = (await api<ArtifactItem[]>(`artifacts${document ? `?document=${document.id}` : ""}`)).filter((a) => (a.kind === "summary" || a.kind === "module") && a.status === "ready");
    artifactId = materials[0]?.id;
    if (!artifactId && document) {
      const pages = await api<{ number: number; text: string }[]>(`documents/${document.id}/pages`);
      const page = pages.find((p) => p.number === (context.page ?? 1));
      if (page?.text) return void readAloud(toSpeech(page.text), `${document.title} · ${page.number}`);
    }
  }
  if (!artifactId) return say("Belum ada rangkuman untuk dibacakan.", "There is no summary to read yet.");
  const artifact = await api<ArtifactFull>(`artifacts/${artifactId}`);
  const from = Math.max(0, artifact.sections.findIndex((s) => s.id === context.sectionId));
  const parts = artifact.sections.slice(from).flatMap((s) => [`${s.title}.`, ...toSpeech(s.content)]);
  if (!parts.length) return say("Materi ini belum berisi teks.", "This material holds no text yet.");
  void readAloud(parts, artifact.title);
}

/** Text typed or spoken to JARVIS: a known command runs at once, anything else is a question. */
export async function command(text: string): Promise<void> {
  const intent = parseIntent(text);
  if (!intent) return askJarvis(text);
  const reply = await perform(intent);
  if (reply && intent.type !== "navigate" && intent.type !== "upload") useJarvis.getState().toast({ tone: "info", text: reply });
}
