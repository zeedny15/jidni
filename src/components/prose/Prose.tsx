"use client";

import { AlertTriangle, Expand, Info, Lightbulb, Sparkles, Star, type LucideIcon } from "lucide-react";
import { createContext, memo, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from "react";
import Markdown, { type Components } from "react-markdown";
import rehypeKatex from "rehype-katex";
import "katex/contrib/mhchem";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { fileUrl, type Figure } from "@/client/api";
import { useFormat, useT } from "@/client/i18n";
import type { Citation, PageUnit } from "@/lib/types";
import { cx, Dialog, Skeleton } from "@/components/ui";
import { drawDiagram } from "./mermaid";
import { remarkJarvis } from "./remark";

interface Source {
  figures: Record<string, Figure>;
  documentId?: string | null;
  unit: PageUnit;
  citations: Citation[];
  onPage?: (page: number, documentId?: string) => void;
}
const SourceContext = createContext<Source>({ figures: {}, unit: "page", citations: [] });

export function useDark(): boolean {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const read = () => setDark(document.documentElement.dataset.theme === "dark");
    read();
    const watch = new MutationObserver(read);
    watch.observe(document.documentElement, { attributeFilter: ["data-theme"] });
    return () => watch.disconnect();
  }, []);
  return dark;
}

/* ---------- original figures ---------- */

