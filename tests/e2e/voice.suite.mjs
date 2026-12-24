import assert from "node:assert/strict";
import { Jarvis, sleep, suite } from "./lib.mjs";

const j = await Jarvis.start();
const { document, artifacts } = await j.ready();
const doc = `/documents/${document.id}`;

/** Stands in for the browser's recogniser and voice: `window.ucap("...")` is what the owner says. */
const SPEECH = `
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
const FAKE_MIC = ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"];
const talk = async (page, words) => {
  const screen = page.getByRole("dialog", { name: "Kendali suara JARVIS" });
  if (!(await screen.isVisible().catch(() => false))) await page.keyboard.press("Control+j").catch(() => {});
  if (!(await screen.isVisible().catch(() => false))) await page.evaluate(() => {});
  await screen.waitFor();
  const speak = screen.getByRole("button", { name: /^(Bicara|Coba lagi)$/ });
  if (await speak.isVisible().catch(() => false)) await speak.click();
  await page.evaluate((w) => window.ucap(w), words);
};
const openVoice = async (page) => {
  await page.locator('button[aria-label="Mode suara"]:visible, button[aria-label="Bicara dengan JARVIS"]:visible, button:visible:has-text("Mode suara")').first().click();
  await page.getByRole("dialog", { name: "Kendali suara JARVIS" }).waitFor();
};

await suite("suara", j, {
  "izin mikrofon diberikan: mendengar, menjawab, dan dapat dihentikan": async () => {
    const page = await j.page({ init: `${SPEECH}; window.lamaBicara = 4000;`, args: FAKE_MIC, permissions: ["microphone"] });
    await page.open("/");
    await openVoice(page);
    const screen = page.getByRole("dialog", { name: "Kendali suara JARVIS" });
    await screen.getByRole("status").filter({ hasText: /mendengar/i }).waitFor();
    await screen.getByText(/Mikrofon (aktif|siap|diizinkan)/i).first().waitFor();
    await page.evaluate(() => window.ucap("mengapa surfaktan penting bagi alveolus"));
    await screen.getByRole("status").filter({ hasText: /bicara|menjawab/i }).waitFor();
    await screen.getByText(/Surfaktan menurunkan tegangan/).waitFor();
    await screen.getByRole("button", { name: "Berhenti bicara" }).click();
    await screen.getByRole("button", { name: "Bicara", exact: true }).waitFor();
    const said = await page.evaluate(() => window.terucap.join(" "));
    assert.match(said, /Surfaktan menurunkan tegangan permukaan/);
    assert.ok(!/\[\[|followups|cite/.test(said), said);
    assert.deepEqual(page.problems, []);
  },
  "izin mikrofon ditolak: petunjuk jelas dan mengetik tetap bisa": async () => {
    const page = await j.page({ init: `${SPEECH}; navigator.mediaDevices.getUserMedia = async () => { throw new DOMException("no", "NotAllowedError"); };` });
    await page.open("/");
    await openVoice(page);
    const screen = page.getByRole("dialog", { name: "Kendali suara JARVIS" });
    await screen.getByText(/Izin mikrofon ditolak\. Izinkan/).waitFor();
    await screen.getByRole("button", { name: "Coba lagi" }).waitFor();
    await screen.getByRole("button", { name: "Tutup mode suara" }).click();
    await page.getByRole("textbox").first().fill("masih bisa mengetik");
  },
  "mikrofon tidak ada": async () => {
    const page = await j.page({ init: `${SPEECH}; navigator.mediaDevices.getUserMedia = async () => { throw new DOMException("no", "NotFoundError"); };` });
    await page.open("/");
    await openVoice(page);
    await page.getByText(/Mikrofon tidak ditemukan\. Sambungkan/).waitFor();
  },
  "peramban tanpa pengenal suara diberi jalan lain": async () => {
    const page = await j.page({ init: "delete window.SpeechRecognition; delete window.webkitSpeechRecognition;" });
    await page.open("/");
    await openVoice(page);
    await page.getByText(/belum mendukung pengenalan suara/).waitFor();
  },
  "“JARVIS, buka dokumen terakhir”": async () => {
    const page = await j.page({ init: SPEECH, args: FAKE_MIC, permissions: ["microphone"] });
    await page.open("/");
    await openVoice(page);
    await talk(page, "JARVIS, buka dokumen terakhir");
    await page.waitForURL(new RegExp(doc));
  },
  "“JARVIS, jelaskan bagian ini” memakai teks yang dipilih": async () => {
    const page = await j.page({ init: SPEECH, args: FAKE_MIC, permissions: ["microphone"] });
    await page.addInitScript(() => localStorage.setItem("jarvis.reader", "text"));
    await page.open(doc);
    const target = page.locator("main p", { hasText: "cincin tulang rawan" }).first();
    await target.waitFor();
    await target.evaluate((e) => {
      const range = document.createRange();
      range.selectNodeContents(e);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
    });
    await sleep(400);
    await openVoice(page);
    const before = j.stub.requests.length;
    await talk(page, "JARVIS, jelaskan bagian ini");
    for (let i = 0; i < 80 && j.stub.requests.length === before; i++) await sleep(100);
    assert.match(JSON.stringify(j.stub.requests.at(-1).messages.at(-1)), /cincin tulang rawan/);
  },
  "“JARVIS, buatkan 20 soal” dan “rangkum PDF ini”": async () => {
    const page = await j.page({ init: SPEECH, args: FAKE_MIC, permissions: ["microphone"] });
    await page.open(doc);
    await openVoice(page);
    await talk(page, "JARVIS, buatkan 20 soal");
    for (let i = 0; i < 60; i++) {
      const made = (await j.api("artifacts")).find((a) => a.kind === "quiz" && !artifacts.some((b) => b.id === a.id));
      if (made?.status === "ready") {
        assert.equal((await j.api(`artifacts/${made.id}`)).data.questions.length, 20);
        break;
      }
      assert.ok(i < 59, "no quiz was made");
      await sleep(250);
    }
    const before = (await j.api("artifacts")).length;
    await page.open(doc);
    await openVoice(page);
    await talk(page, "JARVIS, rangkum PDF ini");
    for (let i = 0; i < 40 && (await j.api("artifacts")).length === before; i++) await sleep(250);
    assert.equal((await j.api("artifacts")).length, before + 1);
  },
  "“JARVIS, bacakan rangkuman”": async () => {
    const page = await j.page({ init: SPEECH, args: FAKE_MIC, permissions: ["microphone"] });
    await page.open(`/studio/${artifacts.find((a) => a.mode === "comprehensive").id}`);
    await openVoice(page);
    await talk(page, "JARVIS, bacakan rangkuman");
    await page.waitForFunction(() => window.terucap.join(" ").includes("gelembung yang selalu ingin mengempis"));
    const said = await page.evaluate(() => window.terucap.join(" "));
    assert.ok(!/\[\[|\[p:|flowchart|\*\*/.test(said), said.slice(0, 400));
  },
  "“JARVIS, lanjutkan pembahasan sebelumnya”": async () => {
    const page = await j.page({ init: SPEECH, args: FAKE_MIC, permissions: ["microphone"] });
    await page.open("/");
    await openVoice(page);
    await talk(page, "JARVIS, lanjutkan pembahasan sebelumnya");
    await page.waitForURL(/\/assistant\/cnv_/);
  },
});
