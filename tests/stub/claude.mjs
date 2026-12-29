// A stand-in for the Claude API, used by the test suite only. It speaks the
// streaming protocol and answers with fixed text, so tests can check how JARVIS
// builds requests and handles answers. It says nothing about answer quality.
import { createServer } from "node:http";

const sse = (events) => events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join("");

function stream(blocks, stop, model) {
  const usage = { input_tokens: 120, output_tokens: 1, cache_read_input_tokens: 900, cache_creation_input_tokens: 0 };
  const events = [
    { type: "message_start", message: { id: "msg_stub", type: "message", role: "assistant", model, content: [], stop_reason: null, stop_sequence: null, usage } },
  ];
  blocks.forEach((b, index) => {
    if (b.type === "text") {
      events.push({ type: "content_block_start", index, content_block: { type: "text", text: "", citations: b.citations ? [] : null } });
      for (const part of b.text.match(/[\s\S]{1,24}/g) ?? []) events.push({ type: "content_block_delta", index, delta: { type: "text_delta", text: part } });
      for (const citation of b.citations ?? []) events.push({ type: "content_block_delta", index, delta: { type: "citations_delta", citation } });
    } else {
      events.push({ type: "content_block_start", index, content_block: { type: "tool_use", id: `toolu_${index}_${Date.now()}`, name: b.name, input: {} } });
      events.push({ type: "content_block_delta", index, delta: { type: "input_json_delta", partial_json: JSON.stringify(b.input) } });
    }
    events.push({ type: "content_block_stop", index });
  });
  events.push({ type: "message_delta", delta: { stop_reason: stop, stop_sequence: null }, usage: { output_tokens: 250 } }, { type: "message_stop" });
  return sse(events);
}

const textOf = (message) => (typeof message.content === "string" ? message.content : message.content.filter((b) => b.type === "text").map((b) => b.text).join("\n"));

/** Rules of the real API that JARVIS must respect; breaking one fails the request, as it would live. */
function violation(body) {
  if (body.temperature !== undefined || body.top_p !== undefined || body.top_k !== undefined) return "sampling parameters are not supported";
  if (body.thinking && body.thinking.type !== "adaptive") return "thinking must be adaptive";
  if (body.tool_choice && body.tool_choice.type !== "auto") return "forced tool_choice is not supported";
  if (body.messages[0].role !== "user") return "first message must be from the user";
  if (body.messages.at(-1).role !== "user") return "prefill is not supported";
  for (let i = 1; i < body.messages.length; i++) if (body.messages[i].role === body.messages[i - 1].role) return "roles must alternate";
  for (const m of body.messages) for (const b of Array.isArray(m.content) ? m.content : []) if (b.type === "text" && !b.text) return "text blocks must be non-empty";
  return null;
}

export function startClaudeStub(port = 0) {
  const requests = [];
  const state = { failNext: null, delay: 0 };
  const server = createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const json = (status, value) => res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(value));
    if (req.url === "/__state") {
      if (req.method === "POST") Object.assign(state, JSON.parse(raw));
      return json(200, { ...state, requests: requests.length });
    }
    const key = req.headers["x-api-key"] ?? req.headers.authorization?.replace(/^Bearer /, "");
    if (key !== "sk-ant-uji") return json(401, { type: "error", error: { type: "authentication_error", message: "invalid x-api-key" } });
    if (req.method === "GET") return json(200, { type: "model", id: req.url.split("/").at(-1).split("?")[0], display_name: "Stub", created_at: "2026-01-01T00:00:00Z" });

    const body = JSON.parse(raw);
    requests.push(body);
    const broken = violation(body);
    if (broken) return json(400, { type: "error", error: { type: "invalid_request_error", message: broken } });
    if (state.failNext) {
      const { status, type } = state.failNext;
      state.failNext = null;
      return json(status, { type: "error", error: { type, message: "simulated" } });
    }
    if (state.delay) await new Promise((r) => setTimeout(r, state.delay));
    const { blocks, stop } = answer(body);
    res.writeHead(200, { "content-type": "text/event-stream" }).end(stream(blocks, stop, body.model));
  });
  return new Promise((resolve) =>
    server.listen(port, "127.0.0.1", () =>
      resolve({ url: `http://127.0.0.1:${server.address().port}`, requests, state, close: () => new Promise((r) => server.close(r)) }),
    ),
  );
}

