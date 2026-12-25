// Penghubung tipis antara permainan dan main bareng. Selama bermain sendirian semuanya kosong dan tidak berpengaruh apa-apa.
/** tiru > 0: sedang memutar ulang kejadian dari teman, jadi tidak boleh dilaporkan lagi. */
export const kait = { aktif: false, tiru: 0, lapor: null, kena: null };
/** Laporkan kejadian yang disebabkan pemain di HP ini. */
export const lapor = (...e) => { if (kait.aktif && !kait.tiru) kait.lapor(...e); };
/** Jalankan f tanpa melaporkan akibatnya. */
export const meniru = (f) => { kait.tiru++; try { return f(); } finally { kait.tiru--; } };
