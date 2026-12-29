"use client";

import { AudioLines, Bot, Check, CircleAlert, Copy, Database, HardDrive, KeyRound, LogOut, Mic, Monitor, Moon, Search, Smartphone, Sun, Trash2, Workflow as Flow, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import useSWR from "swr";
import { encode } from "uqr";
import { showError } from "@/client/actions";
import { api } from "@/client/api";
import { useBrowser } from "@/client/hooks";
import { setLanguage, STEP_NAMES, useFormat, useLang, useT } from "@/client/i18n";
import { setTheme, useJarvis } from "@/client/store";
import { browserCanListen, readAloud } from "@/client/voice";
import { MODELS } from "@/lib/models";
import { OPTIONAL_STEPS, type SearchMode, type ServiceStatus, type VoiceSettings, type WorkflowSettings } from "@/lib/types";
import { Button, CheckRow, Confirm, cx, Field, PageHeader, Panel, Problem, Segmented, Select, SkeletonLines, Switch } from "@/components/ui";

type SecretName = "gemini" | "anthropic" | "voyage" | "openai" | "elevenlabs";
interface SettingsData {
  name: string;
  status: ServiceStatus;
  secrets: Record<SecretName, { source: "environment" | "vault"; hint: string } | null>;
  workflow: WorkflowSettings;
  voice: VoiceSettings;
  usage: { model: string; requests: number; input: number; cached: number; output: number; cost: number }[];
}
type Patch = { name?: string; model?: string; search?: SearchMode; workflow?: Partial<WorkflowSettings>; voice?: Partial<VoiceSettings> };

const KEYS: Record<SecretName, { name: string; url: string; site: string; placeholder: string }> = {
  gemini: { name: "Gemini", url: "https://aistudio.google.com/apikey", site: "aistudio.google.com", placeholder: "AIza… / AQ.…" },
  anthropic: { name: "Claude", url: "https://platform.claude.com/settings/keys", site: "platform.claude.com", placeholder: "sk-ant-…" },
  voyage: { name: "Voyage AI", url: "https://dashboard.voyageai.com/", site: "dashboard.voyageai.com", placeholder: "pa-…" },
  openai: { name: "OpenAI", url: "https://platform.openai.com/api-keys", site: "platform.openai.com", placeholder: "sk-…" },
  elevenlabs: { name: "ElevenLabs", url: "https://elevenlabs.io/app/settings/api-keys", site: "elevenlabs.io", placeholder: "sk_…" },
};

export function Settings({ theme }: { theme: "light" | "dark" | "system" }) {
  const tr = useT();
  const router = useRouter();
  const { data, error, mutate } = useSWR<SettingsData>("settings", { refreshInterval: (d) => (d?.status.search.state === "loading" ? 3000 : d && !d.status.link ? 10_000 : 0) });
  const jumped = useRef(false);
  useEffect(() => {
    if (!data || jumped.current) return;
    jumped.current = true;
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: "start" });
  }, [data]);
  const change = async (patch: Patch) => {
    const before = data;
    // Shown at once; put back if the server refuses.
    void mutate((d) => d && { ...d, ...(patch.name ? { name: patch.name } : {}), workflow: { ...d.workflow, ...patch.workflow }, voice: { ...d.voice, ...patch.voice }, status: { ...d.status, ai: { ...d.status.ai, model: patch.model ?? d.status.ai.model }, search: { ...d.status.search, mode: patch.search ?? d.status.search.mode } } }, { revalidate: false });
    try {
      await api("settings", { method: "PATCH", json: patch });
      if (patch.voice) useJarvis.setState((s) => ({ voice: { ...s.voice, ...patch.voice } }));
      await mutate();
      if (patch.name) router.refresh();
    } catch (e) {
      showError(e);
      void mutate(before, { revalidate: true });
    }
  };
  if (error && !data) return <Problem message={(error as Error).message} onRetry={() => void mutate()} />;
  const props = { data: data!, change, refresh: () => mutate().then(() => router.refresh()) };
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader name={tr("Pengaturan", "Settings")} description={tr("Semua kunci disimpan terenkripsi di server ini dan tidak pernah dikirim ke peramban.", "Every key is stored encrypted on this server and never sent to the browser.")} />
      {!data ? (
        <Panel>
          <SkeletonLines count={8} />
        </Panel>
      ) : (
        <div className="space-y-5">
          <Ai {...props} />
          <Devices link={data.status.link} />
          <Workflow {...props} />
          <Voice {...props} />
          <SearchService {...props} />
          <Look theme={theme} />
          <Account {...props} />
          <System status={data.status} />
        </div>
      )}
    </div>
  );
}

