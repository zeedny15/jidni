"use client";

import { ArrowRight, CircleAlert, CircleCheck, FileUp, RotateCcw, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type DragEvent } from "react";
import { create } from "zustand";
import { ApiError, upload, type Job } from "@/client/api";
import { refreshLibrary, useProjects } from "@/client/hooks";
import { useFormat, useT } from "@/client/i18n";
import { say } from "@/client/store";
import { mutate } from "swr";
import { Button, cx, IconButton, Progress, Segmented, Select } from "@/components/ui";

export const ACCEPT = ".pdf,.docx,.pptx,.txt,.md,.csv,.png,.jpg,.jpeg,.webp,.tif,.tiff,.bmp";

interface Item {
  id: number;
  file: File;
  progress: number;
  state: "waiting" | "sending" | "done" | "duplicate" | "failed";
  error?: string;
  documentId?: string;
  job?: Job | null;
  abort: AbortController;
  options: { project?: string; mode?: "auto" | "semi" };
}

/** Uploads continue while the owner moves around, so they live outside any page. */
const useUploads = create<{ items: Item[] }>()(() => ({ items: [] }));
let nextId = 1;
let sending = 0;
const change = (id: number, patch: Partial<Item>) => useUploads.setState((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) }));

function pump() {
  for (const item of useUploads.getState().items) {
    if (sending >= 2) return;
    if (item.state !== "waiting") continue;
    sending++;
    change(item.id, { state: "sending", progress: 0, error: undefined });
    upload(item.file, item.options, (progress) => change(item.id, { progress }), item.abort.signal)
      .then(({ document, duplicate, job }) => {
        change(item.id, { state: duplicate ? "duplicate" : "done", documentId: document.id, job });
        void mutate("jobs");
        void refreshLibrary();
      })
      .catch((error: Error) => {
        if (error.name === "AbortError") useUploads.setState((s) => ({ items: s.items.filter((i) => i.id !== item.id) }));
        else change(item.id, { state: "failed", error: error instanceof ApiError ? error.message : say("Unggahan gagal.", "The upload failed.") });
      })
      .finally(() => {
        sending--;
        pump();
      });
  }
}

export function addUploads(files: Iterable<File>, options: Item["options"]) {
  const items = [...files].map((file): Item => ({ id: nextId++, file, progress: 0, state: "waiting", abort: new AbortController(), options }));
  useUploads.setState((s) => ({ items: [...s.items.filter((i) => i.state !== "done" && i.state !== "duplicate"), ...items] }));
  pump();
}

