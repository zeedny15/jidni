export function pasangSentuh(el, m, aksi) {
  el.hidden = false; const s = el.querySelector('#stik'), k = s.firstElementChild; let id = null; const atur = (e) => { const r = s.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } m.stik.x = x; m.stik.y = -y; k.style.transform = `translate(${x * R * .62}px,${y * R * .62}px)`; };
  s.addEventListener('pointerdown', (e) => { id = e.pointerId; s.setPointerCapture(id); atur(e); }); s.addEventListener('pointermove', (e) => { if (e.pointerId === id) atur(e); }); const lepas = () => { id = null; m.stik.x = m.stik.y = 0; k.style.transform = ''; }; s.addEventListener('pointerup', lepas); s.addEventListener('pointercancel', lepas);
  const t = (n) => el.querySelector(`[data-s=${n}]`), tahan = (n, a, b) => { const q = t(n); q.addEventListener('pointerdown', (e) => { e.preventDefault(); q.setPointerCapture(e.pointerId); q.classList.add('aktif'); a(); }); for (const v of ['pointerup', 'pointercancel']) q.addEventListener(v, () => { q.classList.remove('aktif'); b(); }); };
  tahan('lompat', () => { m.naik = true; aksi.lompat(); }, () => { m.naik = false; }); tahan('turun', () => { m.turun = true; }, () => { m.turun = false; });
  tahan('laser', () => { m.sLaser = true; }, () => { m.sLaser = false; }); tahan('bom', () => { m.sBom = true; }, () => { m.sBom = false; });
  t('lari').onclick = () => { m.lari = !m.lari; t('lari').classList.toggle('aktif', m.lari); }; t('terbang').onclick = () => aksi.terbang();
  return (terbang) => { t('terbang').classList.toggle('aktif', terbang); t('turun').style.visibility = terbang ? '' : 'hidden'; t('lompat').textContent = terbang ? 'Naik' : 'Lompat'; };
}
