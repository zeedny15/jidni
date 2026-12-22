import { ArrowDown, ArrowRight, Lightbulb, TriangleAlert } from "lucide-react";
import type { Block } from "@/data/types";
import { cn } from "@/lib/utils";
import { Rich } from "./rich";

function MindMap({ center, nodes }: { center: string; nodes: { t: string; items: string[] }[] }) {
  const half = Math.ceil(nodes.length / 2);
  const col = (ns: typeof nodes, side: "l" | "r") => (
    <div className="flex flex-col justify-center gap-3">
      {ns.map((n) => (
        <div key={n.t} className={cn("relative rounded-2xl border border-line bg-panel p-4", side === "l" ? "md:mr-8" : "md:ml-8")}>
          <span aria-hidden className={cn("absolute top-1/2 hidden h-px w-8 bg-line-2 md:block", side === "l" ? "-right-8" : "-left-8")} />
          <p className="font-display text-sm font-semibold text-ink">{n.t}</p>
          <ul className="mt-1.5 space-y-1 text-[13px] text-ink-2">{n.items.map((i) => <li key={i}><Rich>{i}</Rich></li>)}</ul>
        </div>
      ))}
    </div>
  );
  return (
    <figure className="grid items-center gap-3 md:grid-cols-[1fr_auto_1fr] md:gap-0">
      {col(nodes.slice(0, half), "l")}
      <div className="relative order-first grid place-items-center self-stretch md:order-none">
        <span aria-hidden className="absolute inset-y-[12%] left-0 hidden w-px bg-line-2 md:block" /><span aria-hidden className="absolute inset-y-[12%] right-0 hidden w-px bg-line-2 md:block" />
        <p className="relative mx-0 rounded-2xl border border-accent/50 bg-bg px-5 py-4 text-center font-display font-bold text-ink md:max-w-48">{center}</p>
      </div>
      {col(nodes.slice(half), "r")}
    </figure>
  );
}

export function Blocks({ items }: { items: Block[] }) {
  return (
    <div className="prose-id space-y-4">
      {items.map((b, i) => {
        if ("p" in b) return <p key={i} className="max-w-[70ch]"><Rich>{b.p}</Rich></p>;
        if ("h" in b) return <h4 key={i} className="pt-2 text-base text-ink">{b.h}</h4>;
        if ("ul" in b) return <ul key={i} className="max-w-[70ch] list-disc space-y-1.5 pl-5 marker:text-accent">{b.ul.map((x) => <li key={x}><Rich>{x}</Rich></li>)}</ul>;
        if ("ol" in b) return <ol key={i} className="max-w-[70ch] list-decimal space-y-1.5 pl-5 marker:font-mono marker:text-xs marker:text-accent">{b.ol.map((x) => <li key={x}><Rich>{x}</Rich></li>)}</ol>;
        if ("table" in b)
          return (
            <figure key={i} className="thin-scroll overflow-x-auto rounded-2xl border border-line">
              <table className="w-full min-w-[560px] border-collapse text-left text-[13px]">
                {b.table.cap && <caption className="border-b border-line bg-panel px-4 py-2.5 text-left font-display text-sm font-semibold text-ink">{b.table.cap}</caption>}
                <thead><tr className="bg-panel">{b.table.head.map((h) => <th key={h} scope="col" className="border-b border-line px-4 py-2.5 font-medium text-ink">{h}</th>)}</tr></thead>
                <tbody>{b.table.rows.map((r) => <tr key={r[0] + r[1]} className="border-b border-line align-top last:border-0">{r.map((c, j) => j === 0 ? <th key={j} scope="row" className="px-4 py-2.5 font-medium text-ink"><Rich>{c}</Rich></th> : <td key={j} className="px-4 py-2.5"><Rich>{c}</Rich></td>)}</tr>)}</tbody>
              </table>
            </figure>
          );
        if ("flow" in b)
          return (
            <figure key={i}>
              <ol className="flex flex-col gap-1.5 md:flex-row md:flex-wrap md:items-center md:gap-y-3">
                {b.flow.map((x, j) => (
                  <li key={x} className="flex flex-col items-center gap-1.5 md:flex-row">
                    <span className="w-full rounded-xl border border-line bg-panel px-3.5 py-2 text-[13px] text-ink md:w-auto md:max-w-60"><Rich>{x}</Rich></span>
                    {j < b.flow.length - 1 && <><ArrowDown aria-hidden className="size-4 text-accent md:hidden" /><ArrowRight aria-hidden className="hidden size-4 shrink-0 text-accent md:block" /></>}
                  </li>
                ))}
              </ol>
              {b.cap && <figcaption className="mt-2 text-xs text-ink-3">{b.cap}</figcaption>}
            </figure>
          );
        if ("formula" in b)
          return (
            <figure key={i} className="rounded-2xl border border-line bg-panel p-5">
              <p className="text-[13px] text-ink-3">{b.formula.name}</p>
              <p className="num my-2 overflow-x-auto text-lg text-ink">{b.formula.eq}</p>
              <ul className="space-y-0.5 text-[13px]">{b.formula.where.map((w) => <li key={w}><Rich>{w}</Rich></li>)}</ul>
              {b.formula.note && <figcaption className="mt-3 border-t border-line pt-3 text-[13px]"><Rich>{b.formula.note}</Rich></figcaption>}
            </figure>
          );
        if ("map" in b) return <MindMap key={i} {...b.map} />;
        if ("note" in b)
          return (
            <aside key={i} className={cn("flex max-w-[76ch] gap-3 rounded-2xl border p-4 text-sm", b.tone === "warn" ? "border-warn/35 bg-warn/5" : "border-accent/30 bg-wash")}>
              {b.tone === "warn" ? <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warn" /> : <Lightbulb className="mt-0.5 size-4 shrink-0 text-accent" />}<div><Rich>{b.note}</Rich></div>
            </aside>
          );
        return (
          <figure key={i} className="rounded-2xl border border-line bg-panel p-5">
            <p className="text-[13px] text-ink-3">Jembatan keledai</p>
            <dl className="mt-2 grid gap-x-6 gap-y-1.5 sm:grid-cols-[auto_1fr]">{b.mnemonic.items.map(([a, d]) => <div key={a + d} className="contents"><dt className="font-display font-extrabold text-accent">{a}</dt><dd><Rich>{d}</Rich></dd></div>)}</dl>
            {b.mnemonic.note && <figcaption className="mt-3 text-[13px] text-ink-3"><Rich>{b.mnemonic.note}</Rich></figcaption>}
          </figure>
        );
      })}
    </div>
  );
}
