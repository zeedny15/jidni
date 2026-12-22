"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Dialog as D } from "radix-ui";
import { CornerDownLeft, Search } from "lucide-react";
import type { SearchItem } from "@/data/search";
import { cn } from "@/lib/utils";

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ₀-₉]/g, "");
export function rank(items: SearchItem[], q: string, max = 24) {
  const ws = norm(q).split(/\s+/).filter(Boolean);
  if (!ws.length) return [];
  const out: [number, SearchItem][] = [];
  for (const it of items) {
    const t = norm(it.title), k = norm(it.keys);
    let s = 0;
    for (const w of ws) {
      const a = t.startsWith(w) ? 12 : t.includes(" " + w) ? 9 : t.includes(w) ? 6 : k.includes(w) ? 2 : -1;
      if (a < 0) { s = -1; break; }
      s += a;
    }
    if (s > 0) out.push([s - it.title.length / 200, it]);
  }
  return out.sort((a, b) => b[0] - a[0]).slice(0, max).map((x) => x[1]);
}

export function CommandSearch({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const [items, setItems] = useState<SearchItem[] | null>(null);
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => { if (open && !items) import("@/data/search").then((m) => setItems(m.buildSearch())); }, [open, items]);
  const res = useMemo(() => (items ? (q.trim() ? rank(items, q) : items.filter((i) => i.kind === "Laboratorium" || i.kind === "Halaman")) : []), [items, q]);
  const go = (it?: SearchItem) => { if (!it) return; onOpenChange(false); setQ(""); router.push(it.href); };
  const move = (d: number) => {
    const n = (sel + d + res.length) % Math.max(res.length, 1);
    setSel(n);
    list.current?.children[n]?.scrollIntoView({ block: "nearest" });
  };
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-[2px]" />
        <D.Content aria-describedby={undefined} className="fixed left-1/2 top-[10dvh] z-[71] flex max-h-[72dvh] w-[min(620px,94vw)] -translate-x-1/2 flex-col overflow-hidden rounded-2xl border border-line-2 bg-panel shadow-2xl">
          <D.Title className="sr-only">Pencarian Respi Jidni</D.Title>
          <div className="flex items-center gap-3 border-b border-line px-4">
            <Search className="size-4 text-ink-3" />
            <input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setSel(0); }} onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); move(1); } if (e.key === "ArrowUp") { e.preventDefault(); move(-1); } if (e.key === "Enter") go(res[sel]); }}
              role="combobox" aria-expanded aria-controls="hasil-cari" aria-activedescendant={res[sel] ? `hasil-${sel}` : undefined} aria-label="Kata kunci" placeholder="Misalnya: bronkus, wheezing, salbutamol, ARDS" className="h-14 flex-1 bg-transparent text-[15px] outline-none placeholder:text-ink-3" />
          </div>
          <ul id="hasil-cari" ref={list} role="listbox" aria-label="Hasil" className="thin-scroll flex-1 overflow-y-auto p-2">
            {res.map((r, i) => (
              <li key={r.href + r.title} id={`hasil-${i}`} role="option" aria-selected={i === sel} onMouseMove={() => i !== sel && setSel(i)} onClick={() => go(r)} className={cn("flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5", i === sel && "bg-wash")}>
                <span className="min-w-0 flex-1"><span className="block truncate text-sm text-ink">{r.title}</span><span className="block truncate text-xs text-ink-3">{r.sub}</span></span>
                <span className="shrink-0 text-xs text-ink-3">{r.kind}</span>{i === sel && <CornerDownLeft className="size-3.5 text-accent" />}
              </li>
            ))}
          </ul>
          {items && q.trim() && !res.length && <p className="px-6 pb-6 text-sm text-ink-2">Tidak ada yang cocok dengan “{q}”. Coba istilah Latin, Inggris, atau nama penyakitnya.</p>}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
