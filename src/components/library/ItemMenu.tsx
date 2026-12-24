"use client";

import { Download, FolderInput, MoreHorizontal, Pencil, RefreshCw, Trash2 } from "lucide-react";
import { useState } from "react";
import { mutate } from "swr";
import { showError } from "@/client/actions";
import { api, fileUrl, type Job } from "@/client/api";
import { refreshLibrary, useProjects } from "@/client/hooks";
import { useT } from "@/client/i18n";
import { go, useJarvis } from "@/client/store";
import { Button, Confirm, Dialog, Field, Menu, Select, type MenuItem } from "@/components/ui";

interface Item {
  type: "document" | "artifact";
  id: string;
  title: string;
  projectId: string | null;
  /** The stored original, for documents. */
  file?: { key: string; name: string };
}

/** Rename, file under a project, download, process again, delete. */
export function ItemMenu({ item, extra = [], onDeleted, size }: { item: Item; extra?: (MenuItem | false | null)[]; onDeleted?: () => void; size?: 36 | 40 | 44 }) {
  const tr = useT();
  const [window_, setWindow] = useState<"rename" | "project" | "delete" | null>(null);
  const [title, setTitle] = useState(item.title);
  const [project, setProject] = useState(item.projectId ?? "");
  const [busy, setBusy] = useState(false);
  const { data: projects } = useProjects();
  const path = `${item.type === "document" ? "documents" : "artifacts"}/${item.id}`;
  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await work();
      setWindow(null);
      void refreshLibrary();
    } catch (error) {
      showError(error);
    } finally {
      setBusy(false);
    }
  };
  const again = async () => {
    try {
      const job = await api<Job>(`documents/${item.id}/process`, { json: { mode: "semi" } });
      await mutate("jobs");
      go(`/intelligence?job=${job.id}`);
    } catch (error) {
      showError(error);
    }
  };
  return (
    <>
      <Menu
        icon={MoreHorizontal}
        size={size}
        label={tr("Tindakan lain", "More actions")}
        items={[
          ...extra,
          { label: tr("Ganti judul", "Rename"), icon: Pencil, onSelect: () => (setTitle(item.title), setWindow("rename")) },
          { label: tr("Masukkan ke proyek", "Put in a project"), icon: FolderInput, onSelect: () => (setProject(item.projectId ?? ""), setWindow("project")) },
          item.file ? { label: tr("Unduh berkas asli", "Download the original"), icon: Download, onSelect: () => location.assign(fileUrl(item.file!.key, item.file!.name)) } : null,
          item.type === "document" ? { label: tr("Proses lagi", "Process again"), icon: RefreshCw, onSelect: () => void again() } : null,
          { label: tr("Hapus", "Delete"), icon: Trash2, danger: true, onSelect: () => setWindow("delete") },
        ]}
      />
      <Dialog
        open={window_ === "rename"}
        onClose={() => setWindow(null)}
        title={tr("Ganti judul", "Rename")}
        footer={
          <Button variant="strong" busy={busy} disabled={!title.trim()} onClick={() => void run(() => api(path, { method: "PATCH", json: { title: title.trim() } }))}>
            {tr("Simpan judul", "Save the title")}
          </Button>
        }
      >
        <Field label={tr("Judul", "Title")}>{(props) => <input {...props} autoFocus className="input" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />}</Field>
      </Dialog>
      <Dialog
        open={window_ === "project"}
        onClose={() => setWindow(null)}
        title={tr("Masukkan ke proyek", "Put in a project")}
        footer={
          <Button variant="strong" busy={busy} onClick={() => void run(() => api(path, { method: "PATCH", json: { projectId: project || null } }))}>
            {tr("Simpan", "Save")}
          </Button>
        }
      >
        <Field label={tr("Proyek", "Project")} hint={projects && !projects.length ? tr("Belum ada proyek. Buat dulu di halaman Proyek.", "There is no project yet. Create one on the Projects page.") : undefined}>
          {(props) => (
            <Select {...props} value={project} onChange={(e) => setProject(e.target.value)}>
              <option value="">{tr("Tanpa proyek", "No project")}</option>
              {projects?.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </Dialog>
      <Confirm
        danger
        busy={busy}
        open={window_ === "delete"}
        onClose={() => setWindow(null)}
        title={tr("Hapus untuk selamanya?", "Delete for good?")}
        confirm={tr("Hapus", "Delete")}
        onConfirm={() =>
          void run(async () => {
            await api(path, { method: "DELETE" });
            useJarvis.getState().toast({ tone: "success", text: tr(`“${item.title}” dihapus.`, `“${item.title}” was deleted.`) });
            onDeleted?.();
          })
        }
      >
        {item.type === "document"
          ? tr(`“${item.title}”, gambarnya, dan indeks pencariannya akan dihapus. Rangkuman dan materi yang sudah dibuat tetap tersimpan, tanpa gambar aslinya.`, `“${item.title}”, its pictures and its search index will be deleted. Summaries and materials made from it stay, without the original pictures.`)
          : tr(`“${item.title}” beserta riwayat versinya akan dihapus.`, `“${item.title}” and its version history will be deleted.`)}
      </Confirm>
    </>
  );
}
