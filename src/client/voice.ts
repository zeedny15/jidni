"use client";

import { create } from "zustand";
import { parseIntent } from "@/lib/intents";
import { perform } from "./actions";
import { request } from "./api";
import { useChat } from "./chat";
import { say, useJarvis } from "./store";

/* ---------- state shown on screen ---------- */

export type Phase = "idle" | "listening" | "processing" | "speaking";
export type MicState = "unknown" | "granted" | "denied" | "missing";

interface VoiceState {
  /** The full-screen conversation is open. */
  active: boolean;
  phase: Phase;
  mic: MicState;
  /** Words as they are being recognised. */
  hearing: string;
  heard: string;
  /** The sentence being spoken. */
  saying: string;
  /** What is being read aloud, when it is a text and not an answer. */
  reading: { label: string; index: number; total: number } | null;
  paused: boolean;
  /** An answer is ready, but the device kept it silent until the next tap. */
  unheard: boolean;
  error: string | null;
}
export const useVoice = create<VoiceState>()(() => ({
  active: false,
  phase: "idle",
  mic: "unknown",
  hearing: "",
  heard: "",
  saying: "",
  reading: null,
  paused: false,
  unheard: false,
  error: null,
}));
const set = useVoice.setState;
const settings = () => useJarvis.getState().voice;

/* ---------- sound levels (real measurements, for the waveform and the orb) ---------- */

let audio: AudioContext | null = null;
let analyser: AnalyserNode | null = null;
let pulse = 0;
let pulseAt = 0;
const samples = new Uint8Array(1024);

function context(): AudioContext {
  audio ??= new AudioContext();
  if (audio.state === "suspended") void audio.resume();
  return audio;
}
/** 0–1: microphone or playback loudness; browser voices give word events instead of sound. */
export function level(): number {
  if (analyser) {
    analyser.getByteTimeDomainData(samples);
    let sum = 0;
    for (const s of samples) sum += ((s - 128) / 128) ** 2;
    return Math.min(1, Math.sqrt(sum / samples.length) * 4.2);
  }
  return pulse * Math.exp(-(performance.now() - pulseAt) / 170);
}
/** The current sound wave, or null when only word events exist. */
export function waveform(): Uint8Array | null {
  if (!analyser) return null;
  analyser.getByteTimeDomainData(samples);
  return samples;
}
const beat = (strength: number) => {
  pulse = strength;
  pulseAt = performance.now();
};
function meter(source: AudioNode): AnalyserNode {
  const node = context().createAnalyser();
  node.fftSize = 1024;
  source.connect(node);
  analyser = node;
  return node;
}

/* ---------- speaking ---------- */

let queue: string[] = [];
let position = 0;
let open = false;
let turn = 0;
let element: HTMLAudioElement | null = null;
let elementNode: MediaElementAudioSourceNode | null = null;
const ahead = new Map<string, Promise<string>>();

function pickVoice(): SpeechSynthesisVoice | undefined {
  const { locale, browserVoice } = settings();
  const voices = speechSynthesis.getVoices();
  const chosen = voices.find((v) => v.name === browserVoice);
  if (chosen) return chosen;
  const code = locale.slice(0, 2);
  const fits = (v: SpeechSynthesisVoice, c: string) => v.lang.toLowerCase().replace("_", "-").startsWith(c);
  const rank = (v: SpeechSynthesisVoice) => (/natural|online|neural|premium|enhanced|siri/i.test(v.name) ? 3 : /google/i.test(v.name) ? 2 : v.default ? 1 : 0);
  const candidates = voices.filter((v) => fits(v, code) || (code === "id" && /^in\b/i.test(v.lang)));
  // Malay is close enough to be understood when a device has no Indonesian voice.
  const pool = candidates.length ? candidates : code === "id" ? voices.filter((v) => fits(v, "ms")) : [];
  return pool.sort((a, b) => rank(b) - rank(a))[0];
}

/* Phones only let a page speak after it has made a sound during a tap; answers come long after it. */
const SILENT_WAV = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
let unlocked = false;
function unlock() {
  if (unlocked) return;
  if (settings().synthesis === "browser") {
    if (!("speechSynthesis" in window)) return;
    const u = new SpeechSynthesisUtterance(" ");
    u.volume = 0;
    u.onstart = u.onend = () => (unlocked = true);
    speechSynthesis.speak(u);
  } else {
    element ??= new Audio();
    element.src = SILENT_WAV;
    element.play().then(() => (unlocked = true), () => {});
  }
}
/** iPhones route sound differently while the microphone is in use; other devices have no such setting. */
function route(type: "auto" | "playback") {
  const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
  if (session) session.type = type;
}

