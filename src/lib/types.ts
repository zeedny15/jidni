/** Types shared by the server, the API and the interface. */

export type Lang = "id" | "en";
export type PageUnit = "page" | "slide" | "section";
export type DocumentStatus = "processing" | "ready" | "failed";
export type DocumentFormat = "pdf" | "docx" | "pptx" | "text" | "image";

/** embedded = a picture stored in the file; region = a crop of the rendered page (vector art). */
export type FigureOrigin = "embedded" | "region";
export const FIGURE_KINDS = [
  "anatomy",
  "histology",
  "pathology",
  "radiology",
  "diagram",
  "chart",
  "table",
  "illustration",
  "photo",
  "decorative",
] as const;
export type FigureKind = (typeof FIGURE_KINDS)[number];

/** Normalised to the page: 0–1, origin top left. */
export interface BBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface DocumentUnderstanding {
  subject: string;
  synopsis: string;
  outline: { title: string; pageStart: number; pageEnd: number; gist: string }[];
  keyConcepts: { name: string; gist: string; page: number }[];
  questions: string[];
}

export const ARTIFACT_MODES = ["comprehensive", "narrative", "deep", "exam", "condensed"] as const;
export type ArtifactMode = (typeof ARTIFACT_MODES)[number];
export type ArtifactKind = "summary" | "module" | "flashcards" | "quiz" | "mindmap";

export interface MindNode {
  id: string;
  parentId: string | null;
  label: string;
  note: string;
  page: number | null;
}

export interface QuizQuestion {
  id: string;
  type: "case" | "concept";
  stem: string;
  options: string[];
  answer: number;
  explanation: string;
  page: number | null;
}

export interface ArtifactData {
  nodes?: MindNode[];
  questions?: QuizQuestion[];
}

export interface FsrsState {
  due: string;
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  learning_steps: number;
  reps: number;
  lapses: number;
  state: number;
  last_review?: string;
}

export interface SnapshotSection {
  id: string;
  title: string;
  content: string;
  brief: string;
  pages: number[];
  editedByUser: boolean;
}

/** A verified pointer to a page of a stored document. */
export interface Citation {
  documentId: string;
  title: string;
  page: number;
  unit: PageUnit;
  quote: string;
}

export interface MessageContext {
  documentId?: string;
  documentTitle?: string;
  page?: number;
  selection?: string;
  artifactId?: string;
  artifactTitle?: string;
  sectionId?: string;
  sectionTitle?: string;
}

export const DESTINATIONS = [
  "command-center",
  "assistant",
  "intelligence",
  "library",
  "studio",
  "graph",
  "projects",
  "settings",
] as const;
export type Destination = (typeof DESTINATIONS)[number];

/** Everything JARVIS can do in the interface, whether asked by voice, text or the model. */
export type ClientAction =
  | { type: "navigate"; to: Destination }
  | { type: "open_document"; documentId?: string; page?: number }
  | { type: "open_artifact"; artifactId: string }
  | { type: "go_to_page"; page: number }
  | { type: "generate_text"; mode: ArtifactMode | "module"; documentId?: string; focus?: string }
  | { type: "generate_quiz"; count?: number; documentId?: string; focus?: string }
  | { type: "generate_flashcards"; count?: number; documentId?: string; focus?: string }
  | { type: "generate_mindmap"; documentId?: string }
  | { type: "explain_selection" }
  | { type: "read_aloud" }
  | { type: "stop_speaking" }
  | { type: "continue_conversation" }
  | { type: "new_conversation" }
  | { type: "voice_mode"; on: boolean }
  | { type: "upload" }
  | { type: "set_theme"; theme: "light" | "dark" };

export type JobStatus = "queued" | "running" | "awaiting" | "blocked" | "done" | "failed" | "cancelled";

export const PIPELINE_STEPS = [
  "extract",
  "ocr",
  "structure",
  "index",
  "figures",
  "analyze",
  "comprehensive",
  "narrative",
  "mindmap",
  "flashcards",
  "quiz",
  "graph",
] as const;
export type PipelineStep = (typeof PIPELINE_STEPS)[number];

/** Steps the owner can switch on or off; the first four always run. */
export const OPTIONAL_STEPS = PIPELINE_STEPS.slice(4) as PipelineStep[];

export interface JobStep {
  key: PipelineStep | "generate";
  status: "pending" | "running" | "awaiting" | "done" | "skipped" | "failed";
  progress?: number;
  detail?: string;
  error?: string;
  startedAt?: string;
  finishedAt?: string;
  artifactId?: string;
}

/** The two points where semi-automatic mode waits for the owner. */
export type JobGate = "analyze" | "generate";

export interface JobConfig {
  mode: "auto" | "semi";
  language: OutputLanguage;
  cardCount: number;
  quizCount: number;
  /** What the owner asked the result to concentrate on. */
  focus?: string;
  /** Gates the owner has already approved. */
  approved: JobGate[];
}

/** "document" follows the language of the source. */
export type OutputLanguage = Lang | "document";

export interface WorkflowSettings {
  mode: "auto" | "semi";
  steps: PipelineStep[];
  language: OutputLanguage;
  cardCount: number;
  quizCount: number;
}

export interface VoiceSettings {
  recognition: "browser" | "openai" | "elevenlabs";
  synthesis: "browser" | "openai" | "elevenlabs";
  locale: "id-ID" | "en-US";
  rate: number;
  browserVoice: string;
  handsFree: boolean;
}

export type SearchMode = "local" | "voyage" | "openai" | "off";

export interface ServiceStatus {
  ai: { configured: boolean; source: "environment" | "vault" | null; model: string; hint: string | null };
  search: { mode: SearchMode; model: string | null; state: "ready" | "loading" | "unavailable" | "off"; detail: string | null };
  voice: { openai: boolean; elevenlabs: boolean };
  storage: { kind: "local" | "s3"; detail: string };
  database: { kind: "embedded" | "postgres"; detail: string };
  /** The private address for the owner's other devices, once the launcher has set it up. */
  link: string | null;
}
