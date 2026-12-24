import type { ClientAction, FigureOrigin, FigureKind, BBox, ArtifactKind, ArtifactMode, ArtifactData, Citation, DocumentFormat, DocumentStatus, DocumentUnderstanding, FsrsState, JobConfig, JobStatus, JobStep, Lang, MessageContext, PageUnit, SnapshotSection } from "@/lib/types";

/** What the API returns, as the interface sees it (dates arrive as text). */
export interface DocumentItem {
  id: string;
  projectId: string | null;
  title: string;
  fileName: string;
  format: DocumentFormat;
  size: number;
  status: DocumentStatus;
  error: string | null;
  pageCount: number;
  pageUnit: PageUnit;
  language: string | null;
  coverKey: string | null;
  lastPage: number;
  lastOpenedAt: string | null;
  createdAt: string;
  subject: string | null;
}
export interface Figure {
  id: string;
  documentId: string;
  page: number;
  position: number;
  origin: FigureOrigin;
  storageKey: string;
  width: number;
  height: number;
  bbox: BBox | null;
  caption: string;
  kind: FigureKind | null;
  description: string | null;
  hidden: boolean;
}
export interface DocTable {
  id: string;
  page: number;
  caption: string;
  rows: string[][];
}
export interface Note {
  id: string;
  documentId: string | null;
  artifactId: string | null;
  sectionId: string | null;
  page: number | null;
  quote: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}
