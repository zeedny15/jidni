import assert from "node:assert/strict";
import { GEMINI_KEY, Jarvis, KEY, suite } from "./lib.mjs";
import { SPEECH } from "./speech.mjs";

// Everything here runs on the free service, with a Claude key present that must not be used.
const j = await Jarvis.start({ key: KEY });
await j.claim();
await j.api("settings/secrets/gemini", { method: "PUT", json: { value: GEMINI_KEY } });
const { document, job } = await j.api("documents/sample", { method: "POST" });
await j.job(job.id);

await suite("gratis", j, {
  "semua materi dibuat tanpa memakai layanan berbayar": async () => {
    const artifacts = await j.api("artifacts");
    const kinds = artifacts.map((a) => a.mode ?? a.kind);
    for (const k of ["comprehensive", "narrative", "mindmap", "flashcards", "quiz"]) assert.ok(kinds.includes(k), `${k} missing in ${kinds}`);
    assert.ok(artifacts.every((a) => a.status === "ready"));
    assert.equal(j.stub.requests.length, 0);
    assert.ok((await j.api("settings")).usage.every((u) => u.cost === 0 && u.model.startsWith("gemini")));
  },
  "percakapan menjawab dengan sumber dan halaman asli": async () => {
    const page = await j.page();
    await page.open(`/assistant?document=${document.id}`);
    const box = page.locator("textarea:visible").first();
    await box.fill("mengapa surfaktan penting bagi alveolus");
    await box.press("Enter");
    await page.getByText("Surfaktan menurunkan tegangan permukaan", { exact: false }).first().waitFor();
    await page.getByRole("button", { name: "Apa yang terjadi bila surfaktan kurang?" }).waitFor();
    const text = await page.locator("main").innerText();
    assert.ok(!/\[S\d+\]/.test(text), "a raw mark is visible");
    const [conversation] = await j.api("conversations");
    const { messages } = await j.api(`conversations/${conversation.id}`);
    const { citations } = messages.at(-1);
    assert.equal(citations.length, 1, JSON.stringify(citations));
    assert.equal(citations[0].documentId, document.id);
    assert.deepEqual(page.problems, []);
  },
  "dialog suara dijawab dengan suara": async () => {
    const page = await j.page({ init: SPEECH, width: 393, height: 852, mobile: true });
    await page.open("/");
    await page.locator('button[aria-label="Bicara dengan JARVIS"]:visible').first().click();
    await page.getByRole("dialog", { name: "Kendali suara JARVIS" }).waitFor();
    await page.evaluate(() => window.ucap("mengapa surfaktan penting"));
    await page.waitForFunction(() => window.terucap.join(" ").includes("tegangan permukaan"));
    assert.equal(j.gemini.requests.at(-1).generationConfig.thinkingConfig.thinkingLevel, "low");
  },
  "kuota habis: pindah model, lalu menjelaskan bila semuanya habis": async () => {
    const page = await j.page();
    j.gemini.state.spent = ["gemini-helium"];
    await page.open("/assistant");
    const box = page.locator("textarea:visible").first();
    await box.fill("mengapa surfaktan penting");
    await box.press("Enter");
    await page.getByText("Surfaktan menurunkan tegangan permukaan", { exact: false }).first().waitFor();
    assert.equal(j.gemini.requests.at(-1).model, "gemini-4-hydrogen");
    j.gemini.state.spent = [...new Set(j.gemini.requests.map((r) => r.model)), "gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];
    await page.open("/assistant");
    await page.locator("textarea:visible").first().fill("mengapa surfaktan penting lagi");
    await page.locator("textarea:visible").first().press("Enter");
    await page.getByText(/Kuota gratis Gemini sedang habis/).first().waitFor();
    j.gemini.state.spent = [];
    assert.equal(j.stub.requests.length, 0, "a paid service was used");
  },
});