/** A picture taken from the document. The badge always says that it is original, and where it stands. */
export function OriginalFigure({ figure, unit, onPage, className }: { figure: Figure; unit: PageUnit; onPage?: (page: number) => void; className?: string }) {
  const tr = useT();
  const format = useFormat();
  const [large, setLarge] = useState(false);
  const label = figure.caption || figure.description || tr("Gambar dari dokumen", "Picture from the document");
  return (
    <figure className={cx("my-7 font-sans", className)}>
      <button type="button" onClick={() => setLarge(true)} aria-label={tr("Perbesar gambar", "Enlarge picture")} className="group relative mx-auto block overflow-hidden rounded-2xl bg-white shadow-[0_1px_2px_var(--shade-near),0_18px_36px_-24px_var(--shade)]">
        {/* eslint-disable-next-line @next/next/no-img-element -- private files served by the API with their real size */}
        <img src={fileUrl(figure.storageKey)} alt={label} width={figure.width} height={figure.height} loading="lazy" className="h-auto max-h-[32rem] w-auto max-w-full object-contain" />
        <span className="absolute top-2 right-2 grid size-9 place-items-center rounded-xl bg-white/85 text-[#23262b] opacity-0 shadow transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
          <Expand className="size-4" aria-hidden />
        </span>
      </button>
      <figcaption className="mt-3 text-[0.875rem] leading-snug text-soft">
        <Origin original onClick={onPage && (() => onPage(figure.page))}>
          {tr("Gambar asli", "Original figure")} · {format.page(unit, figure.page)}
        </Origin>
        <span className="ml-2">{label}</span>
      </figcaption>
      <Dialog wide open={large} onClose={() => setLarge(false)} title={`${tr("Gambar asli", "Original figure")} · ${format.page(unit, figure.page)}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- see above */}
        <img src={fileUrl(figure.storageKey)} alt={label} className="mx-auto max-h-[68dvh] w-auto max-w-full rounded-xl bg-white" />
        <p className="mt-3 text-soft">{label}</p>
        {figure.description && figure.description !== label && <p className="mt-1 text-[0.875rem] text-faint">{figure.description}</p>}
      </Dialog>
    </figure>
  );
}

/** Says whether a picture comes from the document or was drawn by JARVIS. */
function Origin({ original, onClick, children }: { original?: boolean; onClick?: () => void; children: ReactNode }) {
  const look = cx("inline-flex min-h-6 items-center gap-1 rounded-lg px-2 text-[0.8125rem] font-[540]", original ? "bg-gold-wash text-gold" : "bg-ice-wash text-ice");
  return onClick ? (
    <button type="button" onClick={onClick} className={cx(look, HIT, "hover:underline")}>
      {children}
    </button>
  ) : (
    <span className={look}>
      {!original && <Sparkles className="size-3" aria-hidden />}
      {children}
    </span>
  );
}

/* ---------- diagrams drawn by JARVIS ---------- */

export function Diagram({ code }: { code: string }) {
  const tr = useT();
  const dark = useDark();
  const [state, setState] = useState<{ svg?: string; failed?: boolean }>({});
  const [large, setLarge] = useState(false);
  useEffect(() => {
    let current = true;
    drawDiagram(code, dark).then(
      (svg) => current && setState({ svg }),
      () => current && setState({ failed: true }),
    );
    return () => void (current = false);
  }, [code, dark]);
  return (
    <figure className="my-7 font-sans">
      {state.failed ? (
        <pre className="text-left">
          <code>{code}</code>
        </pre>
      ) : state.svg ? (
        <button type="button" onClick={() => setLarge(true)} aria-label={tr("Perbesar diagram", "Enlarge diagram")} className="block w-full overflow-x-auto rounded-2xl bg-chart p-4 shadow-[inset_0_0_0_1px_var(--line)]">
          <DiagramSvg svg={state.svg} className="[&_svg]:mx-auto [&_svg]:h-auto" />
        </button>
      ) : (
        <Skeleton className="h-48 w-full" />
      )}
      <figcaption className="mt-3 text-[0.875rem] text-soft">
        <Origin>{tr("Ilustrasi buatan JARVIS", "Illustration by JARVIS")}</Origin>
        {state.failed && <span className="ml-2">{tr("Diagram tidak dapat digambar; kodenya ditampilkan.", "The diagram could not be drawn; its code is shown.")}</span>}
      </figcaption>
      <Dialog wide open={large} onClose={() => setLarge(false)} title={tr("Ilustrasi buatan JARVIS", "Illustration by JARVIS")}>
        {state.svg && <DiagramSvg svg={state.svg} className="overflow-auto [&_svg]:mx-auto [&_svg]:h-auto [&_svg]:max-h-[70dvh]" />}
      </Dialog>
    </figure>
  );
}

/** Mermaid has already sanitised this SVG (securityLevel "strict"). */
function DiagramSvg({ svg, className }: { svg: string; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  // Before the screen is painted, so that the frame never shows empty and then jumps open.
  useLayoutEffect(() => {
    if (box.current) box.current.innerHTML = svg;
  }, [svg]);
  return <div ref={box} className={className} />;
}

/* ---------- small marks ---------- */

/** Small marks inside a sentence answer to a finger beside them, not only on them. */
const HIT = "relative after:absolute after:-inset-x-1 after:-inset-y-2.5";

function PageMark({ from, to }: { from: string; to?: string }) {
  const { unit, onPage, documentId } = useContext(SourceContext);
  const format = useFormat();
  const tr = useT();
  const label = `${format.page(unit, Number(from))}${to ? `–${to}` : ""}`;
  const look = "mx-0.5 inline-flex items-baseline rounded-md px-1.5 align-baseline font-sans text-[0.75em] leading-[1.55] font-[540] whitespace-nowrap text-gold bg-gold-wash not-italic";
  return onPage ? (
    <button type="button" title={tr("Lihat halaman asli", "View the original page")} onClick={() => onPage(Number(from), documentId ?? undefined)} className={cx(look, HIT, "hover:underline")}>
      {label}
    </button>
  ) : (
    <span className={look}>{label}</span>
  );
}

function CiteMark({ n }: { n: string }) {
  const { citations, onPage } = useContext(SourceContext);
  const format = useFormat();
  const cite = citations[Number(n) - 1];
  if (!cite) return null;
  return (
    <button
      type="button"
      onClick={() => onPage?.(cite.page, cite.documentId)}
      title={`${cite.title}, ${format.page(cite.unit, cite.page)}: “${cite.quote.slice(0, 200)}”`}
      aria-label={`${n}: ${cite.title}, ${format.page(cite.unit, cite.page)}`}
      className="mx-0.5 inline-grid h-[1.45em] min-w-[1.45em] place-items-center rounded-md bg-gold-wash px-1 align-[0.12em] font-sans text-[0.72em] font-[600] text-gold not-italic hover:underline"
    >
      {n}
    </button>
  );
}

const CALLOUTS: Record<string, { icon: LucideIcon; name: [string, string]; look: string }> = {
  tip: { icon: Lightbulb, name: ["Tips", "Tip"], look: "bg-ice-wash [--mark:var(--ice)]" },
  important: { icon: Star, name: ["Penting", "Important"], look: "bg-gold-wash [--mark:var(--gold)]" },
  warning: { icon: AlertTriangle, name: ["Awas keliru", "Watch out"], look: "bg-alert-wash [--mark:var(--alert)]" },
  caution: { icon: AlertTriangle, name: ["Hati-hati", "Caution"], look: "bg-alert-wash [--mark:var(--alert)]" },
  note: { icon: Info, name: ["Catatan", "Note"], look: "bg-hover [--mark:var(--soft)]" },
};

function Callout({ kind, children }: { kind: string; children?: ReactNode }) {
  const tr = useT();
  const c = CALLOUTS[kind] ?? CALLOUTS.note!;
  return (
    <aside className={cx("my-6 rounded-2xl px-5 py-4 [&>p+*]:mt-3", c.look)}>
      <p className="mb-1.5 flex items-center gap-2 font-sans text-[0.9rem] font-[600] text-(--mark)">
        <c.icon className="size-4" strokeWidth={1.8} aria-hidden />
        {tr(...c.name)}
      </p>
      {children}
    </aside>
  );
}

function FigureMark({ id }: { id: string }) {
  const { figures, unit, onPage, documentId } = useContext(SourceContext);
  const figure = figures[id];
  if (!figure || figure.hidden) return null;
  return <OriginalFigure figure={figure} unit={unit} onPage={onPage && ((p) => onPage(p, documentId ?? figure.documentId))} />;
}

const components = {
  "x-figure": FigureMark,
  "x-page": PageMark,
  "x-cite": CiteMark,
  "x-callout": Callout,
  pre: ({ children }: { children?: ReactNode }) => {
    const child = children as { props?: { className?: string; children?: ReactNode } } | undefined;
    if (/language-mermaid/.test(child?.props?.className ?? "")) return <Diagram code={String(child?.props?.children ?? "").trim()} />;
    return <pre>{children}</pre>;
  },
  table: ({ children }: { children?: ReactNode }) => (
    <div className="overflow-x-auto">
      <table>{children}</table>
    </div>
  ),
  h1: "h3",
  h2: "h3",
  img: () => null,
  a: ({ href, children }: { href?: string; children?: ReactNode }) => (
    <a href={href} target="_blank" rel="noreferrer noopener">
      {children}
    </a>
  ),
} as unknown as Components & Record<string, ComponentType>;

const REMARK = [remarkGfm, remarkMath, remarkJarvis];
const REHYPE: [typeof rehypeKatex, object][] = [[rehypeKatex, { throwOnError: false, strict: "ignore" }]];
/** While text is still arriving, an unfinished mark or diagram is not shown yet. */
const settle = (text: string) => {
  let out = text.replace(/\[{1,2}[\w:.-]*$/, "");
  if ((out.match(/^```/gm)?.length ?? 0) % 2) out = out.slice(0, out.lastIndexOf("```"));
  return out;
};

export const Prose = memo(function Prose({ text, figures, documentId, unit = "page", citations, onPage, live, chat, className }: { text: string; figures?: Record<string, Figure>; documentId?: string | null; unit?: PageUnit; citations?: Citation[]; onPage?: Source["onPage"]; live?: boolean; chat?: boolean; className?: string }) {
  const source = useMemo<Source>(() => ({ figures: figures ?? {}, documentId, unit, citations: citations ?? [], onPage }), [figures, documentId, unit, citations, onPage]);
  return (
    <SourceContext.Provider value={source}>
      <div className={cx("prose-jarvis", chat && "prose-chat", className)}>
        <Markdown remarkPlugins={REMARK} rehypePlugins={REHYPE} components={components}>
          {live ? settle(text) : text}
        </Markdown>
      </div>
    </SourceContext.Provider>
  );
});
