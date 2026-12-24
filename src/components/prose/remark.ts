import type { Blockquote, Paragraph, PhrasingContent, Root, RootContent } from "mdast";
import { visit } from "unist-util-visit";

const TOKENS = /\[\[figure:([\w-]+)\]\]|\[p:(\d+)(?:-(\d+))?\]|\[\[cite:(\d+)\]\]/g;
const CALLOUT = /^\[!(TIP|IMPORTANT|WARNING|NOTE|CAUTION)\][ \t]*\n?/i;

type Custom = { type: string; data: { hName: string; hProperties: Record<string, string>; hChildren?: unknown[] }; children: PhrasingContent[] };
const element = (name: string, properties: Record<string, string>): PhrasingContent => ({ type: "emphasis", data: { hName: name, hProperties: properties }, children: [] }) as unknown as PhrasingContent;

/** Turns JARVIS marks into elements: original figures, page marks, citations and callouts. */
export function remarkJarvis() {
  return (tree: Root) => {
    visit(tree, "blockquote", (node: Blockquote) => {
      const first = node.children[0];
      const text = first?.type === "paragraph" ? first.children[0] : undefined;
      if (text?.type !== "text") return;
      const match = CALLOUT.exec(text.value);
      if (!match) return;
      text.value = text.value.slice(match[0].length);
      if (!text.value) (first as Paragraph).children.shift();
      if (!(first as Paragraph).children.length) node.children.shift();
      node.data = { hName: "x-callout", hProperties: { kind: match[1]!.toLowerCase() } } as Blockquote["data"];
    });
    visit(tree, "text", (node, index, parent) => {
      if (!parent || index === undefined || !node.value.includes("[")) return;
      const parts: PhrasingContent[] = [];
      let last = 0;
      for (const m of node.value.matchAll(TOKENS)) {
        const before = node.value.slice(last, m.index);
        if (before) parts.push({ type: "text", value: before });
        if (m[1]) parts.push(element("x-figure", { id: m[1] }));
        else if (m[2]) parts.push(element("x-page", { from: m[2], ...(m[3] ? { to: m[3] } : {}) }));
        else parts.push(element("x-cite", { n: m[4]! }));
        last = m.index + m[0].length;
      }
      if (!parts.length) return;
      if (last < node.value.length) parts.push({ type: "text", value: node.value.slice(last) });
      parent.children.splice(index, 1, ...(parts as never[]));
      return index + parts.length;
    });
    // A figure is a block: lift it out of the paragraph that holds only it.
    visit(tree, "paragraph", (node: Paragraph, index, parent) => {
      if (!parent || index === undefined) return;
      const real = node.children.filter((c) => !(c.type === "text" && !c.value.trim()));
      const isFigure = (c: PhrasingContent) => (c as unknown as Custom).data?.hName === "x-figure";
      if (!real.some(isFigure)) return;
      const blocks: RootContent[] = [];
      let run: PhrasingContent[] = [];
      const flush = () => {
        if (run.some((c) => c.type !== "text" || c.value.trim())) blocks.push({ type: "paragraph", children: run });
        run = [];
      };
      for (const child of node.children) {
        if (isFigure(child)) {
          flush();
          blocks.push(child as unknown as RootContent);
        } else run.push(child);
      }
      flush();
      parent.children.splice(index, 1, ...(blocks as never[]));
      return index + blocks.length;
    });
  };
}
