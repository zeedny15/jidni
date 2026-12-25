// Kode ruang: lima huruf dan angka yang tidak mudah tertukar. Alamat ruang dan kunci penyandian diturunkan dari kode itu,
// jadi layanan penghubung tidak pernah melihat kodenya maupun siapa yang masuk. Data teknis sambungan (sdp) hanya terbaca oleh PeerJS.
const HURUF = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', T = new TextEncoder(), U = new TextDecoder(), GARAM = 'geng-wimaya/ruang/1/';
export const PANJANG = 5;
export const acakHex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join('');
export const kodeBaru = () => [...crypto.getRandomValues(new Uint32Array(PANJANG))].map((v) => HURUF[v % HURUF.length]).join('');
/** Rapikan ketikan orang: huruf besar, tanpa spasi dan tanda baca. */
export const rapikanKode = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, PANJANG);
export const kodeSah = (s) => typeof s === 'string' && s.length === PANJANG && [...s].every((c) => HURUF.includes(c));
export const hex = (b) => [...new Uint8Array(b)].map((v) => v.toString(16).padStart(2, '0')).join('');
export const bin = (h) => Uint8Array.from(h.match(/../g), (q) => parseInt(q, 16));
const b64 = (b) => { let s = ''; for (const v of b) s += String.fromCharCode(v); return btoa(s); }, unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export const sidik = async (s) => hex(await crypto.subtle.digest('SHA-256', T.encode(s)));

export class Sandi {
  static async dari(kode) {
    const q = new Sandi(); q.kode = kode; const dasar = await crypto.subtle.importKey('raw', T.encode(kode), 'PBKDF2', false, ['deriveKey', 'deriveBits']), aturan = (g) => ({ name: 'PBKDF2', hash: 'SHA-256', salt: T.encode(GARAM + g), iterations: 60000 });
    q.kunci = await crypto.subtle.deriveKey(aturan('kunci'), dasar, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); q.benih = hex(await crypto.subtle.deriveBits(aturan('alamat'), dasar, 256)); return q;
  }
  /** Alamat ruang pada pergantian ketua ke-n. Alamat 0 selalu dipakai tamu baru. */
  alamat(n = 0) { return sidik(`${this.benih}:${n}`).then((h) => h.slice(0, 40)); }
  async bungkus(o) { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.kunci, T.encode(JSON.stringify(o)))), g = new Uint8Array(12 + c.length); g.set(iv); g.set(c, 12); return b64(g); }
  async buka(s) { try { if (typeof s !== 'string' || s.length > 24000) return null; const g = unb64(s); return JSON.parse(U.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: g.subarray(0, 12) }, this.kunci, g.subarray(12)))); } catch { return null; } }
}
