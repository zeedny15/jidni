/** Stands in for the browser's recogniser and voice: `window.ucap("...")` is what the owner says. */
export const SPEECH = `
  window.terucap = [];
  class Recogniser extends EventTarget {
    start() { window.pendengar = this; this.onspeechstart?.(); }
    stop() { this.onend?.(); }
    abort() { this.batal = true; }
  }
  window.SpeechRecognition = window.webkitSpeechRecognition = Recogniser;
  window.ucap = async (kata) => {
    for (let i = 0; i < 100 && !window.pendengar; i++) await new Promise((r) => setTimeout(r, 50));
    const r = window.pendengar; window.pendengar = null;
    if (!r) throw new Error("JARVIS is not listening");
    r.onresult?.({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: kata }, length: 1 }] });
    r.onend?.();
  };
  const voice = { name: "Damayanti", lang: "id-ID", default: true, localService: true, voiceURI: "id" };
  window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
  let timer;
  let now = null;
  const synth = {
    speaking: false, paused: false, pending: false,
    getVoices: () => [voice],
    speak(u) { now = u; window.terucap.push(u.text); u.onstart?.({}); timer = setTimeout(() => { now = null; u.onend?.({}); }, window.lamaBicara ?? 60); },
    cancel() { clearTimeout(timer); const u = now; now = null; window.berhenti = (window.berhenti ?? 0) + 1; u?.onerror?.({ error: "canceled" }); },
    pause() {}, resume() {}, addEventListener() {}, removeEventListener() {},
  };
  Object.defineProperty(window, "speechSynthesis", { value: synth, configurable: true });
`;
