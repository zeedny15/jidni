import { useEffect, useLayoutEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, GraduationCap } from 'lucide-react';
import { toStageRect, useStage } from '../../shell/Stage';

type Rect = ReturnType<typeof toStageRect>;

interface Step {
  target: string | null;
  title: string;
  body: string;
}

const STEPS: Step[] = [
  { target: null, title: 'Selamat datang di PATHOPOLY!', body: 'Berkeliling papan, kuasai 22 penyakit dari 8 sistem organ, dan jawab kasus klinis patofisiologi. Tutorial singkat ini menunjukkan cara bermain.' },
  { target: 'board', title: 'Papan 40 petak', body: 'Warna menandai kelompok sistem organ. Ketuk petak mana pun untuk melihat kartu penyakit, ringkasan patofisiologi, dan tabel sewanya.' },
  { target: 'dice', title: 'Lempar dua dadu', body: 'Pion maju sesuai total mata dadu. Dadu kembar memberi lemparan tambahan — tetapi kembar tiga kali berturut-turut membuatmu masuk Ruang Isolasi!' },
  { target: 'action', title: 'Tombol aksi utama', body: 'Tindakan yang tersedia muncul di sini: lempar dadu, buka kartu, atau akhiri giliran. Saat di Ruang Isolasi, pilih cara keluar di sini.' },
  { target: 'players', title: 'Pemain & koin', body: 'Setiap pemain mulai dengan 1.500 koin. Lingkaran berdenyut menandai pemain yang sedang bertindak. Statistik jawaban benar/salah tercatat di sini.' },
  { target: 'drawers', title: 'Aset, riwayat & transaksi', body: 'Kelola penyakit milikmu di Aset: bangun Modul Pemahaman setelah menguasai satu kelompok, tukar 4 modul menjadi Sertifikat Kompetensi, atau gadaikan petak saat butuh koin.' },
  { target: null, title: 'Kartu Kasus Klinis', body: 'Mendarat di penyakit yang belum dimiliki? Jawab kasusnya dengan benar untuk berhak membeli. Di petak milik lawan, jawaban benar memotong sewa 50%. Penguji (pemain di sebelah kiri) menilai jawabanmu dan membacakan kunci agar semua ikut belajar.' },
  { target: 'topbar', title: 'Timer, jeda & suara', body: 'Pantau durasi permainan, jeda kapan saja, atur efek suara dan musik, serta buka tutorial ini lagi dari tombol topi wisuda. Selamat bermain!' },
];

export function Tutorial({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [i, setI] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const st = useStage();
  const step = STEPS[i];

  useEffect(() => {
    if (open) setI(0);
  }, [open]);

  useLayoutEffect(() => {
    if (!open) return;
    const update = () => {
      const el = step.target
        ? ((Array.from(document.querySelectorAll(`[data-tour="${step.target}"]`)) as HTMLElement[]).find((x) => x.offsetParent !== null) ?? null)
        : null;
      if (el) setRect(toStageRect(el.getBoundingClientRect(), st));
      else setRect(null);
    };
    update();
    const t = setTimeout(update, 350);
    window.addEventListener('resize', update);
    return () => {
      clearTimeout(t);
      window.removeEventListener('resize', update);
    };
  }, [open, i, step.target, st]);

  if (!open) return null;
  const pad = 8;
  // Koordinat panggung (landscape terskala)
  const vw = st.w;
  const vh = st.h;
  const w = 340;
  const cardH = 250;
  // Kartu penjelasan: di samping sorotan (landscape), atau di bawah/atas; bila tidak muat, di tengah.
  let mode: 'center' | 'abs' = 'center';
  let cardStyle: React.CSSProperties = {};
  if (rect) {
    const top = Math.min(Math.max(12, rect.top + rect.height / 2 - cardH / 2), vh - cardH - 12);
    if (rect.right + 20 + w < vw) {
      mode = 'abs';
      cardStyle = { left: rect.right + 20, top };
    } else if (rect.left - 20 - w > 0) {
      mode = 'abs';
      cardStyle = { left: rect.left - 20 - w, top };
    } else if (rect.bottom + 16 + cardH < vh) {
      mode = 'abs';
      cardStyle = { left: Math.min(Math.max(12, rect.left + rect.width / 2 - w / 2), vw - w - 12), top: rect.bottom + 16 };
    }
  }

  return (
    <div className="fixed inset-0 z-[90]" data-testid="tutorial">
      <svg className="absolute inset-0 h-full w-full" onClick={onClose}>
        <defs>
          <mask id="tour-mask">
            <rect width="100%" height="100%" fill="white" />
            {rect && <rect x={rect.left - pad} y={rect.top - pad} width={rect.width + pad * 2} height={rect.height + pad * 2} rx="16" fill="black" />}
          </mask>
        </defs>
        <rect width="100%" height="100%" fill="#050f1acc" mask="url(#tour-mask)" />
        {rect && <rect x={rect.left - pad} y={rect.top - pad} width={rect.width + pad * 2} height={rect.height + pad * 2} rx="16" fill="none" stroke="#2dd4bf" strokeWidth="3" className="animate-pulse" />}
      </svg>
      <div
        className="pointer-events-none absolute inset-0 flex items-center justify-center p-4"
      >
      <AnimatePresence mode="wait">
        <motion.div
          key={i}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          className={`pointer-events-auto rounded-3xl bg-navy-900/95 p-5 shadow-2xl ring-1 ring-brand-300/30 ${mode === 'abs' ? 'absolute' : 'relative'}`}
          style={{ width: w, ...cardStyle }}
        >
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brand-300">
            <GraduationCap size={16} /> Tutorial {i + 1}/{STEPS.length}
          </div>
          <h3 className="mt-2 font-display text-xl font-bold">{step.title}</h3>
          <p className="mt-1.5 text-[14px] leading-relaxed text-slate-300">{step.body}</p>
          <div className="mt-4 flex items-center gap-2">
            <button className="text-sm text-slate-400 hover:text-white" onClick={onClose} data-testid="tutorial-skip">
              Lewati
            </button>
            <div className="ml-auto flex gap-2">
              {i > 0 && (
                <button className="btn-ghost px-3 py-2" onClick={() => setI(i - 1)} aria-label="Sebelumnya">
                  <ChevronLeft size={18} />
                </button>
              )}
              <button className="btn-primary px-4 py-2" onClick={() => (i === STEPS.length - 1 ? onClose() : setI(i + 1))}>
                {i === STEPS.length - 1 ? 'Mulai bermain' : 'Lanjut'} {i < STEPS.length - 1 && <ChevronRight size={18} />}
              </button>
            </div>
          </div>
          <div className="mt-3 flex justify-center gap-1.5">
            {STEPS.map((_, k) => (
              <span key={k} className={`h-1.5 rounded-full transition-all ${k === i ? 'w-5 bg-brand-400' : 'w-1.5 bg-white/20'}`} />
            ))}
          </div>
        </motion.div>
      </AnimatePresence>
      </div>
    </div>
  );
}
