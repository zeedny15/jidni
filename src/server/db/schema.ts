import { sql } from "drizzle-orm";
import {
  boolean,
  customType,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import type {
  ArtifactData,
  ArtifactKind,
  ArtifactMode,
  BBox,
  Citation,
  ClientAction,
  DocumentStatus,
  DocumentUnderstanding,
  FigureKind,
  FigureOrigin,
  FsrsState,
  JobConfig,
  JobStatus,
  JobStep,
  MessageContext,
  PageUnit,
  SnapshotSection,
} from "@/lib/types";

/** pgvector without a fixed dimension, so the embedding provider can change. */
const vector = customType<{ data: number[]; driverData: string }>({
  dataType: () => "vector",
  toDriver: (value) => `[${value.join(",")}]`,
  fromDriver: (value) => JSON.parse(value) as number[],
});
const tsvector = customType<{ data: string }>({ dataType: () => "tsvector" });

const created = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updated = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: updated(),
});

export const projects = pgTable("projects", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  goal: text("goal").notNull().default(""),
  archived: boolean("archived").notNull().default(false),
  createdAt: created(),
  updatedAt: updated(),
});

export const documents = pgTable(
  "documents",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id").references(() => projects.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    fileName: text("file_name").notNull(),
    format: text("format").$type<"pdf" | "docx" | "pptx" | "text" | "image">().notNull(),
    mime: text("mime").notNull(),
    size: integer("size").notNull(),
    sha256: text("sha256").notNull(),
    storageKey: text("storage_key").notNull(),
    coverKey: text("cover_key"),
    status: text("status").$type<DocumentStatus>().notNull().default("processing"),
    pageCount: integer("page_count").notNull().default(0),
    pageUnit: text("page_unit").$type<PageUnit>().notNull().default("page"),
    language: text("language"),
    meta: jsonb("meta").$type<Record<string, string>>().notNull().default({}),
    understanding: jsonb("understanding").$type<DocumentUnderstanding>(),
    error: text("error"),
    lastPage: integer("last_page").notNull().default(1),
    lastOpenedAt: timestamp("last_opened_at", { withTimezone: true }),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("documents_opened_idx").on(t.lastOpenedAt), index("documents_sha_idx").on(t.sha256)],
);

