// Mempertemukan ketua ruang dan tamu lewat layanan gratis di internet. Hanya surat pembuka yang lewat sini, tersandi (PeerJS juga menerima data teknis sambungannya, sdp, tanpa sandi);
// setelah itu HP mereka saling tersambung langsung. Tiga layanan dipakai bersamaan supaya satu yang mati tidak menggagalkan semuanya.
import { schnorr } from '@noble/secp256k1';
import { acakHex, bin, hex, sidik } from './sandi.js';

export const LAYANAN = {
  peerjs: ['wss://0.peerjs.com/peerjs?key=peerjs'],
  nostr: ['wss://nos.lol', 'wss://relay.damus.io', 'wss://relay.primal.net'],
  pelacak: ['wss://tracker.openwebtorrent.com', 'wss://tracker.webtorrent.dev'],
};
const JENIS = 24117, detik = () => Math.floor(Date.now() / 1000), biner = (h) => String.fromCharCode(...bin(h));

/** HP yang baru dibuka lagi (misalnya sehabis mengirim link lewat WhatsApp): soketnya sering sudah mati tanpa kabar, jadi semuanya disambung ulang saat itu juga. */
const HIDUP = new Set(); let tSembunyi = 0;
export function bangunkan() { for (const s of [...HIDUP]) s.segarkan(); }
if (typeof document !== 'undefined') { document.addEventListener('visibilitychange', () => { if (document.hidden) tSembunyi = Date.now(); else if (tSembunyi && Date.now() - tSembunyi > 1500) bangunkan(); }); addEventListener('pageshow', (e) => { if (e.persisted) bangunkan(); }); addEventListener('online', bangunkan); }

/** Soket yang menyambung ulang sendiri selama masih dibutuhkan. */
class Soket {
  constructor(url, { buka, pesan, tutup, ulang = true }) { Object.assign(this, { url, saatBuka: buka, saatPesan: pesan, saatTutup: tutup, ulang }); this.tunggu = 700; this.mati = false; HIDUP.add(this); this.mulai(); }
  segarkan() { if (this.mati || !this.ulang) return; const w = this.w; clearTimeout(this.jam); this.w = null; this.terbuka = false; this.tunggu = 700; try { w?.close(); } catch { /* sudah tertutup */ } this.mulai(); }
  mulai() {
    if (this.mati) return; let w; try { w = this.w = new WebSocket(typeof this.url === 'function' ? this.url() : this.url); } catch { this.gagal = true; this.saatTutup?.(); return; }
    w.onopen = () => { if (w !== this.w || this.mati) return w.close(); this.terbuka = true; this.pernah = true; this.tunggu = 700; this.saatBuka?.(); }; w.onmessage = (e) => { if (w !== this.w || this.mati || typeof e.data !== 'string' || e.data.length > 200000) return; let d; try { d = JSON.parse(e.data); } catch { return; } this.saatPesan?.(d); }; w.onclose = () => { if (w !== this.w) return; this.terbuka = false; this.gagal = !this.pernah; this.saatTutup?.(); if (this.ulang && !this.mati) { this.jam = setTimeout(() => this.mulai(), this.tunggu); this.tunggu = Math.min(15000, this.tunggu * 1.8); } };
  }
  kirim(o) { if (this.terbuka && this.w.readyState === 1) { this.w.send(JSON.stringify(o)); return true; } return false; }
  tutup() { this.mati = true; HIDUP.delete(this); clearTimeout(this.jam); try { this.w?.close(); } catch { /* sudah tertutup */ } }
}