interface Part {
  data: SettingsData;
  change: (patch: Patch) => Promise<void>;
  refresh: () => Promise<void>;
}

function Section({ id, icon: Icon, title, status, children }: { id: string; icon: LucideIcon; title: string; status?: ReactNode; children: ReactNode }) {
  return (
    <Panel
      id={id}
      className="scroll-mt-6"
      title={
        <span className="flex items-center gap-2.5">
          <Icon className="size-5 text-gold" strokeWidth={1.5} aria-hidden />
          {title}
        </span>
      }
      action={status}
      bodyClass="space-y-6 !pt-3"
    >
      {children}
    </Panel>
  );
}

function State({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <span className={cx("inline-flex items-center gap-1.5 text-[0.875rem] font-[540]", ok ? "text-ok" : "text-alert")}>
      {ok ? <Check className="size-4" aria-hidden /> : <CircleAlert className="size-4" aria-hidden />}
      {children}
    </span>
  );
}

/** Setting, testing and removing one service key. */
function KeyField({ name, secret, refresh, hint }: { name: SecretName; secret: SettingsData["secrets"][SecretName]; refresh: () => Promise<void>; hint?: ReactNode }) {
  const tr = useT();
  const toast = useJarvis((s) => s.toast);
  const service = KEYS[name];
  const [value, setValue] = useState("");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { resumed } = await api<{ resumed: number }>(`settings/secrets/${name}`, { method: "PUT", json: { value: value.trim() } });
      setValue("");
      setEditing(false);
      await refresh();
      toast({ tone: "success", text: resumed ? tr(`${service.name} terhubung. ${resumed} proses yang menunggu dilanjutkan.`, `${service.name} is connected. ${resumed} waiting jobs have resumed.`) : tr(`${service.name} terhubung.`, `${service.name} is connected.`) });
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    setRemoving(false);
    try {
      await api(`settings/secrets/${name}`, { method: "DELETE" });
      await refresh();
    } catch (cause) {
      showError(cause);
    }
  };
  if (secret && !editing)
    return (
      <div>
        <p className="mb-1.5 font-[540]">{tr(`Kunci ${service.name}`, `${service.name} key`)}</p>
        <div className="flex flex-wrap items-center gap-2">
          <span className="num mr-auto text-soft">
            {secret.hint}
            {secret.source === "environment" && <span className="text-faint"> · {tr("dari variabel lingkungan server", "from the server environment")}</span>}
          </span>
          <Button size="sm" onClick={() => setEditing(true)}>
            {secret.source === "environment" ? tr("Pakai kunci lain", "Use another key") : tr("Ganti kunci", "Replace the key")}
          </Button>
          {secret.source === "vault" && (
            <Button size="sm" variant="quiet" icon={Trash2} onClick={() => setRemoving(true)}>
              {tr("Hapus", "Remove")}
            </Button>
          )}
        </div>
        <Confirm danger open={removing} onClose={() => setRemoving(false)} title={tr(`Hapus kunci ${service.name}?`, `Remove the ${service.name} key?`)} confirm={tr("Hapus kunci", "Remove the key")} onConfirm={() => void remove()}>
          {tr("Fitur yang memakai layanan ini berhenti sampai kunci baru disimpan.", "Features that use this service stop until a new key is saved.")}
        </Confirm>
      </div>
    );
  return (
    <form onSubmit={(e) => void save(e)}>
      <Field
        label={tr(`Kunci ${service.name}`, `${service.name} key`)}
        error={error}
        hint={
          <>
            {hint} {tr("Buat kunci di ", "Create a key at ")}
            <a href={service.url} target="_blank" rel="noreferrer noopener" className="text-gold underline underline-offset-2">
              {service.site}
            </a>
          </>
        }
      >
        {(p) => (
          <div className="flex flex-wrap gap-2">
            <input {...p} className="input min-w-52 flex-1" type="password" autoComplete="off" spellCheck={false} placeholder={service.placeholder} value={value} onChange={(e) => setValue(e.target.value)} />
            <Button type="submit" variant="strong" icon={KeyRound} busy={busy} disabled={value.trim().length < 8}>
              {tr("Uji dan simpan", "Test and save")}
            </Button>
            {editing && (
              <Button variant="quiet" onClick={() => (setEditing(false), setError(null), setValue(""))}>
                {tr("Batal", "Cancel")}
              </Button>
            )}
          </div>
        )}
      </Field>
    </form>
  );
}

