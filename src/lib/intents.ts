import type { ArtifactMode, ClientAction, Destination } from "./types";

/**
 * Understands everyday commands in Indonesian and English without calling a
 * model, so voice control answers at once and works even before an API key is
 * set. Anything it does not recognise goes to JARVIS as a question.
 */
export function parseIntent(input: string): ClientAction | null {
  const text = normalise(input);
  if (!text) return null;
  const words = text.split(" ").length;
  if (words > 14) return null;
  const has = (pattern: RegExp) => pattern.test(text);

  if (has(/^(stop|berhenti|diam|cukup|hentikan|setop|be quiet|quiet|silence)( (bicara|berbicara|membaca|bacanya|suara|suaranya|talking|speaking|reading|dulu|now))*$/)) return { type: "stop_speaking" };

  if (has(/^(aktifkan|nyalakan|mulai|hidupkan|turn on|activate|start|enable) (mode |the )?(suara|voice)( mode)?$|^mode suara$|^voice mode$/)) return { type: "voice_mode", on: true };
  if (has(/^(matikan|nonaktifkan|tutup|akhiri|turn off|deactivate|stop|disable|exit) (mode |the )?(suara|voice)( mode)?$/)) return { type: "voice_mode", on: false };

  if (has(/^(aktifkan |nyalakan |ganti ke |ubah ke |pakai |switch to |use )?(mode |tema )?(gelap|malam|dark)( mode| theme)?$/)) return { type: "set_theme", theme: "dark" };
  if (has(/^(aktifkan |nyalakan |ganti ke |ubah ke |pakai |switch to |use )?(mode |tema )?(terang|siang|light)( mode| theme)?$/)) return { type: "set_theme", theme: "light" };

  const page = /\b(?:halaman|hal|page|slide|bagian ke)\s+(\d{1,4}|[a-z ]+)$/.exec(text);
  if (page && has(/^(buka|ke|lompat|pindah|tampilkan|pergi|go|open|jump|show|halaman|page|slide)\b/)) {
    const number = toNumber(page[1]!);
    if (number) return { type: "go_to_page", page: number };
  }

  if (has(/^(lanjutkan|lanjut|teruskan|continue|resume)( (pembahasan|percakapan|obrolan|diskusi|pembicaraan|our|the|where we left off|conversation|discussion|yang|tadi|sebelumnya|terakhir|previous|last))*$/)) return { type: "continue_conversation" };
  if (has(/^(mulai |buat |buka |start |open )?(a )?(percakapan|obrolan|chat|new)( baru| conversation| chat)$/)) return { type: "new_conversation" };

  // From here on a question is a question, even when it contains a command word.
  if (has(/^(apa|apakah|siapa|kapan|di mana|dimana|bagaimana|gimana|mengapa|kenapa|berapa|what|who|when|where|why|how|which|is|are|does|do|can you explain)\b/)) return null;

  if (has(/^(tolong )?(jelaskan|terangkan|uraikan|explain)( (bagian|teks|paragraf|kalimat|halaman|gambar|this|the))*( (ini|itu|this|that|part|section|passage|selection|paragraph|page))+$/)) return { type: "explain_selection" };

  if (has(/^(bacakan|baca|read)( (aloud|out|out loud|keras|nyaring))?( (rangkuman|ringkasan|modul|materi|naskah|teks|bagian|halaman|dokumen|ini|itu|nya|the|this|it|summary|text|page|section|module|script|terakhir|out loud|aloud))*$/)) return { type: "read_aloud" };

  if (has(/^(buka|tampilkan|lanjutkan|open|show|resume)( my| the)? (dokumen|file|berkas|pdf|document)?( )?(terakhir|tadi|last|latest|most recent)( document| file| pdf)?( saya| tadi)?$/)) return { type: "open_document" };

  if (has(/^(unggah|upload|tambah|tambahkan|masukkan|add)( (a|new|sebuah|satu))?( (pdf|dokumen|file|berkas|document|materi))?( baru)?$/)) return { type: "upload" };

  const destination = findDestination(text);
  if (destination) return { type: "navigate", to: destination };

  // A request about one chapter needs judgement; leave it to the model.
  if (has(/\b(bab|chapter|tentang|mengenai|soal nomor|about|only|hanya|khusus)\b/)) return null;
  const makes = has(/\b(buat|buatkan|bikin|bikinkan|susun|hasilkan|generate|create|make|give me|beri|berikan|tulis|write)\b/);

  if (makes || has(/^\w+ (soal|kuis|quiz|questions?)$/)) {
    if (has(/\b(soal|kuis|quiz|pertanyaan|latihan|questions?|exam questions)\b/)) return withCount({ type: "generate_quiz" }, text);
    if (has(/\b(flashcards?|kartu|flash cards?)\b/)) return withCount({ type: "generate_flashcards" }, text);
    if (has(/\b(mind ?maps?|peta (pikiran|konsep)|concept map)\b/)) return { type: "generate_mindmap" };
  }

  const mode = findMode(text);
  if (has(/^(tolong )?(rangkum|ringkas|rangkumkan|ringkaskan|summari[sz]e)\b/) || (makes && has(/\b(rangkuman|ringkasan|summary|naskah|narasi|script|modul|module|revisi|revision)\b/))) {
    return { type: "generate_text", mode: mode ?? "comprehensive" };
  }
  return null;
}

