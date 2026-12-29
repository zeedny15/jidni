"use client";

import { ArrowRight, KeyRound } from "lucide-react";
import { motion } from "motion/react";
import { useState, type FormEvent, type ReactNode } from "react";
import { api } from "@/client/api";
import { useT } from "@/client/i18n";
import { Dial } from "@/components/core/Backdrop";
import { Orb } from "@/components/core/Orb";
import { FreeNote } from "@/components/settings/Settings";
import { Button, Field, LIQUID } from "@/components/ui";

function Stage({ title, children, detail }: { title: string; detail: string; children: ReactNode }) {
  return (
    <>
      <div className="relative w-52 sm:w-60">
        <Dial className="absolute top-1/2 left-1/2 -z-10" />
        <Orb phase="idle" />
      </div>
      <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={LIQUID} className="mt-6 w-full max-w-md">
        <h1 className="display text-center text-[2rem]">{title}</h1>
        <p className="mx-auto mt-2 max-w-sm text-center text-balance text-soft">{detail}</p>
        {children}
      </motion.div>
    </>
  );
}

export function Login({ name, next }: { name: string; next: string }) {
  const tr = useT();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("auth/login", { json: { password } });
      location.assign(next);
    } catch (cause) {
      setError((cause as Error).message);
      setBusy(false);
    }
  };
  return (
    <Stage title={tr(`Selamat datang kembali, ${name}`, `Welcome back, ${name}`)} detail={tr("JARVIS siap. Masukkan kata sandi untuk melanjutkan.", "JARVIS is ready. Enter your password to continue.")}>
      <form onSubmit={submit} className="glass glass-clear mt-7 space-y-4 p-5">
        <input type="text" name="username" autoComplete="username" value={name} readOnly hidden />
        <Field label={tr("Kata sandi", "Password")} error={error}>
          {(props) => <input {...props} className="input" type="password" autoComplete="current-password" autoFocus required value={password} onChange={(e) => setPassword(e.target.value)} />}
        </Field>
        <Button type="submit" variant="strong" size="lg" busy={busy} className="w-full">
          {tr("Masuk", "Sign in")}
        </Button>
      </form>
    </Stage>
  );
}

export function Setup({ keyInEnvironment }: { keyInEnvironment: boolean }) {
  const tr = useT();
  const [step, setStep] = useState<"owner" | "key">("owner");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [key, setKey] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const enter = () => location.assign("/");
  const attempt = async (work: () => Promise<unknown>, then: () => void) => {
    setBusy(true);
    setError(null);
    try {
      await work();
      then();
    } catch (cause) {
      setError((cause as Error).message);
    }
    setBusy(false);
  };
  if (step === "key") {
    return (
      <Stage key="key" title={tr("Hubungkan otak AI gratis", "Connect the free AI mind")} detail={tr("Gemini dari Google merangkum, menjelaskan, dan menjawab tanpa biaya. Tanpa kunci, pembacaan dokumen, OCR, dan pustaka tetap berfungsi.", "Gemini by Google summarises, explains and answers at no cost. Without a key, reading documents, OCR and the library still work.")}>
        <form
          className="glass glass-clear mt-7 space-y-4 p-5"
          onSubmit={(e) => {
            e.preventDefault();
            void attempt(() => api("settings/secrets/gemini", { method: "PUT", json: { value: key.trim() } }), enter);
          }}
        >
          <Field label={tr("Kunci API Gemini", "Gemini API key")} error={error} hint={tr("Diuji ke Google, lalu disimpan terenkripsi di server ini. Tidak pernah dikirim ke peramban.", "Tested with Google, then stored encrypted on this server. Never sent to the browser.")}>
            {(props) => <input {...props} className="input" type="password" autoComplete="off" spellCheck={false} placeholder="AIza… / AQ.…" value={key} onChange={(e) => setKey(e.target.value)} />}
          </Field>
          <Button type="submit" variant="strong" size="lg" icon={KeyRound} busy={busy} disabled={!key.trim()} className="w-full">
            {tr("Uji dan simpan", "Test and save")}
          </Button>
          <Button variant="quiet" className="w-full" onClick={enter}>
            {tr("Nanti saja, buka JARVIS", "Later, open JARVIS")}
          </Button>
          <p className="text-center text-[0.875rem] text-soft">
            {tr("Kunci dibuat di ", "Create a key at ")}
            <a className="text-gold underline underline-offset-2" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer noopener">
              aistudio.google.com
            </a>
            {tr(". Punya kunci Claude? Isi nanti di Pengaturan.", ". Have a Claude key? Add it later in Settings.")}
          </p>
          <FreeNote />
        </form>
      </Stage>
    );
  }
  return (
    <Stage title={tr("Halo, saya JARVIS", "Hello, I am JARVIS")} detail={tr("Saya akan membaca, merangkum, dan mengajarkan dokumen Anda. Siapa yang akan saya bantu?", "I will read, summarise and teach your documents. Who will I be helping?")}>
      <form
        className="glass glass-clear mt-7 space-y-4 p-5"
        onSubmit={(e) => {
          e.preventDefault();
          void attempt(() => api("auth/setup", { json: { name, password } }), keyInEnvironment ? enter : () => setStep("key"));
        }}
      >
        <Field label={tr("Nama panggilan", "What should I call you?")}>
          {(props) => <input {...props} className="input" name="username" autoComplete="username" autoFocus required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />}
        </Field>
        <Field label={tr("Buat kata sandi", "Create a password")} error={error} hint={tr("Minimal 8 karakter. Hanya Anda yang bisa membuka JARVIS ini.", "At least 8 characters. Only you can open this JARVIS.")}>
          {(props) => <input {...props} className="input" type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />}
        </Field>
        <Button type="submit" variant="strong" size="lg" busy={busy} className="w-full">
          {tr("Lanjutkan", "Continue")}
          <ArrowRight className="size-4" aria-hidden />
        </Button>
      </form>
    </Stage>
  );
}
