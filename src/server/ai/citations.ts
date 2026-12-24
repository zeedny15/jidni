import type { BetaRawMessageStreamEvent, BetaSearchResultBlockParam } from "@anthropic-ai/sdk/resources/beta/messages/messages";
import type { Citation, PageUnit } from "@/lib/types";

export interface CitablePassage {
  documentId: string;
  title: string;
  unit: PageUnit;
  page: number;
  content: string;
}

const sourceOf = (p: Pick<CitablePassage, "documentId" | "page">) => `jarvis://${p.documentId}/${p.page}`;

/** Passages in the form Claude can cite, one block per passage and page. */
export const passageBlocks = (passages: CitablePassage[]): BetaSearchResultBlockParam[] =>
  passages.map((p) => ({
    type: "search_result",
    source: sourceOf(p),
    title: `${p.title}, ${p.unit} ${p.page}`,
    content: [{ type: "text", text: p.content }],
    citations: { enabled: true },
  }));

/**
 * Turns API citations into [[cite:n]] marks behind the sentence they support.
 * Only passages that were really handed to the model can be cited; anything
 * else is dropped.
 */
export class CitationWriter {
  private readonly known = new Map<string, CitablePassage>();
  private readonly citations: Citation[] = [];
  private text = "";
  private held = "";
  private pending: number[] = [];

  constructor(
    passages: CitablePassage[],
    private readonly emit: (delta: string) => void,
  ) {
    this.allow(passages);
  }

  allow(passages: CitablePassage[]) {
    for (const p of passages) if (!this.known.has(sourceOf(p))) this.known.set(sourceOf(p), p);
  }

  handle(event: BetaRawMessageStreamEvent) {
    if (event.type === "content_block_start" && event.content_block.type === "text") {
      this.pending = [];
    } else if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
      this.push(event.delta.text);
    } else if (event.type === "content_block_delta" && event.delta.type === "citations_delta") {
      const cited = event.delta.citation;
      if (cited.type === "search_result_location") this.cite(cited.source, cited.cited_text);
    } else if (event.type === "content_block_stop" && this.pending.length) {
      const marks = [...new Set(this.pending)].map((n) => `[[cite:${n}]]`).join("");
      const gap = this.held;
      this.held = "";
      this.send(marks);
      this.held = gap;
      this.pending = [];
    }
  }

  /** Whitespace at the end is held back, so marks sit directly behind the sentence. */
  private push(delta: string) {
    const all = this.held + delta;
    const body = all.trimEnd();
    this.held = all.slice(body.length);
    if (body) this.send(body);
  }

  private send(part: string) {
    this.text += part;
    this.emit(part);
  }

  private cite(source: string, quote: string) {
    const passage = this.known.get(source);
    if (!passage) return;
    let index = this.citations.findIndex((c) => c.documentId === passage.documentId && c.page === passage.page);
    if (index < 0) {
      const { documentId, title, page, unit } = passage;
      index = this.citations.push({ documentId, title, page, unit, quote: quote.replace(/\s+/g, " ").trim().slice(0, 320) }) - 1;
    }
    this.pending.push(index + 1);
  }

  /** Starts a new paragraph, for text that continues after a tool call. */
  paragraph() {
    if (this.text) this.held = "\n\n";
  }

  result(): { text: string; citations: Citation[] } {
    return { text: this.text, citations: this.citations };
  }
}
