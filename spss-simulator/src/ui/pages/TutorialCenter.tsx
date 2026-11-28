import { useStore } from '../../store';
import { TUTORIALS } from '../../content/tutorials';
import { setupTutorial } from '../../content/tutorialKit';
import { CASE_LIBRARY } from '../../data/datasets';

export function startTutorial(id: string) {
  const t = TUTORIALS.find((x) => x.id === id);
  if (!t) return;
  const s = useStore.getState();
  if (s.dirty && !confirm('Tutorial akan memuat dataset latihan dan mengganti dataset yang sedang dibuka. Lanjutkan?')) return;
  setupTutorial(t);
  s.startTutorial(id);
}

export default function TutorialCenter() {
  const progress = useStore((s) => s.progress.tutorials);
  const levels = ['Beginner', 'Intermediate', 'Advanced'] as const;
  return (
    <div className="page">
      <h1 className="text-[22px] font-bold text-[#163f6b]">🎯 Tutorial Center</h1>
      <p className="text-[13px] text-gray-600 mt-1 max-w-[760px]">Tutorial terhubung langsung ke simulator: tombol yang harus diklik disorot, penunjuk animasi menunjukkan letaknya, dan langkah otomatis lanjut ketika kamu melakukannya dengan benar. Setiap tutorial memuat dataset simulasi yang sesuai dari e-book.</p>
      {levels.map((lv) => (
        <div key={lv} className="mt-5">
          <h2 className="font-semibold text-[15px] text-[#1f5f9e]">{lv}</h2>
          <div className="grid md:grid-cols-2 gap-3 mt-2">
            {TUTORIALS.filter((t) => t.level === lv).map((t) => {
              const done = progress[t.id]?.done;
              const ds = CASE_LIBRARY.find((c) => c.id === t.datasetId);
              return (
                <div key={t.id} className="card p-3 flex gap-3">
                  <div className={`w-10 h-10 shrink-0 rounded-full grid place-items-center text-[13px] font-bold ${done ? 'bg-[#3f9142] text-white' : 'bg-[#eef4fb] text-[#163f6b]'}`}>{done ? '✓' : `B${t.chapter}`}</div>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-[13.5px]">{t.title}</div>
                    <div className="text-[12px] text-gray-600 mt-[2px]">{t.summary}</div>
                    <div className="text-[11px] text-gray-500 mt-1">{t.steps.length} langkah · {ds ? `Dataset ${ds.code} (SIMULASI)` : 'Dataset kosong'}</div>
                  </div>
                  <button type="button" className="btn primary self-center" onClick={() => startTutorial(t.id)} data-tut={`tut:${t.id}`}>{done ? 'Ulangi' : 'Mulai'}</button>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
