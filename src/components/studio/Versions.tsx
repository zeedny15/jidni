"use client";

import { ChevronDown, History } from "lucide-react";
import { useState } from "react";
import useSWR from "swr";
import { showError } from "@/client/actions";
import { api, type Version } from "@/client/api";
import { useFormat, useT } from "@/client/i18n";
import { useJarvis } from "@/client/store";
import { Prose } from "@/components/prose/Prose";
import { Button, Dialog, Empty, SkeletonLines } from "@/components/ui";

export function Versions({ artifactId, open, onClose, onRestored }: { artifactId: string; open: boolean; onClose: () => void; onRestored: () => void }) {
  const tr = useT();
  const format = useFormat();
  const { data, mutate } = useSWR<Version[]>(open ? `artifacts/${artifactId}/versions` : null);
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const run = async (key: string, work: () => Promise<unknown>) => {
    setBusy(key);
    try {
      await work();
      await mutate();
    } catch (error) {
      showError(error);
    } finally {
      setBusy(null);
    }
  };
  return (
    <Dialog wide open={open} onClose={onClose} title={tr("Riwayat versi", "Version history")}>
      <form
        className="mb-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void run("save", async () => {
            await api(`artifacts/${artifactId}/versions`, { json: { label: label.trim() || tr("Versi tersimpan", "Saved version") } });
            setLabel("");
          });
        }}
      >
        <input className="input" aria-label={tr("Nama versi", "Version name")} placeholder={tr("Nama versi, misalnya “Sebelum ujian”", "Version name, such as “Before the exam”")} maxLength={120} value={label} onChange={(e) => setLabel(e.target.value)} />
        <Button type="submit" variant="strong" busy={busy === "save"}>
          {tr("Simpan versi ini", "Save this version")}
        </Button>
      </form>
      {!data ? (
        <SkeletonLines />
      ) : !data.length ? (
        <Empty icon={History} title={tr("Belum ada versi", "No versions yet")}>
          {tr("JARVIS menyimpan versi otomatis setiap kali menulis ulang bagian.", "JARVIS saves a version by itself every time it rewrites a section.")}
        </Empty>
      ) : (
        <ul>
          {data.map((v) => (
            <li key={v.id} className="border-b border-line">
              <details className="group">
                <summary className="flex min-h-14 items-center gap-3 py-2">
                  <ChevronDown className="size-4 shrink-0 text-faint transition-transform group-open:rotate-180" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block font-[540]">{v.label}</span>
                    <span className="text-[0.8438rem] text-soft">
                      {format.dateTime(v.createdAt)} · {tr(`${v.snapshot.length} bagian`, `${v.snapshot.length} sections`)}
                    </span>
                  </span>
                  <Button
                    size="sm"
                    busy={busy === v.id}
                    onClick={(e) => {
                      e.preventDefault();
                      void run(v.id, async () => {
                        await api(`versions/${v.id}/restore`, { method: "POST" });
                        onRestored();
                        useJarvis.getState().toast({ tone: "success", text: tr(`Versi “${v.label}” dipulihkan. Isi sebelumnya juga tersimpan sebagai versi.`, `Version “${v.label}” is back. What was there before is saved as a version too.`) });
                      });
                    }}
                  >
                    {tr("Pulihkan", "Restore")}
                  </Button>
                </summary>
                <div className="max-h-96 space-y-6 overflow-y-auto pb-5 pl-7">
                  {v.snapshot.map((s) => (
                    <section key={s.id}>
                      <h3 className="title mb-2">{s.title}</h3>
                      <Prose text={s.content.replace(/\[\[figure:[\w-]+\]\]/g, "")} className="!text-[0.95rem]" />
                    </section>
                  ))}
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}