export const pages = pgTable(
  "pages",
  {
    id: text("id").primaryKey(),
    documentId: text("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    number: integer("number").notNull(),
    text: text("text").notNull().default(""),
    width: doublePrecision("width").notNull().default(0),
    height: doublePrecision("height").notNull().default(0),
    ocr: boolean("ocr").notNull().default(false),
    ocrConfidence: doublePrecision("ocr_confidence"),
    needsOcr: boolean("needs_ocr").notNull().default(false),
    headings: jsonb("headings").$type<{ text: string; level: number }[]>().notNull().default([]),
  },
  (t) => [uniqueIndex("pages_doc_number_idx").on(t.documentId, t.number)],
);

export const docSections = pgTable(
  "doc_sections",
  {
    id: text("id").primaryKey(),
    documentId: text("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    title: text("title").notNull(),
    level: integer("level").notNull(),
    pageStart: integer("page_start").notNull(),
    pageEnd: integer("page_end").notNull(),
  },
  (t) => [index("doc_sections_doc_idx").on(t.documentId, t.position)],
);

export const figures = pgTable(
  "figures",
  {
    id: text("id").primaryKey(),
    documentId: text("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    page: integer("page").notNull(),
    position: integer("position").notNull(),
    origin: text("origin").$type<FigureOrigin>().notNull(),
    storageKey: text("storage_key").notNull(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    bbox: jsonb("bbox").$type<BBox>(),
    caption: text("caption").notNull().default(""),
    kind: text("kind").$type<FigureKind>(),
    description: text("description"),
    hidden: boolean("hidden").notNull().default(false),
  },
  (t) => [index("figures_doc_idx").on(t.documentId, t.page)],
);

export const docTables = pgTable(
  "doc_tables",
  {
    id: text("id").primaryKey(),
    documentId: text("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    page: integer("page").notNull(),
    position: integer("position").notNull(),
    caption: text("caption").notNull().default(""),
    rows: jsonb("rows").$type<string[][]>().notNull(),
  },
  (t) => [index("doc_tables_doc_idx").on(t.documentId, t.page)],
);

export const chunks = pgTable(
  "chunks",
  {
    id: text("id").primaryKey(),
    documentId: text("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    page: integer("page").notNull(),
    heading: text("heading").notNull().default(""),
    content: text("content").notNull(),
    embedding: vector("embedding"),
    embeddingModel: text("embedding_model"),
    search: tsvector("search").generatedAlwaysAs(
      sql`setweight(to_tsvector('simple', heading), 'A') || to_tsvector('simple', content) || to_tsvector('indonesian', content) || to_tsvector('english', content)`,
    ),
  },
  (t) => [index("chunks_doc_idx").on(t.documentId, t.position), index("chunks_search_idx").using("gin", t.search)],
);

export const artifacts = pgTable(
  "artifacts",
  {
    id: text("id").primaryKey(),
    documentId: text("document_id").references(() => documents.id, { onDelete: "set null" }),
    projectId: text("project_id").references(() => projects.id, { onDelete: "set null" }),
    kind: text("kind").$type<ArtifactKind>().notNull(),
    mode: text("mode").$type<ArtifactMode>(),
    title: text("title").notNull(),
    language: text("language").notNull().default("id"),
    status: text("status").$type<"generating" | "ready" | "failed">().notNull().default("generating"),
    error: text("error"),
    data: jsonb("data").$type<ArtifactData>().notNull().default({}),
    model: text("model"),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("artifacts_doc_idx").on(t.documentId), index("artifacts_updated_idx").on(t.updatedAt)],
);

export const sections = pgTable(
  "sections",
  {
    id: text("id").primaryKey(),
    artifactId: text("artifact_id")
      .notNull()
      .references(() => artifacts.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    title: text("title").notNull(),
    brief: text("brief").notNull().default(""),
    pages: jsonb("pages").$type<number[]>().notNull().default([]),
    content: text("content").notNull().default(""),
    status: text("status").$type<"pending" | "writing" | "ready" | "failed">().notNull().default("pending"),
    editedByUser: boolean("edited_by_user").notNull().default(false),
    updatedAt: updated(),
  },
  (t) => [index("sections_artifact_idx").on(t.artifactId, t.position)],
);

export const versions = pgTable(
  "versions",
  {
    id: text("id").primaryKey(),
    artifactId: text("artifact_id")
      .notNull()
      .references(() => artifacts.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    title: text("title").notNull(),
    snapshot: jsonb("snapshot").$type<SnapshotSection[]>().notNull(),
    createdAt: created(),
  },
  (t) => [index("versions_artifact_idx").on(t.artifactId, t.createdAt)],
);

export const cards = pgTable(
  "cards",
  {
    id: text("id").primaryKey(),
    artifactId: text("artifact_id")
      .notNull()
      .references(() => artifacts.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    front: text("front").notNull(),
    back: text("back").notNull(),
    page: integer("page"),
    state: jsonb("state").$type<FsrsState>().notNull(),
    due: timestamp("due", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("cards_artifact_idx").on(t.artifactId, t.position), index("cards_due_idx").on(t.due)],
);

export const reviews = pgTable(
  "reviews",
  {
    id: text("id").primaryKey(),
    cardId: text("card_id")
      .notNull()
      .references(() => cards.id, { onDelete: "cascade" }),
    rating: integer("rating").notNull(),
    createdAt: created(),
  },
  (t) => [index("reviews_created_idx").on(t.createdAt)],
);

export const attempts = pgTable(
  "attempts",
  {
    id: text("id").primaryKey(),
    artifactId: text("artifact_id")
      .notNull()
      .references(() => artifacts.id, { onDelete: "cascade" }),
    answers: jsonb("answers").$type<Record<string, number>>().notNull(),
    correct: integer("correct").notNull(),
    total: integer("total").notNull(),
    createdAt: created(),
  },
  (t) => [index("attempts_artifact_idx").on(t.artifactId, t.createdAt)],
);

export const notes = pgTable(
  "notes",
  {
    id: text("id").primaryKey(),
    documentId: text("document_id").references(() => documents.id, { onDelete: "cascade" }),
    artifactId: text("artifact_id").references(() => artifacts.id, { onDelete: "cascade" }),
    sectionId: text("section_id"),
    page: integer("page"),
    quote: text("quote").notNull().default(""),
    content: text("content").notNull(),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("notes_doc_idx").on(t.documentId), index("notes_artifact_idx").on(t.artifactId)],
);

export const conversations = pgTable(
  "conversations",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    documentId: text("document_id").references(() => documents.id, { onDelete: "set null" }),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("conversations_updated_idx").on(t.updatedAt)],
);

export const messages = pgTable(
  "messages",
  {
    id: text("id").primaryKey(),
    conversationId: text("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    role: text("role").$type<"user" | "assistant">().notNull(),
    content: text("content").notNull(),
    citations: jsonb("citations").$type<Citation[]>().notNull().default([]),
    context: jsonb("context").$type<MessageContext>(),
    actions: jsonb("actions").$type<ClientAction[]>().notNull().default([]),
    suggestions: jsonb("suggestions").$type<string[]>().notNull().default([]),
    error: text("error"),
    createdAt: created(),
  },
  (t) => [index("messages_conversation_idx").on(t.conversationId, t.createdAt)],
);

export const concepts = pgTable(
  "concepts",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    norm: text("norm").notNull(),
    aliases: jsonb("aliases").$type<string[]>().notNull().default([]),
    definition: text("definition").notNull().default(""),
    kind: text("kind").notNull().default("concept"),
    createdAt: created(),
  },
  (t) => [uniqueIndex("concepts_norm_idx").on(t.norm)],
);

export const mentions = pgTable(
  "mentions",
  {
    id: text("id").primaryKey(),
    conceptId: text("concept_id")
      .notNull()
      .references(() => concepts.id, { onDelete: "cascade" }),
    documentId: text("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    pages: jsonb("pages").$type<number[]>().notNull(),
  },
  (t) => [uniqueIndex("mentions_unique_idx").on(t.conceptId, t.documentId)],
);

export const relations = pgTable(
  "relations",
  {
    id: text("id").primaryKey(),
    fromId: text("from_id")
      .notNull()
      .references(() => concepts.id, { onDelete: "cascade" }),
    toId: text("to_id")
      .notNull()
      .references(() => concepts.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    explanation: text("explanation").notNull().default(""),
    documentId: text("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    page: integer("page"),
  },
  (t) => [index("relations_from_idx").on(t.fromId), index("relations_to_idx").on(t.toId)],
);

export const jobs = pgTable(
  "jobs",
  {
    id: text("id").primaryKey(),
    kind: text("kind").$type<"pipeline" | "generate">().notNull(),
    documentId: text("document_id").references(() => documents.id, { onDelete: "cascade" }),
    artifactId: text("artifact_id").references(() => artifacts.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    status: text("status").$type<JobStatus>().notNull().default("queued"),
    steps: jsonb("steps").$type<JobStep[]>().notNull(),
    config: jsonb("config").$type<JobConfig>().notNull(),
    error: text("error"),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("jobs_status_idx").on(t.status), index("jobs_updated_idx").on(t.updatedAt)],
);

export const aiUsage = pgTable(
  "ai_usage",
  {
    id: text("id").primaryKey(),
    task: text("task").notNull(),
    model: text("model").notNull(),
    inputTokens: integer("input_tokens").notNull(),
    outputTokens: integer("output_tokens").notNull(),
    cacheReadTokens: integer("cache_read_tokens").notNull(),
    cacheWriteTokens: integer("cache_write_tokens").notNull(),
    durationMs: integer("duration_ms").notNull(),
    createdAt: created(),
  },
  (t) => [index("ai_usage_created_idx").on(t.createdAt)],
);
