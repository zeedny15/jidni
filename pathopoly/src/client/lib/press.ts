/**
 * Pengendali tekan global untuk tombol `.press`.
 * Memasang atribut [data-pressed] saat jari/kursor menekan, dan menahannya minimal
 * ±120 ms agar ketukan cepat di layar sentuh tetap memperlihatkan animasi tekan
 * (pada iOS Safari, :active sering tidak terpicu atau hilang sebelum sempat digambar).
 */
const MIN_MS = 120;
let el: Element | null = null;
let at = 0;
let timer = 0;

function release() {
  const target = el;
  if (!target) return;
  el = null;
  const wait = Math.max(0, MIN_MS - (performance.now() - at));
  window.clearTimeout(timer);
  timer = window.setTimeout(() => target.removeAttribute('data-pressed'), wait);
}

export function installPressFeedback() {
  if (typeof document === 'undefined') return;
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button > 0) return;
      const t = (e.target as Element | null)?.closest?.('.press');
      if (!t || (t as HTMLButtonElement).disabled) return;
      window.clearTimeout(timer);
      el?.removeAttribute('data-pressed');
      el = t;
      at = performance.now();
      t.setAttribute('data-pressed', '');
    },
    { capture: true, passive: true },
  );
  for (const type of ['pointerup', 'pointercancel', 'dragstart', 'blur'] as const) {
    (type === 'blur' ? window : document).addEventListener(type, release, { capture: true, passive: true });
  }
  // Menggeser jari keluar tombol membatalkan efek tekan
  document.addEventListener(
    'pointermove',
    (e) => {
      if (!el || e.pointerType === 'mouse') return;
      const r = el.getBoundingClientRect();
      const pad = 24;
      if (e.clientX < r.left - pad || e.clientX > r.right + pad || e.clientY < r.top - pad || e.clientY > r.bottom + pad) release();
    },
    { capture: true, passive: true },
  );
  // Mengaktifkan :active di iOS Safari
  document.addEventListener('touchstart', () => {}, { passive: true });
}
