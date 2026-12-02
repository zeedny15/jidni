import { useStore } from '../../store';
import { TUTORIALS } from '../../content/tutorials';
import { CHAPTERS } from '../../content/chapters';
import { PRACTICES } from '../../content/practice';
import { SIM_GROUPS } from '../../data/datasets';

export function HomePage() {
  const go = useStore((s) => s.go);
  const progress = useStore((s) => s.progress);
  const tDone = Object.values(progress.tutorials).filter((t) => t.done).length;
  const cDone = Object.values(progress.chapters).filter((c) => c.done).length;
  const pDone = Object.keys(progress.practice).length;
  const cards: { icon: string; title: string; text: string; act: () => void; tut: string }[] = [
    { icon: '🖥️', title: 'SPSS Simulator', text: 'Data Editor, Variable View, menu Analyze, dialog, dan Output Viewer seperti IBM SPSS Statistics.', act: () => go('simulator', { win: 'data' }), tut: 'home:sim' },
    { icon: '🎯', title: 'Tutorial Center', text: `${TUTORIALS.length} tutorial klik-demi-klik dengan sorotan tombol & penunjuk animasi.`, act: () => go('tutorials'), tut: 'home:tut' },
    { icon: '📚', title: 'Learning Materials', text: '15 bab METLIT JIDNI: teori, analogi, kasus, Variable View, output live, interpretasi, kuis.', act: () => go('learn'), tut: 'home:learn' },
    { icon: '🧪', title: 'Practice Lab', text: `${PRACTICES.length} praktikum Beginner–Advanced dengan nilai & feedback otomatis.`, act: () => go('practice'), tut: 'home:practice' },
    { icon: '📝', title: 'CBT & OSPE', text: 'Latihan ujian pilihan ganda + stasiun membaca output SPSS dengan pembahasan.', act: () => go('cbt'), tut: 'home:cbt' },
  ];
  return (
    <div className="page">
      <div className="card overflow-hidden">
        <div className="bg-gradient-to-r from-[#163f6b] to-[#1f5f9e] text-white px-6 py-6">
          <div className="text-[12px] tracking-[3px] text-white/70">BIOSTATISTIK & PENGOLAHAN DATA — BLOK HIS & CVS</div>
          <h1 className="text-[28px] font-bold mt-1">METLIT JIDNI — SPSS Simulator</h1>
          <p className="mt-2 max-w-[720px] text-white/90 leading-relaxed">Laboratorium praktikum SPSS pribadi untuk mahasiswa kedokteran: buat variabel, masukkan data, jalankan Analyze, baca output, dan belajar lewat tutorial interaktif — semua berdasarkan materi e-book METLIT JIDNI.</p>
          <div className="flex gap-2 mt-4 flex-wrap">
            <button type="button" className="bg-[#f59e0b] text-[#1b1b1b] font-bold text-[16px] px-6 py-3 rounded shadow-lg hover:bg-[#fbbf24] ring-2 ring-white/60" onClick={() => go('cases')} data-tut="home:simulasi">▶ SIMULASI UTAMA — Tutorial SPSS</button>
            <button type="button" className="bg-white text-[#163f6b] font-semibold px-4 py-2 rounded hover:bg-white/90" onClick={() => go('materi')} data-tut="home:materi">📖 Materi Tutorial SPSS</button>
            <button type="button" className="bg-white/15 border border-white/30 px-4 py-2 rounded hover:bg-white/25" onClick={() => go('tutorials')}>🎯 Tutorial klik-demi-klik</button>
            <button type="button" className="bg-white/15 border border-white/30 px-4 py-2 rounded hover:bg-white/25" onClick={() => go('simulator', { win: 'data' })}>🖥️ Buka SPSS Simulator</button>
          </div>
        </div>
        <div className="grid grid-cols-3 divide-x text-center py-3 text-[12.5px]">
          <div><b className="text-[20px] text-[#163f6b]">{tDone}/{TUTORIALS.length}</b><div className="text-gray-500">Tutorial selesai</div></div>
          <div><b className="text-[20px] text-[#163f6b]">{cDone}/{CHAPTERS.length}</b><div className="text-gray-500">Bab dipelajari</div></div>
          <div><b className="text-[20px] text-[#163f6b]">{pDone}/{PRACTICES.length}</b><div className="text-gray-500">Praktikum dinilai</div></div>
        </div>
      </div>
      <div className="card p-4 mt-4 border-2 border-[#f59e0b]" data-tut="home:simgrid">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex-1"><div className="text-[17px] font-bold text-[#163f6b]">🎓 Simulasi Utama — yang wajib dipelajari</div><div className="text-[12.5px] text-gray-600">Kerjakan berurutan. Klik salah satu untuk membuka materinya (penjelasan, langkah klik, output contoh, kuis).</div></div>
          <button type="button" className="btn primary" onClick={() => go('cases')}>Lihat semua dataset →</button>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-2 mt-3">
          {SIM_GROUPS.map((g) => (
            <button key={g.key} type="button" className="text-left border rounded p-2 hover:border-[#1f5f9e] hover:bg-[#f3f8fd] transition" onClick={() => go('materi', { simKey: g.key })} data-tut={`home:sim:${g.no}`}>
              <div className="text-[11px] font-bold text-white bg-[#163f6b] inline-block px-2 rounded">SIMULASI {g.no}</div>
              <div className="text-[12.5px] font-semibold text-[#163f6b] mt-1 leading-tight">{g.title}</div>
            </button>
          ))}
        </div>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-4">
        {cards.map((c) => (
          <button key={c.title} type="button" className="card p-4 text-left hover:border-[#1f5f9e] hover:shadow-md transition" onClick={c.act} data-tut={c.tut}>
            <div className="text-[26px]">{c.icon}</div>
            <div className="font-semibold text-[15px] text-[#163f6b] mt-1">{c.title}</div>
            <div className="text-[12.5px] text-gray-600 mt-1 leading-relaxed">{c.text}</div>
          </button>
        ))}
      </div>
      <div className="card p-4 mt-4 text-[12.5px] leading-relaxed">
        <b>Alur belajar yang disarankan (sesuai e-book):</b>
        <ol className="list-decimal pl-5 mt-1">
          <li>Pekan 1: Bab 1–3 (dasar, SPSS, deskriptif). Ketik ulang dataset simulasi di Data Editor.</li>
          <li>Pekan 2: Bab 4–7 (normalitas, inferensial, uji beda rerata dan proporsi).</li>
          <li>Pekan 3: Bab 8–9 (regresi), lalu Bab 10–11 (validitas dan reliabilitas).</li>
          <li>Pekan 4: Bab 12 (korelasi) — materi utama praktikum CVS — dan Bab 13–14.</li>
          <li>Terakhir: kerjakan Bab 15 dari data mentah hingga laporan tanpa melihat contoh.</li>
        </ol>
        <div className="box catatan mt-3"><b>Data simulasi & catatan kejujuran.</b> Semua dataset adalah SIMULASI untuk latihan dan tidak boleh dikutip sebagai temuan klinis. Antarmuka adalah simulasi edukatif yang meniru alur IBM SPSS Statistics (bukan produk IBM). Pedoman seperti batas 0,05, kategori korelasi, atau alpha 0,70 adalah pedoman praktis.</div>
      </div>
    </div>
  );
}
