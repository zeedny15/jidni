// Satu sambungan langsung antara dua HP: saluran andal untuk kejadian, saluran cepat untuk keadaan yang terus berubah.
export const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }, { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' }];

export class Sambungan {
  constructor({ ice = ICE, buka, tutup, andal, cepat }) {
    this.saatTutup = tutup; this.lahir = performance.now(); this.dengar = this.lahir; const c = this.c = new RTCPeerConnection({ iceServers: ice, bundlePolicy: 'max-bundle' }); this.a = c.createDataChannel('andal', { negotiated: true, id: 1, ordered: true }); this.b = c.createDataChannel('cepat', { negotiated: true, id: 2, ordered: false, maxRetransmits: 0 }); this.b.binaryType = this.a.binaryType = 'arraybuffer';
    const cek = () => { if (!this.terbuka && this.a.readyState === 'open' && this.b.readyState === 'open') { this.terbuka = true; this.dengar = performance.now(); buka?.(this); } }; this.a.onopen = this.b.onopen = cek; this.a.onclose = this.b.onclose = () => this.akhiri();
    this.a.onmessage = (e) => { this.dengar = performance.now(); if (typeof e.data !== 'string' || e.data.length > 65000) return; let d; try { d = JSON.parse(e.data); } catch { return; } if (Array.isArray(d)) andal?.(d, this); }; this.b.onmessage = (e) => { this.dengar = performance.now(); if (e.data instanceof ArrayBuffer && e.data.byteLength < 2000) cepat?.(e.data, this); };
    c.onconnectionstatechange = () => { if (c.connectionState === 'failed' || c.connectionState === 'closed') this.akhiri(); };
  }
  /** Tunggu alamat jaringan terkumpul secukupnya: yang langsung dan yang lewat perantara, paling lama 3,5 detik. */
  kumpul() { const c = this.c; return new Promise((r) => { let t1 = 0, relai = false, luar = false; const usai = () => { clearTimeout(t0); clearTimeout(t1); r(c.localDescription.sdp); }, t0 = setTimeout(usai, 3500); if (c.iceGatheringState === 'complete') return usai(); c.addEventListener('icegatheringstatechange', () => { if (c.iceGatheringState === 'complete') usai(); }); c.addEventListener('icecandidate', (e) => { const t = e.candidate?.type; if (t === 'srflx') luar = true; if (t === 'relay') relai = true; if (luar && !t1) t1 = setTimeout(usai, 1600); if (relai) { clearTimeout(t1); t1 = setTimeout(usai, 250); } }); }); }
  async tawar() { await this.c.setLocalDescription(await this.c.createOffer()); return this.kumpul(); }
  async jawab(sdp) { await this.c.setRemoteDescription({ type: 'offer', sdp }); await this.c.setLocalDescription(await this.c.createAnswer()); return this.kumpul(); }
  async terima(sdp) { await this.c.setRemoteDescription({ type: 'answer', sdp }); }
  kirim(d) { if (this.a.readyState !== 'open') return false; try { this.a.send(typeof d === 'string' ? d : JSON.stringify(d)); return true; } catch { return false; } }
  /** Keadaan lama tidak perlu ditumpuk: dilewati selagi antreannya belum habis. */
  kirimCepat(b) { if (this.b.readyState !== 'open' || this.b.bufferedAmount > 6000) return false; try { this.b.send(b); return true; } catch { return false; } }
  akhiri() { if (this.mati) return; this.mati = true; try { this.c.close(); } catch { /* sudah tertutup */ } this.saatTutup?.(this); }
  /** 'langsung' atau 'perantara', untuk keterangan mutu sambungan. */
  async jalur() { try { const S = await this.c.getStats(); let p = null; S.forEach((q) => { if (q.type === 'transport' && q.selectedCandidatePairId) p = S.get(q.selectedCandidatePairId); }); if (!p) S.forEach((q) => { if (q.type === 'candidate-pair' && q.nominated && q.state === 'succeeded') p = q; }); const l = p && S.get(p.localCandidateId), r = p && S.get(p.remoteCandidateId); return l?.candidateType === 'relay' || r?.candidateType === 'relay' ? 'perantara' : 'langsung'; } catch { return 'langsung'; } }
}
