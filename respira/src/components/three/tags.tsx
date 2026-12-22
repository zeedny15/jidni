"use client";
import { createContext, useState, useSyncExternalStore } from "react";

export interface TagItem { id: string; node: React.ReactNode; side: "left" | "right" }
/** Label DOM di atas kanvas. Isinya dirender React biasa, sedangkan posisinya ditulis langsung tiap bingkai oleh <Tag>. */
export class TagStore {
  private map = new Map<string, TagItem>();
  private subs = new Set<() => void>();
  list: TagItem[] = [];
  els = new Map<string, HTMLDivElement>();
  private emit() { this.list = [...this.map.values()]; this.subs.forEach((f) => f()); }
  set(t: TagItem) { this.map.set(t.id, t); this.emit(); }
  del(id: string) { if (this.map.delete(id)) this.emit(); }
  sub = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f); }; };
  get = () => this.list;
}
const EMPTY: TagItem[] = [];
export const TagCtx = createContext<TagStore | null>(null);
export const useTagStore = () => useState(() => new TagStore())[0];

export function TagLayer({ store }: { store: TagStore }) {
  const list = useSyncExternalStore(store.sub, store.get, () => EMPTY);
  return (
    <div className="pointer-events-none absolute inset-0 isolate overflow-hidden">
      {list.map((t) => (
        <div key={t.id} ref={(e) => { if (e) store.els.set(t.id, e); else store.els.delete(t.id); }} data-side={t.side} className="group/tag absolute left-0 top-0 opacity-0 transition-opacity duration-200">
          <div className="flex w-max -translate-y-1/2 items-center group-data-[side=left]/tag:-translate-x-full group-data-[side=left]/tag:flex-row-reverse">
            <span className="size-2 shrink-0 rounded-full border-2 border-accent bg-bg" /><span className="h-px w-5 bg-accent/70" />
            <span className="glass max-w-44 rounded-lg px-2 py-1 text-[11px] font-medium leading-snug text-ink">{t.node}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
