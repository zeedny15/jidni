"use client";

import { forceCenter, forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, type Simulation, type SimulationNodeDatum } from "d3-force";
import { ArrowRight, Maximize, MessageCircle, Minus, Plus, Search, Waypoints, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import useSWR from "swr";
import { ApiError, stream } from "@/client/api";
import { askJarvis } from "@/client/chat";
import { useFormat, useLang, useT } from "@/client/i18n";
import { usePanZoom } from "@/client/panzoom";
import { useJarvis } from "@/client/store";
import type { Citation, PageUnit } from "@/lib/types";
import { openSource } from "@/components/chat/Chat";
import { Prose } from "@/components/prose/Prose";
import { SampleButton } from "@/components/shell/SampleButton";
import { Button, cx, Empty, IconButton, LinkButton, PageHeader, Panel, Problem, Select, Skeleton, Spinner } from "@/components/ui";

interface Concept {
  id: string;
  name: string;
  aliases: string[];
  definition: string;
  kind: string;
}
interface Relation {
  id: string;
  fromId: string;
  toId: string;
  type: string;
  explanation: string;
  documentId: string;
  page: number | null;
}
interface GraphData {
  concepts: Concept[];
  mentions: { conceptId: string; documentId: string; pages: number[] }[];
  relations: Relation[];
  documents: { id: string; title: string; pageUnit: PageUnit }[];
}
interface Dot extends SimulationNodeDatum {
  id: string;
  r: number;
  x: number;
  y: number;
}

const RELATIONS: Record<string, [string, string]> = {
  causes: ["menyebabkan", "causes"],
  part_of: ["bagian dari", "is part of"],
  regulates: ["mengatur", "regulates"],
  requires: ["memerlukan", "requires"],
  leads_to: ["berlanjut menjadi", "leads to"],
  contrasts_with: ["berbeda dengan", "contrasts with"],
  example_of: ["contoh dari", "is an example of"],
  related_to: ["berkaitan dengan", "is related to"],
};
/** The best connected concepts open first; the rest unfold from them. */
const FIRST = 42;

export function KnowledgeGraph({ concept, document }: { concept?: string; document?: string }) {
  const tr = useT();
  const [filter, setFilter] = useState(document ?? "");
  const { data, error, mutate } = useSWR<GraphData>(`graph${filter ? `?document=${filter}` : ""}`, { keepPreviousData: true });
  // The list of documents must not shrink to the chosen one.
  const { data: all } = useSWR<GraphData>("graph");
  const show = useJarvis((s) => s.show);
  return (
    <div className="mx-auto max-w-[96rem]">
      <PageHeader
        name={tr("Peta Pengetahuan", "Knowledge Graph")}
        description={tr("Bagaimana gagasan dari seluruh dokumen Anda saling terhubung.", "How the ideas in all your documents connect.")}
        actions={
          (all?.documents.length ?? 0) > 1 && (
            <Select className="w-72 max-sm:w-full" aria-label={tr("Dokumen", "Document")} value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="">{tr("Semua dokumen", "Every document")}</option>
              {all!.documents.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </Select>
          )
        }
      />
      {error && !data ? (
        <Problem message={(error as Error).message} onRetry={() => void mutate()} />
      ) : !data ? (
        <Skeleton className="h-[60dvh] rounded-panel" />
      ) : data.concepts.length ? (
        <Canvas key={filter} data={data} first={concept} />
      ) : (
        <Panel>
          <Empty
            icon={Waypoints}
            title={tr("Belum ada konsep yang terhubung", "No connected concepts yet")}
            action={
              <>
                <Button variant="strong" onClick={() => show({ type: "upload" })}>
                  {tr("Unggah dokumen", "Upload a document")}
                </Button>
                <SampleButton />
              </>
            }
          >
            {tr("JARVIS membangun peta saat memproses dokumen dengan langkah Hubungkan konsep.", "JARVIS builds the graph while processing a document with the Connect concepts step.")}
          </Empty>
        </Panel>
      )}
    </div>
  );
}

function Canvas({ data, first }: { data: GraphData; first?: string }) {
  const tr = useT();
  const { surface, view, zoomAt, fit, centerOn } = usePanZoom({ min: 0.25, max: 2.6 });
  const neighbours = useMemo(() => {
    const map = new Map<string, Set<string>>(data.concepts.map((c) => [c.id, new Set()]));
    for (const r of data.relations) {
      map.get(r.fromId)?.add(r.toId);
      map.get(r.toId)?.add(r.fromId);
    }
    return map;
  }, [data]);
  const documentsOf = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const m of data.mentions) map.set(m.conceptId, (map.get(m.conceptId) ?? new Set()).add(m.documentId));
    return map;
  }, [data]);
  const byId = useMemo(() => new Map(data.concepts.map((c) => [c.id, c])), [data]);
  const initial = useMemo(() => {
    const ranked = [...data.concepts].sort((a, b) => neighbours.get(b.id)!.size - neighbours.get(a.id)!.size).slice(0, FIRST);
    const ids = new Set(ranked.map((c) => c.id));
    if (first && byId.has(first)) for (const id of [first, ...neighbours.get(first)!]) ids.add(id);
    return ids;
  }, [data, neighbours, byId, first]);
  const [visible, setVisible] = useState<ReadonlySet<string>>(initial);
  const [chosen, setChosen] = useState<string | null>(first && byId.has(first) ? first : null);
  const [other, setOther] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const dots = useRef(new Map<string, Dot>());
  const simulation = useRef<Simulation<Dot, undefined> | null>(null);
  const [spots, setSpots] = useState<ReadonlyMap<string, Dot>>(new Map());
  const placed = useRef(false);

  useEffect(() => {
    const old = dots.current;
    const next = new Map<string, Dot>();
    let i = 0;
    for (const id of visible) {
      const near = [...(neighbours.get(id) ?? [])].map((n) => old.get(n)).find(Boolean);
      const angle = i++ * 2.399963;
      const far = 26 * Math.sqrt(i);
      next.set(id, old.get(id) ?? { id, r: 7 + Math.min(15, Math.sqrt(neighbours.get(id)?.size ?? 0) * 4), x: (near?.x ?? 0) + Math.cos(angle) * (near ? 40 : far), y: (near?.y ?? 0) + Math.sin(angle) * (near ? 40 : far) });
    }
    dots.current = next;
    const links = data.relations.filter((r) => next.has(r.fromId) && next.has(r.toId)).map((r) => ({ source: r.fromId, target: r.toId }));
    simulation.current?.stop();
    const sim = forceSimulation<Dot>([...next.values()])
      .force("charge", forceManyBody<Dot>().strength(-420).distanceMax(620))
      .force("link", forceLink<Dot, { source: string | Dot; target: string | Dot }>(links).id((d) => d.id).distance(118).strength(0.35))
      .force("collide", forceCollide<Dot>((d) => Math.max(d.r + 20, Math.min(62, (byId.get(d.id)?.name.length ?? 8) * 3.1))).strength(0.85))
      .force("x", forceX<Dot>().strength(0.045))
      .force("y", forceY<Dot>().strength(0.075))
      .force("center", forceCenter(0, 0).strength(0.05));
    simulation.current = sim;
    const box = () => {
      const all = [...next.values()];
      const x = Math.min(...all.map((d) => d.x)) - 70;
      const y = Math.min(...all.map((d) => d.y)) - 40;
      return { x, y, width: Math.max(...all.map((d) => d.x)) + 70 - x, height: Math.max(...all.map((d) => d.y)) + 60 - y };
    };
    if (!placed.current || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // The first picture appears settled, instead of flying apart while someone tries to read it.
      sim.stop().tick(placed.current ? 220 : 260);
      if (!placed.current) requestAnimationFrame(() => fit(box(), 1.15));
      placed.current = true;
      setSpots(new Map(next));
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      sim.alpha(0.12).restart();
    }
    sim.on("tick", () => setSpots(new Map(next)));
    return () => void sim.stop();
  }, [visible, data, neighbours, byId, fit]);

  const reveal = (id: string) => setVisible((v) => (neighbours.get(id) ? new Set([...v, id, ...neighbours.get(id)!]) : v));
  const choose = (id: string) => {
    if (!visible.has(id)) reveal(id);
    setOther(null);
    setChosen(id);
    setSearch("");
  };
  const focus = (id: string) => {
    choose(id);
    setTimeout(() => {
      const d = dots.current.get(id);
      if (d) centerOn(d.x, d.y);
    }, 60);
  };
  const lit = hover ?? chosen;
  const near = lit ? neighbours.get(lit) : null;
  const words = search.trim().toLowerCase();
  const found = words ? data.concepts.filter((c) => [c.name, ...c.aliases].some((n) => n.toLowerCase().includes(words))).slice(0, 8) : [];
  const shared = data.concepts.some((c) => (documentsOf.get(c.id)?.size ?? 0) > 1);
  const everything = visible.size >= data.concepts.length;
  const concept = chosen ? byId.get(chosen) : undefined;
  return (
    <section aria-label={tr("Peta konsep", "Concept map")} className="glass relative h-[calc(100dvh-15.5rem-env(safe-area-inset-bottom))] min-h-[30rem] overflow-hidden lg:h-[calc(100dvh-10.5rem)]">
      <div ref={surface} data-canvas className="absolute inset-0 cursor-grab touch-none active:cursor-grabbing">
        <div className="absolute top-0 left-0 origin-top-left" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}>
          <svg className="pointer-events-none absolute overflow-visible" width="1" height="1" aria-hidden>
            {data.relations.map((r) => {
              const a = spots.get(r.fromId);
              const b = spots.get(r.toId);
              if (!a || !b) return null;
              const on = lit && (r.fromId === lit || r.toId === lit);
              return <line key={r.id} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={on ? "var(--gold-fill)" : "var(--line-strong)"} strokeWidth={on ? 2 : 1.2} strokeOpacity={lit && !on ? 0.35 : 1} vectorEffect="non-scaling-stroke" />;
            })}
          </svg>
          <ul>
            {[...spots.values()].map((d) => {
              const c = byId.get(d.id);
              if (!c) return null;
              const many = (documentsOf.get(c.id)?.size ?? 0) > 1;
              const hidden = [...neighbours.get(c.id)!].filter((n) => !visible.has(n)).length;
              const dim = lit && lit !== c.id && !near?.has(c.id);
              return (
                <li key={c.id} className={cx("absolute top-0 left-0 transition-opacity duration-300", dim && "opacity-35")} style={{ transform: `translate(${d.x}px, ${d.y}px)` }}>
                  <button
                    type="button"
                    aria-pressed={c.id === chosen}
                    onClick={() => choose(c.id)}
                    onPointerEnter={(e) => e.pointerType === "mouse" && setHover(c.id)}
                    onPointerLeave={() => setHover(null)}
                    onFocus={() => setHover(c.id)}
                    onBlur={() => setHover(null)}
                    className="absolute flex -translate-x-1/2 flex-col items-center gap-1 rounded-xl px-1.5 pt-1.5 pb-1"
                    style={{ top: -d.r - 6 }}
                  >
                    <span
                      className={cx("rounded-full transition-shadow duration-300", many ? "bg-ice-fill" : "bg-gold-fill", c.id === chosen ? "shadow-[0_0_0_3px_var(--panel-solid),0_0_0_5px_var(--gold)]" : "shadow-[inset_0_1px_1px_rgb(255_255_255/0.55),0_4px_10px_-3px_var(--shade)]")}
                      style={{ width: d.r * 2, height: d.r * 2 }}
                    />
                    <span className={cx("max-w-36 text-center text-[0.8125rem] leading-tight [text-shadow:0_0_6px_var(--panel-solid),0_0_2px_var(--panel-solid)]", c.id === chosen ? "font-[600]" : "font-[480]")}>{c.name}</span>
                  </button>
                  {hidden > 0 && (
                    <button type="button" onClick={() => reveal(c.id)} aria-label={tr(`Buka ${hidden} konsep lain yang terhubung dengan ${c.name}`, `Open ${hidden} more concepts connected to ${c.name}`)} className="num absolute grid h-5 min-w-5 place-items-center rounded-full bg-strong px-1 text-[0.6875rem] text-on-strong after:absolute after:-inset-2.5" style={{ left: d.r * 0.5, top: -d.r - 8 }}>
                      +{hidden}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <div className="absolute top-3 left-3 w-[min(19rem,calc(100%-1.5rem))]">
        <label className="glass glass-raised flex items-center rounded-2xl pl-3">
          <Search className="size-4 shrink-0 text-faint" aria-hidden />
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === "Enter" && found[0] && focus(found[0].id)} aria-label={tr("Cari konsep", "Find a concept")} placeholder={tr(`Cari dari ${data.concepts.length} konsep`, `Search ${data.concepts.length} concepts`)} className="min-h-11 min-w-0 flex-1 bg-transparent px-2.5 placeholder:text-faint focus:outline-none" />
        </label>
        {words && (
          <ul className="glass glass-raised mt-1.5 rounded-2xl p-1.5">
            {found.map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => focus(c.id)} className="min-h-10 w-full rounded-xl px-2.5 py-2 text-left hover:bg-hover">
                  {c.name}
                </button>
              </li>
            ))}
            {!found.length && <li className="px-2.5 py-2 text-soft">{tr("Tidak ada konsep yang cocok.", "No concept matches.")}</li>}
          </ul>
        )}
      </div>

      <div className={cx("absolute bottom-3 left-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.8438rem] text-soft", concept && "max-sm:hidden")}>
        {shared && (
          <>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-gold-fill" />
              {tr("Dalam satu dokumen", "In one document")}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-ice-fill" />
              {tr("Menghubungkan beberapa dokumen", "Links several documents")}
            </span>
          </>
        )}
        {!everything && (
          <Button size="sm" onClick={() => setVisible(new Set(data.concepts.map((c) => c.id)))}>
            {tr(`Tampilkan semua ${data.concepts.length} konsep`, `Show all ${data.concepts.length} concepts`)}
          </Button>
        )}
      </div>
      <div className={cx("glass glass-raised absolute right-3 bottom-3 flex rounded-2xl p-1", concept && "sm:right-[23.25rem] max-sm:hidden")}>
        <IconButton size={40} icon={Minus} label={tr("Perkecil", "Zoom out")} onClick={() => zoomAt(0.8)} />
        <IconButton size={40} icon={Plus} label={tr("Perbesar", "Zoom in")} onClick={() => zoomAt(1.25)} />
        <IconButton
          size={40}
          icon={Maximize}
          label={tr("Tampilkan semuanya", "Show everything")}
          onClick={() => {
            const all = [...spots.values()];
            const x = Math.min(...all.map((d) => d.x)) - 70;
            const y = Math.min(...all.map((d) => d.y)) - 40;
            fit({ x, y, width: Math.max(...all.map((d) => d.x)) + 70 - x, height: Math.max(...all.map((d) => d.y)) + 60 - y }, 1.15);
          }}
        />
      </div>
      {concept && (
        <aside aria-label={concept.name} className="glass glass-raised absolute inset-x-3 bottom-3 max-h-[62%] overflow-y-auto rounded-[1.25rem] p-4 sm:inset-x-auto sm:top-3 sm:right-3 sm:bottom-auto sm:max-h-[calc(100%-1.5rem)] sm:w-85">
          {other && byId.get(other) ? (
            <Pair key={`${concept.id}${other}`} a={concept} b={byId.get(other)!} names={byId} onClose={() => setOther(null)} />
          ) : (
            <ConceptPanel key={concept.id} concept={concept} data={data} byId={byId} onChoose={focus} onPair={setOther} onClose={() => setChosen(null)} />
          )}
        </aside>
      )}
    </section>
  );
}

