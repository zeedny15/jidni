// Search by meaning with the real local model. The model is 130 MB, so this runs only when it is at hand:
//   JARVIS_EMBEDDINGS_PATH=<folder with Xenova/multilingual-e5-small> npm test
import { readFile } from "node:fs/promises";
import { eq, isNull } from "drizzle-orm";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { getDb, t } from "@/server/db/client";
import { extractDocument, buildStructure, indexDocument, storeUpload } from "@/server/documents/ingest";
import { searchStatus } from "@/server/knowledge/embeddings";
import { searchPassages } from "@/server/knowledge/search";
import { putSetting } from "@/server/settings";

const quiet = () => {};
const ids: Record<string, string> = {};

// Everyday questions, mostly in words the page itself does not use, and the pages that answer them.
const QUESTIONS: [string, number[]][] = [
  ["anak tersedak kacang, biasanya nyangkut di sebelah mana", [1]],
  ["bayi yang lahir kurang bulan kenapa susah bernapas", [3]],
  ["bagaimana sisa gas buangan tubuh dibawa darah", [4]],
  ["kuman yang bisa bertahan hidup di dalam sel pertahanan tubuh", [6]],
  ["gumpalan darah dari kaki yang menyumbat pembuluh di dada", [8]],
  ["why do the tiny air sacs not collapse", [2, 3]],
  ["which part of the brain sets the rhythm of breathing", [4]],
  ["the air that always stays behind after breathing out completely", [3]],
  ["kenapa perokok berat paru-parunya rusak dan mengembang", [5, 7]],
  ["udara masuk ke selaput dada dan harus segera dikeluarkan", [8]],
  ["kenapa orang asma sering kambuh tengah malam", [7]],
  ["kadar oksigen yang aman untuk pasien PPOK", [7]],
  ["kenapa di bagian atas paru aliran darahnya lebih sedikit", [3]],
  ["what makes hemoglobin let go of oxygen more easily", [4]],
  ["how many months is TB treated", [7]],
  ["pemeriksaan ketuk dada terdengar redup artinya apa", [8]],
  ["bagian tubuh yang mendeteksi oksigen darah rendah", [4]],
  ["lapisan tipis tempat oksigen menyeberang ke pembuluh darah", [2]],
  ["jenis tumor paru yang paling cepat menyebar", [8]],
  ["how do I tell whether pleural fluid is inflammatory", [8]],
  ["kenapa paru bisa padat seperti hati", [5, 6]],
  ["lung stiffness in premature babies", [3]],
  ["batuk berdahak berbulan-bulan selama dua tahun", [5]],
  ["cairan bocor ke kantung udara karena peradangan berat", [6, 8]],
];

describe.skipIf(!process.env.JARVIS_EMBEDDINGS_PATH)("search by meaning", () => {
  beforeAll(async () => {
    for (const [key, file] of [["paru", "assets/samples/sistem-pernapasan.pdf"], ["jantung", "tests/fixtures/kardio.pdf"]] as const) {
      const { document } = await storeUpload(await readFile(file), `${key}.pdf`, null);
      await extractDocument(document.id, quiet);
      await buildStructure(document.id);
      await indexDocument(document.id, quiet);
      ids[key] = document.id;
    }
  }, 120_000);

  it("uses the local model", async () => {
    expect(await searchStatus()).toMatchObject({ mode: "local", state: "ready", detail: null });
  });

  it("completes documents that were read while the model was out of reach", async () => {
    const db = await getDb();
    const without = () => db.$count(t.chunks, isNull(t.chunks.embedding));
    await db.update(t.chunks).set({ embedding: null, embeddingModel: null }).where(eq(t.chunks.documentId, ids.paru!));
    expect(await without()).toBeGreaterThan(20);
    await putSetting("search", "off");
    await searchPassages("surfaktan");
    expect(await without()).toBeGreaterThan(20);
    await putSetting("search", "local");
    await searchPassages("surfaktan");
    await vi.waitFor(async () => expect(await without()).toBe(0), { timeout: 20_000, interval: 200 });
  });

  it("finds the page for at least 22 of 24 everyday questions, more than words alone", async () => {
    const missed = async () => {
      const list: string[] = [];
      for (const [question, pages] of QUESTIONS) {
        const top = await searchPassages(question, { limit: 5 });
        if (!top.some((p) => p.documentId === ids.paru && pages.includes(p.page))) list.push(question);
      }
      return list;
    };
    const byMeaning = await missed();
    await putSetting("search", "off");
    const byWords = await missed();
    await putSetting("search", "local");
    expect(byMeaning.length, byMeaning.join("\n")).toBeLessThanOrEqual(2);
    expect(byMeaning.length).toBeLessThan(byWords.length);
  });
});
