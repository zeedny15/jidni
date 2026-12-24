/**
 * Pure geometry: turns positioned glyph runs and drawn paths into lines,
 * paragraphs, headings, tables and figure regions. No I/O, so it is unit-tested.
 */

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface Glyphs extends Box {
  text: string;
  size: number;
  bold: boolean;
}

export interface Line extends Box {
  text: string;
  size: number;
  bold: boolean;
  items: Glyphs[];
}

export const width = (b: Box) => b.x1 - b.x0;
export const height = (b: Box) => b.y1 - b.y0;
export const area = (b: Box) => Math.max(0, width(b)) * Math.max(0, height(b));
export const union = (a: Box, b: Box): Box => ({
  x0: Math.min(a.x0, b.x0),
  y0: Math.min(a.y0, b.y0),
  x1: Math.max(a.x1, b.x1),
  y1: Math.max(a.y1, b.y1),
});
export const inflate = (b: Box, d: number): Box => ({ x0: b.x0 - d, y0: b.y0 - d, x1: b.x1 + d, y1: b.y1 + d });
export const intersects = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
export const overlap = (a: Box, b: Box): number =>
  Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
export const clampBox = (b: Box, w: number, h: number): Box => ({
  x0: Math.max(0, b.x0),
  y0: Math.max(0, b.y0),
  x1: Math.min(w, b.x1),
  y1: Math.min(h, b.y1),
});

const isSpace = (s: string) => !s.trim();

/** Joins glyph runs that share a baseline, inserting spaces where there is a visible gap. */
export function joinRuns(items: Glyphs[]): string {
  let out = "";
  let last: Glyphs | undefined;
  for (const item of items) {
    if (last) {
      const gap = item.x0 - last.x1;
      if (gap > last.size * 0.15 && !out.endsWith(" ") && !item.text.startsWith(" ")) out += " ";
    }
    out += item.text;
    last = item;
  }
  return out.replace(/\s+/g, " ").trim();
}

const RAISED: Record<string, string> = { ...Object.fromEntries([..."0123456789+-=()n"].map((c, i) => [c, [..."⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿ"][i]!])), "−": "⁻", "–": "⁻" };

/**
 * Subscripts and superscripts are set smaller and off the baseline, so they
 * would otherwise tear a sentence apart: PaO₂, HCO₃⁻, VEP₁. They are put back
 * on the line they belong to. Raised signs and digits stay raised (10⁶ is not
 * 106); lowered ones become plain, so a search for “PaO2” finds them.
 */
export function settleScripts(glyphs: Glyphs[]): Glyphs[] {
  let base: Glyphs | undefined;
  let last: Glyphs | undefined;
  return glyphs.map((g) => {
    const baseline = (x: Glyphs) => x.y1 - x.size * 0.2;
    if (base && last && (isSpace(g.text) ? last !== base : g.size < base.size * 0.86)) {
      const gap = g.x0 - last.x1;
      const rise = (baseline(base) - baseline(g)) / base.size;
      if (isSpace(g.text)) {
        // A blank typed after an index keeps the height of that index.
        if (Math.abs(gap) < base.size * 0.35 && Math.abs(rise) < 0.75) return (last = { ...g, size: base.size, y0: base.y0, y1: base.y1 });
      } else if (gap > -base.size * 0.3 && gap < base.size * 0.35 && Math.abs(rise) > 0.03 && rise < 0.75 && rise > -0.6 && g.text.trim().length <= 12) {
        const text = g.text.trim();
        const raised = rise > 0.12 && [...text].every((c) => RAISED[c]) ? [...text].map((c) => RAISED[c]).join("") : g.text;
        last = { ...g, text: raised, size: base.size, bold: base.bold, y0: base.y0, y1: base.y1 };
        return last;
      }
    }
    if (!isSpace(g.text)) base = g;
    last = g;
    return g;
  });
}

