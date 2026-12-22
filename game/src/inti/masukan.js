// Masukan papan ketik, tetikus, dan layar sentuh.
export class Masukan {
  constructor(kanvas) {
    this.t = new Set(); this.baru = new Set(); this.lihat = { x: 0, y: 0 }; this.gulir = 0; this.stik = { x: 0, y: 0 }; this.sentuh = matchMedia('(pointer: coarse)').matches; this.mati = false;
    addEventListener('keydown', (e) => { if (e.target.closest?.('input,textarea')) return; if (['Space', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.code)) e.preventDefault(); if (!e.repeat) this.baru.add(e.code); this.t.add(e.code); });
    addEventListener('keyup', (e) => this.t.delete(e.code)); addEventListener('blur', () => this.t.clear());
    let seret = null;
    kanvas.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') { if (document.pointerLockElement !== kanvas) { try { kanvas.requestPointerLock?.()?.catch?.(() => {}); } catch { /* peramban menolak */ } } } if (seret === null) { seret = e.pointerId; this.px = e.clientX; this.py = e.clientY; } });
    addEventListener('pointermove', (e) => {
      if (document.pointerLockElement === kanvas) { this.lihat.x += e.movementX; this.lihat.y += e.movementY; return; }
      if (e.pointerId !== seret) return; const k = e.pointerType === 'mouse' ? 1 : 1.7; this.lihat.x += (e.clientX - this.px) * k; this.lihat.y += (e.clientY - this.py) * k; this.px = e.clientX; this.py = e.clientY;
    });
    const lepas = (e) => { if (e.pointerId === seret) seret = null; }; addEventListener('pointerup', lepas); addEventListener('pointercancel', lepas);
    kanvas.addEventListener('wheel', (e) => { this.gulir += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false }); kanvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  tekan(k) { return this.baru.has(k); }
  tahan(...k) { return !this.mati && k.some((q) => this.t.has(q)); }
  arah() { if (this.mati) return { x: 0, y: 0 }; let x = this.stik.x + (this.tahan('KeyD', 'ArrowRight') ? 1 : 0) - (this.tahan('KeyA', 'ArrowLeft') ? 1 : 0), y = this.stik.y + (this.tahan('KeyW', 'ArrowUp') ? 1 : 0) - (this.tahan('KeyS', 'ArrowDown') ? 1 : 0); const l = Math.hypot(x, y); return l > 1 ? { x: x / l, y: y / l } : { x, y }; }
  akhir() { this.baru.clear(); this.lihat.x = this.lihat.y = 0; this.gulir = 0; }
}