function ConceptPanel({ concept: c, data, byId, onChoose, onPair, onClose }: { concept: Concept; data: GraphData; byId: Map<string, Concept>; onChoose: (id: string) => void; onPair: (id: string) => void; onClose: () => void }) {
  const tr = useT();
  const format = useFormat();
  const relations = data.relations.filter((r) => r.fromId === c.id || r.toId === c.id);
  const mentions = data.mentions.filter((m) => m.conceptId === c.id);
  const rest = data.concepts.filter((x) => x.id !== c.id).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <>
      <div className="flex items-start gap-2">
        <h2 className="title min-w-0 flex-1 pt-1.5 text-[1.2rem]">{c.name}</h2>
        <IconButton size={36} icon={X} label={tr("Tutup", "Close")} onClick={onClose} />
      </div>
      {c.aliases.length > 0 && <p className="text-[0.875rem] text-faint">{tr("Juga disebut", "Also called")} {c.aliases.join(", ")}</p>}
      <p className="mt-2 font-serif leading-relaxed">{c.definition}</p>
      <ul className="mt-3 space-y-1.5">
        {mentions.map((m) => {
          const d = data.documents.find((x) => x.id === m.documentId);
          return (
            d && (
              <li key={m.documentId} className="text-[0.875rem] text-soft">
                {d.title}
                <span className="flex flex-wrap gap-1 pt-1">
                  {m.pages.slice(0, 12).map((p) => (
                    <button key={p} type="button" onClick={() => openSource(p, d.id)} className="num min-h-7 rounded-lg bg-gold-wash px-2 text-[0.8125rem] text-gold hover:brightness-95 pointer-coarse:min-h-10">
                      {format.page(d.pageUnit, p)}
                    </button>
                  ))}
                </span>
              </li>
            )
          );
        })}
      </ul>
      {relations.length > 0 && (
        <>
          <h3 className="mt-5 mb-1 font-[560]">{tr("Hubungan", "Relations")}</h3>
          <ul className="-mx-2">
            {relations.map((r) => {
              const out = r.fromId === c.id;
              const target = byId.get(out ? r.toId : r.fromId);
              return (
                target && (
                  <li key={r.id} className="rounded-xl px-2 py-2 transition-colors hover:bg-hover">
                    <button type="button" onClick={() => onChoose(target.id)} className="text-left">
                      {out ? (
                        <>
                          <span className="text-soft">{tr(...(RELATIONS[r.type] ?? RELATIONS.related_to!))}</span> <span className="font-[560]">{target.name}</span>
                        </>
                      ) : (
                        <>
                          <span className="font-[560]">{target.name}</span> <span className="text-soft">{tr(...(RELATIONS[r.type] ?? RELATIONS.related_to!))}</span> {tr("ini", "this")}
                        </>
                      )}
                    </button>
                    <p className="text-[0.875rem] text-soft">{r.explanation}</p>
                    <button type="button" onClick={() => onPair(target.id)} className="min-h-8 text-[0.8438rem] text-gold hover:underline pointer-coarse:min-h-11">
                      {tr("Mengapa berhubungan?", "Why are they related?")}
                    </button>
                  </li>
                )
              );
            })}
          </ul>
        </>
      )}
      <div className="mt-4 space-y-2 border-t border-line pt-4">
        {rest.length > 0 && (
          <Select aria-label={tr("Hubungkan dengan konsep lain", "Connect with another concept")} value="" onChange={(e) => e.target.value && onPair(e.target.value)}>
            <option value="">{tr("Hubungkan dengan konsep lain", "Connect with another concept")}</option>
            {rest.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </Select>
        )}
        <Button variant="gold" icon={MessageCircle} className="w-full" onClick={() => askJarvis(tr(`Jelaskan konsep ${c.name} berdasarkan dokumen saya.`, `Explain ${c.name} from my documents.`))}>
          {tr("Tanya JARVIS", "Ask JARVIS")}
        </Button>
      </div>
    </>
  );
}