/** Lines in the order the file writes them, which follows columns in nearly all PDFs. */
export function toLines(glyphs: Glyphs[]): Line[] {
  const lines: Line[] = [];
  let run: Glyphs[] = [];
  const flush = () => {
    const visible = run.filter((g) => !isSpace(g.text));
    if (visible.length) {
      const box = visible.map((g) => g as Box).reduce(union);
      const chars = visible.reduce((n, g) => n + g.text.length, 0);
      lines.push({
        ...box,
        items: visible,
        text: joinRuns(run),
        size: Math.max(...visible.map((g) => g.size)),
        bold: visible.reduce((n, g) => n + (g.bold ? g.text.length : 0), 0) > chars * 0.6,
      });
    }
    run = [];
  };
  for (const g of glyphs) {
    const last = run.at(-1);
    if (last) {
      const sameBaseline = Math.abs(g.y1 - last.y1) < Math.max(g.size, last.size) * 0.45;
      const jumpsBack = g.x0 < last.x0 - 2;
      const farAway = g.x0 - last.x1 > Math.max(g.size, last.size) * 2.2;
      if (!sameBaseline || jumpsBack || farAway) flush();
    }
    run.push(g);
  }
  flush();
  return lines.filter((l) => l.text);
}

/** Body text size: the size most characters are set in. */
export function bodySize(lines: Line[]): number {
  const weight = new Map<number, number>();
  for (const l of lines) {
    const size = Math.round(l.size * 2) / 2;
    weight.set(size, (weight.get(size) ?? 0) + l.text.length);
  }
  let best = 10;
  let most = 0;
  for (const [size, chars] of weight) if (chars > most) [best, most] = [size, chars];
  return best;
}

const CHAPTER = /^(bab|chapter|bagian|unit|modul|module|topik|part|lampiran|appendix)\s+([ivxlcdm]+|\d+|[a-z])\b/i;
const NUMBERED = /^(\d{1,2}(\.\d{1,2}){0,3}\.?|[A-Z]\.|[IVX]{1,5}\.)\s+\p{Lu}/u;

/** 1 = chapter, 2 = section, 3 = subsection, 0 = body text. */
export function headingLevel(line: Line, body: number): number {
  const text = line.text;
  if (text.length < 3 || text.length > 140 || !/\p{L}{2}/u.test(text)) return 0;
  if (/[.;,:]$/.test(text) && !/^\d/.test(text)) return 0;
  const ratio = line.size / body;
  if (CHAPTER.test(text) && (ratio > 1.05 || line.bold)) return 1;
  if (ratio >= 1.55) return 1;
  if (ratio >= 1.22) return 2;
  const numbered = NUMBERED.exec(text);
  if (numbered && (line.bold || ratio >= 1.08)) {
    return Math.min(3, Math.max(2, numbered[1]!.match(/\d+/g)?.length ?? 2));
  }
  if (ratio >= 1.1 && line.bold) return 3;
  return 0;
}

/** Running headers and footers repeat at the same height with only numbers changing. */
export function findRunningText(pages: { lines: Line[]; height: number }[]): Set<string> {
  const seen = new Map<string, Set<number>>();
  pages.forEach((page, index) => {
    for (const line of page.lines) {
      const y = line.y0 / page.height;
      if (y > 0.09 && y < 0.9) continue;
      const key = runningKey(line, page.height);
      seen.set(key, (seen.get(key) ?? new Set()).add(index));
    }
  });
  const need = Math.max(3, Math.ceil(pages.length * 0.25));
  return new Set([...seen].filter(([, at]) => at.size >= need).map(([key]) => key));
}
export const runningKey = (line: Line, pageHeight: number) =>
  `${Math.round((line.y0 / pageHeight) * 50)}|${line.text.replace(/\d+/g, "#").toLowerCase()}`;

/** Merges wrapped lines into paragraphs and repairs words hyphenated at line ends. */
export function toParagraphs(lines: Line[], body: number): string {
  const out: string[] = [];
  let last: Line | undefined;
  for (const line of lines) {
    const level = headingLevel(line, body);
    const prev = out.length - 1;
    const lastLevel = last ? headingLevel(last, body) : 0;
    const gap = last ? line.y0 - last.y1 : 0;
    const bullet = /^([•▪◦‣●○■□–-]|\(?\d{1,2}[.)]|\(?[a-z][.)])\s/.test(line.text);
    const continues =
      last &&
      !bullet &&
      level === lastLevel &&
      Math.abs(line.size - last.size) < 1 &&
      gap > -last.size * 0.6 &&
      gap < last.size * 0.95 &&
      (level === 0 || line.size > body * 1.05) &&
      line.x0 < last.x1;
    if (continues && prev >= 0) {
      out[prev] = /\p{L}-$/u.test(out[prev]!) && /^\p{Ll}/u.test(line.text)
        ? out[prev]!.slice(0, -1) + line.text
        : `${out[prev]} ${line.text}`;
    } else {
      out.push(line.text);
    }
    last = line;
  }
  return out.join("\n\n");
}

