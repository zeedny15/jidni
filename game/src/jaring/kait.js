// Penghubung tipis antara permainan dan main bareng. Selama bermain sendirian semuanya kosong dan tidak berpengaruh apa-apa.
/** tiru > 0: sedang memutar ulang kejadian dari teman, jadi tidak boleh dilaporkan lagi. terap > 0: sedang memasang keadaan dunia dari teman. */
export const kait = { aktif: false, tiru: 0, terap: 0, lapor: null, kena: null };
/** Laporkan kejadian yang disebabkan pemain di HP ini. */
export const lapor = (...e) => { if (kait.aktif && !kait.tiru && !kait.terap) kait.lapor(...e); };
/** Gedung runtuh selalu dikabarkan, siapa pun penyebabnya, supaya kampus di semua HP sama. */
export const laporDunia = (...e) => { if (kait.aktif && !kait.terap) kait.lapor(...e); };
/** Jalankan f tanpa melaporkan akibatnya. */
export const meniru = (f) => { kait.tiru++; try { return f(); } finally { kait.tiru--; } };
export const menerapkan = (f) => { kait.terap++; try { return f(); } finally { kait.terap--; } };