/** Ketuk pintu ketua: rapat di awal, karena ketua yang baru menggantikan mungkin belum sempat mendengarkan. Mengembalikan penghentinya. */
const ketuk = (kirim, k = 1) => { let j = 0, i = 0; const lagi = () => { j = setTimeout(() => { kirim(); lagi(); }, k * ([900, 1300, 2000][i++] ?? 3500)); }; kirim(); lagi(); return () => clearTimeout(j); };
/** Tiap jalur: dengar(alamat, saat(isi, balas(isi, sdp))) untuk ketua, hubungi(alamat, isi, saat(isi), kosong(), sdp) untuk tamu. Isi selalu berupa teks tersandi. */
const JALUR = {
  /** Server PeerJS hanya meneruskan surat WebRTC berformat resminya: sdp yang sebenarnya, dengan data tambahan aplikasi di metadata. Yang dipakai penerima tetap isi tersandi di metadata. */
  peerjs(url) {
    const surat = (jenis, dst, sdp, isi, k) => ({ type: jenis.toUpperCase(), dst, payload: { sdp: { type: jenis, sdp }, type: 'data', connectionId: k, label: k, metadata: { s: isi }, reliable: true, serialization: 'json' } });
    const masuk = (id, o) => { const token = acakHex(8); let detak = 0; const s = new Soket(`${url}&id=${id}&token=${token}&version=1.5.5`, { ...o, buka: () => { clearInterval(detak); detak = setInterval(() => s.kirim({ type: 'HEARTBEAT' }), 5000); o.buka?.(); } }), t = s.tutup.bind(s); s.tutup = () => { clearInterval(detak); s.kirim({ type: 'LEAVE' }); t(); }; return s; };
    return {
      dengar(alamat, saat, siap) { let ditolak = false; const s = masuk('gw-' + alamat, { buka: () => { ditolak = false; setTimeout(() => { if (!ditolak && s.terbuka) siap(); }, 900); }, pesan: (d) => { if (d.type === 'ID-TAKEN') { ditolak = true; s.tunggu = 5000; } else if (d.type === 'OPEN') siap(); else if (d.type === 'OFFER' && typeof d.src === 'string') saat(d.payload?.metadata?.s, (isi, sdp) => { if (sdp) s.kirim(surat('answer', d.src, sdp, isi, String(d.payload.connectionId))); }); } }); return s; },
      hubungi(alamat, isi, saat, kosong, sdp) { let jam = () => {}; const k = 'dc_' + acakHex(6), kirim = () => s.kirim(surat('offer', 'gw-' + alamat, sdp, isi, k)), s = masuk('gt-' + acakHex(12), { buka: () => { jam(); jam = ketuk(kirim); }, pesan: (d) => { if (d.type === 'ANSWER') saat(d.payload?.metadata?.s); else if (d.type === 'EXPIRE') kosong(); } }), t = s.tutup; s.tutup = () => { jam(); t(); }; return s; },
    };
  },
  nostr(url) {
    const sk = bin(acakHex(32)), pk = hex(schnorr.getPublicKey(sk));
    const surat = async (topik, isi) => { const q = { pubkey: pk, created_at: detik(), kind: JENIS, tags: [['x', topik]], content: isi }; q.id = await sidik(JSON.stringify([0, q.pubkey, q.created_at, q.kind, q.tags, q.content])); q.sig = hex(await schnorr.signAsync(bin(q.id), sk)); return ['EVENT', q]; };
    const langganan = (topik, saat, siap) => { const id = acakHex(6), lihat = new Set(), s = new Soket(url, { buka: () => { s.kirim(['REQ', id, { kinds: [JENIS], '#x': [topik], limit: 0 }]); siap?.(); }, pesan: (d) => { if (d[0] !== 'EVENT' || d[1] !== id || lihat.has(d[2]?.id)) return; lihat.add(d[2].id); saat(d[2]); } }); return s; };
    return {
      dengar(alamat, saat, siap) { const s = langganan(alamat, (e) => saat(e.content, async (isi) => s.kirim(await surat(alamat + e.pubkey.slice(0, 16), isi))), siap); return s; },
      hubungi(alamat, isi, saat) { let jam = () => {}; const kirim = async () => s.kirim(await surat(alamat, isi)), s = langganan(alamat + pk.slice(0, 16), (e) => saat(e.content), () => { jam(); jam = ketuk(kirim); }), t = s.tutup.bind(s); s.tutup = () => { jam(); t(); }; return s; },
    };
  },
  pelacak(url) {
    const umum = (alamat, id) => ({ action: 'announce', info_hash: biner(alamat), peer_id: id, uploaded: 0, downloaded: 0, left: 1 });
    return {
      dengar(alamat, saat, siap) { const id = 'gw' + acakHex(9); let jam = 0; const umum0 = umum(alamat, id), s = new Soket(url, { buka: () => { s.kirim({ ...umum0, event: 'started', numwant: 0, offers: [] }); clearInterval(jam); jam = setInterval(() => s.kirim({ ...umum0, numwant: 0, offers: [] }), 45000); siap(); }, pesan: (d) => { if (d.offer?.sdp && d.offer_id) saat(d.offer.sdp, (isi) => s.kirim({ ...umum0, to_peer_id: d.peer_id, offer_id: d.offer_id, answer: { type: 'answer', sdp: isi } })); } }), t = s.tutup.bind(s); s.tutup = () => { clearInterval(jam); t(); }; return s; },
      hubungi(alamat, isi, saat) { const id = 'gt' + acakHex(9); let jam = () => {}; const kirim = () => s.kirim({ ...umum(alamat, id), numwant: 8, offers: Array.from({ length: 8 }, () => ({ offer_id: acakHex(10), offer: { type: 'offer', sdp: isi } })) }), s = new Soket(url, { buka: () => { jam(); jam = ketuk(kirim, 1.7); }, pesan: (d) => { if (d.answer?.sdp) saat(d.answer.sdp); } }), t = s.tutup.bind(s); s.tutup = () => { jam(); t(); }; return s; },
    };
  },
};
const semua = (L) => Object.entries(L).flatMap(([j, U]) => U.map((u) => JALUR[j](u)));