/** The device accepted the sentence but never started saying it. */
class Unheard extends Error {}
const START_MS = 3500;
// Kept here because browsers may drop an utterance nobody holds, and its events with it.
const held: { utterance?: SpeechSynthesisUtterance } = {};

async function voicesReady(): Promise<void> {
  if (speechSynthesis.getVoices().length) return;
  await new Promise<void>((resolve) => {
    const done = () => resolve();
    speechSynthesis.addEventListener("voiceschanged", done, { once: true });
    setTimeout(done, 1200);
  });
}

async function speakBrowser(text: string): Promise<void> {
  if (!("speechSynthesis" in window)) throw new Error(say("Peramban ini tidak dapat berbicara. Pilih layanan suara di Pengaturan.", "This browser cannot speak. Choose a voice service in Settings."));
  await voicesReady();
  const chosen = pickVoice();
  if (!chosen) {
    throw new Error(
      say(
        "Perangkat ini tidak memiliki suara untuk bahasa yang dipilih. Pasang suara bahasa Indonesia di setelan perangkat, atau pakai layanan suara di Pengaturan.",
        "This device has no voice for the chosen language. Install one in the device settings, or use a voice service in Settings.",
      ),
    );
  }
  const attempt = () =>
    new Promise<boolean>((resolve, reject) => {
      const u = (held.utterance = new SpeechSynthesisUtterance(text));
      const done = (spoken: boolean) => {
        clearTimeout(timer);
        resolve(spoken);
      };
      let timer = setTimeout(() => {
        u.onend = u.onerror = u.onstart = null;
        speechSynthesis.cancel();
        done(false);
      }, START_MS);
      u.voice = chosen;
      u.lang = chosen.lang;
      u.rate = settings().rate;
      u.onstart = () => {
        beat(0.6);
        unlocked = true;
        clearTimeout(timer);
        // Some browsers forget to report the end; a sentence never takes this long.
        timer = setTimeout(() => done(true), 8000 + (text.length * 160) / settings().rate);
      };
      u.onboundary = () => beat(0.45 + Math.random() * 0.25);
      u.onend = () => done(true);
      u.onerror = (e) => {
        if (e.error === "canceled" || e.error === "interrupted") return done(true);
        if (e.error === "not-allowed") return done(false);
        clearTimeout(timer);
        reject(new Error(say(`Suara peramban gagal (${e.error}).`, `The browser voice failed (${e.error}).`)));
      };
      speechSynthesis.speak(u);
    });
  const mine = turn;
  if (await attempt()) return;
  if (mine !== turn || (await attempt()) || mine !== turn) return;
  throw new Unheard(say("Jawaban sudah siap, tetapi perangkat menahan suaranya. Ketuk “Putar jawaban”.", "The answer is ready, but the device held back the sound. Tap “Play answer”."));
}

const clip = (text: string): Promise<string> => {
  const known = ahead.get(text);
  if (known) return known;
  const made = request("voice/speak", { json: { text, provider: settings().synthesis } })
    .then((r) => r.blob())
    .then((b) => URL.createObjectURL(b));
  made.catch(() => ahead.delete(text));
  ahead.set(text, made);
  return made;
};

async function speakHosted(text: string, mine: number): Promise<void> {
  const url = await clip(text);
  if (mine !== turn) return;
  element ??= new Audio();
  const ctx = context();
  if (ctx.state === "running") {
    elementNode ??= ctx.createMediaElementSource(element);
    elementNode.disconnect();
    meter(elementNode).connect(ctx.destination);
  }
  element.src = url;
  element.playbackRate = settings().rate;
  await new Promise<void>((resolve, reject) => {
    element!.onended = () => resolve();
    element!.onpause = () => resolve();
    element!.onerror = () => reject(new Error(say("Audio tidak dapat diputar.", "The audio cannot be played.")));
    element!.play().catch((e: Error) => reject(e.name === "NotAllowedError" ? new Unheard(say("Jawaban sudah siap, tetapi perangkat menahan suaranya. Ketuk “Putar jawaban”.", "The answer is ready, but the device held back the sound. Tap “Play answer”.")) : e));
  });
  analyser = null;
  URL.revokeObjectURL(url);
  ahead.delete(text);
}