export const FIGURE_CAPTION = /^(gambar|gbr\.?|figure|fig\.?|bagan|diagram|skema|grafik|chart|foto|ilustrasi|illustration|plate)\s*[\dIVX]+/i;
export const TABLE_CAPTION = /^(tabel|table|tbl\.?|daftar)\s*[\dIVX]+/i;

/** The caption nearest to a region, looking below it first and then above. */
export function captionFor(region: Box, lines: Line[], pattern: RegExp, reach = 60): string {
  let best: { index: number; distance: number } | undefined;
  lines.forEach((line, index) => {
    if (!pattern.test(line.text)) return;
    if (Math.min(line.x1, region.x1) - Math.max(line.x0, region.x0) < -20) return;
    const below = line.y0 - region.y1;
    const above = region.y0 - line.y1;
    const distance = below > -14 ? Math.max(0, below) : above > -14 ? Math.max(0, above) + 8 : Infinity;
    if (distance <= reach && (!best || distance < best.distance)) best = { index, distance };
  });
  if (!best) return "";
  let text = lines[best.index]!.text;
  for (let i = best.index + 1; i < lines.length && text.length < 400; i++) {
    const [prev, next] = [lines[i - 1]!, lines[i]!];
    const gap = next.y0 - prev.y1;
    if (gap < -2 || gap > prev.size * 0.7 || Math.abs(next.size - prev.size) > 0.6) break;
    if (pattern.test(next.text) || next.bold !== prev.bold) break;
    text += ` ${next.text}`;
  }
  return text;
}

/* ---------- tables ---------- */

export interface FoundTable extends Box {
  rows: string[][];
}

const cluster = (values: number[], tolerance: number): number[] => {
  const sorted = [...values].sort((a, b) => a - b);
  const groups: number[][] = [];
  for (const v of sorted) {
    const g = groups.at(-1);
    if (g && v - g.at(-1)! <= tolerance) g.push(v);
    else groups.push([v]);
  }
  return groups.map((g) => g.reduce((a, b) => a + b, 0) / g.length);
};

interface Rules {
  horizontal: Box[];
  vertical: Box[];
}

/** Splits drawn shapes into hairlines; outlined or filled cells contribute their four edges. */
export function toRules(paths: Box[], page: { width: number; height: number }): Rules {
  const horizontal: Box[] = [];
  const vertical: Box[] = [];
  for (const p of paths) {
    const [w, h] = [width(p), height(p)];
    if (w > page.width * 0.97 && h > page.height * 0.9) continue;
    if (h <= 2.5 && w >= 14) horizontal.push(p);
    else if (w <= 2.5 && h >= 6) vertical.push(p);
    else if (w >= 14 && h >= 8 && h < page.height * 0.6) {
      horizontal.push({ ...p, y1: p.y0 }, { ...p, y0: p.y1 });
      vertical.push({ ...p, x1: p.x0 }, { ...p, x0: p.x1 });
    }
  }
  return { horizontal, vertical };
}

/** Groups hairlines that touch or are stacked over the same span into table candidates. */
function ruledRegions({ horizontal, vertical }: Rules): { box: Box; h: Box[]; v: Box[] }[] {
  const regions: { box: Box; h: Box[]; v: Box[] }[] = [];
  const add = (rule: Box, kind: "h" | "v") => {
    const near = inflate(rule, 3);
    const hits = regions.filter((r) => intersects(near, inflate(r.box, 0.5)));
    const merged = { box: rule, h: kind === "h" ? [rule] : [], v: kind === "v" ? [rule] : [] };
    for (const r of hits) {
      merged.box = union(merged.box, r.box);
      merged.h.push(...r.h);
      merged.v.push(...r.v);
      regions.splice(regions.indexOf(r), 1);
    }
    regions.push(merged);
  };
  for (const v of vertical) add(v, "v");
  for (const h of horizontal) add(h, "h");
  return regions;
}