/** Ketua: terima surat tamu dari semua jalur. saat(pesan) mengembalikan jawaban (atau null untuk diam); surat yang sama dijawab sama. */
export function dengar(sandi, alamat, saat, layanan = LAYANAN) {
  const jawaban = new Map(); let siap; const p = new Promise((r) => { siap = r; }), terima = async (isi, balas) => { const m = await sandi.buka(isi); if (!m || typeof m.surat !== 'string') return; if (!jawaban.has(m.surat)) { jawaban.set(m.surat, Promise.resolve(saat(m))); if (jawaban.size > 80) jawaban.delete(jawaban.keys().next().value); } const j = await jawaban.get(m.surat); if (j) balas(await sandi.bungkus({ ...j, surat: m.surat }), j.sdp); };
  const S = semua(layanan).map((q) => q.dengar(alamat, terima, () => siap(true))); return { siap: p, tutup: () => S.forEach((s) => s.tutup()), get tersambung() { return S.some((s) => s.terbuka); } };
}
/** Tamu: kirim surat lewat semua jalur, pakai jawaban yang datang pertama. Menolak dengan 'kosong' (ruang tidak ada) atau 'jaringan' (tidak satu pun layanan terjangkau). */
export function hubungi(sandi, alamat, pesan, { lama = 11000, layanan = LAYANAN, sabar = false } = {}) {
  let batal; const p = new Promise((ya, tidak) => {
    const surat = acakHex(8), S = []; let usai = false, tKosong = 0; const beres = (f, v) => { if (usai) return; usai = true; clearTimeout(jam); clearTimeout(tKosong); setTimeout(() => S.forEach((s) => s.tutup()), 50); f(v); }; batal = () => beres(tidak, 'batal'); const jam = setTimeout(() => beres(tidak, S.some((s) => s.pernah) ? 'kosong' : 'jaringan'), lama);
    sandi.bungkus({ ...pesan, surat }).then((isi) => { if (usai) return; const saat = async (t) => { const m = await sandi.buka(t); if (m?.surat === surat) beres(ya, m); }, kosong = () => { if (!sabar) tKosong ||= setTimeout(() => beres(tidak, 'kosong'), 3500); }; for (const q of semua(layanan)) S.push(q.hubungi(alamat, isi, saat, kosong, pesan.sdp)); });
  }); return { hasil: p, batal: () => batal() };
}
