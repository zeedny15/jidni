import { describe, expect, it } from "vitest";
import { parseIntent, startsWithWakeWord, toNumber } from "@/lib/intents";

const cases: [string, unknown][] = [
  ["JARVIS, buka dokumen terakhir.", { type: "open_document" }],
  ["JARVIS, rangkum PDF ini.", { type: "generate_text", mode: "comprehensive" }],
  ["JARVIS, jelaskan bagian ini.", { type: "explain_selection" }],
  ["JARVIS, bacakan rangkuman.", { type: "read_aloud" }],
  ["JARVIS, buatkan 20 soal.", { type: "generate_quiz", count: 20 }],
  ["JARVIS, lanjutkan pembahasan sebelumnya.", { type: "continue_conversation" }],
  ["buatkan dua puluh lima soal", { type: "generate_quiz", count: 25 }],
  ["tolong buatkan kuis dong", { type: "generate_quiz" }],
  ["buat 30 kartu hafalan", { type: "generate_flashcards", count: 30 }],
  ["bikin peta pikiran", { type: "generate_mindmap" }],
  ["buatkan naskah belajar", { type: "generate_text", mode: "narrative" }],
  ["buat modul dari dokumen ini", { type: "generate_text", mode: "module" }],
  ["rangkum untuk ujian", { type: "generate_text", mode: "exam" }],
  ["ringkas satu halaman", { type: "generate_text", mode: "condensed" }],
  ["buka halaman 12", { type: "go_to_page", page: 12 }],
  ["ke halaman dua belas", { type: "go_to_page", page: 12 }],
  ["buka perpustakaan", { type: "navigate", to: "library" }],
  ["buka peta pengetahuan", { type: "navigate", to: "graph" }],
  ["kelola proyek", { type: "navigate", to: "projects" }],
  ["aktifkan mode suara", { type: "voice_mode", on: true }],
  ["berhenti bicara", { type: "stop_speaking" }],
  ["mode gelap", { type: "set_theme", theme: "dark" }],
  ["unggah pdf", { type: "upload" }],
  ["percakapan baru", { type: "new_conversation" }],
  ["Hey Jarvis, summarize this document", { type: "generate_text", mode: "comprehensive" }],
  ["Jarvis, make 15 quiz questions", { type: "generate_quiz", count: 15 }],
  ["explain this section", { type: "explain_selection" }],
  ["read the summary", { type: "read_aloud" }],
  ["open my last document", { type: "open_document" }],
  // These are questions or need judgement, so they go to the model.
  ["apa itu soal kasus?", null],
  ["mengapa ventrikel kiri lebih tebal?", null],
  ["jelaskan siklus jantung", null],
  ["rangkum bab 2 saja", null],
  ["buatkan soal tentang katup jantung", null],
  ["bagaimana cara membuat rangkuman yang baik?", null],
  ["", null],
];

describe("spoken and typed commands", () => {
  it.each(cases)("%s", (text, expected) => expect(parseIntent(text)).toEqual(expected));

  it("reads number words", () => {
    expect(toNumber("lima belas")).toBe(15);
    expect(toNumber("sebelas")).toBe(11);
    expect(toNumber("tiga puluh")).toBe(30);
    expect(toNumber("thirty five")).toBe(35);
    expect(toNumber("jantung")).toBeNull();
  });

  it("recognises its name", () => {
    expect(startsWithWakeWord("Hei JARVIS, buka studio")).toBe(true);
    expect(startsWithWakeWord("buka studio")).toBe(false);
  });
});
