import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Jarvis, sleep, suite } from "./lib.mjs";

const j = await Jarvis.start();
const { document, find } = await j.ready();
const narrative = find("narrative").id;
const section = async (i = 0) => (await j.api(`artifacts/${narrative}`)).sections[i];
const menu = async (page, item) => {
  await page.getByRole("button", { name: "Tindakan lain untuk bagian ini" }).first().click();
  await page.getByRole("menuitem", { name: item }).click();
};

await suite("studio", j, {
  "gambar asli berasal dari dokumen dan dibedakan dari ilustrasi": async () => {
    const page = await j.page();
    await page.open(`/studio/${narrative}`);
    await page.getByText(/Gambar asli · hal\. \d+/).first().waitFor();
    await page.getByText("Ilustrasi buatan JARVIS").first().waitFor();
    const picture = page.locator('img[src*="/api/files/"]').first();
    await picture.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => [...document.querySelectorAll('img[src*="/api/files/"]')].some((i) => i.complete && i.naturalWidth > 100));
    const known = (await j.api(`documents/${document.id}`)).figures.map((f) => f.id);
    for (const s of (await j.api(`artifacts/${narrative}`)).sections) for (const m of s.content.matchAll(/\[\[figure:([^\]]+)\]\]/g)) assert.ok(known.includes(m[1]), `${m[1]} is not a figure of this document`);
    assert.equal(await page.getByText("fig_karangan").count(), 0);
    await page.locator("svg").filter({ hasText: "Diafragma turun" }).first().waitFor();
    assert.deepEqual(page.problems, []);
  },
  "suntingan disimpan dan tidak pernah ditimpa tanpa izin": async () => {
    const page = await j.page();
    await page.open(`/studio/${narrative}`);
    await page.getByRole("button", { name: "Sunting", exact: true }).first().click();
    await page.locator("form textarea").first().fill("Kalimat saya sendiri tentang surfaktan [p:2].");
    await page.getByRole("button", { name: "Simpan perubahan" }).click();
    await page.getByText("Disunting Anda").first().waitFor();
    assert.match((await section()).content, /Kalimat saya sendiri/);
    await page.getByRole("button", { name: "Perluas" }).first().click();
    const ask = page.getByRole("dialog", { name: "Bagian ini berisi suntingan Anda" });
    await ask.getByRole("button", { name: "Batal" }).click();
    assert.match((await section()).content, /Kalimat saya sendiri/);
    await page.getByRole("button", { name: "Perluas" }).first().click();
    await ask.getByRole("button", { name: "Ya, tulis ulang" }).click();
    await page.getByText("Versi baru dari bagian ini").first().waitFor();
    await page.getByRole("button", { name: "Urungkan" }).click();
    await page.getByText("Kalimat saya sendiri tentang surfaktan").first().waitFor();
    assert.match((await section()).content, /Kalimat saya sendiri/);
  },
  "tulis ulang, sederhanakan, dan tambah diagram": async () => {
    const page = await j.page();
    await page.open(`/studio/${narrative}`);
    await page.getByRole("button", { name: "Sederhanakan" }).nth(1).click();
    await page.getByText("Bagian diperbarui.").first().waitFor();
    await page.getByRole("button", { name: "Tindakan lain untuk bagian ini" }).nth(1).click();
    await page.getByRole("menuitem", { name: "Tambah diagram" }).click();
    await page.getByRole("button", { name: "Gambar diagram" }).click();
    for (let i = 0; i < 40 && !(await section(1)).content.includes("```mermaid"); i++) await sleep(150);
    assert.match((await section(1)).content, /Versi baru[\s\S]*```mermaid/);
  },
  "susun ulang, tambah, hapus, dan urungkan bagian": async () => {
    const page = await j.page();
    await page.open(`/studio/${narrative}`);
    const first = await section();
    await menu(page, "Pindah ke bawah");
    for (let i = 0; i < 40 && (await section(1)).id !== first.id; i++) await sleep(100);
    assert.equal((await section(1)).id, first.id);
    const count = (await j.api(`artifacts/${narrative}`)).sections.length;
    await menu(page, "Hapus bagian");
    await page.getByRole("dialog", { name: "Hapus bagian ini?" }).getByRole("button", { name: "Hapus bagian" }).click();
    await page.getByRole("button", { name: "Urungkan" }).click();
    for (let i = 0; i < 40 && (await j.api(`artifacts/${narrative}`)).sections.length !== count; i++) await sleep(100);
    assert.equal((await j.api(`artifacts/${narrative}`)).sections.length, count);
    await page.getByRole("button", { name: "Tambah bagian" }).first().click();
    const dialog = page.getByRole("dialog", { name: "Bagian baru" });
    await dialog.locator("input").first().fill("Catatan kuliah");
    await dialog.locator("textarea").first().fill("Isi tambahan dari saya.");
    await dialog.getByRole("button", { name: /Simpan|Tambah/ }).last().click();
    await page.getByRole("heading", { name: "Catatan kuliah" }).first().waitFor();
  },
  "versi dapat disimpan dan dipulihkan": async () => {
    const page = await j.page();
    await page.open(`/studio/${narrative}`);
    await page.getByRole("button", { name: /Tindakan lain$/ }).first().click();
    await page.getByRole("menuitem", { name: "Riwayat versi" }).click();
    const dialog = page.getByRole("dialog", { name: "Riwayat versi" });
    await dialog.getByLabel("Nama versi").fill("Sebelum ujian");
    await dialog.getByRole("button", { name: "Simpan versi ini" }).click();
    await dialog.getByText("Sebelum ujian").waitFor();
    const kept = (await section()).content;
    await j.api(`sections/${(await section()).id}`, { method: "PATCH", json: { content: "Diganti." } });
    const row = dialog.locator("li").filter({ hasText: "Sebelum ujian" });
    await row.getByRole("button").first().click();
    if (await row.getByRole("button", { name: "Pulihkan" }).count()) await row.getByRole("button", { name: "Pulihkan" }).click();
    const sure = page.getByRole("button", { name: /^(Ya, )?pulihkan/i });
    await sleep(400);
    if ((await section()).content !== kept && (await sure.count())) await sure.last().click();
    for (let i = 0; i < 40 && (await section()).content !== kept; i++) await sleep(100);
    assert.equal((await section()).content, kept);
  },
  "catatan pribadi menempel pada materi": async () => {
    const page = await j.page();
    await page.open(`/studio/${narrative}`);
    await menu(page, "Tambah catatan");
    await page.getByLabel("Isi catatan").first().fill("Ingat: sel tipe II membuat surfaktan.");
    await page.getByRole("button", { name: "Simpan catatan" }).first().click();
    await page.getByText("Ingat: sel tipe II membuat surfaktan.").first().waitFor();
    assert.equal((await j.api("notes")).length, 1);
  },
  "ekspor PDF, DOCX, Markdown, dan HTML dari tombolnya": async () => {
    const page = await j.page();
    await page.open(`/studio/${narrative}`);
    for (const [label, start, least] of [[/PDF/, "%PDF", 20_000], [/Word|DOCX/, "PK", 10_000], [/Markdown/, null, 300], [/HTML/, "<!doctype html", 10_000]]) {
      await page.getByRole("button", { name: "Ekspor" }).click();
      const [file] = await Promise.all([page.waitForEvent("download", { timeout: 30_000 }), page.getByRole("menuitem", { name: label }).click()]);
      const bytes = await readFile(await file.path());
      if (start) assert.ok(bytes.subarray(0, 40).toString("latin1").toLowerCase().startsWith(start.toLowerCase()), `${label} starts with ${bytes.subarray(0, 20)}`);
      assert.ok(bytes.length > least, `${label} is only ${bytes.length} bytes`);
      if (!start || start.startsWith("<")) assert.match(bytes.toString("utf8"), /Kalimat saya sendiri/);
    }
  },
  "ekspor dari tombolnya menggambar diagram, bukan menulis kodenya": async () => {
    const page = await j.page();
    await page.open(`/studio/${find("comprehensive").id}`);
    const { default: JSZip } = await import("jszip");
    const save = async (label) => {
      await page.getByRole("button", { name: "Ekspor" }).click();
      const [file] = await Promise.all([page.waitForEvent("download", { timeout: 30_000 }), page.getByRole("menuitem", { name: label }).click()]);
      if (process.env.JARVIS_E2E_SHOTS) await file.saveAs(`${process.env.JARVIS_E2E_SHOTS}/${file.suggestedFilename().replace(/.*\./, "ekspor.")}`);
      return readFile(await file.path());
    };
    const zip = await JSZip.loadAsync(await save(/Word|DOCX/));
    const text = await zip.file("word/document.xml").async("string");
    assert.doesNotMatch(text, /flowchart/, "the DOCX shows diagram code");
    assert.match(text, /Ilustrasi buatan JARVIS/);
    const html = (await save(/HTML/)).toString();
    assert.doesNotMatch(html.replace(/alt="[^"]*"/g, ""), /flowchart/, "the HTML shows diagram code");
    assert.match(html, /Ilustrasi buatan JARVIS/);
    await save(/PDF/);
  },
  "ekspor membawa gambar asli": async () => {
    const id = find("comprehensive").id;
    const { default: JSZip } = await import("jszip");
    const get = async (format) => Buffer.from(await (await j.api(`artifacts/${id}/export`, { json: { format, diagrams: [] }, raw: true })).arrayBuffer());
    const [docx, html, pdf, md] = await Promise.all(["docx", "html", "pdf", "md"].map(get));
    const zip = await JSZip.loadAsync(docx);
    const media = Object.keys(zip.files).filter((f) => f.startsWith("word/media/") && !zip.files[f].dir);
    assert.ok(media.length >= 1, "no picture in the DOCX");
    assert.match(await zip.file("word/document.xml").async("string"), /Gambar asli/);
    assert.match(html.toString(), /data:image\/(png|jpeg|webp);base64/);
    assert.match(html.toString(), /Gambar asli/);
    assert.match(pdf.toString("latin1"), /\/Subtype\s*\/Image/);
    const bundle = await JSZip.loadAsync(md);
    assert.match(await bundle.file("materi.md").async("string"), /Gambar asli/);
    assert.ok(Object.keys(bundle.files).some((f) => /\.(png|jpe?g|webp)$/.test(f)), "no picture beside the Markdown");
  },
  "kartu: tambah, ubah, hapus, dan ulangi": async () => {
    const page = await j.page();
    const id = find("flashcards").id;
    await page.open(`/studio/${id}`);
    await page.getByRole("button", { name: "Tambah kartu" }).click();
    await page.getByLabel("Depan").fill("Apa fungsi sel tipe II?");
    await page.getByLabel("Belakang").fill("Membuat surfaktan.");
    await page.getByRole("button", { name: "Simpan kartu" }).click();
    await page.getByText("Apa fungsi sel tipe II?").waitFor();
    await page.getByLabel(/Cari di dalam kartu/).fill("tipe II");
    await page.getByRole("button", { name: "Ubah kartu" }).first().click();
    await page.getByLabel("Belakang").fill("Membuat dan melepas surfaktan.");
    await page.getByRole("button", { name: "Simpan kartu" }).click();
    await page.getByText("Membuat dan melepas surfaktan.").waitFor();
    page.on("dialog", (d) => void d.accept());
    await page.getByRole("button", { name: "Hapus kartu" }).first().click();
    await page.getByText("Tidak ada kartu yang cocok.").waitFor();
    await page.open(`/studio/review?artifact=${id}`);
    await page.getByRole("button", { name: "Tampilkan jawaban" }).click();
    await page.getByRole("button", { name: /^Ingat/ }).click();
    await page.getByText("1/20").waitFor();
    const due = (await j.api(`artifacts/${id}`)).cards.filter((c) => c.state.reps === 1);
    assert.equal(due.length, 1);
    assert.ok(new Date(due[0].due) > new Date());
  },
  "kuis dinilai dan hasilnya masuk kemajuan belajar": async () => {
    const page = await j.page();
    await page.open(`/studio/${find("quiz").id}`);
    await page.getByRole("button", { name: "Mulai kuis" }).click();
    const total = find("quiz").counts?.questions ?? 10;
    for (let i = 0; i < total; i++) {
      await page.locator("section ul button").filter({ hasText: "Jawaban benar" }).click();
      const next = page.getByRole("button", { name: "Soal berikutnya" });
      const end = page.getByRole("button", { name: "Lihat hasil" });
      await next.or(end).first().click();
      if (await page.getByText("Nilai Anda").count()) break;
      await sleep(260);
    }
    await page.getByText("Nilai Anda").waitFor();
    await page.getByText("100", { exact: true }).waitFor();
    assert.equal((await j.api("dashboard?tz=420")).learning.quizScore, 100);
  },
  "peta pikiran dapat disunting": async () => {
    const page = await j.page();
    await page.open(`/studio/${find("mindmap").id}`);
    await page.locator('ul[aria-label="Gagasan"] li button').nth(1).click();
    await page.getByRole("button", { name: "Tambah cabang" }).click();
    await page.getByRole("textbox", { name: "Gagasan" }).fill("Komplians paru");
    await page.getByRole("button", { name: "Simpan", exact: true }).click();
    for (let i = 0; i < 40; i++) {
      if (JSON.stringify(await j.api(`artifacts/${find("mindmap").id}`)).includes("Komplians paru")) return;
      await sleep(100);
    }
    assert.fail("the new branch was not saved");
  },
  "peta pengetahuan menjelaskan hubungan dua konsep": async () => {
    const page = await j.page();
    const graph = await j.api("graph");
    await page.open(`/graph?concept=${graph.concepts.find((c) => c.name === "Surfaktan").id}`);
    await page.getByText("Mengapa berhubungan?").first().click();
    await page.getByText(/tidak kolaps/).first().waitFor();
    await page.getByRole("button", { name: /^1$|hal\. \d/ }).first().waitFor();
  },
  "jawaban mengutip halaman yang benar": async () => {
    const page = await j.page();
    await page.open("/assistant");
    await page.getByRole("textbox").first().fill("Apa fungsi surfaktan pada alveolus?");
    await page.getByRole("textbox").first().press("Enter");
    const source = page.getByRole("list", { name: "Sumber" }).getByRole("button").first();
    await source.waitFor();
    const number = Number(/hal\. (\d+)/.exec(await source.innerText())[1]);
    const quote = /“([^”…]+)/.exec(await source.innerText())[1].trim();
    const pages = await j.api(`documents/${document.id}/pages`);
    const plain = (v) => JSON.stringify(v).toLowerCase().replace(/[^\p{L}\d]+/gu, " ");
    const at = pages.find((p) => (p.number ?? p.page) === number);
    assert.ok(plain(at).includes(plain(quote).trim().slice(0, 60)), `“${quote}” is not on page ${number}`);
    await source.click();
    await page.waitForURL(new RegExp(`/documents/${document.id}`));
  },
  "proyek menampung dokumen, percakapan dapat dihapus": async () => {
    const page = await j.page();
    await page.open("/projects");
    await page.getByRole("button", { name: "Proyek baru" }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.locator("input").first().fill("Blok Respirasi");
    await dialog.getByRole("button", { name: /Buat|Simpan/ }).last().click();
    await page.waitForURL(/\/projects\/prj_/);
    await page.getByRole("button", { name: "Tambah dari pustaka" }).click();
    await page.getByRole("dialog").getByRole("checkbox").first().click();
    await page.getByRole("button", { name: /Tambahkan 1/ }).click();
    for (let i = 0; i < 40 && (await j.api("projects"))[0].documents !== 1; i++) await sleep(100);
    assert.equal((await j.api("projects"))[0].documents, 1);
    const [talk] = await j.api("conversations");
    await j.api(`conversations/${talk.id}`, { method: "PATCH", json: { title: "Tentang surfaktan" } });
    await j.api(`conversations/${talk.id}`, { method: "DELETE" });
    assert.ok(!(await j.api("conversations")).some((c) => c.id === talk.id));
  },
});
