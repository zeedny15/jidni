import { mkdir, readFile, writeFile } from "node:fs/promises";
import JSZip from "jszip";
import { eq } from "drizzle-orm";
import sharp from "sharp";
import { beforeAll, describe, expect, it } from "vitest";
import { getDb, t } from "@/server/db/client";
import { extractDocument, storeUpload } from "@/server/documents/ingest";
import { openPdf } from "@/server/documents/pdf";
import { exportArtifact } from "@/server/export";
import { mathToText } from "@/server/export/math";
import { newCardState } from "@/server/study";

const OUT = process.env.JARVIS_TEST_OUT;
const keep = async (name: string, data: Buffer) => {
  if (!OUT) return;
  await mkdir(OUT, { recursive: true });
  await writeFile(`${OUT}/${name}`, data);
};

const DIAGRAM = 'flowchart LR\n  A["Atrium"] --> B["Ventrikel"]';
let figureId = "";
let caption = "";

beforeAll(async () => {
  const db = await getDb();
  const { document } = await storeUpload(await readFile("tests/fixtures/kardio.pdf"), "kardio.pdf", null);
  await extractDocument(document.id, () => Promise.resolve());
  const [figure] = await db.select().from(t.figures).where(eq(t.figures.documentId, document.id));
  figureId = figure!.id;
  caption = figure!.caption;
  await db.insert(t.artifacts).values([
    { id: "art_text", documentId: document.id, kind: "summary", mode: "narrative", title: "Jantung sebagai Pompa: Memahami Siklus Jantung", status: "ready" },
    { id: "art_cards", documentId: document.id, kind: "flashcards", title: "Kartu Jantung", status: "ready" },
    {
      id: "art_quiz",
      documentId: document.id,
      kind: "quiz",
      title: "Kuis Jantung",
      status: "ready",
      data: { questions: [{ id: "q1", type: "case", stem: "Seorang pasien mengalami peningkatan afterload. Apa akibatnya?", options: ["Hipertrofi ventrikel kiri", "Bradikardia", "Atrofi atrium", "Stenosis", "Hipotensi"], answer: 0, explanation: "Dinding menebal untuk melawan tahanan.", page: 1 }] },
    },
    {
      id: "art_map",
      documentId: document.id,
      kind: "mindmap",
      title: "Peta Jantung",
      status: "ready",
      data: { nodes: [{ id: "root", parentId: null, label: "Jantung", note: "", page: null }, { id: "a", parentId: "root", label: "Ventrikel", note: "Memompa", page: 1 }, { id: "b", parentId: "a", label: "Kiri", note: "Paling tebal", page: 2 }] },
    },
  ]);
  const long = "Untuk memahami proses ini, bayangkan jantung sebagai dua pompa yang bekerja serempak: sisi kanan mengirim darah ke paru, sedangkan sisi kiri mengirimnya ke seluruh tubuh [p:1]. Mengapa hal ini terjadi? Karena sinyal listrik dari nodus SA menyebar ke kedua atrium hampir bersamaan [p:2-3].";
  await db.insert(t.sections).values([
    {
      id: "sct_1",
      artifactId: "art_text",
      position: 0,
      title: "Ruang jantung dan arah aliran",
      status: "ready",
      content: `${long}\n\n[[figure:${figureId}]]\n\n${long}\n\n### Mengapa **ventrikel kiri** lebih tebal\n\nCurah jantung mengikuti rumus $CO = HR \\times SV$, ion $Ca^{2+}$ masuk, dan tekanan dinding $\\sigma \\propto P$ mengikuti hukum Laplace:\n\n$$\\sigma = \\frac{P \\cdot r}{2h}$$\n\n> [!TIP]\n> Atrium **menerima**, ventrikel **memompa**.\n\n\`\`\`mermaid\n${DIAGRAM}\n\`\`\``,
    },
    {
      id: "sct_2",
      artifactId: "art_text",
      position: 1,
      title: "Membandingkan sistol dan diastol",
      status: "ready",
      content: `| Fase | Kejadian utama | Katup AV |\n| --- | --- | --- |\n| Sistol | Kontraksi ventrikel, tekanan naik ↑ | Tertutup |\n| Diastol | Relaksasi dan pengisian ≥ 70% | Terbuka |\n\n1. Atrium berkontraksi.\n2. Katup menutup:\n   - katup mitral\n   - katup trikuspid\n3. Ventrikel mengejeksi darah.\n\n${long}\n\n<script>alert(1)</script>\n\n${long}`,
    },
  ]);
  await db.insert(t.notes).values({ id: "not_1", artifactId: "art_text", sectionId: "sct_1", content: "Tanyakan ke dosen soal **preload**." });
  await db.insert(t.cards).values([{ id: "crd_1", artifactId: "art_cards", position: 0, front: "Apa itu sistol?", back: "Fase kontraksi ventrikel.", page: 2, state: newCardState(), due: new Date() }]);
});

