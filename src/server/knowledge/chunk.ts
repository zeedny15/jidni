export interface PageText {
  number: number;
  text: string;
  headings: { text: string; level: number }[];
}

export interface Chunk {
  page: number;
  heading: string;
  content: string;
}

const TARGET = 900;
const LIMIT = 1300;

/** Splits text into passages that never cross a page, so every passage has one exact page number. */
export function chunkPages(pages: PageText[]): Chunk[] {
  const chunks: Chunk[] = [];
  let heading = "";
  for (const page of pages) {
    let buffer = "";
    const flush = () => {
      if (buffer.trim().length > 20) chunks.push({ page: page.number, heading, content: buffer.trim() });
      buffer = "";
    };
    for (const block of page.text.split(/\n{2,}/).flatMap(splitLong)) {
      const title = page.headings.find((h) => h.text === block);
      if (title) {
        flush();
        heading = title.text;
        continue;
      }
      if (buffer && buffer.length + block.length > TARGET) flush();
      buffer += (buffer ? "\n\n" : "") + block;
    }
    flush();
  }
  return chunks;
}

function splitLong(block: string): string[] {
  if (block.length <= LIMIT) return [block];
  const parts: string[] = [];
  let current = "";
  for (const sentence of block.split(/(?<=[.!?;])\s+/)) {
    if (current && current.length + sentence.length > TARGET) {
      parts.push(current);
      current = "";
    }
    current += (current ? " " : "") + sentence;
    while (current.length > LIMIT) {
      parts.push(current.slice(0, TARGET));
      current = current.slice(TARGET);
    }
  }
  if (current) parts.push(current);
  return parts;
}
