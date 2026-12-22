"use client";
import Link from "next/link";
import { Bookmark, Crosshair, EyeOff, Focus, X } from "lucide-react";
import type { Structure } from "@/data/anatomy";
import { Rich } from "@/components/lesson/rich";
import { Button } from "@/components/ui/button";
import { Badge, Accordion } from "@/components/ui/misc";
import { useHydrated, useStore } from "@/lib/store";

export function InfoPanel({ s, node, isolate, onIsolate, onFocus, onClose, onMicro }: { s: Structure; node?: string; isolate: boolean; onIsolate: () => void; onFocus: () => void; onClose: () => void; onMicro?: () => void }) {
  const href = `/anatomi?s=${s.id}`, hyd = useHydrated();
  const marked = useStore((st) => st.bookmarks.some((b) => b.href === href)) && hyd;
  const toggle = useStore((st) => st.toggleMark);
  const R = (t: string) => <p className="leading-relaxed"><Rich>{t}</Rich></p>;
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-start gap-2 px-4 pb-3 pt-4">
        <div className="min-w-0 flex-1">
          <p className="text-xs text-ink-3">{s.region}</p>
          <h2 className="text-xl leading-tight">{s.name}</h2>
          <p className="mt-0.5 text-[13px] italic text-ink-2">{s.latin}</p>
          {node && <p className="mt-1 text-xs text-accent">{node}</p>}
          {s.schematic && <Badge tone="warn" className="mt-2">Rekonstruksi skematik</Badge>}
        </div>
        <Button variant="ghost" size="iconsm" aria-label={marked ? "Hapus penanda" : "Tandai struktur"} active={marked} onClick={() => toggle({ href, title: s.name, kind: "Anatomi" })}><Bookmark fill={marked ? "currentColor" : "none"} /></Button>
        <Button variant="ghost" size="iconsm" aria-label="Tutup panel" onClick={onClose}><X /></Button>
      </div>
      <div className="flex gap-2 border-b border-line px-4 pb-3">
        {s.micro ? <Button size="sm" variant="primary" onClick={onMicro}><Crosshair />Lihat mikroskopis</Button> : <><Button size="sm" onClick={onFocus}><Focus />Fokus</Button><Button size="sm" active={isolate} onClick={onIsolate}><EyeOff />Isolasi</Button></>}
      </div>
      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-6 pt-3 text-sm">
        <p className="mb-2 text-[15px] leading-relaxed text-ink"><Rich>{s.desc}</Rich></p>
        <Accordion defaultOpen={["lokasi", "fungsi", "klinis"]} items={[
          { id: "lokasi", title: "Letak anatomis", body: R(s.loc) },
          { id: "morf", title: "Struktur dan morfologi", body: R(s.morph) },
          { id: "fungsi", title: "Fungsi", body: R(s.func) },
          { id: "vask", title: "Vaskularisasi", body: R(s.vasc) },
          { id: "inerv", title: "Persarafan", body: R(s.innerv) },
          { id: "histo", title: "Ciri histologis", body: R(s.histo) },
          { id: "klinis", title: "Makna klinis", body: R(s.clin) },
          { id: "dz", title: "Penyakit terkait", body: <ul className="flex flex-wrap gap-1.5">{s.dz.map((d) => <li key={d.label}>{d.href ? <Link href={d.href} className="inline-block rounded-full border border-accent/40 bg-wash px-2.5 py-1 text-xs text-accent hover:border-accent">{d.label}</Link> : <span className="inline-block rounded-full border border-line px-2.5 py-1 text-xs text-ink-2">{d.label}</span>}</li>)}</ul> },
        ]} />
      </div>
    </div>
  );
}