export function Uploader({ projectId, files, mode: initialMode, onOpen }: { projectId?: string; files?: File[]; mode: "auto" | "semi"; onOpen?: () => void }) {
  const tr = useT();
  const format = useFormat();
  const { data: projects } = useProjects();
  const items = useUploads((s) => s.items);
  const [over, setOver] = useState(false);
  const [mode, setMode] = useState(initialMode);
  const [project, setProject] = useState(projectId ?? "");
  const input = useRef<HTMLInputElement>(null);
  const handed = useRef<File[] | undefined>(undefined);

  useEffect(() => {
    if (files?.length && handed.current !== files) {
      handed.current = files;
      addUploads(files, { project: projectId, mode: initialMode });
    }
  }, [files, projectId, initialMode]);

  const add = (list: FileList | null) => list?.length && addUploads(list, { project: project || undefined, mode });
  const drop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    add(e.dataTransfer.files);
  };
  const active = projects?.filter((p) => !p.archived) ?? [];
  return (
    <div className="space-y-4">
      <div className={cx("grid items-end gap-3", active.length > 0 && "sm:grid-cols-2")}>
        <Segmented
          label={tr("Alur kerja", "Workflow")}
          value={mode}
          onChange={setMode}
          options={[
            { value: "auto", label: tr("Otomatis", "Automatic") },
            { value: "semi", label: tr("Semi-otomatis", "Semi-automatic") },
          ]}
        />
        {active.length > 0 && (
          <Select aria-label={tr("Proyek", "Project")} value={project} onChange={(e) => setProject(e.target.value)}>
            <option value="">{tr("Tanpa proyek", "No project")}</option>
            {active.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        )}
      </div>
      <p className="text-[0.875rem] text-soft">
        {mode === "auto"
          ? tr("JARVIS mengerjakan semua tahap yang Anda aktifkan di Pengaturan, lalu menyimpannya ke pustaka.", "JARVIS runs every stage you enabled in Settings and saves the results to the library.")
          : tr("JARVIS berhenti di setiap tahap penting dan menunggu persetujuan Anda.", "JARVIS stops at each important stage and waits for your approval.")}
      </p>
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={drop}
        className={cx("group flex w-full flex-col items-center gap-2 rounded-[1.1rem] px-5 py-9 text-center transition-[background-color,box-shadow] duration-300", over ? "bg-gold-wash shadow-[inset_0_0_0_2px_var(--gold-fill)]" : "bg-field shadow-[inset_0_0_0_1px_var(--line-strong)] hover:bg-gold-wash")}
      >
        <FileUp className={cx("size-8 text-gold transition-transform duration-300", over ? "-translate-y-1" : "group-hover:-translate-y-0.5")} strokeWidth={1.2} aria-hidden />
        <span className="title text-base">{tr("Letakkan berkas di sini atau pilih dari perangkat", "Drop files here or choose from this device")}</span>
        <span className="text-[0.875rem] text-soft">{tr("PDF, DOCX, PPTX, TXT, dan gambar (dibaca dengan OCR). Boleh beberapa sekaligus.", "PDF, DOCX, PPTX, TXT and images (read with OCR). Several at once is fine.")}</span>
      </button>
      <input
        ref={input}
        type="file"
        multiple
        accept={ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-label={tr("Pilih berkas", "Choose files")}
        onChange={(e) => {
          add(e.target.files);
          e.target.value = "";
        }}
      />
      {items.length > 0 && (
        <ul className="divide-y divide-line">
          {items.map((item) => (
            <li key={item.id} className="flex items-center gap-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="truncate">{item.file.name}</p>
                {item.state === "sending" || item.state === "waiting" ? (
                  <Progress className="mt-2" value={item.state === "waiting" ? 0 : item.progress} label={item.file.name} />
                ) : (
                  <p className={cx("flex items-center gap-1.5 text-[0.875rem]", item.state === "failed" ? "text-alert" : "text-soft")}>
                    {item.state === "failed" ? <CircleAlert className="size-4 shrink-0" aria-hidden /> : <CircleCheck className="size-4 shrink-0 text-ok" aria-hidden />}
                    {item.state === "failed" ? item.error : item.state === "duplicate" ? tr("Dokumen ini sudah ada di pustaka", "This document is already in the library") : `${tr("Diterima, sedang dibaca", "Received, being read")} · ${format.size(item.file.size)}`}
                  </p>
                )}
              </div>
              {item.state === "failed" && <IconButton size={40} icon={RotateCcw} label={tr("Coba lagi", "Try again")} onClick={() => (change(item.id, { state: "waiting", abort: new AbortController() }), pump())} />}
              {item.documentId ? (
                <Link href={item.job ? `/intelligence?job=${item.job.id}` : `/documents/${item.documentId}`} onClick={onOpen} className="inline-flex min-h-11 items-center gap-1.5 rounded-control px-3 text-gold hover:bg-gold-wash">
                  {item.job ? tr("Lihat proses", "View progress") : tr("Buka", "Open")}
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              ) : (
                <IconButton
                  size={40}
                  icon={X}
                  label={tr("Batalkan unggahan", "Cancel upload")}
                  onClick={() => {
                    item.abort.abort();
                    if (item.state !== "sending") useUploads.setState((s) => ({ items: s.items.filter((i) => i.id !== item.id) }));
                  }}
                />
              )}
            </li>
          ))}
        </ul>
      )}
      {items.some((i) => i.state === "done" || i.state === "duplicate") && (
        <Button size="sm" variant="quiet" onClick={() => useUploads.setState((s) => ({ items: s.items.filter((i) => i.state !== "done" && i.state !== "duplicate") }))}>
          {tr("Bersihkan daftar", "Clear list")}
        </Button>
      )}
    </div>
  );
}
