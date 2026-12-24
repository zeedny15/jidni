import type { MindNode } from "@/lib/types";

export interface Placed {
  node: MindNode;
  x: number;
  y: number;
  width: number;
  height: number;
  depth: number;
  /** 1 grows to the right, -1 to the left. */
  side: 1 | -1;
  /** Branch of the root it belongs to, for its colour. */
  branch: number;
  hidden: number;
}

const GAP_X = 56;
const GAP_Y = 14;
const widthAt = (depth: number) => (depth === 0 ? 230 : depth === 1 ? 210 : 200);

/** Rows a label needs, by the average width of its letters. */
const heightOf = (label: string, depth: number) => {
  const perLine = Math.floor((widthAt(depth) - 34) / (depth === 0 ? 9.4 : 7.6));
  let lines = 1;
  let used = 0;
  for (const word of label.split(/\s+/)) {
    if (used && used + word.length + 1 > perLine) {
      lines++;
      used = 0;
    }
    used += (used ? 1 : 0) + word.length;
  }
  return lines * (depth === 0 ? 24 : 20) + (depth === 0 ? 30 : 20);
};

/**
 * A tidy tree around its root. Every branch gets exactly the height its open
 * parts need, so nothing overlaps; wide screens use both sides of the root.
 */
export function layoutMindmap(nodes: MindNode[], closed: ReadonlySet<string>, bothSides: boolean): Placed[] {
  const root = nodes.find((n) => n.parentId === null);
  if (!root) return [];
  const children = new Map<string, MindNode[]>();
  for (const n of nodes) if (n.parentId) children.set(n.parentId, [...(children.get(n.parentId) ?? []), n]);
  const below = (id: string): number => (children.get(id) ?? []).reduce((sum, c) => sum + 1 + below(c.id), 0);
  const open = (id: string) => (closed.has(id) ? [] : (children.get(id) ?? []));
  const span = (n: MindNode, depth: number): number => {
    const kids = open(n.id);
    return Math.max(heightOf(n.label, depth), kids.reduce((sum, c) => sum + span(c, depth + 1), 0) + GAP_Y * Math.max(0, kids.length - 1));
  };
  const placed: Placed[] = [];
  const put = (n: MindNode, depth: number, side: 1 | -1, edge: number, top: number, branch: number) => {
    const width = widthAt(depth);
    const height = heightOf(n.label, depth);
    const room = span(n, depth);
    placed.push({ node: n, depth, side, branch, width, height, x: side === 1 ? edge : edge - width, y: top + (room - height) / 2, hidden: closed.has(n.id) ? below(n.id) : 0 });
    const kids = open(n.id);
    const needed = kids.reduce((sum, c) => sum + span(c, depth + 1), 0) + GAP_Y * Math.max(0, kids.length - 1);
    let y = top + (room - needed) / 2;
    for (const c of kids) {
      put(c, depth + 1, side, side === 1 ? edge + width + GAP_X : edge - width - GAP_X, y, branch);
      y += span(c, depth + 1) + GAP_Y;
    }
  };
  const width = widthAt(0);
  const height = heightOf(root.label, 0);
  placed.push({ node: root, depth: 0, side: 1, branch: -1, width, height, x: -width / 2, y: -height / 2, hidden: closed.has(root.id) ? below(root.id) : 0 });
  const branches = open(root.id).map((n, i) => ({ n, i, size: span(n, 1) + GAP_Y }));
  const half = branches.reduce((sum, b) => sum + b.size, 0) / 2;
  let used = 0;
  const right: typeof branches = [];
  const left: typeof branches = [];
  for (const b of branches) {
    (!bothSides || used < half ? right : left).push(b);
    used += b.size;
  }
  for (const [side, list] of [
    [1, right],
    [-1, left],
  ] as const) {
    let y = -(list.reduce((sum, b) => sum + b.size, 0) - GAP_Y) / 2;
    for (const b of list) {
      put(b.n, 1, side, side * (width / 2 + GAP_X), y, b.i);
      y += b.size;
    }
  }
  return placed;
}

export function boundsOf(placed: { x: number; y: number; width: number; height: number }[]) {
  const x = Math.min(...placed.map((p) => p.x));
  const y = Math.min(...placed.map((p) => p.y));
  return { x, y, width: Math.max(...placed.map((p) => p.x + p.width)) - x, height: Math.max(...placed.map((p) => p.y + p.height)) - y };
}