/** Lower-cases, drops the wake word and politeness. */
export function normalise(input: string): string {
  return input
    .toLowerCase()
    .replace(/[.,!?;:“”"'’]/g, " ")
    .replace(/^\s*(hey|hei|hai|halo|hello|hi|ok|oke|okay)?\s*(jarvis|jervis|jarfis|yarvis|jar vis)\b/, " ")
    .replace(/\b(tolong|please|dong|ya|yuk|coba|sekarang|now|untuk saya|untukku|for me)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export const startsWithWakeWord = (input: string) =>
  /^\s*(hey|hei|hai|halo|hello|hi|ok|oke|okay)?[\s,]*(jarvis|jervis|jarfis|yarvis|jar vis)\b/i.test(input);

function findMode(text: string): ArtifactMode | "module" | null {
  if (/\b(modul|module)\b/.test(text)) return "module";
  if (/\b(naskah|narasi|naratif|script|narrative|cerita|bercerita|dosen|profesor)\b/.test(text)) return "narrative";
  if (/\b(ujian|exam|high yield|uts|uas)\b/.test(text)) return "exam";
  if (/\b(mendalam|deep|dalam-dalam)\b/.test(text)) return "deep";
  if (/\b(kilat|singkat|padat|satu halaman|one page|revisi|revision|condensed|short|quick)\b/.test(text)) return "condensed";
  return null;
}

const PLACES: [Destination, RegExp][] = [
  ["command-center", /(command center|pusat (kendali|komando)|beranda|dashboard|dasbor|home|halaman utama)/],
  ["library", /((per)?pustaka(an)?( pengetahuan)?|(knowledge )?library|koleksi dokumen)/],
  ["studio", /(learning studio|studio( belajar)?)/],
  ["graph", /(knowledge graph|(peta|grafik|graf|jaringan) pengetahuan)/],
  ["projects", /(proyek|projects?|manajemen proyek)/],
  ["settings", /(pengaturan|setelan|settings|konfigurasi)/],
  ["intelligence", /(pdf intelligence|kecerdasan pdf|aktivitas pdf)/],
  ["assistant", /(asisten|assistant|percakapan|obrolan|chat)/],
];

function findDestination(text: string): Destination | null {
  const match = /^(?:buka|tampilkan|ke|pergi ke|pindah ke|kembali ke|lihat|kelola|open|show|go to|go|take me to|manage|back to)\s+(?:the |my |menu |halaman )?(.+?)(?: saya)?$/.exec(text);
  if (!match) return null;
  return PLACES.find(([, pattern]) => new RegExp(`^${pattern.source}$`).test(match[1]!))?.[0] ?? null;
}

function withCount<A extends { type: "generate_quiz" | "generate_flashcards" }>(action: A, text: string): A {
  const digits = /\b(\d{1,3})\b/.exec(text);
  const count = digits ? Number(digits[1]) : numberInside(text);
  return count ? { ...action, count: Math.min(100, Math.max(1, count)) } : action;
}

const UNITS: Record<string, number> = {
  satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9, sepuluh: 10, sebelas: 11, seratus: 100,
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15,
  twenty: 20, thirty: 30, forty: 40, fifty: 50,
};

/** "dua puluh lima" → 25, "lima belas" → 15, "thirty five" → 35. */
export function toNumber(text: string): number | null {
  if (/^\d+$/.test(text)) return Number(text);
  let total = 0;
  let last = 0;
  for (const word of text.trim().split(" ")) {
    if (word === "belas") last += 10;
    else if (word === "puluh") last *= 10;
    else if (word === "ratus") last *= 100;
    else if (UNITS[word]) {
      total += last;
      last = UNITS[word]!;
      continue;
    } else return null;
  }
  return total + last || null;
}

function numberInside(text: string): number | null {
  const words = text.split(" ");
  let best: number | null = null;
  for (let i = 0; i < words.length; i++) {
    for (let j = i + 1; j <= Math.min(words.length, i + 4); j++) {
      const value = toNumber(words.slice(i, j).join(" "));
      if (value && (best === null || value > best)) best = value;
    }
  }
  return best;
}