/** Fixed answers for two subjects, so tests can tell that nothing is tied to one of them. */
const HEART = {
  subject: "Fisiologi kardiovaskular", synopsis: "Dokumen uji ini membahas struktur dan siklus jantung.",
  title: "Jantung sebagai Pompa", sections: ["Ruang jantung", "Siklus jantung", "Mengapa katup menutup"],
  topic: "Jantung", key: "Ventrikel kiri", gist: "Memompa darah ke aorta.",
  opening: "bayangkan jantung sebagai dua pompa yang bekerja serempak", flow: ["Atrium", "Ventrikel", "Aorta"], tip: "atrium menerima, ventrikel memompa",
  table: "| Fase | Kejadian |\n| --- | --- |\n| Sistol | Kontraksi |\n| Diastol | Pengisian |",
  answer: "Dinding ventrikel kiri lebih tebal karena melawan tahanan sistemik.", next: ["Apa akibatnya bila tekanan naik?", "Bagaimana dengan ventrikel kanan?"],
  concepts: [["Ventrikel kiri", "LV", "structure"], ["Sistol", "Systole", "process"], ["Tahanan sistemik", "SVR", "concept"]],
};
const LUNGS = {
  subject: "Sistem pernapasan", synopsis: "Dokumen uji ini membahas struktur, fisiologi, patologi, dan penyakit paru.",
  title: "Perjalanan Udara: Memahami Sistem Pernapasan", sections: ["Fisiologi ventilasi", "Patologi emfisema", "Penyakit: asma dan PPOK"],
  topic: "Sistem Pernapasan", key: "Surfaktan", gist: "Menurunkan tegangan permukaan alveolus.",
  opening: "bayangkan alveolus sebagai gelembung yang selalu ingin mengempis", flow: ["Diafragma turun", "Tekanan alveolus turun", "Udara masuk"], tip: "V/Q tinggi di apeks, rendah di basal",
  table: "| Pola | $VEP_1/KVP$ |\n| --- | --- |\n| Obstruktif | Menurun |\n| Restriktif | Normal atau naik |",
  answer: "Surfaktan menurunkan tegangan permukaan sehingga alveolus kecil tidak kolaps.", next: ["Apa yang terjadi bila surfaktan kurang?", "Bagaimana kaitannya dengan komplians paru?"],
  concepts: [["Surfaktan", "Surfactant", "structure"], ["Pertukaran gas", "Gas exchange", "process"], ["Emfisema", "Emphysema", "condition"]],
};