/** Speaks the queue sentence by sentence; more may arrive while an answer is still being written. */
async function pump(): Promise<void> {
  const mine = ++turn;
  route("playback");
  set({ phase: "speaking", paused: false, unheard: false, error: null });
  try {
    for (;;) {
      if (mine !== turn) return;
      const text = queue[position];
      if (text === undefined) {
        if (!open) break;
        await new Promise((r) => setTimeout(r, 60));
        continue;
      }
      set((s) => ({ saying: text, reading: s.reading && { ...s.reading, index: position + 1, total: queue.length } }));
      if (settings().synthesis === "browser") await speakBrowser(text);
      else {
        if (queue[position + 1]) void clip(queue[position + 1]!).catch(() => {});
        await speakHosted(text, mine);
      }
      if (mine !== turn) return;
      position++;
    }
    finish();
  } catch (error) {
    if (mine !== turn) return;
    finish((error as Error).message);
    if (error instanceof Unheard) set({ unheard: true });
  }
}

/** Off while JARVIS explains why it cannot answer: listening again would only repeat it. */
let relisten = true;
function finish(error: string | null = null) {
  analyser = null;
  const { active, reading } = useVoice.getState();
  set({ phase: "idle", saying: "", reading: null, paused: false, error });
  if (error && !active) useJarvis.getState().toast({ tone: "error", text: error });
  if (!relisten) return;
  // Hands-free: after an answer JARVIS listens again, until voice mode is closed.
  if (!error && active && !reading && settings().handsFree) voice.listen();
}

function silence() {
  turn++;
  if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
  if (element && !element.paused) element.pause();
  analyser = null;
}

export async function readAloud(parts: string[], label: string): Promise<void> {
  silence();
  stopRecognition();
  queue = parts;
  position = 0;
  open = false;
  set({ reading: { label, index: 1, total: parts.length } });
  await pump();
}