function Choice<V extends string>({ value, options, onChange, label }: { value: V; options: { value: V; title: string; detail: string; note?: string }[]; onChange: (v: V) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="-mx-2">
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value} onClick={() => onChange(o.value)} className="flex w-full items-start gap-3 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-hover">
          <span className={cx("mt-1 grid size-4.5 shrink-0 place-items-center rounded-full", o.value === value ? "shadow-[inset_0_0_0_5.5px_var(--gold-fill)]" : "shadow-[inset_0_0_0_1.5px_var(--line-strong)]")} />
          <span className="min-w-0 flex-1">
            <span className="block font-[540]">{o.title}</span>
            <span className="block text-[0.875rem] text-soft">{o.detail}</span>
          </span>
          {o.note && <span className="num shrink-0 pt-0.5 text-right text-[0.8125rem] text-faint">{o.note}</span>}
        </button>
      ))}
    </div>
  );
}

/** What using the free service costs in privacy; shown wherever its key is asked for. */
export function FreeNote() {
  const tr = useT();
  return (
    <p className="text-[0.875rem] text-soft">
      {tr(
        "Di paket gratis, Google boleh memakai dan meninjau isi yang dikirim untuk mengembangkan produknya, dan jumlah pemakaian per hari dibatasi. Jangan unggah data pasien atau dokumen rahasia.",
        "On the free tier Google may use and review what is sent to improve its products, and daily use is limited. Do not upload patient data or confidential documents.",
      )}
    </p>
  );
}

