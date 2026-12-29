import assert from "node:assert/strict";
import { rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { GEMINI_KEY, Jarvis, PASSWORD, fixture, suite } from "./lib.mjs";
import { SPEECH } from "./speech.mjs";

const j = await Jarvis.start({ key: null });
const state = {};
const signIn = async (page) => {
  j.cookie = (await page.context().cookies()).filter((c) => c.name === "jarvis_session").map((c) => `${c.name}=${c.value}`).join();
};

await suite("pertama", j, {
  "menyambut, membuat pemilik, dan menolak kunci yang salah": async () => {
    const page = await j.page({ signedIn: false });
    await page.open("/");
    await page.getByRole("heading", { name: "Halo, saya JARVIS" }).waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.lang), "id");
    await page.getByLabel("Nama panggilan").fill("Raka");
    await page.getByLabel("Buat kata sandi").fill(PASSWORD);
    await page.getByRole("button", { name: "Lanjutkan" }).click();
    await page.getByLabel("Kunci API Gemini").fill("AIza-salah-sekali");
    await page.getByRole("button", { name: "Uji dan simpan" }).click();
    await page.getByRole("alert").first().waitFor();
    await page.getByRole("button", { name: "Nanti saja, buka JARVIS" }).click();
    await page.getByText("JARVIS siap. Ada yang bisa saya bantu hari ini?").waitFor();
    await signIn(page);
    assert.deepEqual(page.problems, []);
  },
  "sepuluh tindakan cepat ada dan bekerja": async () => {
    const page = await j.page();
    await page.open("/");
    const area = page.getByRole("group", { name: "Tindakan cepat" }).getByRole("button");
    await area.first().waitFor();
    const shown = await area.allInnerTexts();
    assert.equal(shown.length, 10, shown.join(" | "));
    for (const label of shown) {
      await page.open("/");
      const before = page.url();
      await page.getByRole("group", { name: "Tindakan cepat" }).getByRole("button", { name: label, exact: true }).click();
      await page.waitForFunction((b) => location.href !== b || document.querySelector("dialog[open]") || document.activeElement?.matches("textarea,input"), before);
    }
  },
  "tanpa kunci, dokumen tetap dibaca dan menunggu kunci AI": async () => {
    const page = await j.page();
    await page.open("/intelligence");
    await page.locator('input[type="file"]').first().setInputFiles([fixture("otot.docx"), fixture("scan.jpg")]);
    await page.getByText("Tahap berikutnya memerlukan kunci AI").first().waitFor({ timeout: 45_000 });
    const jobs = await j.api("jobs");
    for (const job of jobs) await j.job(job.id, ["blocked"], 45);
    state.jobs = jobs.map((x) => x.id);
    assert.equal(jobs.length, 2);
    const scan = (await j.api("documents")).find((d) => d.format === "image");
    const pages = await j.api(`documents/${scan.id}/pages`);
    assert.ok(JSON.stringify(pages).length > 400, "the photo was not read by OCR");
    const found = await j.api("search?q=mitral");
    assert.ok(JSON.stringify(found).toLowerCase().includes("mitral"), "search does not find the text without a key");
  },
  "tanpa kunci, percakapan menunjukkan cara menghubungkan": async () => {
    const page = await j.page();
    await page.open("/assistant");
    await page.getByRole("link", { name: /Hubungkan AI gratis/ }).first().waitFor();
  },
  "tanpa kunci, mode suara menjelaskan alasannya dengan suara": async () => {
    const page = await j.page({ init: SPEECH, width: 393, height: 852, mobile: true });
    await page.open("/");
    await page.locator('button[aria-label="Bicara dengan JARVIS"]:visible').first().click();
    const screen = page.getByRole("dialog", { name: "Kendali suara JARVIS" });
    await screen.getByText(/baru bisa berdialog setelah kunci AI diisi/).waitFor();
    await page.evaluate(() => window.ucap("mengapa surfaktan penting"));
    await screen.getByRole("alert").waitFor();
    const reason = await screen.getByRole("alert").innerText();
    assert.ok((await page.evaluate(() => window.terucap.join(" "))).includes(reason), reason);
    if (process.env.JARVIS_E2E_SHOTS) await page.screenshot({ path: path.join(process.env.JARVIS_E2E_SHOTS, "suara-tanpa-kunci.png") });
    await screen.getByRole("button", { name: "Isi kunci API" }).click();
    await page.waitForURL(/settings/);
  },
  "kunci Gemini gratis menghubungkan AI dan melanjutkan antrean": async () => {
    const page = await j.page();
    await page.open("/settings");
    const ai = page.locator("#ai");
    await ai.getByText("Belum terhubung").waitFor();
    await ai.locator("input").first().fill(GEMINI_KEY);
    await ai.getByRole("button", { name: "Uji dan simpan" }).first().click();
    await ai.getByText("Terhubung", { exact: true }).waitFor();
    assert.equal(await ai.getByRole("radio", { name: /Gemini Helium/ }).getAttribute("aria-checked"), "true");
    assert.equal(await ai.getByText("Gratis", { exact: true }).count(), 3);
    if (process.env.JARVIS_E2E_SHOTS) await ai.screenshot({ path: path.join(process.env.JARVIS_E2E_SHOTS, "kunci-gratis.png") });
    for (const id of state.jobs) await j.job(id, ["done"], 60);
    assert.equal(j.stub.requests.length, 0, "a paid service was used");
    assert.ok((await j.api("settings")).usage.every((u) => u.cost === 0));
    const kinds = (await j.api("artifacts")).map((a) => a.mode ?? a.kind);
    for (const k of ["comprehensive", "narrative", "mindmap", "flashcards", "quiz"]) assert.ok(kinds.includes(k), `${k} missing in ${kinds}`);
    assert.ok((await j.api("graph")).concepts.length >= 3);
  },
  "alur semi-otomatis berhenti dan hanya membuat yang disetujui": async () => {
    const page = await j.page();
    await page.open("/intelligence");
    await page.getByRole("radio", { name: "Semi-otomatis" }).or(page.getByRole("button", { name: "Semi-otomatis" })).first().click();
    await page.locator('input[type="file"]').first().setInputFiles(fixture("siklus.pptx"));
    await page.getByRole("button", { name: "Setujui, analisis dokumen" }).click({ timeout: 40_000 });
    const approve = page.getByRole("button", { name: "Setujui dan buat" });
    await approve.waitFor({ timeout: 40_000 });
    const doc = (await j.api("documents")).find((d) => d.format === "pptx");
    assert.equal((await j.api("artifacts")).filter((a) => a.documentId === doc.id).length, 0, "something was written before approval");
    for (const [name, wanted] of [["Rangkuman komprehensif", false], ["Naskah belajar", false], ["Kuis", true]]) {
      const box = page.getByRole("checkbox", { name });
      if (((await box.getAttribute("aria-checked")) === "true") !== wanted) await box.click();
    }
    await approve.click();
    const job = (await j.api("jobs")).find((x) => x.documentId === doc.id);
    await j.job(job.id);
    assert.deepEqual((await j.api("artifacts")).filter((a) => a.documentId === doc.id).map((a) => a.kind), ["quiz"]);
  },
  "mati mendadak di tengah proses: data utuh dan proses berlanjut": async () => {
    j.gemini.state.delay = 700;
    const { readFile } = await import("node:fs/promises");
    const { job } = await j.api("documents?name=kardio.pdf&mode=auto", { body: await readFile(fixture("kardio.pdf")) });
    for (let i = 0; i < 80; i++) {
      const now = (await j.api("jobs")).find((x) => x.id === job.id);
      if (now.steps.find((s) => s.key === "comprehensive")?.status === "running") break;
      await new Promise((r) => setTimeout(r, 250));
    }
    const before = { documents: (await j.api("documents")).length, artifacts: (await j.api("artifacts")).length };
    await j.kill("SIGKILL");
    j.gemini.state.delay = 0;
    await j.boot();
    assert.equal((await j.api("documents")).length, before.documents, "documents were lost");
    assert.ok((await j.api("artifacts")).length >= before.artifacts, "materials were lost");
    await j.job(job.id, ["done"], 60);
    const mine = (await j.api("artifacts")).filter((a) => a.documentId === job.documentId);
    const kinds = mine.map((a) => a.mode ?? a.kind);
    assert.equal(new Set(kinds).size, kinds.length, `written twice after the restart: ${kinds}`);
    assert.ok(mine.every((a) => a.status === "ready"), JSON.stringify(mine.map((a) => [a.kind, a.status])));
  },
  "alamat dan kode QR untuk HP muncul setelah dibagikan": async () => {
    const page = await j.page({ width: 390, height: 844, mobile: true });
    await page.open("/settings");
    const card = page.locator("#perangkat");
    await card.getByText("Belum dibagikan").waitFor();
    await card.getByRole("link", { name: "Tailscale" }).waitFor();
    const url = "https://laptop.contoh-uji.ts.net";
    const file = path.join(j.dir, "link.json");
    await writeFile(file, JSON.stringify({ url }));
    await card.getByText(url).waitFor({ timeout: 15_000 });
    await card.getByRole("img", { name: "Kode QR alamat JARVIS" }).waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
    // Anything but a private HTTPS address is ignored.
    await writeFile(file, JSON.stringify({ url: "http://192.168.1.5:3000" }));
    assert.equal((await j.api("settings")).status.link, null);
    await rm(file);
    assert.deepEqual(page.problems, []);
  },
  "masuk lagi dengan kata sandi": async () => {
    const page = await j.page({ signedIn: false });
    await page.open("/library");
    await page.getByRole("heading", { name: "Selamat datang kembali, Raka" }).waitFor();
    await page.getByLabel("Kata sandi").fill("salah-besar");
    await page.getByRole("button", { name: "Masuk" }).click();
    await page.getByRole("alert").or(page.getByText(/salah|tidak cocok/i)).first().waitFor();
    await page.getByLabel("Kata sandi").fill(PASSWORD);
    await page.getByRole("button", { name: "Masuk" }).click();
    await page.waitForURL(/\/library/);
  },
});
