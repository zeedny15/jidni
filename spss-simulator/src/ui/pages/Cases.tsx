// Tutorial SPSS — Simulasi Utama: judul tiap simulasi + tombol tutorial klik-demi-klik.
import { useStore } from '../../store';
import { SIM_GROUPS } from '../../data/datasets';
import { SIM_LESSONS } from '../../content/simLessons';
import { tutorialById } from '../../content/tutorials';
import { startTutorial } from './TutorialCenter';

export default function CasesPage() {
  const go = useStore((s) => s.go);
  const done = useStore((s) => s.progress.tutorials);
  return (
    <div className="page">
      <h1 className="text-[22px] font-bold text-[#163f6b]">🎓 Tutorial SPSS</h1>
      <p className="text-[13px] text-gray-600 mt-1">Pilih tutorial, lalu ikuti sorotan klik-demi-klik di simulator. <span className="chip sim-badge">Data = SIMULASI</span></p>
      <div className="grid md:grid-cols-2 gap-3 mt-4">
        {SIM_GROUPS.map((g) => {
          const tuts = (SIM_LESSONS.find((l) => l.key === g.key)?.contoh ?? [])
            .map((ex) => (ex.tutorial ? { t: tutorialById(ex.tutorial), label: ex.title } : null))
            .filter((x): x is { t: NonNullable<ReturnType<typeof tutorialById>>; label: string } => !!x?.t);
          return (
            <section key={g.key} id={`sim-${g.key}`} className="card p-3" data-tut={`simgroup:${g.no}`}>
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 shrink-0 rounded-full bg-[#163f6b] text-white font-bold grid place-items-center text-[13px]">{g.no}</span>
                <h2 className="text-[16px] font-bold text-[#163f6b] flex-1 leading-tight">{g.title}</h2>
                <button type="button" className="text-[12px] text-[#1f5f9e] hover:underline shrink-0" onClick={() => go('materi', { simKey: g.key })} data-tut={`simmateri:${g.no}`} title="Baca materi">📖 Materi</button>
              </div>
              <div className="flex flex-col gap-2 mt-3">
                {tuts.map(({ t, label }) => (
                  <button key={t.id} type="button" onClick={() => startTutorial(t.id)} data-tut={`simtut:${t.id}`}
                    className="flex items-center gap-2 text-left px-3 py-2 rounded border border-[#d98a06] bg-[#fff7e6] hover:bg-[#ffedc2] transition">
                    <span className="text-[16px]">{done[t.id]?.done ? '✅' : '🎯'}</span>
                    <span className="flex-1 text-[13px] font-semibold text-[#3b2a00]">{label}</span>
                    <span className="text-[11px] text-[#8a5300] shrink-0">{t.steps.length} langkah ▶</span>
                  </button>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