/** Why two concepts belong together, written from the stored passages. */
function Pair({ a, b, names, onClose }: { a: Concept; b: Concept; names: Map<string, Concept>; onClose: () => void }) {
  const tr = useT();
  const lang = useLang();
  const [path, setPath] = useState<Relation[] | null>(null);
  const [text, setText] = useState("");
  const [done, setDone] = useState<Citation[] | null>(null);
  const [error, setError] = useState<ApiError | Error | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    stream<{ type: "path"; path: Relation[] } | { type: "text"; delta: string } | { type: "done"; text: string; citations: Citation[] }>(
      "graph/explain",
      { a: a.id, b: b.id },
      (e) => {
        if (e.type === "path") setPath(e.path);
        else if (e.type === "text") setText((t) => t + e.delta);
        else {
          setText(e.text);
          setDone(e.citations);
        }
      },
      abort.signal,
    ).catch((e: Error) => !abort.signal.aborted && setError(e));
    return () => abort.abort();
  }, [a.id, b.id, attempt, lang]);
  return (
    <>
      <div className="flex items-start gap-2">
        <h2 className="title flex min-w-0 flex-1 flex-wrap items-center gap-x-2 pt-1.5">
          {a.name}
          <ArrowRight className="size-4 text-gold" aria-label={tr("dan", "and")} />
          {b.name}
        </h2>
        <IconButton size={36} icon={X} label={tr("Kembali ke konsep", "Back to the concept")} onClick={onClose} />
      </div>
      {path && path.length > 1 && (
        <ol className="mt-3 space-y-1.5 border-b border-line pb-3 text-[0.875rem] text-soft">
          {path.map((r) => (
            <li key={r.id}>
              <span className="text-ink">{names.get(r.fromId)?.name}</span> {tr(...(RELATIONS[r.type] ?? RELATIONS.related_to!))} <span className="text-ink">{names.get(r.toId)?.name}</span>
            </li>
          ))}
        </ol>
      )}
      <div className="mt-3" aria-live="polite" aria-busy={!done && !error}>
        {text ? <Prose chat live={!done} text={text} citations={done ?? []} onPage={openSource} /> : !error && <Spinner label={tr("Menelusuri hubungannya di dokumen Anda", "Tracing the link in your documents")} />}
        {error && (
          <div className="space-y-3">
            <Problem message={error.message} onRetry={() => (setText(""), setError(null), setAttempt((n) => n + 1))} />
            {error instanceof ApiError && /ai_key/.test(error.code) && (
              <LinkButton size="sm" variant="gold" href="/settings#ai">
                {tr("Buka pengaturan Claude", "Open Claude settings")}
              </LinkButton>
            )}
          </div>
        )}
      </div>
    </>
  );
}
