import type { BetaTool } from "@anthropic-ai/sdk/resources/beta/messages/messages";
import { z } from "zod";
import { FIGURE_KINDS } from "@/lib/types";

/**
 * Structured results arrive as calls to these tools. The list is identical in
 * every document request, because changing it would discard the cached
 * document and make each quiz or mind map pay for the whole book again.
 */
const page = z.int().describe("Page number from the <page n> tags; 0 when no single page fits");

export const planSchema = z.object({
  title: z.string().describe("Title of the finished text, without the word 'summary'"),
  sections: z.array(
    z.object({
      title: z.string(),
      brief: z.string().describe("What this section must cover and how it connects to its neighbours, 1-3 sentences"),
      pages: z.array(z.int()).describe("Every source page this section draws on"),
      figure_ids: z.array(z.string()).describe("Ids of original figures to show here; each figure in one section only"),
    }),
  ),
});

export const understandingSchema = z.object({
  subject: z.string().describe("Field and topic in a few words"),
  synopsis: z.string().describe("What the whole document argues or teaches, 4-7 sentences"),
  outline: z.array(
    z.object({ title: z.string(), page_start: z.int(), page_end: z.int(), gist: z.string().describe("1-2 sentences") }),
  ),
  key_concepts: z.array(z.object({ name: z.string(), gist: z.string().describe("One sentence"), page })),
  questions: z.array(z.string()).describe("4 questions a curious student would ask about this document"),
});

export const flashcardsSchema = z.object({
  title: z.string(),
  cards: z.array(z.object({ front: z.string(), back: z.string(), page })),
});

export const quizSchema = z.object({
  title: z.string(),
  questions: z.array(
    z.object({
      type: z.enum(["case", "concept"]),
      stem: z.string(),
      correct: z.string(),
      distractors: z.array(z.string()).describe("Exactly 4 wrong options, each plausible and similar in length to the correct one"),
      explanation: z.string().describe("Why the answer is right and why the tempting options are wrong"),
      page,
    }),
  ),
});

export const mindmapSchema = z.object({
  title: z.string().describe("Label of the centre, at most 5 words"),
  nodes: z.array(
    z.object({
      id: z.string().describe("Short unique id such as n1"),
      parent: z.string().describe("Id of the parent node; empty string when attached to the centre"),
      label: z.string().describe("At most 6 words"),
      note: z.string().describe("One sentence that explains the node"),
      page,
    }),
  ),
});

export const CONCEPT_KINDS = ["structure", "process", "function", "condition", "substance", "method", "principle", "concept"] as const;
export const RELATION_TYPES = ["causes", "part_of", "regulates", "requires", "leads_to", "contrasts_with", "example_of", "related_to"] as const;

export const conceptsSchema = z.object({
  concepts: z.array(
    z.object({
      name: z.string(),
      aliases: z.array(z.string()).describe("Other names, abbreviations and translations of the same thing"),
      kind: z.enum(CONCEPT_KINDS),
      definition: z.string().describe("1-2 sentences based on the document"),
      pages: z.array(z.int()),
    }),
  ),
  relations: z.array(
    z.object({
      from: z.string().describe("Concept name exactly as listed"),
      to: z.string().describe("Concept name exactly as listed"),
      type: z.enum(RELATION_TYPES),
      explanation: z.string().describe("One sentence that says why they are connected"),
      page,
    }),
  ),
});

export const figuresSchema = z.object({
  figures: z.array(
    z.object({
      id: z.string(),
      kind: z.enum(FIGURE_KINDS).describe("'decorative' for logos, ornaments and backgrounds without teaching value"),
      description: z.string().describe("What the picture shows, naming visible labels, 1-3 sentences"),
    }),
  ),
});

const define = (name: string, description: string, schema: z.ZodType): BetaTool => {
  const { $schema: _drop, ...input_schema } = z.toJSONSchema(schema) as BetaTool.InputSchema & { $schema?: string };
  return { name, description, input_schema: withoutBounds(input_schema) as BetaTool.InputSchema, strict: true, eager_input_streaming: true };
};

/** z.int() adds safe-integer bounds, which strict schemas do not accept. */
function withoutBounds(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(withoutBounds);
  if (!node || typeof node !== "object") return node;
  return Object.fromEntries(
    Object.entries(node)
      .filter(([key]) => key !== "minimum" && key !== "maximum")
      .map(([key, value]) => [key, withoutBounds(value)]),
  );
}

export const SUBMIT = {
  plan: { name: "submit_plan", schema: planSchema },
  understanding: { name: "submit_understanding", schema: understandingSchema },
  flashcards: { name: "submit_flashcards", schema: flashcardsSchema },
  quiz: { name: "submit_quiz", schema: quizSchema },
  mindmap: { name: "submit_mindmap", schema: mindmapSchema },
  concepts: { name: "submit_concepts", schema: conceptsSchema },
  figures: { name: "submit_figures", schema: figuresSchema },
} as const;
export type SubmitKey = keyof typeof SUBMIT;
export type Submitted<K extends SubmitKey> = z.output<(typeof SUBMIT)[K]["schema"]>;

const DESCRIPTIONS: Record<SubmitKey, string> = {
  plan: "Hand in the section plan of a study text.",
  understanding: "Hand in the reading notes on a whole document.",
  flashcards: "Hand in a finished set of flashcards.",
  quiz: "Hand in a finished set of multiple-choice questions.",
  mindmap: "Hand in a finished mind map.",
  concepts: "Hand in the concepts and relations found in a document.",
  figures: "Hand in the classification of a batch of figures.",
};

export const DOCUMENT_TOOLS: BetaTool[] = (Object.keys(SUBMIT) as SubmitKey[]).map((key) =>
  define(SUBMIT[key].name, `${DESCRIPTIONS[key]} Call it only when the task names it.`, SUBMIT[key].schema),
);