function Ai({ data, change, refresh }: Part) {
  const tr = useT();
  const format = useFormat();
  const { ai } = data.status;
  const connected = (["gemini", "anthropic"] as const).filter((p) => data.secrets[p]);
  const models = MODELS.filter((m) => (connected.length ? connected : ["gemini"]).includes(m.provider));
  const total = data.usage.reduce((n, u) => n + u.cost, 0);
  return (
    <Section id="ai" icon={Bot} title={tr("Kecerdasan AI", "AI intelligence")} status={<State ok={ai.configured}>{ai.configured ? tr("Terhubung", "Connected") : tr("Belum terhubung", "Not connected")}</State>}>
      {!ai.configured && <p className="text-soft">{tr("Tanpa kunci, JARVIS tetap membaca dokumen, menjalankan OCR, dan mencari di pustaka. Rangkuman, naskah, kuis, dan percakapan memerlukan salah satu kunci di bawah. Gemini gratis.", "Without a key JARVIS still reads documents, runs OCR and searches the library. Summaries, scripts, quizzes and conversations need one of the keys below. Gemini is free.")}</p>}
      <div className="space-y-2">
        <KeyField name="gemini" secret={data.secrets.gemini} refresh={refresh} hint={tr("Gratis, cukup akun Google tanpa kartu.", "Free; a Google account is enough, no card.")} />
        <FreeNote />
      </div>
      <KeyField name="anthropic" secret={data.secrets.anthropic} refresh={refresh} hint={tr("Opsional dan berbayar sesuai pemakaian.", "Optional, and billed by use.")} />
      <div>
        <p className="mb-1 font-[540]">{tr("Model", "Model")}</p>
        <Choice label={tr("Model AI", "AI model")} value={ai.model} onChange={(model) => void change({ model })} options={models.map((m) => ({ value: m.id, title: m.name, detail: tr(m.id_note, m.en_note), note: m.output ? `$${m.input} / $${m.output}` : tr("Gratis", "Free") }))} />
        <p className="text-[0.8438rem] text-faint">
          {models.some((m) => m.output) ? tr("Harga daftar per satu juta token masuk / keluar.", "List price per million tokens in / out.") : tr("Bila kuota satu model habis, JARVIS pindah sendiri ke model gratis berikutnya.", "When one model's quota runs out, JARVIS moves to the next free model by itself.")}
        </p>
      </div>
      {data.usage.length > 0 && (
        <div>
          <p className="mb-1 font-[540]">{tr("Pemakaian 30 hari terakhir", "Use in the last 30 days")}</p>
          <div className="overflow-x-auto">
            <table className="num w-full min-w-md text-[0.875rem]">
              <thead className="text-left text-soft">
                <tr>
                  <th className="py-1.5 pr-3 font-[480]">{tr("Model", "Model")}</th>
                  <th className="py-1.5 pr-3 text-right font-[480]">{tr("Permintaan", "Requests")}</th>
                  <th className="py-1.5 pr-3 text-right font-[480]">{tr("Token masuk", "Tokens in")}</th>
                  <th className="py-1.5 pr-3 text-right font-[480]">{tr("Dari cache", "Cached")}</th>
                  <th className="py-1.5 pr-3 text-right font-[480]">{tr("Token keluar", "Tokens out")}</th>
                  <th className="py-1.5 text-right font-[480]">{tr("Perkiraan", "Estimate")}</th>
                </tr>
              </thead>
              <tbody>
                {data.usage.map((u) => (
                  <tr key={u.model} className="border-t border-line">
                    <td className="py-2 pr-3">{MODELS.find((m) => m.id === u.model)?.name ?? u.model}</td>
                    <td className="py-2 pr-3 text-right">{format.number(u.requests)}</td>
                    <td className="py-2 pr-3 text-right">{format.number(u.input)}</td>
                    <td className="py-2 pr-3 text-right">{format.number(u.cached)}</td>
                    <td className="py-2 pr-3 text-right">{format.number(u.output)}</td>
                    <td className="py-2 text-right">${u.cost.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data.usage.length > 1 && <p className="num mt-1 text-right text-[0.875rem]">{tr(`Total $${total.toFixed(2)}`, `Total $${total.toFixed(2)}`)}</p>}
        </div>
      )}
    </Section>
  );
}

function Count({ label, value, onSave }: { label: string; value: number; onSave: (n: number) => void }) {
  const [text, setText] = useState(String(value));
  const commit = () => {
    const n = Math.min(100, Math.max(5, Math.round(Number(text)) || value));
    setText(String(n));
    if (n !== value) onSave(n);
  };
  return <Field label={label}>{(p) => <input {...p} className="input num" type="number" inputMode="numeric" min={5} max={100} value={text} onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === "Enter" && commit()} />}</Field>;
}

function Workflow({ data, change }: Part) {
  const tr = useT();
  const { workflow: w } = data;
  return (
    <Section id="alur" icon={Flow} title={tr("Alur kerja dokumen", "Document workflow")}>
      <Choice
        label={tr("Mode", "Mode")}
        value={w.mode}
        onChange={(mode) => void change({ workflow: { mode } })}
        options={[
          { value: "auto", title: tr("Otomatis", "Automatic"), detail: tr("Setelah diunggah, JARVIS langsung menjalankan semua langkah di bawah.", "After an upload JARVIS runs every step below by itself.") },
          { value: "semi", title: tr("Semi-otomatis", "Semi-automatic"), detail: tr("JARVIS berhenti setelah membaca dan sebelum menulis, menunggu persetujuan Anda.", "JARVIS stops after reading and before writing, and waits for your approval.") },
        ]}
      />
      <div>
        <p className="mb-1 font-[540]">{tr("Langkah yang dijalankan", "Steps to run")}</p>
        <p className="mb-1 text-[0.875rem] text-faint">{tr("Ekstraksi teks, OCR, struktur bab, dan indeks pencarian selalu dijalankan.", "Text extraction, OCR, chapter structure and the search index always run.")}</p>
        <div className="-mx-2.5 grid sm:grid-cols-2">
          {OPTIONAL_STEPS.map((step) => (
            <CheckRow key={step} title={tr(...STEP_NAMES[step])} checked={w.steps.includes(step)} onChange={(on) => void change({ workflow: { steps: OPTIONAL_STEPS.filter((s) => (s === step ? on : w.steps.includes(s))) } })} />
          ))}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={tr("Bahasa materi", "Material language")}>
          {(p) => (
            <Select {...p} value={w.language} onChange={(e) => void change({ workflow: { language: e.target.value as WorkflowSettings["language"] } })}>
              <option value="id">Bahasa Indonesia</option>
              <option value="en">English</option>
              <option value="document">{tr("Ikuti dokumen", "Follow the document")}</option>
            </Select>
          )}
        </Field>
        <Count key={`c${w.cardCount}`} label={tr("Jumlah kartu", "Cards")} value={w.cardCount} onSave={(cardCount) => void change({ workflow: { cardCount } })} />
        <Count key={`q${w.quizCount}`} label={tr("Jumlah soal", "Questions")} value={w.quizCount} onSave={(quizCount) => void change({ workflow: { quizCount } })} />
      </div>
    </Section>
  );
}

/** Asks for the microphone and says plainly what happened. */
function MicTest() {
  const tr = useT();
  const [state, setState] = useState<"idle" | "asking" | "ok" | "denied" | "missing">("idle");
  const test = async () => {
    setState("asking");
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: true });
      media.getTracks().forEach((t) => t.stop());
      setState("ok");
    } catch (error) {
      setState((error as DOMException).name === "NotAllowedError" ? "denied" : "missing");
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button icon={Mic} busy={state === "asking"} onClick={() => void test()}>
        {tr("Uji mikrofon", "Test the microphone")}
      </Button>
      <span role="status" className="text-[0.875rem]">
        {state === "ok" && <State ok>{tr("Mikrofon siap", "The microphone is ready")}</State>}
        {state === "denied" && <State ok={false}>{tr("Izin ditolak. Buka izin situs di bilah alamat, lalu izinkan mikrofon.", "Permission denied. Open the site permissions in the address bar and allow the microphone.")}</State>}
        {state === "missing" && <State ok={false}>{tr("Mikrofon tidak ditemukan, atau halaman tidak dibuka lewat HTTPS.", "No microphone found, or the page is not opened over HTTPS.")}</State>}
      </span>
    </div>
  );
}