const diagramPng = async () =>
  `data:image/png;base64,${(await sharp({ create: { width: 640, height: 200, channels: 3, background: "#e9e2d0" } }).png().toBuffer()).toString("base64")}`;

const pdfText = async (data: Buffer) => {
  const pdf = await openPdf(new Uint8Array(data));
  let text = "";
  for (let i = 1; i <= pdf.numPages; i++) text += (await (await pdf.getPage(i)).getTextContent()).items.map((x) => ("str" in x ? x.str : "")).join(" ");
  return text.replace(/\s+/g, " ").replace(/ (?=[⁺∝])|(?<=∝) /g, (m, at, all) => (all[at + 1] === "⁺" ? "" : m));
};

describe("exports", () => {
  it("writes a PDF with original figures, illustrations, notes and page marks", async () => {
    const { data, fileName, mime } = await exportArtifact("art_text", "pdf", [{ code: DIAGRAM, png: await diagramPng() }]);
    await keep("teks.pdf", data);
    expect(mime).toBe("application/pdf");
    expect(fileName).toBe("Jantung sebagai Pompa Memahami Siklus Jantung.pdf");
    const text = await pdfText(data);
    for (const part of ["Ruang jantung dan arah aliran", "(hal. 1)", "(hal. 2–3)", "Gambar asli", "Ilustrasi buatan JARVIS", "Catatan saya", "CO = HR × SV", "σ ∝ P", "Ca²⁺", "Halaman 1 dari"]) expect(text).toContain(part);
    expect(text).not.toContain("alert(1)");
    expect(text).not.toContain("[[figure");
  });

  it("writes Word with pictures and real headings", async () => {
    const { data } = await exportArtifact("art_text", "docx", [{ code: DIAGRAM, png: await diagramPng() }]);
    await keep("teks.docx", data);
    const zip = await JSZip.loadAsync(data);
    const xml = await zip.file("word/document.xml")!.async("string");
    expect(xml).toContain("Heading1");
    expect(xml).toContain("Gambar asli");
    expect(xml).toContain("Ilustrasi buatan JARVIS");
    expect(Object.keys(zip.files).filter((f) => f.startsWith("word/media/")).length).toBe(3);
  });

  it("writes one self-contained, script-free HTML file", async () => {
    const { data } = await exportArtifact("art_text", "html", [{ code: DIAGRAM, png: await diagramPng() }]);
    await keep("teks.html", data);
    const html = data.toString();
    expect(html).not.toMatch(/<script|src="(?!data:)|https?:\/\/(?!www\.w3\.org)/);
    expect(html).toContain("<math");
    expect(html.match(/<img /g)).toHaveLength(2);
  });

  it("writes Markdown with an images folder", async () => {
    const { data, fileName } = await exportArtifact("art_text", "md", []);
    expect(fileName.endsWith(".zip")).toBe(true);
    const zip = await JSZip.loadAsync(data);
    const text = await zip.file("materi.md")!.async("string");
    expect(text).toContain("](gambar/asli-1.jpg)");
    expect(text).toContain("```mermaid");
    expect(text).toContain("serempak: sisi kanan");
    expect(text).toContain("(hal. 1)");
    expect(caption.length).toBeGreaterThan(0);
  });

  it.each(["art_cards", "art_quiz", "art_map"])("exports %s in every format", async (id) => {
    for (const format of ["pdf", "docx", "html", "md"] as const) {
      const { data } = await exportArtifact(id, format, []);
      await keep(`${id}.${format}`, data);
      expect(data.length).toBeGreaterThan(100);
    }
  });

  it("turns inline formulas into readable text", () => {
    expect(mathToText("CO = HR \\times SV")).toBe("CO = HR × SV");
    expect(mathToText("\\frac{a+b}{2} \\geq x^{2}")).toBe("(a+b)/2 ≥ x²");
    expect(mathToText("Ca^{2+}")).toBe("Ca²⁺");
    expect(mathToText("H_2O \\rightarrow \\text{air}")).toBe("H₂O → air");
    expect(mathToText("\\dot{V}/\\dot{Q}")).toBe("V̇/Q̇");
    expect(mathToText("\\ce{CO2 + H2O <=> H2CO3 <=> H+ + HCO3-}")).toBe("CO₂ + H₂O ⇌ H₂CO₃ ⇌ H⁺ + HCO₃⁻");
    expect(mathToText("PaO_2/FiO_2 \\leq 300")).toBe("PaO₂/FiO₂ ≤ 300");
  });
});
