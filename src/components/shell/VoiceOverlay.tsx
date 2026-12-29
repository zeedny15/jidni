"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, KeyRound, Mic, MicOff, Square, Volume2, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { perform } from "@/client/actions";
import { useT } from "@/client/i18n";
import { say, useJarvis } from "@/client/store";
import { level, useVoice, voice, waveform, type MicState, type Phase } from "@/client/voice";
import { Orb } from "@/components/core/Orb";
import { Button, cx, IconButton } from "@/components/ui";
import { useKey } from "@/client/hooks";

/** The sound itself: the measured wave of the microphone or of JARVIS's voice. */
export function Waveform({ className }: { className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext("2d")!;
    let frame = 0;
    let smooth = 0;
    const draw = () => {
      const scale = Math.min(2, devicePixelRatio);
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (el.width !== w * scale) {
        el.width = w * scale;
        el.height = h * scale;
      }
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const wave = waveform();
      smooth += (level() - smooth) * 0.25;
      const style = getComputedStyle(el);
      const phase = useVoice.getState().phase;
      const time = performance.now() / 1000;
      for (const [color, shift, strength] of [
        [style.getPropertyValue("--ice-fill"), 0.7, phase === "listening" ? 1 : 0.45],
        [style.getPropertyValue("--gold-fill"), 0, phase === "speaking" ? 1 : 0.6],
      ] as const) {
        ctx.beginPath();
        for (let x = 0; x <= w; x += 2) {
          const t = x / w;
          const envelope = Math.sin(Math.PI * t) ** 1.6;
          // With real samples the line is the sound; word events only give its strength.
          const value = wave ? ((wave[Math.floor(((t + shift * 0.08) % 1) * (wave.length - 1))]! - 128) / 128) * 3.4 : Math.sin(t * 26 + time * 9 + shift * 4) * smooth * 1.2;
          const y = h / 2 + value * envelope * strength * h * 0.46;
          if (x) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        }
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.lineJoin = "round";
        ctx.stroke();
      }
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, []);
  return <canvas ref={canvas} aria-hidden className={cx("h-14 w-full", className)} />;
}

const phaseText = (phase: Phase, paused: boolean): string =>
  phase === "listening"
    ? say("Saya mendengarkan", "I am listening")
    : phase === "processing"
      ? say("Sebentar, saya pikirkan", "One moment, let me think")
      : phase === "speaking"
        ? say("JARVIS berbicara", "JARVIS is speaking")
        : paused
          ? say("Dijeda", "Paused")
          : say("Ketuk mikrofon untuk bicara", "Tap the microphone to speak");

const micText = (mic: MicState): string =>
  ({
    granted: say("Mikrofon aktif", "Microphone on"),
    unknown: say("Mikrofon meminta izin saat dipakai", "The microphone asks for permission when used"),
    denied: say("Mikrofon diblokir", "Microphone blocked"),
    missing: say("Mikrofon tidak ditemukan", "No microphone found"),
  })[mic];

export function VoiceOverlay() {
  const tr = useT();
  const { active, phase, mic, hearing, heard, saying, error, paused, unheard } = useVoice();
  const aiReady = useJarvis((s) => s.aiReady);
  const handsFree = useJarvis((s) => s.voice.handsFree);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (active && !el.open) el.showModal();
    if (!active && el.open) el.close();
  }, [active]);
  useKey(
    (e) => active && e.code === "Space" && !(e.target instanceof HTMLButtonElement),
    () => (phase === "listening" ? voice.submit() : voice.listen()),
  );
  const examples = [tr("Buka dokumen terakhir", "Open the last document"), tr("Rangkum PDF ini", "Summarise this PDF"), tr("Buatkan 20 soal", "Create 20 questions"), tr("Bacakan rangkuman", "Read the summary aloud")];
  return (
    <dialog
      ref={dialog}
      aria-label={tr("Kendali suara JARVIS", "JARVIS voice control")}
      onCancel={(e) => {
        e.preventDefault();
        voice.close();
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none bg-transparent backdrop:bg-transparent"
    >
      <AnimatePresence>
        {active && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="absolute inset-0 flex flex-col items-center bg-[color-mix(in_srgb,var(--bg)_78%,transparent)] px-6 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] backdrop-blur-2xl">
            <header className="flex w-full max-w-5xl items-center justify-between gap-3">
              <p className={cx("flex items-center gap-2 text-[0.9rem]", mic === "denied" || mic === "missing" ? "text-alert" : "text-soft")}>
                {mic === "denied" || mic === "missing" ? <MicOff className="size-4" aria-hidden /> : <Mic className={cx("size-4", phase === "listening" && "text-gold")} aria-hidden />}
                {micText(mic)}
              </p>
              <IconButton icon={X} label={tr("Tutup mode suara", "Close voice mode")} onClick={() => voice.close()} />
            </header>
            <div className="flex min-h-0 w-full max-w-2xl flex-1 flex-col items-center justify-center">
              <motion.div initial={{ scale: 0.8 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 120, damping: 18 }} className="w-[min(21rem,62vw,40dvh)]">
                <Orb />
              </motion.div>
              <Waveform className="-mt-2 max-w-md" />
              <p role="status" className="display mt-5 text-center text-2xl">
                {phaseText(phase, paused)}
              </p>
              <div className="mt-4 min-h-24 w-full text-center" aria-live="polite">
                {error ? (
                  <p role="alert" className="mx-auto max-w-lg text-alert">
                    {error}
                  </p>
                ) : phase === "speaking" && saying ? (
                  <p className="font-serif text-lg leading-relaxed text-balance">{saying}</p>
                ) : hearing || heard ? (
                  <p className="text-lg text-balance text-soft">“{hearing || heard}”</p>
                ) : (
                  <p className="text-balance text-soft">
                    {tr("Coba ucapkan: ", "Try saying: ")}
                    {examples.join(", ")}
                  </p>
                )}
              </div>
            </div>
            {!aiReady && (
              <div className="mb-5 flex max-w-lg flex-col items-center gap-3 text-center">
                <p className="text-soft">{tr("JARVIS baru bisa berdialog setelah kunci AI diisi (ada yang gratis). Sekarang hanya perintah seperti “buka perpustakaan” yang dijawab.", "JARVIS can only hold a conversation once an AI key is set (one is free). For now it only answers commands such as “open the library”.")}</p>
                <Button
                  icon={KeyRound}
                  onClick={() => {
                    voice.close();
                    void perform({ type: "navigate", to: "settings" }, { quiet: true });
                  }}
                >
                  {tr("Isi kunci API", "Add API key")}
                </Button>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-center gap-3">
              {unheard && (
                <Button size="lg" variant="strong" icon={Volume2} onClick={() => voice.resume()}>
                  {tr("Putar jawaban", "Play answer")}
                </Button>
              )}
              {phase === "speaking" || phase === "processing" ? (
                <Button size="lg" variant="strong" icon={Square} onClick={() => voice.stopSpeaking()}>
                  {phase === "speaking" ? tr("Berhenti bicara", "Stop speaking") : tr("Batalkan", "Cancel")}
                </Button>
              ) : phase === "listening" ? (
                <Button size="lg" variant="strong" icon={Check} onClick={() => voice.submit()}>
                  {tr("Selesai bicara", "Done speaking")}
                </Button>
              ) : (
                <Button size="lg" variant="strong" icon={Mic} onClick={() => voice.listen()}>
                  {error ? tr("Coba lagi", "Try again") : tr("Bicara", "Speak")}
                </Button>
              )}
              <p className="basis-full text-center text-[0.875rem] text-faint">
                {handsFree ? tr("JARVIS mendengarkan lagi setelah menjawab.", "JARVIS listens again after answering.") : tr("Tekan spasi atau tombol untuk bicara lagi.", "Press space or the button to speak again.")}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </dialog>
  );
}
