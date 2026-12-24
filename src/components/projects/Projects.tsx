"use client";

import { Archive, ArchiveRestore, ArrowLeft, FileUp, FolderKanban, FolderPlus, GraduationCap, MoreHorizontal, Pencil, Plus, Target, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import useSWR from "swr";
import { showError } from "@/client/actions";
import { api, type ArtifactItem, type DocumentItem, type Project } from "@/client/api";
import { refreshLibrary, useDocuments, useProjects } from "@/client/hooks";
import { useFormat, useT } from "@/client/i18n";
import { useJarvis } from "@/client/store";
import { ArtifactRow } from "@/components/library/ArtifactRow";
import { DocumentCard } from "@/components/library/Library";
import { Button, CheckRow, Confirm, Dialog, Empty, Field, LinkButton, Menu, PageHeader, Panel, Problem, Progress, SkeletonLines } from "@/components/ui";

function ProjectForm({ project, open, onClose, onSaved }: { project?: Project; open: boolean; onClose: () => void; onSaved?: (id: string) => void }) {
  const tr = useT();
  const [name, setName] = useState(project?.name ?? "");
  const [description, setDescription] = useState(project?.description ?? "");
  const [goal, setGoal] = useState(project?.goal ?? "");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      const json = { name: name.trim(), description: description.trim(), goal: goal.trim() };
      const row = await api<Project>(project ? `projects/${project.id}` : "projects", { method: project ? "PATCH" : "POST", json });
      await refreshLibrary();
      onClose();
      onSaved?.(row.id);
    } catch (error) {
      showError(error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={project ? tr("Ubah proyek", "Edit the project") : tr("Proyek baru", "New project")}
      footer={
        <Button variant="strong" busy={busy} disabled={!name.trim()} onClick={() => void save()}>
          {project ? tr("Simpan perubahan", "Save changes") : tr("Buat proyek", "Create the project")}
        </Button>
      }
    >
      <div className="space-y-4">
        <Field label={tr("Nama", "Name")}>{(p) => <input {...p} autoFocus className="input" maxLength={120} placeholder={tr("Misalnya: Blok Respirasi", "For example: Respiratory block")} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
        <Field label={tr("Tujuan", "Goal")} hint={tr("JARVIS mempertimbangkannya saat Anda bertanya tentang dokumen di proyek ini.", "JARVIS keeps it in mind when you ask about documents in this project.")}>
          {(p) => <input {...p} className="input" maxLength={500} placeholder={tr("Misalnya: siap ujian blok tanggal 20", "For example: ready for the exam on the 20th")} value={goal} onChange={(e) => setGoal(e.target.value)} />}
        </Field>
        <Field label={tr("Keterangan", "Description")}>{(p) => <textarea {...p} rows={3} className="input" maxLength={2000} value={description} onChange={(e) => setDescription(e.target.value)} />}</Field>
      </div>
    </Dialog>
  );
}

function Meters({ project: p }: { project: Project }) {
  const tr = useT();
  const rows = [
    { label: tr("Halaman dibaca", "Pages read"), now: p.pagesRead, all: p.pages },
    { label: tr("Kartu dikuasai", "Cards learned"), now: p.cardsLearned, all: p.cards },
  ].filter((r) => r.all > 0);
  return rows.map((r) => (
    <div key={r.label}>
      <p className="mb-1.5 flex justify-between text-[0.875rem]">
        <span className="text-soft">{r.label}</span>
        <span className="num">
          {r.now}/{r.all}
        </span>
      </p>
      <Progress value={r.now / r.all} label={r.label} />
    </div>
  ));
}

export function Projects() {
  const tr = useT();
  const router = useRouter();
  const { data, error, mutate } = useProjects();
  const [creating, setCreating] = useState(false);
  const active = data?.filter((p) => !p.archived);
  const archived = data?.filter((p) => p.archived) ?? [];
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        name={tr("Proyek", "Projects")}
        description={tr("Satukan dokumen dan materi untuk satu mata kuliah, blok, atau topik.", "Bring documents and materials together for a course, block or topic.")}
        actions={
          <Button variant="strong" icon={Plus} onClick={() => setCreating(true)}>
            {tr("Proyek baru", "New project")}
          </Button>
        }
      />
      {error && !data ? (
        <Problem message={(error as Error).message} onRetry={() => void mutate()} />
      ) : !active ? (
        <Panel>
          <SkeletonLines count={5} />
        </Panel>
      ) : active.length ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {active.map((p) => (
            <li key={p.id}>
              <Link href={`/projects/${p.id}`} className="glass glass-clear flex h-full flex-col gap-4 p-5 transition-transform duration-300 hover:-translate-y-0.5">
                <span>
                  <span className="title block text-[1.15rem]">{p.name}</span>
                  {p.goal && <span className="mt-1 line-clamp-2 block text-soft">{p.goal}</span>}
                </span>
                <span className="num text-[0.875rem] text-soft">
                  {tr(`${p.documents} dokumen · ${p.artifacts} materi`, `${p.documents} documents · ${p.artifacts} materials`)}
                  {p.cardsDue > 0 && tr(` · ${p.cardsDue} kartu jatuh tempo`, ` · ${p.cardsDue} cards due`)}
                </span>
                <div className="mt-auto space-y-3">
                  <Meters project={p} />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <Panel>
          <Empty icon={FolderKanban} title={tr("Belum ada proyek aktif", "No active project")} action={<Button variant="strong" onClick={() => setCreating(true)}>{tr("Buat proyek pertama", "Create the first project")}</Button>}>
            {tr("Proyek menunjukkan seberapa jauh Anda membaca dan menguasai satu topik.", "A project shows how far you have read and learned one topic.")}
          </Empty>
        </Panel>
      )}
      {archived.length > 0 && (
        <Panel className="mt-6" title={tr("Arsip", "Archive")} bodyClass="!px-2.5 !pt-1">
          <ul>
            {archived.map((p) => (
              <li key={p.id}>
                <Link href={`/projects/${p.id}`} className="flex min-h-11 items-center justify-between rounded-xl px-2.5 text-soft hover:bg-hover hover:text-ink">
                  {p.name}
                  <span className="num text-[0.875rem]">{tr(`${p.documents} dokumen`, `${p.documents} documents`)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      <ProjectForm key={String(creating)} open={creating} onClose={() => setCreating(false)} onSaved={(id) => router.push(`/projects/${id}`)} />
    </div>
  );
}

export function ProjectPage({ id }: { id: string }) {
  const tr = useT();
  const format = useFormat();
  const router = useRouter();
  const show = useJarvis((s) => s.show);
  const { data, error, mutate } = useSWR<{ project: Project; documents: DocumentItem[]; artifacts: ArtifactItem[] }>(`projects/${id}`);
  const [window_, setWindow] = useState<"edit" | "add" | "delete" | null>(null);
  if (error && !data)
    return (
      <div className="mx-auto max-w-lg space-y-4 pt-10">
        <Problem message={(error as Error).message} onRetry={() => void mutate()} />
        <LinkButton href="/projects" icon={ArrowLeft}>
          {tr("Semua proyek", "All projects")}
        </LinkButton>
      </div>
    );
  if (!data) return <SkeletonLines count={6} />;
  const { project: p, documents, artifacts } = data;
  const patch = async (json: Partial<Project>) => {
    try {
      await api(`projects/${id}`, { method: "PATCH", json });
      await refreshLibrary();
    } catch (e) {
      showError(e);
    }
  };
  return (
    <div className="mx-auto max-w-6xl">
      <Link href="/projects" className="-ml-2 mb-3 inline-flex min-h-10 items-center gap-1.5 rounded-xl px-2 text-soft hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden />
        {tr("Semua proyek", "All projects")}
      </Link>
      <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="display text-[clamp(1.75rem,1.3rem+1.8vw,2.4rem)]">{p.name}</h1>
          {p.goal && (
            <p className="mt-2 flex items-center gap-2 text-soft">
              <Target className="size-4 shrink-0 text-gold" aria-hidden />
              {p.goal}
            </p>
          )}
          {p.description && <p className="mt-2 max-w-2xl whitespace-pre-line text-soft">{p.description}</p>}
        </div>
        <div className="flex items-center gap-2">
          {p.cardsDue > 0 && (
            <LinkButton variant="gold" icon={GraduationCap} href="/studio/review">
              {tr(`Ulangi ${p.cardsDue} kartu`, `Review ${p.cardsDue} cards`)}
            </LinkButton>
          )}
          <Button variant="strong" icon={FileUp} onClick={() => show({ type: "upload", projectId: p.id })}>
            {tr("Unggah", "Upload")}
          </Button>
          <Menu
            icon={MoreHorizontal}
            size={44}
            label={tr("Tindakan proyek", "Project actions")}
            items={[
              { label: tr("Tambah dari pustaka", "Add from the library"), icon: FolderPlus, onSelect: () => setWindow("add") },
              { label: tr("Ubah", "Edit"), icon: Pencil, onSelect: () => setWindow("edit") },
              { label: p.archived ? tr("Aktifkan lagi", "Make active again") : tr("Arsipkan", "Archive"), icon: p.archived ? ArchiveRestore : Archive, onSelect: () => void patch({ archived: !p.archived }) },
              { label: tr("Hapus proyek", "Delete the project"), icon: Trash2, danger: true, onSelect: () => setWindow("delete") },
            ]}
          />
        </div>
      </header>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-5">
          {documents.length ? (
            <ul className="grid gap-4 sm:grid-cols-2">
              {documents.map((d) => (
                <li key={d.id}>
                  <DocumentCard document={d} />
                </li>
              ))}
            </ul>
          ) : (
            <Panel>
              <Empty
                icon={FileUp}
                title={tr("Belum ada dokumen di proyek ini", "No documents in this project")}
                action={
                  <>
                    <Button variant="strong" onClick={() => show({ type: "upload", projectId: p.id })}>
                      {tr("Unggah dokumen", "Upload documents")}
                    </Button>
                    <Button onClick={() => setWindow("add")}>{tr("Tambah dari pustaka", "Add from the library")}</Button>
                  </>
                }
              />
            </Panel>
          )}
          {artifacts.length > 0 && (
            <Panel title={tr("Materi belajar", "Study materials")} bodyClass="!px-2.5 !pt-1">
              <ul>
                {artifacts.map((a) => (
                  <li key={a.id}>
                    <ArtifactRow artifact={a} />
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
        <Panel title={tr("Kemajuan", "Progress")} bodyClass="space-y-4">
          <Meters project={p} />
          {!p.pages && !p.cards && <p className="text-soft">{tr("Kemajuan muncul setelah ada dokumen.", "Progress shows once there are documents.")}</p>}
          <p className="text-[0.875rem] text-faint">{tr(`Diperbarui ${format.ago(p.updatedAt)}`, `Updated ${format.ago(p.updatedAt)}`)}</p>
        </Panel>
      </div>
      <ProjectForm key={window_ === "edit" ? "open" : "closed"} project={p} open={window_ === "edit"} onClose={() => setWindow(null)} />
      <AddDocuments open={window_ === "add"} projectId={p.id} onClose={() => setWindow(null)} />
      <Confirm
        danger
        open={window_ === "delete"}
        onClose={() => setWindow(null)}
        title={tr("Hapus proyek ini?", "Delete this project?")}
        confirm={tr("Hapus proyek", "Delete the project")}
        onConfirm={() =>
          void api(`projects/${id}`, { method: "DELETE" })
            .then(() => {
              router.replace("/projects");
              return refreshLibrary();
            })
            .catch(showError)
        }
      >
        {tr("Dokumen dan materi di dalamnya tetap tersimpan di pustaka.", "Its documents and materials stay in the library.")}
      </Confirm>
    </div>
  );
}

function AddDocuments({ open, projectId, onClose }: { open: boolean; projectId: string; onClose: () => void }) {
  const tr = useT();
  const { data } = useDocuments();
  const [chosen, setChosen] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const free = data?.filter((d) => d.projectId !== projectId) ?? [];
  const add = async () => {
    setBusy(true);
    try {
      await Promise.all(chosen.map((id) => api(`documents/${id}`, { method: "PATCH", json: { projectId } })));
      await refreshLibrary();
      setChosen([]);
      onClose();
    } catch (error) {
      showError(error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={tr("Tambah dari pustaka", "Add from the library")}
      footer={
        <Button variant="strong" busy={busy} disabled={!chosen.length} onClick={() => void add()}>
          {chosen.length ? tr(`Tambahkan ${chosen.length} dokumen`, `Add ${chosen.length} documents`) : tr("Pilih dokumen", "Choose documents")}
        </Button>
      }
    >
      {free.length ? (
        <div className="-mx-2">
          {free.map((d) => (
            <CheckRow key={d.id} title={d.title} detail={d.projectId ? tr("Akan dipindahkan dari proyek lain", "Will move from another project") : undefined} checked={chosen.includes(d.id)} onChange={(on) => setChosen((c) => (on ? [...c, d.id] : c.filter((x) => x !== d.id)))} />
          ))}
        </div>
      ) : (
        <p className="text-soft">{tr("Semua dokumen di pustaka sudah ada di proyek ini.", "Every document in the library is already here.")}</p>
      )}
    </Dialog>
  );
}