export interface ArtifactItem {
  id: string;
  documentId: string | null;
  projectId: string | null;
  kind: ArtifactKind;
  mode: ArtifactMode | null;
  title: string;
  language: Lang;
  status: "generating" | "ready" | "failed";
  error: string | null;
  updatedAt: string;
  createdAt: string;
  documentTitle: string | null;
  questions: number;
  nodes: number;
  cards: number;
  due: number;
  sections: number;
  lastScore: number | null;
}
export interface DocumentFull extends Omit<DocumentItem, "subject"> {
  storageKey: string;
  meta: Record<string, string>;
  understanding: DocumentUnderstanding | null;
  sections: { id: string; title: string; level: number; pageStart: number; pageEnd: number }[];
  figures: Figure[];
  tables: DocTable[];
  pages: { number: number; width: number; height: number; ocr: boolean; ocrConfidence: number | null; characters: number }[];
  artifacts: ArtifactItem[];
  notes: Note[];
}
export interface Section {
  id: string;
  artifactId: string;
  position: number;
  title: string;
  pages: number[];
  content: string;
  status: "pending" | "writing" | "ready" | "failed";
  editedByUser: boolean;
  updatedAt: string;
}
export interface FlashCard {
  id: string;
  artifactId: string;
  position: number;
  front: string;
  back: string;
  page: number | null;
  state: FsrsState;
  due: string;
}
export interface DueCard extends FlashCard {
  deck: string;
  documentId: string | null;
  unit: PageUnit;
  next: Record<1 | 2 | 3 | 4, string>;
}
export interface Attempt {
  id: string;
  answers: Record<string, number>;
  correct: number;
  total: number;
  createdAt: string;
}
export interface ArtifactFull {
  id: string;
  documentId: string | null;
  projectId: string | null;
  kind: ArtifactKind;
  mode: ArtifactMode | null;
  title: string;
  language: Lang;
  status: "generating" | "ready" | "failed";
  error: string | null;
  data: ArtifactData;
  updatedAt: string;
  sections: Section[];
  cards: FlashCard[];
  notes: Note[];
  attempts: Attempt[];
  document: { id: string; title: string; pageCount: number; pageUnit: PageUnit; format: DocumentFormat } | null;
  figures: Figure[];
}
export interface Version {
  id: string;
  label: string;
  title: string;
  snapshot: SnapshotSection[];
  createdAt: string;
}
export interface Job {
  id: string;
  kind: "pipeline" | "generate";
  documentId: string | null;
  artifactId: string | null;
  title: string;
  status: JobStatus;
  steps: JobStep[];
  config: JobConfig;
  error: string | null;
  updatedAt: string;
}
export interface Message {
  id: string;
  conversationId: string;
  role: "user" | "assistant";
  content: string;
  citations: Citation[];
  context: MessageContext | null;
  actions: ClientAction[];
  suggestions: string[];
  createdAt: string;
}
export interface Conversation {
  id: string;
  title: string;
  documentId: string | null;
  updatedAt: string;
  messages: number;
}
export interface Project {
  id: string;
  name: string;
  description: string;
  goal: string;
  archived: boolean;
  documents: number;
  artifacts: number;
  pages: number;
  pagesRead: number;
  cards: number;
  cardsLearned: number;
  cardsDue: number;
  updatedAt: string;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

const offline = () =>
  document.documentElement.lang === "en" ? "JARVIS cannot be reached. Check the connection or the server." : "JARVIS tidak terjangkau. Periksa koneksi atau servernya.";

async function toError(response: Response): Promise<ApiError> {
  const json = (await response.json().catch(() => null)) as { error?: { code: string; message: string } } | null;
  if (response.status === 401 && json?.error?.code === "signed_out") location.assign(`/login?next=${encodeURIComponent(location.pathname)}`);
  return new ApiError(response.status, json?.error?.code ?? "unknown", json?.error?.message ?? `${response.status} ${response.statusText}`);
}

export async function request(path: string, init: { method?: string; json?: unknown; signal?: AbortSignal; body?: BodyInit; headers?: Record<string, string> } = {}): Promise<Response> {
  const response = await fetch(`/api/${path}`, {
    method: init.method ?? (init.json !== undefined ? "POST" : "GET"),
    headers: { ...(init.json !== undefined ? { "Content-Type": "application/json" } : {}), ...init.headers },
    body: init.json !== undefined ? JSON.stringify(init.json) : init.body,
    signal: init.signal,
  }).catch((error: Error) => {
    if (error.name === "AbortError") throw error;
    throw new ApiError(0, "offline", offline());
  });
  if (!response.ok) throw await toError(response);
  return response;
}

export const api = async <T = { ok: true }>(path: string, init?: Parameters<typeof request>[1]): Promise<T> => (await request(path, init)).json() as Promise<T>;
export const fetcher = <T>(path: string) => api<T>(path);

/** Reads a server-sent event stream. An `error` event becomes an exception. */
export async function stream<E extends { type: string }>(path: string, json: unknown, onEvent: (event: E) => void, signal?: AbortSignal): Promise<void> {
  const response = await request(path, { json, signal });
  const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += value;
    const parts = buffer.split("\n\n");
    buffer = parts.pop()!;
    for (const part of parts) {
      if (!part.startsWith("data: ")) continue;
      const event = JSON.parse(part.slice(6)) as E | { type: "error"; code: string; message: string };
      if (event.type === "error") throw new ApiError(500, (event as { code: string }).code, (event as { message: string }).message);
      onEvent(event as E);
    }
  }
}

export const fileUrl = (key: string, download?: string) => `/api/files/${key.split("/").map(encodeURIComponent).join("/")}${download ? `?name=${encodeURIComponent(download)}` : ""}`;

/** Upload with progress, which fetch cannot report. */
export function upload(file: File, query: Record<string, string | undefined>, onProgress: (fraction: number) => void, signal: AbortSignal) {
  return new Promise<{ document: DocumentItem; duplicate: boolean; job: Job | null }>((resolve, reject) => {
    const params = new URLSearchParams({ name: file.name });
    for (const [key, value] of Object.entries(query)) if (value) params.set(key, value);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/documents?${params}`);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onerror = () => reject(new ApiError(0, "offline", offline()));
    xhr.onabort = () => reject(new DOMException("aborted", "AbortError"));
    xhr.onload = () => {
      const json = JSON.parse(xhr.responseText || "null") as { error?: { code: string; message: string } };
      if (xhr.status < 300) resolve(json as never);
      else reject(new ApiError(xhr.status, json?.error?.code ?? "unknown", json?.error?.message ?? xhr.statusText));
    };
    signal.addEventListener("abort", () => xhr.abort());
    xhr.send(file);
  });
}