const cellText = (glyphs: Glyphs[]) =>
  toLines([...glyphs].sort((a, b) => (Math.abs(a.y1 - b.y1) > a.size * 0.45 ? a.y1 - b.y1 : a.x0 - b.x0)))
    .map((l) => l.text)
    .join(" ")
    .replace(/(\p{L})- (\p{Ll})/gu, "$1$2")
    .trim();

const dropEmpty = (rows: string[][]): string[][] => {
  const kept = rows.filter((r) => r.some(Boolean));
  const columns = kept[0]?.map((_, c) => c).filter((c) => kept.some((r) => r[c])) ?? [];
  return kept.map((r) => columns.map((c) => r[c] ?? ""));
};

/** Tables drawn with a full grid of lines or cell backgrounds. */
function latticeTable(region: { box: Box; h: Box[]; v: Box[] }, glyphs: Glyphs[]): FoundTable | undefined {
  // Real grids have lines that run through most of the table; charts and flowcharts do not.
  const spans = (rules: Box[], at: number, low: "x0" | "y0", from: "y0" | "x0", to: "y1" | "x1", full: number) => {
    const here = rules.filter((r) => Math.abs(r[low] - at) <= 4).sort((a, b) => a[from] - b[from]);
    let covered = 0;
    let reach = -Infinity;
    for (const r of here) {
      covered += Math.max(0, r[to] - Math.max(reach, r[from]));
      reach = Math.max(reach, r[to]);
    }
    return covered > full * 0.6;
  };
  const xs = cluster(region.v.map((v) => v.x0), 4).filter((x) => spans(region.v, x, "x0", "y0", "y1", height(region.box)));
  const ys = cluster(region.h.map((h) => h.y0), 4).filter((y) => spans(region.h, y, "y0", "x0", "x1", width(region.box)));
  if (xs.length < 3 || ys.length < 3) return;
  const rows: string[][] = [];
  for (let r = 0; r < ys.length - 1; r++) {
    const row: string[] = [];
    for (let c = 0; c < xs.length - 1; c++) {
      row.push(
        cellText(
          glyphs.filter((g) => {
            const [cx, cy] = [Math.min((g.x0 + g.x1) / 2, g.x0 + 12), (g.y0 + g.y1) / 2];
            return cx >= xs[c]! && cx < xs[c + 1]! && cy >= ys[r]! && cy < ys[r + 1]!;
          }),
        ),
      );
    }
    rows.push(row);
  }
  const clean = dropEmpty(rows);
  const filled = clean.flat().filter(Boolean).length;
  if (clean.length < 2 || (clean[0]?.length ?? 0) < 2 || filled < clean.flat().length * 0.4) return;
  return { ...region.box, rows: clean };
}