/** Cuts a growing answer into sentences that can be spoken as soon as they are complete. */
export class Sentences {
  private rest = "";
  constructor(private readonly emit: (sentence: string) => void) {}
  push(delta: string) {
    this.rest += delta;
    for (;;) {
      const clean = this.rest.replace(/\[\[(?:cite|figure):[^\]]*\]\]/g, "");
      if (/\[\[[^\]]*$/.test(clean)) return;
      this.rest = clean;
      const end = /[.!?…]["”')]*(?=\s)|\n+/.exec(this.rest);
      if (!end) return;
      const cut = end.index + end[0].length;
      // “hal. 3” or “dr. Budi” does not end a sentence.
      if (/\b(hal|dr|prof|no|vs|dll|dsb|mis|p|e\.g|i\.e)\.$/i.test(this.rest.slice(0, cut))) {
        const next = this.rest.slice(cut).search(/[.!?…]["”')]*\s/);
        if (next < 0) return;
      }
      this.send(this.rest.slice(0, cut));
      this.rest = this.rest.slice(cut);
    }
  }
  end() {
    this.send(this.rest.replace(/\[\[[^\]]*\]?\]?/g, ""));
    this.rest = "";
  }
  private send(text: string) {
    const plain = text.replace(/[*_`#>|]/g, "").replace(/\$([^$]*)\$/g, "$1").replace(/\s+/g, " ").trim();
    if (/[\p{L}\d]/u.test(plain)) this.emit(plain);
  }
}

/* ---------- listening ---------- */

interface Recognition extends EventTarget {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  onspeechstart: (() => void) | null;
}
type RecognitionClass = new () => Recognition;
const recognitionClass = () => {
  const w = window as unknown as { SpeechRecognition?: RecognitionClass; webkitSpeechRecognition?: RecognitionClass };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};
export const browserCanListen = () => typeof window !== "undefined" && Boolean(recognitionClass());

let recognition: Recognition | null = null;
let recorder: MediaRecorder | null = null;
let microphone: MediaStream | null = null;
let discard = false;
let listenTurn = 0;

function releaseMicrophone() {
  microphone?.getTracks().forEach((track) => track.stop());
  microphone = null;
  analyser = null;
}
function stopRecognition() {
  listenTurn++;
  recognition?.abort();
  recognition = null;
  if (recorder?.state === "recording") {
    discard = true;
    recorder.stop();
  }
  recorder = null;
  releaseMicrophone();
}

const micError = (error: Error): string => {
  if (error.name === "NotAllowedError" || error.name === "SecurityError") {
    set({ mic: "denied" });
    return say("Izin mikrofon ditolak. Izinkan mikrofon untuk situs ini di setelan peramban, lalu coba lagi.", "Microphone access was denied. Allow it for this site in the browser settings, then try again.");
  }
  if (error.name === "NotFoundError") {
    set({ mic: "missing" });
    return say("Mikrofon tidak ditemukan. Sambungkan mikrofon atau ketik perintah Anda.", "No microphone was found. Connect one or type your command.");
  }
  if (!window.isSecureContext) return say("Mikrofon hanya bekerja lewat HTTPS atau localhost.", "The microphone only works over HTTPS or on localhost.");
  return say(`Mikrofon tidak dapat dipakai: ${error.message}`, `The microphone cannot be used: ${error.message}`);
};

async function openMicrophone(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error("insecure"), { name: "Insecure" });
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  set({ mic: "granted" });
  return stream;
}

/** This long without a new word ends the turn. */
const QUIET_MS = 1800;

async function listenBrowser(mine: number): Promise<void> {
  const Class = recognitionClass();
  if (!Class) {
    set({ phase: "idle", error: say("Peramban ini belum mendukung pengenalan suara. Pakai Chrome, Edge, atau Safari, atau pilih layanan suara di Pengaturan.", "This browser does not support speech recognition. Use Chrome, Edge or Safari, or choose a voice service in Settings.") });
    return;
  }
  // Phones give the microphone to one user at a time, so the waveform is only measured on computers.
  if (!matchMedia("(pointer: coarse)").matches) {
    try {
      const stream = await openMicrophone();
      if (mine !== listenTurn) return stream.getTracks().forEach((track) => track.stop());
      microphone = stream;
      meter(context().createMediaStreamSource(stream));
    } catch (error) {
      if (mine === listenTurn) set({ phase: "idle", error: micError(error as Error) });
      return;
    }
  }
  const r = (recognition = new Class());
  let words = "";
  let ended = false;
  let quiet: ReturnType<typeof setTimeout> | undefined;
  let failure: string | null = null;
  r.lang = settings().locale;
  r.interimResults = true;
  r.continuous = false;
  r.onspeechstart = () => beat(0.5);
  r.onresult = (e) => {
    // iPhones may never mark words as final, so everything heard so far counts.
    words = Array.from(e.results, (result) => result[0].transcript.trim()).join(" ").trim();
    beat(0.6);
    set({ hearing: words, mic: "granted" });
    // Nor do they always notice that the speaker has finished.
    clearTimeout(quiet);
    if (words) quiet = setTimeout(() => {
      r.stop();
      quiet = setTimeout(() => r.onend?.(), 1500);
    }, QUIET_MS);
  };
  r.onerror = (e) => {
    if (e.error === "not-allowed" || e.error === "service-not-allowed") failure = micError(Object.assign(new Error(e.error), { name: "NotAllowedError" }));
    else if (e.error === "audio-capture") failure = micError(Object.assign(new Error(e.error), { name: "NotFoundError" }));
    else if (e.error === "network") failure = say("Layanan pengenalan suara peramban tidak terjangkau. Periksa internet, atau pilih layanan suara di Pengaturan.", "The browser's speech service cannot be reached. Check the internet, or choose a voice service in Settings.");
    else if (e.error === "language-not-supported") failure = say("Bahasa ini belum didukung peramban.", "The browser does not support this language.");
  };
  r.onend = () => {
    clearTimeout(quiet);
    if (ended || mine !== listenTurn) return;
    ended = true;
    recognition = null;
    releaseMicrophone();
    if (failure) set({ phase: "idle", error: failure });
    else if (words) void understood(words);
    else set({ phase: "idle", hearing: "" });
  };
  r.start();
}

const SILENCE_MS = 1200;
const MAX_MS = 60_000;

async function listenHosted(mine: number): Promise<void> {
  try {
    const stream = await openMicrophone();
    if (mine !== listenTurn) return stream.getTracks().forEach((track) => track.stop());
    microphone = stream;
    meter(context().createMediaStreamSource(stream));
  } catch (error) {
    if (mine === listenTurn) set({ phase: "idle", error: micError(error as Error) });
    return;
  }
  const type = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"].find((x) => MediaRecorder.isTypeSupported(x));
  const parts: Blob[] = [];
  const rec = (recorder = new MediaRecorder(microphone, type ? { mimeType: type } : undefined));
  discard = false;
  rec.ondataavailable = (e) => e.data.size && parts.push(e.data);
  let spoke = false;
  rec.onstop = async () => {
    releaseMicrophone();
    if (discard || mine !== listenTurn) return;
    if (!spoke) return set({ phase: "idle" });
    set({ phase: "processing" });
    try {
      const mime = rec.mimeType.split(";")[0]!;
      const { text } = (await (await request(`voice/transcribe?provider=${settings().recognition}`, { method: "POST", body: new Blob(parts, { type: mime }), headers: { "Content-Type": mime } })).json()) as { text: string };
      if (mine !== listenTurn) return;
      if (text) await understood(text);
      else set({ phase: "idle" });
    } catch (error) {
      if (mine === listenTurn) set({ phase: "idle", error: (error as Error).message });
    }
  };
  rec.start(250);
  const started = performance.now();
  let quietSince = started;
  const watch = () => {
    if (recorder !== rec || rec.state !== "recording") return;
    const now = performance.now();
    if (level() > 0.11) {
      spoke = true;
      quietSince = now;
    }
    if ((spoke && now - quietSince > SILENCE_MS) || now - started > MAX_MS || (!spoke && now - started > 12_000)) return rec.stop();
    setTimeout(watch, 60);
  };
  watch();
}

/** A finished sentence from the owner: a command runs at once, anything else becomes a spoken conversation. */
async function understood(text: string): Promise<void> {
  set({ phase: "processing", hearing: "", heard: text, error: null });
  const intent = parseIntent(text);
  if (intent && intent.type !== "explain_selection") {
    const reply = await perform(intent);
    if (intent.type === "read_aloud" && useVoice.getState().phase === "speaking") return;
    if (!useVoice.getState().active) return;
    return reply ? voice.speak(reply) : set({ phase: "idle" });
  }
  silence();
  queue = [];
  position = 0;
  open = true;
  set({ reading: null });
  let started = false;
  const sentences = new Sentences((sentence) => {
    queue.push(sentence);
    if (!started) {
      started = true;
      void pump();
    }
  });
  try {
    await useChat.getState().send(text, { voice: true, onText: (delta) => sentences.push(delta) });
    sentences.end();
    if (!started) set({ phase: "idle" });
  } catch (error) {
    // Said as well as shown: someone who is talking may not be looking at the screen.
    const { message } = error as Error;
    if (!useVoice.getState().active) return set({ phase: "idle", error: message });
    relisten = false;
    await voice.speak(message);
    relisten = true;
    const now = useVoice.getState();
    if (now.active && now.phase === "idle" && !now.unheard) set({ error: message });
  } finally {
    open = false;
  }
}

/* ---------- controls ---------- */

export const voice = {
  open() {
    context();
    element ??= new Audio();
    set({ active: true, error: null, heard: "", hearing: "" });
    void navigator.permissions
      ?.query({ name: "microphone" as PermissionName })
      .then((p) => {
        const read = () => set({ mic: p.state === "granted" ? "granted" : p.state === "denied" ? "denied" : "unknown" });
        read();
        p.onchange = read;
      })
      .catch(() => {});
    voice.listen();
  },
  close() {
    stopRecognition();
    silence();
    if (useChat.getState().status !== "idle") useChat.getState().stop();
    open = false;
    set({ active: false, phase: "idle", hearing: "", saying: "", reading: null, paused: false, unheard: false, error: null });
    route("auto");
  },
  listen() {
    silence();
    stopRecognition();
    open = false;
    route("auto");
    unlock();
    set({ phase: "listening", hearing: "", error: null, reading: null, paused: false, unheard: false });
    void (settings().recognition === "browser" ? listenBrowser : listenHosted)(listenTurn);
  },
  /** Ends the recording early and uses what was said. */
  submit() {
    if (recognition) recognition.stop();
    else if (recorder?.state === "recording") recorder.stop();
  },
  async speak(text: string) {
    silence();
    queue = [text];
    position = 0;
    open = false;
    set({ reading: null });
    await pump();
  },
  stopSpeaking() {
    silence();
    open = false;
    queue = [];
    if (useChat.getState().status !== "idle" && useVoice.getState().active) useChat.getState().stop();
    set({ phase: "idle", saying: "", reading: null, paused: false });
  },
  pause() {
    silence();
    set({ phase: "idle", paused: true });
  },
  resume() {
    void pump();
  },
  skip(by: number) {
    const wasPaused = useVoice.getState().paused;
    silence();
    position = Math.max(0, Math.min(queue.length - 1, position + by));
    if (wasPaused) set((s) => ({ reading: s.reading && { ...s.reading, index: position + 1 } }));
    else void pump();
  },
};