export function answer(body) {
  const last = body.messages.at(-1);
  const text = textOf(last);
  const about = /BAB II Fisiologi Pernapasan/.test(textOf(body.messages[0])) || /alveol|surfaktan|bronk/i.test(JSON.stringify(last)) ? LUNGS : HEART;
  const call = (name, input) => ({ blocks: [{ type: "tool_use", name, input }], stop: "tool_use" });
  const pages = [...text.matchAll(/<page n="(\d+)">/g)].map((m) => Number(m[1]));
  const figures = [...text.matchAll(/<figure id="([^"]+)"/g)].map((m) => m[1]);
  const lastPage = pages.at(-1) ?? 1;

  if (text.includes("hand in the result with submit_figures")) {
    const ids = [...text.matchAll(/Figure id (\S+), page/g)].map((m) => m[1]);
    return call("submit_figures", { figures: ids.map((id) => ({ id, kind: "anatomy", description: "Gambar uji dari dokumen." })) });
  }
  if (/hand (it|them|in your reading notes)( in)? with submit_(\w+)/.test(text) || /with submit_/.test(text)) {
    const name = /with (submit_\w+)/.exec(text)[1];
    const n = Number(/(?:Make|Write) (\d+)/.exec(text)?.[1] ?? 5);
    switch (name) {
      case "submit_understanding":
        return call(name, {
          subject: about.subject,
          synopsis: about.synopsis,
          outline: pages.map((p) => ({ title: `Bab halaman ${p}`, page_start: p, page_end: p, gist: "Ringkasan bab." })),
          key_concepts: [{ name: about.key, gist: about.gist, page: 1 }],
          questions: [`Mengapa ${about.key} penting?`, `Apa inti dari ${about.sections[0]}?`],
        });
      case "submit_plan":
        return call(name, {
          title: about.title,
          sections: about.sections.map((title, i) => ({
            title,
            brief: `Membahas ${title.toLowerCase()}.`,
            pages: [Math.min(i + 1, lastPage)],
            figure_ids: i === 0 ? [...figures.slice(0, 1), "fig_karangan"] : [],
          })),
        });
      case "submit_flashcards":
        return call(name, { title: `Kartu ${about.topic}`, cards: Array.from({ length: n }, (_, i) => ({ front: `Pertanyaan kartu ${i + 1}?`, back: `Jawaban kartu ${i + 1}.`, page: (i % lastPage) + 1 })) });
      case "submit_quiz":
        return call(name, {
          title: `Kuis ${about.topic}`,
          questions: Array.from({ length: n }, (_, i) => ({
            type: i % 2 ? "concept" : "case",
            stem: `Soal uji nomor ${i + 1} dari ${body.messages.length}?`,
            correct: "Jawaban benar",
            distractors: ["Pengecoh A", "Pengecoh B", "Pengecoh C", "Pengecoh D"],
            explanation: "Penjelasan uji.",
            page: (i % lastPage) + 1,
          })),
        });
      case "submit_mindmap":
        return call(name, {
          title: about.topic,
          nodes: about.sections.flatMap((label, i) => [
            { id: `n${i}`, parent: "", label, note: "Cabang utama.", page: Math.min(i + 1, lastPage) },
            { id: `n${i}a`, parent: `n${i}`, label: about.concepts[i][0], note: "Rincian.", page: Math.min(i + 1, lastPage) },
          ]),
        });
      case "submit_concepts":
        return call(name, {
          concepts: about.concepts.map(([name, alias, kind], i) => ({ name, aliases: [alias], kind, definition: `Definisi uji ${name}.`, pages: [Math.min(i + 1, lastPage)] })),
          relations: [
            { from: about.concepts[0][0], to: about.concepts[1][0], type: "causes", explanation: "Yang pertama menghasilkan yang kedua.", page: 1 },
            { from: about.concepts[2][0], to: about.concepts[0][0], type: "regulates", explanation: "Yang ketiga memengaruhi yang pertama.", page: 1 },
          ],
        });
    }
  }
  if (text.includes("Draw one mermaid diagram")) {
    return { blocks: [{ type: "text", text: `Diagram berikut merangkum alurnya.\n\n\`\`\`mermaid\nflowchart LR\n  A["${about.flow[0]}"] --> B["${about.flow[1]}"]\n\`\`\`` }], stop: "end_turn" };
  }
  if (/<section title=/.test(text)) return { blocks: [{ type: "text", text: "Versi baru dari bagian ini [p:1]." }], stop: "end_turn" };
  if (text.includes("as plain Markdown text")) {
    const show = /Show these original figures where they are explained: ([^.]+)\./.exec(text)?.[1]?.split(", ") ?? [];
    const body = [
      `Untuk memahami proses ini, ${about.opening} [p:1]. Mengapa hal ini terjadi? Karena strukturnya mendukung fungsinya [p:2-3], bukan karena hal di luar dokumen [p:999].`,
      ...show.map((id) => `[[figure:${id}]]`),
      `Akibatnya, fungsi mengikuti bentuk. Dengan demikian, kita dapat memahami peran ${about.key.toLowerCase()}.`,
      `\`\`\`mermaid\nflowchart TD\n  A["${about.flow[0]}"] --> B["${about.flow[1]}"]\n  B --> C["${about.flow[2]}"]\n\`\`\``,
      `> [!TIP]\n> Ingat: ${about.tip}.`,
      about.table,
      "[[figure:fig_karangan]]",
    ].join("\n\n");
    return { blocks: [{ type: "text", text: body }], stop: "end_turn" };
  }

  // Conversation
  const blocks = Array.isArray(last.content) ? last.content : [];
  const passages = [...blocks, ...blocks.flatMap((b) => (b.type === "tool_result" && Array.isArray(b.content) ? b.content : []))].filter((b) => b.type === "search_result");
  const isToolTurn = blocks.some((b) => b.type === "tool_result");
  const question = text.split("</situation>").at(-1).trim();
  if (!isToolTurn && /cari di perpustakaan/i.test(question)) return call("search_library", { query: "ventrikel kiri", document_id: "" });
  if (!isToolTurn && /soal tentang/i.test(question))
    return call("do_in_app", { action: "generate_quiz", destination: "", document_id: "", artifact_id: "", page: 0, mode: "", count: 5, focus: "katup jantung" });
  const cited = passages[0];
  return {
    blocks: [
      {
        type: "text",
        text: isToolTurn && !cited ? "Baik, sudah saya mulai." : about.answer,
        citations: cited ? [{ type: "search_result_location", source: cited.source, title: cited.title, cited_text: cited.content[0].text.slice(0, 90), search_result_index: 0, start_block_index: 0, end_block_index: 1 }] : undefined,
      },
      { type: "text", text: /Explain why “/.test(JSON.stringify(last)) ? " Dari sini kita dapat memahami hubungannya." : ` Dari sini kita dapat memahami akibatnya.\n\n<followups>\n${about.next.join("\n")}\n</followups>` },
    ],
    stop: "end_turn",
  };
}

if (process.argv[1]?.endsWith("claude.mjs")) {
  const stub = await startClaudeStub(Number(process.argv[2] ?? 4010));
  console.log("stub", stub.url);
}