/** Rows whose cells line up in columns, with no vertical lines to separate them. */
export function alignedTable(glyphs: Glyphs[]): string[][] | undefined {
  const rows: Glyphs[][] = [];
  for (const g of [...glyphs].filter((g) => !isSpace(g.text)).sort((a, b) => a.y1 - b.y1)) {
    const row = rows.at(-1);
    if (row && Math.abs(row[0]!.y1 - g.y1) < g.size * 0.5) row.push(g);
    else rows.push([g]);
  }
  if (rows.length < 3) return;
  const cells = rows.map((row) => {
    const out: Glyphs[][] = [];
    for (const g of row.sort((a, b) => a.x0 - b.x0)) {
      const cell = out.at(-1);
      if (cell && g.x0 - cell.at(-1)!.x1 < g.size * 0.9) cell.push(g);
      else out.push([g]);
    }
    return out;
  });
  // Column edges are the vertical white gaps shared by the rows.
  const spans = cells.flat().map((c) => ({ x0: c[0]!.x0, x1: c.at(-1)!.x1 }));
  const left = Math.min(...spans.map((s) => s.x0));
  const right = Math.max(...spans.map((s) => s.x1));
  const cuts: number[] = [];
  let open: number | undefined;
  for (let x = left; x <= right; x += 1) {
    const crossing = spans.filter((s) => s.x0 < x && s.x1 > x).length;
    if (crossing <= rows.length * 0.06) open ??= x;
    else if (open !== undefined) {
      if (x - open >= 5 && open > left + 4) cuts.push((open + x) / 2);
      open = undefined;
    }
  }
  if (!cuts.length || cuts.length > 11) return;
  const edges = [left - 1, ...cuts, right + 1];
  const table: string[][] = [];
  for (const row of cells) {
    const line = edges.slice(1).map((edge, c) =>
      joinRuns(row.flat().filter((g) => (g.x0 + g.x1) / 2 >= edges[c]! && (g.x0 + g.x1) / 2 < edge)),
    );
    const previous = table.at(-1);
    if (previous && table.length > 1 && !line[0] && line.some(Boolean)) {
      line.forEach((cell, c) => {
        if (cell) previous[c] = `${previous[c]} ${cell}`.trim();
      });
    } else table.push(line);
  }
  const clean = dropEmpty(table);
  if (clean.length < 2 || (clean[0]?.length ?? 0) < 2) return;
  const filled = clean.flat().filter(Boolean).length;
  return filled >= clean.flat().length * 0.55 ? clean : undefined;
}

export function findTables(
  glyphs: Glyphs[],
  lines: Line[],
  paths: (Box & { curved?: boolean })[],
  page: { width: number; height: number },
): FoundTable[] {
  const rules = toRules(paths, page);
  // A grid holding curves, or captioned as a figure, is a chart or a flowchart.
  const isArtwork = (b: Box) =>
    paths.filter((p) => p.curved && overlap(p, b) > 0).length > 2 ||
    (Boolean(captionFor(b, lines, FIGURE_CAPTION, 40)) && !captionFor(b, lines, TABLE_CAPTION, 40));
  const found: FoundTable[] = [];
  for (const region of ruledRegions(rules)) {
    if (width(region.box) < 80 || height(region.box) < 24 || isArtwork(region.box)) continue;
    const table = latticeTable(region, glyphs);
    if (table) found.push(table);
  }
  const taken = (b: Box) => found.some((f) => overlap(f, b) > 0.3 * Math.min(area(f), area(b) || 1));

  // Scientific style: three or more horizontal rules of the same width, no verticals.
  const wide = rules.horizontal.filter((h) => width(h) > page.width * 0.25).sort((a, b) => a.y0 - b.y0);
  for (let i = 0; i < wide.length; i++) {
    const stack = [wide[i]!];
    for (const next of wide.slice(i + 1)) {
      if (Math.abs(next.x0 - stack[0]!.x0) < 6 && Math.abs(next.x1 - stack[0]!.x1) < 6) stack.push(next);
    }
    if (stack.length < 3) continue;
    const box = stack.reduce(union);
    if (height(box) < 30 || height(box) > page.height * 0.85 || taken(box) || isArtwork(box)) continue;
    const inside = glyphs.filter((g) => g.y0 >= box.y0 - 2 && g.y1 <= box.y1 + 4 && g.x0 >= box.x0 - 4 && g.x1 <= box.x1 + 4);
    const rows = alignedTable(inside);
    if (rows) found.push({ ...box, rows });
  }

  // No rules at all: only trust alignment directly under a table caption.
  for (const caption of lines.filter((l) => TABLE_CAPTION.test(l.text))) {
    if (found.some((f) => f.y0 - caption.y1 < 40 && f.y0 > caption.y0 - 4)) continue;
    const below = [...glyphs].filter((g) => g.y0 > caption.y1 - 1 && !isSpace(g.text)).sort((a, b) => a.y1 - b.y1);
    const block: Glyphs[] = [];
    let y = caption.y1;
    for (const g of below) {
      if (g.y0 - y > g.size * 2.2) break;
      block.push(g);
      y = Math.max(y, g.y1);
    }
    const rows = block.length >= 6 ? alignedTable(block) : undefined;
    if (rows && rows.length >= 3 && rows.flat().every((c) => c.length < 160)) {
      const box = block.map((g) => g as Box).reduce(union);
      if (!taken(box)) found.push({ ...box, rows });
    }
  }
  return found.sort((a, b) => a.y0 - b.y0);
}