function Voice({ data, change, refresh }: Part) {
  const tr = useT();
  const { voice: v } = data;
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const canListen = useBrowser(browserCanListen, true);
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const read = () => setVoices(speechSynthesis.getVoices());
    read();
    speechSynthesis.addEventListener("voiceschanged", read);
    return () => speechSynthesis.removeEventListener("voiceschanged", read);
  }, []);
  const code = v.locale.slice(0, 2);
  const fitting = voices.filter((x) => x.lang.toLowerCase().startsWith(code) || (code === "id" && /^(in|ms)\b/i.test(x.lang)));
  const uses = (s: "openai" | "elevenlabs") => v.recognition === s || v.synthesis === s;
  const missing = (s: VoiceSettings["recognition"]) => s !== "browser" && !data.status.voice[s];
  const ready = !missing(v.recognition) && !missing(v.synthesis);
  const services = (browser: string) => (
    <>
      <option value="browser">{browser}</option>
      <option value="openai">OpenAI</option>
      <option value="elevenlabs">ElevenLabs</option>
    </>
  );
  return (
    <Section id="suara" icon={AudioLines} title={tr("Suara", "Voice")} status={<State ok={ready}>{ready ? tr("Siap", "Ready") : tr("Perlu kunci", "Needs a key")}</State>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={tr("Pengenal ucapan", "Speech recognition")} hint={v.recognition === "browser" && !canListen ? tr("Peramban ini tidak punya pengenal ucapan. Pilih OpenAI atau ElevenLabs.", "This browser has no speech recognition. Choose OpenAI or ElevenLabs.") : undefined}>
          {(p) => (
            <Select {...p} value={v.recognition} onChange={(e) => void change({ voice: { recognition: e.target.value as VoiceSettings["recognition"] } })}>
              {services(tr("Bawaan peramban (gratis)", "Browser (free)"))}
            </Select>
          )}
        </Field>
        <Field label={tr("Suara JARVIS", "JARVIS’s voice")}>
          {(p) => (
            <Select {...p} value={v.synthesis} onChange={(e) => void change({ voice: { synthesis: e.target.value as VoiceSettings["synthesis"] } })}>
              {services(tr("Bawaan perangkat (gratis)", "Device (free)"))}
            </Select>
          )}
        </Field>
        <Field label={tr("Bahasa ucapan", "Spoken language")}>
          {(p) => (
            <Select {...p} value={v.locale} onChange={(e) => void change({ voice: { locale: e.target.value as VoiceSettings["locale"], browserVoice: "" } })}>
              <option value="id-ID">Bahasa Indonesia</option>
              <option value="en-US">English</option>
            </Select>
          )}
        </Field>
        {v.synthesis === "browser" && (
          <Field label={tr("Pilihan suara", "Voice")} hint={voices.length > 0 && !fitting.length ? tr("Perangkat ini belum punya suara bahasa ini. Pasang di pengaturan bahasa perangkat, atau pakai OpenAI/ElevenLabs.", "This device has no voice for this language. Install one in the device’s language settings, or use OpenAI/ElevenLabs.") : undefined}>
            {(p) => (
              <Select {...p} value={v.browserVoice} onChange={(e) => void change({ voice: { browserVoice: e.target.value } })}>
                <option value="">{tr("Pilih otomatis", "Choose for me")}</option>
                {fitting.map((x) => (
                  <option key={x.voiceURI} value={x.name}>
                    {x.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}
      </div>
      {uses("openai") && <KeyField name="openai" secret={data.secrets.openai} refresh={refresh} />}
      {uses("elevenlabs") && <KeyField name="elevenlabs" secret={data.secrets.elevenlabs} refresh={refresh} />}
      <Rate key={v.rate} value={v.rate} onSave={(rate) => void change({ voice: { rate } })} />
      <div className="flex items-center justify-between gap-4">
        <span>
          <span className="block font-[540]">{tr("Percakapan berkelanjutan", "Continuous conversation")}</span>
          <span className="text-[0.875rem] text-soft">{tr("Setelah menjawab, JARVIS langsung mendengarkan lagi.", "After answering, JARVIS listens again right away.")}</span>
        </span>
        <Switch label={tr("Percakapan berkelanjutan", "Continuous conversation")} checked={v.handsFree} onChange={(handsFree) => void change({ voice: { handsFree } })} />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button icon={AudioLines} onClick={() => void readAloud([v.locale === "id-ID" ? "Selamat datang kembali. Ada yang bisa saya bantu hari ini?" : "Welcome back. JARVIS is ready."], "JARVIS")}>
          {tr("Dengarkan suara JARVIS", "Hear JARVIS")}
        </Button>
        <MicTest />
      </div>
    </Section>
  );
}

function Rate({ value, onSave }: { value: number; onSave: (n: number) => void }) {
  const tr = useT();
  const [rate, setRate] = useState(value);
  const save = () => rate !== value && onSave(rate);
  return (
    <Field label={tr(`Kecepatan bicara ${rate.toFixed(2).replace(/0$/, "")}×`, `Speaking speed ${rate.toFixed(2).replace(/0$/, "")}×`)}>
      {(p) => <input {...p} type="range" min={0.5} max={2} step={0.05} value={rate} onChange={(e) => setRate(Number(e.target.value))} onPointerUp={save} onKeyUp={save} onBlur={save} className="range" style={{ "--at": `${((rate - 0.5) / 1.5) * 100}%` } as CSSProperties} />}
    </Field>
  );
}

function SearchService({ data, change, refresh }: Part) {
  const tr = useT();
  const toast = useJarvis((s) => s.toast);
  const { search } = data.status;
  const [busy, setBusy] = useState(false);
  const reindex = async () => {
    setBusy(true);
    try {
      const { documents } = await api<{ documents: number }>("search/reindex", { method: "POST" });
      toast({ tone: "success", text: tr(`${documents} dokumen diindeks ulang.`, `${documents} documents were indexed again.`) });
      await refresh();
    } catch (error) {
      showError(error);
    } finally {
      setBusy(false);
    }
  };
  const STATES = { ready: tr("Berdasarkan makna", "By meaning"), loading: tr("Menyiapkan model", "Preparing the model"), unavailable: tr("Hanya kata", "Words only"), off: tr("Hanya kata", "Words only") };
  return (
    <Section id="pencarian" icon={Search} title={tr("Pencarian pustaka", "Library search")} status={<State ok={search.state === "ready"}>{STATES[search.state]}</State>}>
      {search.state === "unavailable" && (
        <p className="text-soft">
          {tr("Model makna belum bisa dimuat, jadi JARVIS mencari berdasarkan kata dan padanan istilah. JARVIS mencoba lagi sendiri.", "The meaning model could not be loaded, so JARVIS searches by words and related terms. It tries again by itself.")} {search.detail && <span className="text-faint">({search.detail})</span>}
        </p>
      )}
      <Choice
        label={tr("Layanan pencarian", "Search service")}
        value={search.mode}
        onChange={(mode) => void change({ search: mode })}
        options={[
          { value: "local", title: tr("Model di server ini", "A model on this server"), detail: tr("Gratis dan pribadi. Diunduh sekali, sekitar 130 MB.", "Free and private. Downloaded once, about 130 MB.") },
          { value: "voyage", title: "Voyage AI", detail: tr("Layanan berbayar dengan ketelitian tinggi. Isi dokumen dikirim ke Voyage.", "A paid service with high accuracy. Document text is sent to Voyage.") },
          { value: "openai", title: "OpenAI", detail: tr("Layanan berbayar. Isi dokumen dikirim ke OpenAI.", "A paid service. Document text is sent to OpenAI.") },
          { value: "off", title: tr("Kata saja", "Words only"), detail: tr("Tanpa model. Mencari kata, padanan, dan istilah medis yang setara.", "No model. Finds words, synonyms and equivalent medical terms.") },
        ]}
      />
      {search.mode === "voyage" && <KeyField name="voyage" secret={data.secrets.voyage} refresh={refresh} />}
      {search.mode === "openai" && <KeyField name="openai" secret={data.secrets.openai} refresh={refresh} />}
      {search.mode !== "off" && (
        <div className="flex flex-wrap items-center gap-3">
          <Button busy={busy} onClick={() => void reindex()}>
            {tr("Indeks ulang pustaka", "Index the library again")}
          </Button>
          <span className="text-[0.875rem] text-faint">{search.mode === "local" ? tr("Dokumen lama dilengkapi sendiri saat Anda mencari.", "Older documents are completed by themselves when you search.") : tr("Perlu setelah mengganti layanan. Memakai kuota layanan itu.", "Needed after changing the service. Uses that service's quota.")}</span>
        </div>
      )}
    </Section>
  );
}

/** Dark on white in both themes: scanners need the contrast. */
function QrCode({ text, label }: { text: string; label: string }) {
  const { size, data } = encode(text, { border: 3 });
  const path = data.flatMap((row, y) => row.flatMap((dark, x) => (dark ? [`M${x} ${y}h1v1h-1z`] : []))).join("");
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${size} ${size}`} className="size-48 shrink-0 rounded-2xl bg-white" shapeRendering="crispEdges">
      <path d={path} fill="#16181b" />
    </svg>
  );
}

function Devices({ link }: { link: string | null }) {
  const tr = useT();
  const toast = useJarvis((s) => s.toast);
  // Opened over HTTPS, this very address is the one that works elsewhere.
  const here = useBrowser(() => (location.protocol === "https:" ? location.origin : null), null);
  const url = here ?? link;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url!);
      toast({ tone: "success", text: tr("Alamat disalin.", "Address copied.") });
    } catch (cause) {
      showError(cause);
    }
  };
  return (
    <Section id="perangkat" icon={Smartphone} title={tr("HP dan tablet", "Phone and tablet")} status={<State ok={Boolean(url)}>{url ? tr("Siap", "Ready") : tr("Belum dibagikan", "Not shared yet")}</State>}>
      {url ? (
        <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
          <QrCode text={url} label={tr("Kode QR alamat JARVIS", "QR code of the JARVIS address")} />
          <div className="min-w-0 max-sm:w-full">
            <p className="font-[540] break-all select-all">{url}</p>
            <Button size="sm" icon={Copy} className="mt-2" onClick={() => void copy()}>
              {tr("Salin alamat", "Copy the address")}
            </Button>
            <ol className="mt-4 list-decimal space-y-1.5 pl-5 text-soft marker:text-faint">
              <li>{tr("Pasang aplikasi Tailscale di HP atau tablet, lalu masuk dengan akun yang sama.", "Install the Tailscale app on the phone or tablet and sign in with the same account.")}</li>
              <li>{tr("Pindai kode ini dengan kamera, atau buka alamatnya.", "Scan this code with the camera, or open the address.")}</li>
              <li>{tr("Pilih “Tambahkan ke Layar Utama” supaya JARVIS terbuka seperti aplikasi.", "Choose “Add to Home Screen” so JARVIS opens like an app.")}</li>
            </ol>
            <p className="mt-4 text-[0.875rem] text-faint">{tr("Alamat ini hanya terbuka di perangkat Anda sendiri, selama komputer yang menjalankan JARVIS menyala.", "This address opens only on your own devices, while the computer that runs JARVIS is on.")}</p>
          </div>
        </div>
      ) : (
        <p className="text-soft">
          {tr("Nyalakan JARVIS lewat “Mulai JARVIS” dan pasang ", "Start JARVIS with “Mulai JARVIS” and install ")}
          <a href="https://tailscale.com/download" target="_blank" rel="noreferrer noopener" className="text-gold underline underline-offset-2">
            Tailscale
          </a>
          {tr(" di komputer ini. Alamat dan kode QR untuk HP dan tablet muncul di sini.", " on this computer. The address and QR code for phones and tablets then appear here.")}
        </p>
      )}
    </Section>
  );
}

function Look({ theme: initial }: { theme: "light" | "dark" | "system" }) {
  const tr = useT();
  const lang = useLang();
  const [theme, choose] = useState(initial);
  return (
    <Section id="tampilan" icon={Sun} title={tr("Tampilan", "Appearance")}>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <p className="mb-1.5 font-[540]">{tr("Tema", "Theme")}</p>
          <Segmented
            label={tr("Tema", "Theme")}
            value={theme}
            onChange={(t) => {
              choose(t);
              setTheme(t);
            }}
            options={[
              { value: "light", label: tr("Terang", "Light"), icon: Sun },
              { value: "dark", label: tr("Gelap", "Dark"), icon: Moon },
              { value: "system", label: tr("Ikuti", "System"), icon: Monitor },
            ]}
          />
        </div>
        <div>
          <p className="mb-1.5 font-[540]">{tr("Bahasa antarmuka", "Interface language")}</p>
          <Segmented label={tr("Bahasa antarmuka", "Interface language")} value={lang} onChange={setLanguage} options={[{ value: "id", label: "Indonesia" }, { value: "en", label: "English" }]} />
        </div>
      </div>
    </Section>
  );
}

function Account({ data, change }: Part) {
  const tr = useT();
  const toast = useJarvis((s) => s.toast);
  const [name, setName] = useState(data.name);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const password = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("auth/password", { json: { current, next } });
      setCurrent("");
      setNext("");
      toast({ tone: "success", text: tr("Kata sandi diganti. Perangkat lain harus masuk lagi.", "Password changed. Other devices must sign in again.") });
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const leave = async () => {
    try {
      await api("auth/logout", { method: "POST" });
      location.assign("/login");
    } catch (cause) {
      showError(cause);
    }
  };
  return (
    <Section
      id="akun"
      icon={KeyRound}
      title={tr("Akun", "Account")}
      status={
        <Button size="sm" variant="quiet" icon={LogOut} onClick={() => void leave()}>
          {tr("Keluar", "Sign out")}
        </Button>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) void change({ name: name.trim() });
        }}
      >
        <Field label={tr("Nama panggilan", "What JARVIS calls you")}>
          {(p) => (
            <div className="flex gap-2">
              <input {...p} className="input" maxLength={60} autoComplete="nickname" value={name} onChange={(e) => setName(e.target.value)} />
              <Button type="submit" disabled={!name.trim() || name.trim() === data.name}>
                {tr("Simpan", "Save")}
              </Button>
            </div>
          )}
        </Field>
      </form>
      <form onSubmit={(e) => void password(e)} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={tr("Kata sandi saat ini", "Current password")} error={error}>
            {(p) => <input {...p} className="input" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />}
          </Field>
          <Field label={tr("Kata sandi baru", "New password")} hint={tr("Minimal 8 karakter", "At least 8 characters")}>
            {(p) => <input {...p} className="input" type="password" autoComplete="new-password" minLength={8} value={next} onChange={(e) => setNext(e.target.value)} />}
          </Field>
        </div>
        <Button type="submit" busy={busy} disabled={!current || next.length < 8}>
          {tr("Ganti kata sandi", "Change the password")}
        </Button>
      </form>
    </Section>
  );
}

function System({ status }: { status: ServiceStatus }) {
  const tr = useT();
  const rows = [
    { icon: Database, name: tr("Basis data", "Database"), value: status.database.kind === "postgres" ? "PostgreSQL" : tr("PostgreSQL tertanam", "Embedded PostgreSQL"), detail: status.database.detail },
    { icon: HardDrive, name: tr("Penyimpanan berkas", "File storage"), value: status.storage.kind === "s3" ? tr("Penyimpanan objek S3", "S3 object storage") : tr("Folder di server ini", "A folder on this server"), detail: status.storage.detail },
  ];
  return (
    <Panel title={tr("Sistem", "System")} bodyClass="!pt-2">
      <dl className="divide-y divide-line">
        {rows.map((r) => (
          <div key={r.name} className="flex items-start gap-3 py-3">
            <r.icon className="mt-0.5 size-5 shrink-0 text-gold" strokeWidth={1.4} aria-hidden />
            <div className="min-w-0">
              <dt className="font-[540]">{r.name}</dt>
              <dd className="text-[0.875rem] text-soft">
                {r.value}
                <span className="block break-all text-faint">{r.detail}</span>
              </dd>
            </div>
          </div>
        ))}
      </dl>
    </Panel>
  );
}