/* ---------- figures ---------- */

export interface FigureRegion extends Box {
  raster: boolean;
  /** Pixels per point of the best source image, to choose a crop resolution. */
  density: number;
}

export interface ImageBox extends Box {
  density: number;
}

/** Raster pictures plus the labels and leader lines drawn over them, and stand-alone vector art. */
export function findFigures(
  images: ImageBox[],
  paths: (Box & { curved: boolean })[],
  glyphs: Glyphs[],
  tables: Box[],
  page: { width: number; height: number },
  captions: Box[] = [],
): FigureRegion[] {
  const pageArea = page.width * page.height;
  const inTable = (b: Box) => tables.some((t) => overlap(t, b) > area(b) * 0.6);
  const shapes = paths.filter(
    (p) =>
      width(p) < page.width * 0.92 &&
      height(p) < page.height * 0.92 &&
      !(height(p) <= 2 && width(p) > page.width * 0.45) &&
      !inTable(inflate(p, 0.5)),
  );

  const regions: (FigureRegion & { shapes: number; curves: number })[] = images
    .filter((i) => width(i) > 24 && height(i) > 24 && !inTable(i))
    .map((i) => ({ ...i, raster: true, shapes: 0, curves: 0 }));
  for (const s of shapes) regions.push({ ...s, raster: false, density: 0, shapes: 1, curves: s.curved ? 1 : 0 });

  // Merge everything that touches, nearest first, until nothing changes.
  for (let changed = true; changed; ) {
    changed = false;
    outer: for (let i = 0; i < regions.length; i++) {
      for (let j = i + 1; j < regions.length; j++) {
        const [a, b] = [regions[i]!, regions[j]!];
        const reach = a.raster && b.raster ? 3 : 9;
        if (!intersects(inflate(a, reach), b)) continue;
        regions[i] = {
          ...union(a, b),
          raster: a.raster || b.raster,
          density: Math.max(a.density, b.density),
          shapes: a.shapes + b.shapes,
          curves: a.curves + b.curves,
        };
        regions.splice(j, 1);
        changed = true;
        break outer;
      }
    }
  }

  // A caption right under or above it confirms that a sparse drawing, such as one curve on two axes, is a figure.
  const captioned = (r: Box) => captions.some((c) => Math.min(c.x1, r.x1) > Math.max(c.x0, r.x0) && c.y0 < r.y1 + 60 && c.y1 > r.y0 - 30);
  const text = glyphs.filter((g) => g.text.trim() && !captions.some((c) => overlap(c, g) > area(g) * 0.5));
  const sizes = text.map((g) => g.size).sort((a, b) => a - b);
  const usual = sizes[Math.floor(sizes.length / 2)] ?? 10;
  return regions
    .filter((r) => {
      const share = area(r) / pageArea;
      if (width(r) < 46 || height(r) < 46 || share < 0.018) return false;
      if (r.raster) return true;
      return share > 0.03 && (r.shapes >= 6 || r.curves >= 3 || ((r.curves >= 1 || r.shapes >= 3) && captioned(r)));
    })
    .map((r) => {
      // Pull in labels that sit on or right beside the artwork.
      let box: Box = r;
      const pull = (reach: number, fits: (g: Glyphs) => boolean) => {
        const from = inflate(box, reach);
        for (const g of text) {
          if (width(g) >= width(r) * 0.8 || !intersects(from, g) || !fits(g)) continue;
          const grown = union(box, g);
          if (width(grown) < width(r) + 150 && height(grown) < height(r) + 56) box = grown;
        }
      };
      pull(7, () => true);
      // Axis titles sit behind the tick labels and are set smaller than the running text.
      if (!r.raster) pull(10, (g) => g.size < usual * 0.95);
      return { ...clampBox(inflate(box, 3), page.width, page.height), raster: r.raster, density: r.density };
    })
    .sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0);
}
