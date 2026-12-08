import { useEffect, useMemo, useState } from 'react';
import { useStore, DSKey, DialogName, Mode } from '../store';
import { SLIDES, SOALS } from '../content/bank';
import { TUTORIALS } from '../content/tutorials';
import { buildEssays, COMPARE_TESTS, Essay } from '../content/essays';
import { ROLE_INFO, RoleKey } from '../content/roles';
import { Card, Page, SimNotice, StatusPicker, STATUS_CLS, STATUS_LABEL, TutorialButtons, useBlanks, Requirements, useParts, partReady } from './shared';
import { md } from '../components/Tutor';
import { pickFile } from '../components/fileImport';
import { datasetToCsv, download } from '../lib/csv';
import { MeasureIcon } from '../components/DataEditor';
import { normInfo, fmtNormP, strengthOf } from '../analysis/answers';
import { listwise } from '../analysis/procedures';
import { pearsonR, spearmanRho, corrP, crosstab } from '../lib/stats';
import { id, idP } from '../analysis/output';
import { numVal } from '../data/types';

// ============================================================ DASHBOARD
export function Dashboard() {
  const s = useStore();
  const parts = useParts();
  const ready = parts.filter(partReady).length;
  return (
    <Page title="SPSS MASTER LAB — Kapita Selekta 2" sub="Simulator IBM SPSS Statistics untuk mengerjakan & memahami seluruh soal Praktikum V (nomor 1–60).">
      <SimNotice />
      <div className="grid md:grid-cols-4 gap-3">
        {SOALS.map((q) => {
          const st = s.status[q.id] ?? 'belum';
          return (
            <button key={q.id} className="card p-3 text-left hover:shadow-md hover:border-[#93b4e0] transition" onClick={() => s.setView(q.id)}>
              <div className="text-[11px] text-[#64748b]">SOAL {q.n} · No. {q.blanks}</div>
              <div className="font-bold text-[15px] text-[#1d3f72]">{q.title}</div>
              <div className="text-[12px] text-[#475569] mt-1">{q.dataset}</div>
              <span className={`chip mt-2 ${STATUS_CLS[st]}`}>{STATUS_LABEL[st]}</span>
            </button>
          );
        })}
      </div>
      <Card title="🚀 Cara memakai lab ini">
        <ol>
          <li>Pilih soal (kartu di atas) → baca <b>konsep</b> singkatnya.</li>
          <li>Klik <b>▶ Guided</b>: Data Editor terbuka, tombol yang harus diklik <span className="chip bg-[#ffedd5] text-[#9a3412]">menyala oranye</span>. Panel tutor menjelaskan <i>apa</i> yang diklik, <i>mengapa</i>, dan <i>cara membaca</i> output.</li>
          <li>Output muncul di <b>Output Viewer</b> — dihitung langsung dari dataset aktif (ubah data → hasil berubah).</li>
          <li>Tabel jawaban di halaman soal &amp; <b>Essay Answer Generator</b> terbuka otomatis setelah analisis dijalankan.</li>
          <li>Uji diri di <b>Practice &amp; Exam Mode</b> (isi nomor 1–60 tanpa petunjuk, dinilai otomatis).</li>
        </ol>
        <div className="flex flex-wrap gap-2 mt-3">
          <button className="btn primary" onClick={() => s.setView('soal1')}>Mulai dari Soal 1</button>
          <button className="btn" onClick={() => { s.setView('data'); }}>Buka Data Editor</button>
          <button className="btn" onClick={() => s.setView('guide')}>Statistical Decision Guide</button>
          <button className="btn" onClick={() => s.setView('exam')}>Practice &amp; Exam</button>
        </div>
      </Card>
      <div className="grid md:grid-cols-2 gap-3">
        <Card title="📈 Progres analisis (data terbaru)">
          <div className="text-[13px]">{ready} dari {parts.length} bagian analisis sudah dijalankan pada data terbaru.</div>
          <div className="h-2 bg-[#e5e7eb] rounded mt-2"><div className="h-2 bg-[#2563eb] rounded" style={{ width: `${(ready / parts.length) * 100}%` }} /></div>
          <ul className="!list-none !pl-0 mt-2 text-[12.5px]">{parts.map((p) => <li key={p.key}>{partReady(p) ? '✅' : '⬜'} {p.label}</li>)}</ul>
        </Card>
        <Card title="🎛 Mode belajar">
          <ModePicker />
          <p className="text-[12.5px] mt-2 text-[#475569]">Mode berlaku untuk tutorial: <b>Guided</b> = highlight tombol; <b>Practice</b> = daftar langkah tanpa highlight (petunjuk bisa dibuka); <b>Exam</b> = tanpa petunjuk sama sekali, kerjakan dari menu SPSS lalu isi lembar jawaban.</p>
        </Card>
      </div>
    </Page>
  );
}

export function ModePicker() {
  const { mode, setMode, stopTutorial } = useStore();
  const opts: [Mode, string, string][] = [['guided', '🧭 Guided', 'Tombol di-highlight'], ['practice', '✍ Practice', 'Coba sendiri'], ['exam', '📝 Exam', 'Tanpa petunjuk']];
  return (
    <div className="flex gap-2 flex-wrap">
      {opts.map(([k, l, d]) => (
        <button key={k} className={`px-3 py-2 rounded border text-left ${mode === k ? 'bg-[#1d3f72] text-white border-[#1d3f72]' : 'bg-white border-[#cbd5e1] hover:bg-[#f1f5f9]'}`}
          onClick={() => { setMode(k); if (k === 'exam') stopTutorial(); }}>
          <div className="font-semibold text-[13px]">{l}</div><div className="text-[11px] opacity-80">{d}</div>
        </button>
      ))}
    </div>
  );
}

// ============================================================ BANK SOAL
export function BankSoal() {
  const s = useStore();
  const { blanks } = useBlanks();
  const parts = useParts();
  return (
    <Page title="Daftar Soal PPT — Praktikum V SPSS Kapita Selekta 2" sub="Hasil analisis 20 slide. Semua nomor 1–60 terakomodasi.">
      <Card title="Ringkasan per slide">
        <table className="t w-full">
          <thead><tr><th>Slide</th><th>Isi</th><th>Soal</th><th>Nomor</th></tr></thead>
          <tbody>{SLIDES.map((x) => (
            <tr key={x.no}><td>{x.no}</td><td>{x.text}</td><td>{x.soal ? <button className="text-[#1f5aa6] underline" onClick={() => s.setView(`soal${x.soal}` as never)}>Soal {x.soal}</button> : '—'}</td><td>{x.blanks ?? ''}</td></tr>
          ))}</tbody>
        </table>
      </Card>
      <Card title="Peta nomor 1–60">
        <div className="grid grid-cols-2 md:grid-cols-3 gap-x-4 text-[12.5px]">
          {Array.from({ length: 60 }, (_, i) => i + 1).map((no) => {
            const b = blanks.find((x) => x.no === no);
            const p = parts.find((x) => x.blanks.includes(no) || (no === 39 || no === 40 ? x.key === 's2active' : false));
            return <div key={no} className="py-[2px] border-b border-[#eef2f7]"><b className="inline-block w-7 text-[#1d3f72]">{no}.</b>{b?.label ?? '—'} {p && partReady(p) ? <span className="text-[#16a34a]">✔</span> : ''}</div>;
          })}
        </div>
      </Card>
      <Card title="Status per soal">
        <div className="flex flex-col gap-2">{SOALS.map((q) => <div key={q.id} className="flex items-center gap-3"><b className="w-56">Soal {q.n} — {q.title}</b><StatusPicker id={q.id} /><button className="btn" onClick={() => s.setView(q.id)}>Buka</button></div>)}</div>
      </Card>
    </Page>
  );
}

// ============================================================ ANALYZE HUB
const PROCS: [DialogName, string, string, string, string][] = [
  ['frequencies', 'Frequencies', 'Analyze → Descriptive Statistics → Frequencies', 'n dan % tiap kategori (variabel kategorik).', 'Soal 1 (no. 1–9)'],
  ['descriptives', 'Descriptives', 'Analyze → Descriptive Statistics → Descriptives', 'N, min, max, mean, SD cepat untuk variabel numerik.', 'Soal 1 (no. 10)'],
  ['explore', 'Explore', 'Analyze → Descriptive Statistics → Explore', 'Deskriptif lengkap (mean, median, IQR, skewness) + uji normalitas K-S & Shapiro-Wilk + histogram, Q-Q plot, boxplot.', 'Soal 1, 3, 4'],
  ['crosstabs', 'Crosstabs', 'Analyze → Descriptive Statistics → Crosstabs', 'Tabel silang, Chi-Square, Fisher, Odds Ratio & CI.', 'Soal 2 (no. 11–40)'],
  ['ttest', 'Independent-Samples T Test', 'Analyze → Compare Means → Independent-Samples T Test', 'Beda mean 2 kelompok independen (data normal), Levene, CI beda mean.', 'Soal 3'],
  ['paired', 'Paired-Samples T Test', 'Analyze → Compare Means → Paired-Samples T Test', 'Beda mean 2 pengukuran pada subjek sama (pembanding konsep).', 'Konsep esai 43/48'],
  ['mannwhitney', 'Mann-Whitney U', 'Analyze → Nonparametric Tests → Legacy Dialogs → 2 Independent Samples', 'Beda 2 kelompok independen bila data tidak normal.', 'Soal 3'],
  ['correlations', 'Bivariate Correlations', 'Analyze → Correlate → Bivariate', 'Pearson / Spearman, Sig. (2-tailed), N.', 'Soal 4 (no. 51–60)'],
  ['histogram', 'Histogram', 'Graphs → Legacy Dialogs → Histogram', 'Bentuk distribusi + kurva normal.', 'Pendukung normalitas'],
];
export function AnalyzeHub() {
  const s = useStore();
  return (
    <Page title="SPSS Analyze — peta prosedur" sub="Semua prosedur di menu Analyze yang dipakai praktikum ini. Klik 'Buka dialog' untuk langsung mencoba pada dataset aktif.">
      <div className="text-[13px]">Dataset aktif: <b>{s.datasets[s.active].fileName}</b> <button className="ml-2 text-[#1f5aa6] underline" onClick={() => s.setActive(s.active === 'stroke' ? 'diabetes' : 'stroke')}>ganti ke {s.active === 'stroke' ? 'diabetes_cost' : 'stroke_valid'}</button></div>
      <div className="grid md:grid-cols-2 gap-3">
        {PROCS.map(([d, name, path, what, soal]) => (
          <Card key={d}>
            <div className="flex justify-between items-start gap-2">
              <div><div className="font-bold text-[15px] text-[#1d3f72]">{name}</div><div className="text-[12px] text-[#64748b]">{path}</div></div>
              <span className="chip bg-[#eef2ff] text-[#3730a3]">{soal}</span>
            </div>
            <p className="mt-1">{what}</p>
            <button className="btn primary mt-1" onClick={() => { s.setView('data'); s.openDialog(d); }}>Buka dialog</button>
          </Card>
        ))}
      </div>
    </Page>
  );
}

// ============================================================ TUTORIAL LIST
export function TutorialPage() {
  const s = useStore();
  return (
    <Page title="Click-by-Click Tutorial" sub="Setiap tutorial: Apa yang diklik? Mengapa diklik? Bagaimana membaca hasilnya? Langkah dibuat dari dataset aktif, termasuk percabangan (T-Test vs Mann-Whitney, Pearson vs Spearman) sesuai hasil uji normalitas.">
      <ModePicker />
      {SOALS.map((q) => (
        <Card key={q.id} title={`Soal ${q.n} — ${q.title}`}>
          <div className="flex flex-col gap-2">
            {q.tutorials.map((tid) => {
              const t = TUTORIALS.find((x) => x.id === tid)!;
              return (
                <div key={tid} className="flex flex-wrap items-center justify-between gap-2 border-b border-[#eef2f7] pb-2">
                  <div><b>{t.title}</b><div className="text-[12px] text-[#64748b]">No. {t.blanks} · {t.summary}</div></div>
                  <TutorialButtons id={tid} />
                </div>
              );
            })}
          </div>
        </Card>
      ))}
      <Card title="⌨ Dasar mengoperasikan simulator">
        <ul>
          <li><b>Memasukkan variabel:</b> klik variabel di daftar kiri → klik tombol panah ➜ di samping kotak tujuan (atau klik ganda). Untuk mengeluarkan: klik variabel di kotak tujuan → tombol ⬅.</li>
          <li><b>Sub-dialog</b> (Statistics…, Cells…, Plots…, Define Groups…) → atur → <b>Continue</b> → <b>OK</b>.</li>
          <li><b>Data View:</b> klik sel lalu ketik; Enter/Tab untuk pindah; Shift+klik untuk memilih blok; <kbd>Ctrl</kbd>+<kbd>C</kbd>/<kbd>Ctrl</kbd>+<kbd>V</kbd> untuk copy-paste (dari/ke Excel); klik kanan nomor baris/kolom untuk insert/hapus.</li>
          <li><b>Value Labels</b> (toolbar 🏷 atau View → Value Labels) menampilkan "Yes/No" alih-alih kode 1/2.</li>
          <li>SPSS "mengingat" isi dialog terakhir; gunakan <b>Reset</b> untuk mengosongkan.</li>
        </ul>
        <button className="btn mt-2" onClick={() => s.setView('data')}>Buka Data Editor</button>
      </Card>
    </Page>
  );
}

// ============================================================ ESSAY GENERATOR
export function EssayPage() {
  const s = useStore();
  const essays = useMemo(() => buildEssays({ stroke: s.datasets.stroke, sRoles: s.roles.stroke, diab: s.datasets.diabetes, dRoles: s.roles.diabetes, outputs: s.outputs, versions: s.versions }), [s.datasets, s.roles, s.outputs, s.versions]);
  const [sel, setSel] = useState(essays[0].key);
  const e = essays.find((x) => x.key === sel)!;
  return (
    <Page title="✍ Essay Answer Generator" sub="Menjawab semua soal esai (39–40, 43–45, 48–50, 53–55, 58–60) dalam empat versi. Angka diambil dari analisis yang SUDAH Anda jalankan pada data aktif.">
      <SimNotice />
      <div className="flex flex-wrap gap-2">
        {essays.map((x) => <button key={x.key} className={`px-3 py-2 rounded border text-[12.5px] ${sel === x.key ? 'bg-[#1d3f72] text-white' : 'bg-white border-[#cbd5e1]'}`} onClick={() => setSel(x.key)}>{x.ready ? '✅' : '🔒'} No. {x.nos.join(', ')}</button>)}
      </div>
      <EssayView e={e} />
      <Card title="Tabel pembeda: Independent T-Test vs Paired T-Test vs Mann-Whitney">
        <table className="t">{COMPARE_TESTS.map((r, i) => <tr key={i}>{r.map((c, j) => i === 0 || j === 0 ? <th key={j}>{c}</th> : <td key={j}>{c}</td>)}</tr>)}</table>
      </Card>
    </Page>
  );
}

function EssayView({ e }: { e: Essay }) {
  const s = useStore();
  const copy = (t: string) => { navigator.clipboard?.writeText(t).then(() => s.notify('Jawaban disalin ke clipboard.', 'ok')).catch(() => s.notify('Clipboard tidak tersedia; blok teks lalu salin manual.', 'error')); };
  const plain = (xs: string[]) => xs.map((x) => x.replace(/\*\*/g, '')).join('\n');
  return (
    <Card title={e.title}>
      <ol className="!list-none !pl-0">{e.questions.map((q) => <li key={q.no}><b>{q.no}.</b> {q.q}</li>)}</ol>
      {e.error && <div className="text-[#b00020] mt-2">{e.error}</div>}
      {!e.ready ? (
        <div className="mt-3 bg-[#fff7ed] border border-[#fed7aa] rounded p-3">
          <b>🔒 Jalankan analisisnya dulu.</b> Interpretasi angka hanya diberikan setelah hasil analisis tersedia pada data terbaru:
          <ul className="!list-none !pl-0 mt-1">{e.requirements.map((r, i) => <li key={i} className={r.met ? 'text-[#166534]' : 'text-[#9a3412]'}>{r.met ? '✔' : '○'} {r.label}</li>)}</ul>
          <div className="mt-2"><TutorialButtons id={e.tutorialId} /></div>
        </div>
      ) : (
        <div className="flex flex-col gap-3 mt-3">
          {([['A. PENJELASAN MUDAH', e.easy, '#eff6ff'], ['B. PENJELASAN STATISTIK', e.stat, '#f0fdf4'], ['C. JAWABAN AKADEMIK', e.academic, '#fffbeb'], ['D. JAWABAN SINGKAT (hafalan)', e.short, '#fdf2f8']] as [string, string[], string][]).map(([h, xs, bg]) => (
            <div key={h} className="rounded border border-[#e2e8f0] p-3" style={{ background: bg }}>
              <div className="flex justify-between items-center"><h3 className="!m-0">{h}</h3><button className="btn !min-w-0" onClick={() => copy(plain(xs))}>📋 Copy Answer</button></div>
              {h.startsWith('C') ? <div className="mt-2 flex flex-col gap-2">{xs.map((x, i) => <p key={i}>{md(x)}</p>)}</div> : <ul className="mt-2">{xs.map((x, i) => <li key={i}>{md(x)}</li>)}</ul>}
            </div>
          ))}
          <button className="btn primary self-start" onClick={() => copy([`${e.title}`, 'Jawaban akademik:', plain(e.academic), '', 'Ringkas:', plain(e.short)].join('\n'))}>📋 Copy semua jawaban</button>
        </div>
      )}
    </Card>
  );
}

// ============================================================ DECISION GUIDE
type Node = { q: string; opts: { label: string; next?: string; result?: string; why: string }[] };
const TREE: Record<string, Node> = {
  start: { q: 'Apa jenis kedua variabel yang ingin Anda hubungkan/bandingkan?', opts: [
    { label: 'Dua variabel KATEGORIK (mis. aktivitas fisik & obesitas)', next: 'cat', why: 'Data kategorik dihitung (n), tidak dirata-rata.' },
    { label: 'Satu KATEGORIK (kelompok) + satu NUMERIK (mis. diabetes & biaya)', next: 'grp', why: 'Membandingkan nilai numerik antar kelompok.' },
    { label: 'Dua variabel NUMERIK (mis. glukosa & biaya)', next: 'num', why: 'Mengukur keeratan hubungan dua besaran.' },
    { label: 'Hanya ingin MENDESKRIPSIKAN satu variabel', next: 'desc', why: 'Statistik deskriptif (Soal 1).' },
  ] },
  desc: { q: 'Variabelnya kategorik atau numerik?', opts: [
    { label: 'Kategorik', result: 'Frequencies → sajikan n (%)', why: 'Kode angka tidak bermakna sebagai besaran.' },
    { label: 'Numerik, distribusi normal', result: 'Explore/Descriptives → Mean ± SD', why: 'Mean mewakili data simetris.' },
    { label: 'Numerik, tidak normal', result: 'Explore → Median (min–max) atau Median (IQR)', why: 'Median tahan terhadap nilai ekstrem.' },
  ] },
  cat: { q: 'Bentuk tabel & expected count?', opts: [
    { label: 'Tabel 2×2, tidak ada expected < 5', result: 'Crosstabs → Pearson Chi-Square (+ Risk untuk OR & CI 95%)', why: 'Syarat Chi-Square terpenuhi.' },
    { label: 'Tabel 2×2, ada expected < 5', result: "Crosstabs → Fisher's Exact Test (+ Risk)", why: 'Chi-Square tidak akurat bila expected kecil.' },
    { label: 'Tabel > 2×2', result: 'Pearson Chi-Square (expected < 5 maksimal 20% sel; bila lebih, gabungkan kategori)', why: 'Fisher klasik hanya untuk 2×2; OR hanya untuk 2×2.' },
  ] },
  grp: { q: 'Berapa kelompok & apakah berpasangan?', opts: [
    { label: '2 kelompok, subjek BERBEDA (independen)', next: 'grp2', why: 'mis. pasien DM vs non-DM.' },
    { label: '2 pengukuran pada subjek SAMA (berpasangan)', result: 'Paired T-Test (normal) / Wilcoxon (tidak normal)', why: 'mis. glukosa sebelum vs sesudah.' },
    { label: '> 2 kelompok independen', result: 'One-Way ANOVA (normal) / Kruskal-Wallis (tidak normal) — di luar praktikum ini', why: 'Uji t hanya 2 kelompok.' },
  ] },
  grp2: { q: 'Hasil uji normalitas per kelompok (Explore)?', opts: [
    { label: 'Kedua kelompok normal (Sig. > 0,05)', result: "Independent-Samples T-Test → cek Levene (p > 0,05 baris atas, p ≤ 0,05 baris bawah)", why: 'Syarat parametrik terpenuhi.' },
    { label: 'Minimal satu kelompok tidak normal', result: 'Mann-Whitney U (boleh coba transformasi LN dulu)', why: 'Alternatif nonparametrik berbasis ranking.' },
  ] },
  num: { q: 'Hasil uji normalitas kedua variabel?', opts: [
    { label: 'Keduanya normal', result: 'Correlate → Bivariate → Pearson (r)', why: 'Syarat parametrik terpenuhi.' },
    { label: 'Salah satu / keduanya tidak normal (atau ordinal)', result: "Correlate → Bivariate → Spearman (rho)", why: 'Berbasis ranking, tidak butuh normalitas.' },
  ] },
};

export function GuidePage() {
  const [trail, setTrail] = useState<{ node: string; choice: number }[]>([]);
  const last = trail[trail.length - 1];
  const lastOpt = last ? TREE[last.node].opts[last.choice] : null;
  const current = !last ? 'start' : lastOpt?.next ?? null;
  return (
    <Page title="🧭 Statistical Decision Guide" sub="Decision tree interaktif: jawab pertanyaan, dapatkan uji yang tepat beserta alasannya.">
      <Card title="Decision tree">
        <div className="flex flex-col gap-1">
          {trail.map((p, i) => { const n = TREE[p.node]; const o = n.opts[p.choice]; return <div key={i} className="text-[12.5px] text-[#475569]">✔ {n.q} → <b>{o.label}</b> <span className="text-[#64748b]">({o.why})</span></div>; })}
        </div>
        {current && (
          <>
            <div className="mt-3 font-semibold text-[14px]">{TREE[current].q}</div>
            <div className="flex flex-col gap-2 mt-2">
              {TREE[current].opts.map((o, i) => (
                <button key={i} className="w-full text-left px-3 py-2 rounded border border-[#cbd5e1] hover:bg-[#f1f5f9]" onClick={() => setTrail([...trail, { node: current, choice: i }])}>{o.label}</button>
              ))}
            </div>
          </>
        )}
        {!current && lastOpt?.result && <div className="mt-3 p-3 rounded bg-[#ecfdf5] border border-[#a7f3d0]"><b>✅ Uji yang tepat:</b> {lastOpt.result}<div className="text-[12.5px] mt-1">Alasan: {lastOpt.why}</div></div>}
        <div className="flex gap-2 mt-3">
          <button className="btn" disabled={!trail.length} onClick={() => setTrail(trail.slice(0, -1))}>◀ Kembali</button>
          <button className="btn" onClick={() => setTrail([])}>Ulangi</button>
        </div>
      </Card>
      <AutoAdvisor />
      <Card title="📚 Jenis data & skala ukur">
        <table className="t">
          <thead><tr><th>Istilah</th><th>Arti</th><th>Contoh di praktikum</th><th>Measure SPSS</th></tr></thead>
          <tbody>
            <tr><td><b>Kategorik</b></td><td>Data berupa kelompok/label</td><td>Gender, Diabetes, Obesity</td><td>Nominal/Ordinal</td></tr>
            <tr><td>Nominal</td><td>Kategori tanpa urutan</td><td>Gender (Male/Female)</td><td>Nominal 🔵</td></tr>
            <tr><td>Ordinal</td><td>Kategori berurutan, jarak tak pasti</td><td>Hospital size (Small–Medium–Large)</td><td>Ordinal 📶</td></tr>
            <tr><td><b>Numerik</b></td><td>Hasil pengukuran berupa besaran</td><td>Age, Cost, Glucose</td><td>Scale 📏</td></tr>
            <tr><td>Scale (interval/rasio)</td><td>Jarak antar nilai bermakna</td><td>Usia 60 vs 70 tahun = beda 10 tahun</td><td>Scale 📏</td></tr>
          </tbody>
        </table>
        <table className="t mt-3">
          <thead><tr><th></th><th>Parametrik</th><th>Nonparametrik</th></tr></thead>
          <tbody>
            <tr><td>Syarat</td><td>Data numerik berdistribusi normal</td><td>Tidak perlu normal (berbasis ranking)</td></tr>
            <tr><td>Ukuran pemusatan</td><td>Mean ± SD</td><td>Median (min–max) / IQR</td></tr>
            <tr><td>2 kelompok independen</td><td>Independent T-Test</td><td>Mann-Whitney U</td></tr>
            <tr><td>2 pengukuran berpasangan</td><td>Paired T-Test</td><td>Wilcoxon</td></tr>
            <tr><td>Korelasi</td><td>Pearson</td><td>Spearman</td></tr>
            <tr><td>Kategorik × kategorik</td><td colSpan={2}>Chi-Square / Fisher (selalu "nonparametrik")</td></tr>
          </tbody>
        </table>
      </Card>
    </Page>
  );
}

function AutoAdvisor() {
  const s = useStore();
  const ds = s.datasets[s.active];
  const [a, setA] = useState(ds.variables[1]?.name ?? '');
  const [b, setB] = useState(ds.variables[2]?.name ?? '');
  useEffect(() => { setA(ds.variables[1]?.name ?? ''); setB(ds.variables[2]?.name ?? ''); }, [s.active]);
  const va = ds.variables.find((v) => v.name === a), vb = ds.variables.find((v) => v.name === b);
  let out: string[] = [];
  if (va && vb && a !== b) {
    const cat = (v: typeof va) => v.measure !== 'scale';
    const rows = listwise(ds, [a, b]);
    if (cat(va) && cat(vb)) {
      const x = crosstab(rows.map((r) => r[0]), rows.map((r) => r[1]));
      const is22 = x.rowVals.length === 2 && x.colVals.length === 2;
      out = [`Dua kategorik → Crosstabs (${x.rowVals.length}×${x.colVals.length}).`, `Expected < 5: ${x.cellsLt5} sel (minimum ${x.minExpected.toFixed(2)}).`,
        is22 ? (x.cellsLt5 ? `→ Fisher's Exact Test, p = ${id(x.fisher!.p2, 3)}` : `→ Pearson Chi-Square, ${idP(x.pearson.p)}`) : `→ Pearson Chi-Square, ${idP(x.pearson.p)}`,
        is22 && x.risk ? `OR = ${id(x.risk.or, 3)} (IK 95% ${id(x.risk.orLo, 3)}–${id(x.risk.orHi, 3)})` : ''];
    } else if (cat(va) !== cat(vb)) {
      const [g, n] = cat(va) ? [0, 1] : [1, 0];
      const groups = [...new Set(rows.map((r) => r[g]))].sort((p, q) => p - q);
      if (groups.length !== 2) out = [`Variabel kelompok punya ${groups.length} kategori → bukan uji 2 kelompok (ANOVA/Kruskal-Wallis, di luar praktikum).`];
      else {
        const ni = groups.map((gv) => normInfo(rows.filter((r) => r[g] === gv).map((r) => r[n])));
        const gl = (gv: number) => (cat(va) ? va : vb).values[String(gv)] ?? gv;
        out = [`Kategorik 2 kelompok + numerik → uji beda 2 kelompok independen.`, ...ni.map((x, i) => `${gl(groups[i])} (n=${x.n}): ${x.test} p ${fmtNormP(x)} → ${x.normal ? 'normal' : 'tidak normal'}`),
          ni.every((x) => x.normal) ? '→ Independent-Samples T-Test' : '→ Mann-Whitney U'];
      }
    } else {
      const xa = normInfo(rows.map((r) => r[0])), xb = normInfo(rows.map((r) => r[1]));
      const both = xa.normal && xb.normal;
      const r = both ? pearsonR(rows.map((q) => q[0]), rows.map((q) => q[1])) : spearmanRho(rows.map((q) => q[0]), rows.map((q) => q[1]));
      out = ['Dua numerik → korelasi.', `${a}: ${xa.test} p ${fmtNormP(xa)}; ${b}: ${xb.test} p ${fmtNormP(xb)}`, `→ ${both ? 'Pearson' : 'Spearman'}: ${both ? 'r' : 'rho'} = ${id(r, 3)} (${strengthOf(r)}), ${idP(corrP(r, rows.length))}`];
    }
  }
  void numVal;
  return (
    <Card title={`🤖 Cek otomatis dari dataset aktif (${ds.fileName})`}>
      <div className="flex flex-wrap gap-2 items-center">
        <select className="field" value={a} onChange={(e) => setA(e.target.value)}>{ds.variables.map((v) => <option key={v.name} value={v.name}>{v.label || v.name} [{v.measure}]</option>)}</select>
        <span>dengan</span>
        <select className="field" value={b} onChange={(e) => setB(e.target.value)}>{ds.variables.map((v) => <option key={v.name} value={v.name}>{v.label || v.name} [{v.measure}]</option>)}</select>
      </div>
      <ul className="mt-2">{out.filter(Boolean).map((x, i) => <li key={i}>{x}</li>)}</ul>
      <p className="text-[12px] text-[#64748b]">Penentuan kategorik/numerik memakai kolom Measure di Variable View (Scale = numerik). Ini alat bantu — di ujian tetap jalankan prosedur di menu Analyze.</p>
    </Card>
  );
}

// ============================================================ DATASET LIBRARY
export function LibraryPage() {
  const s = useStore();
  return (
    <Page title="📚 Dataset Library" sub="Dua dataset utama praktikum. Bawaan aplikasi adalah DATA SIMULASI; Anda bisa membuka file .sav/.csv asli.">
      {(['stroke', 'diabetes'] as DSKey[]).map((k) => <DatasetCard key={k} k={k} />)}
      <Card title="Cara memakai data ASLI dari SPSS 24">
        <ol>
          <li>Di komputer yang terpasang SPSS, buka folder <code>C:\Program Files\IBM\SPSS\Statistics\24\Samples\English</code>.</li>
          <li>Salin <code>stroke_valid.sav</code> (dan file diabetes cost yang dipakai dosen).</li>
          <li>Di lab ini: <b>File → Open → Data…</b> atau tombol "Buka file .sav/.csv" di atas → pilih slot dataset.</li>
          <li>Periksa <b>Pemetaan variabel soal</b> (misalnya variabel aktivitas fisik di file asli mungkin bernama lain). Tutorial & kunci jawaban otomatis memakai nama yang dipetakan.</li>
          <li>Perhatikan pengodean: jika file asli memakai 0/1 (bukan 1 = Yes / 2 = No), arah OR di SPSS dapat terbalik — baca label "Odds Ratio for … (A / B)".</li>
        </ol>
        <p className="text-[12px] text-[#64748b]">File .zsav (kompresi zlib) belum didukung; simpan ulang tanpa kompresi atau ekspor ke CSV.</p>
      </Card>
    </Page>
  );
}

function DatasetCard({ k }: { k: DSKey }) {
  const s = useStore();
  const ds = s.datasets[k];
  const roles = s.roles[k];
  const [open, setOpen] = useState(false);
  return (
    <Card title={<span className="flex items-center gap-2">{k === 'stroke' ? 'DataSet1 — stroke_valid' : 'DataSet2 — diabetes_cost'} {ds.simulated ? <span className="chip sim-badge">DATA SIMULASI</span> : <span className="chip bg-[#dcfce7] text-[#166534]">DATA DARI FILE</span>}</span>}>
      <p className="text-[12.5px]">{ds.fileName} · {ds.rows.length} kasus · {ds.variables.length} variabel{ds.seed ? ` · seed ${ds.seed}` : ''}. {ds.note}</p>
      <p className="text-[12.5px]">Dipakai untuk: {k === 'stroke' ? 'Soal 1, 2, 3 (nomor 1–50)' : 'Soal 4 (nomor 51–60)'}.</p>
      <div className="flex flex-wrap gap-2 mt-2">
        <button className="btn primary" onClick={() => { s.setActive(k); s.setView('data'); }}>Load {k === 'stroke' ? 'stroke_valid' : 'diabetes_cost'} sample</button>
        <button className="btn" onClick={() => { s.setActive(k); s.openDialog('generate'); }}>Generate new practice data</button>
        <button className="btn" onClick={() => { if (confirm('Reset dataset ke kondisi saat dimuat?')) s.resetDataset(k); }}>Reset dataset</button>
        <button className="btn" onClick={() => { if (confirm('Kembalikan ke data simulasi bawaan (seed default)?')) s.regenerate(k, k === 'stroke' ? 20241 : 20252, k === 'stroke' ? 200 : 150); }}>Sampel bawaan</button>
        <button className="btn" onClick={() => pickFile()}>Buka file .sav/.csv</button>
        <button className="btn" onClick={() => download(ds.fileName.replace(/\.\w+$/, '') + '.csv', datasetToCsv(ds))}>Export CSV</button>
      </div>
      <h3>Pemetaan variabel soal</h3>
      <div className="grid md:grid-cols-2 gap-2 text-[12.5px]">
        {ROLE_INFO[k].map((r) => (
          <label key={r.role} className="flex items-center gap-2">
            <span className="w-44">{r.label} <span className="text-[#64748b]">({r.kind === 'cat' ? 'kategorik' : 'numerik'})</span></span>
            <select className="field flex-1" value={roles[r.role] ?? ''} onChange={(e) => s.setRoles(k, { ...roles, [r.role as RoleKey]: e.target.value || undefined })}>
              <option value="">— pilih —</option>
              {ds.variables.map((v) => <option key={v.name} value={v.name}>{v.name}{v.label ? ` — ${v.label}` : ''}</option>)}
            </select>
          </label>
        ))}
      </div>
      <button className="text-[#1f5aa6] underline mt-2 text-[12.5px]" onClick={() => setOpen(!open)}>{open ? '▾' : '▸'} Codebook (daftar variabel)</button>
      {open && (
        <table className="t mt-2">
          <thead><tr><th>Name</th><th>Label</th><th>Measure</th><th>Values</th></tr></thead>
          <tbody>{ds.variables.map((v) => <tr key={v.name}><td><MeasureIcon m={v.measure} /> {v.name}</td><td>{v.label}</td><td>{v.measure}</td><td>{Object.entries(v.values).map(([a, b]) => `${a} = ${b}`).join(', ')}</td></tr>)}</tbody>
        </table>
      )}
    </Card>
  );
}

// ============================================================ PRACTICE & EXAM
const ESSAY_NOS = new Set([39, 40, 44, 49]);
function parseNum(s: string): number | null {
  const t = s.replace(/\s/g, '').replace(',', '.');
  if (/^<0?\.001/.test(t)) return 0.0005;
  const m = /-?\d*\.?\d+/.exec(t);
  return m ? Number(m[0]) : null;
}
function check(no: number, ans: string, b: { answer: string; num?: number; tol?: number } | undefined): boolean | null {
  if (!b || ESSAY_NOS.has(no) || !ans.trim()) return null;
  const a = ans.toLowerCase();
  if (b.num === undefined) {
    const k = b.answer.toLowerCase();
    const keys = [['fisher'], ['chi'], ['mann', 'whitney', 'u test', 'mw'], ['independent', 't-test', 't test', 'uji t'], ['pearson'], ['spearman']];
    const want = keys.find((ks) => ks.some((x) => k.includes(x)));
    if (k.includes('fisher')) return a.includes('fisher');
    if (k.includes('chi')) return a.includes('chi') && !a.includes('fisher');
    return !!want && want.some((x) => a.includes(x));
  }
  const v = parseNum(ans);
  if (v === null) return false;
  if (b.num < 0.001 && b.tol && b.tol < 0.01) return v < 0.001;
  return Math.abs(v - b.num) <= (b.tol ?? 0) + 1e-9 + (b.tol === 0 ? 0 : Math.abs(b.num) * 0.002);
}

export function ExamPage() {
  const s = useStore();
  const { blanks } = useBlanks();
  const [ans, setAns] = useState<Record<number, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [start, setStart] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [filter, setFilter] = useState<0 | 1 | 2 | 3 | 4>(0);
  useEffect(() => { if (!start || submitted) return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [start, submitted]);
  const exam = s.mode === 'exam';
  const shown = blanks.filter((b) => !filter || b.soal === filter);
  const results = shown.map((b) => check(b.no, ans[b.no] ?? '', b));
  const score = results.filter((r) => r === true).length, graded = shown.filter((b) => !ESSAY_NOS.has(b.no)).length;
  const sec = start ? Math.floor(((submitted ? now : now) - start) / 1000) : 0;
  return (
    <Page title="📝 Practice & Exam Mode" sub="Kerjakan di simulator SPSS (menu Analyze), lalu isi lembar jawaban 1–60. Kunci dihitung dari dataset aktif.">
      <ModePicker />
      <SimNotice />
      <Card>
        <div className="flex flex-wrap gap-2 items-center">
          <span>Tampilkan:</span>
          {[0, 1, 2, 3, 4].map((f) => <button key={f} className={`px-2 py-1 rounded border ${filter === f ? 'bg-[#1d3f72] text-white' : 'bg-white border-[#cbd5e1]'}`} onClick={() => setFilter(f as 0)}>{f ? `Soal ${f}` : 'Semua'}</button>)}
          <span className="flex-1" />
          {exam && (start ? <span className="chip bg-[#fee2e2] text-[#991b1b] !text-[13px]">⏱ {Math.floor(sec / 60)}:{String(sec % 60).padStart(2, '0')}</span> : <button className="btn primary" onClick={() => { setStart(Date.now()); setSubmitted(false); s.stopTutorial(); }}>Mulai ujian (timer)</button>)}
          <button className="btn primary" onClick={() => { setSubmitted(true); setNow(Date.now()); }}>Periksa jawaban</button>
          <button className="btn" onClick={() => { setAns({}); setSubmitted(false); setStart(null); }}>Kosongkan</button>
        </div>
        {submitted && <div className="mt-2 text-[14px] font-semibold">Skor: {score} / {graded} isian benar{exam && start ? ` · waktu ${Math.floor(sec / 60)} menit ${sec % 60} detik` : ''}. Nomor esai (39, 40, 44, 49) dinilai mandiri dengan membandingkan model jawaban.</div>}
        <p className="text-[12px] text-[#64748b] mt-1">Format: n (%) → cukup isi n; mean ± SD → isi mean; median (min–max) → isi median; p &lt; 0,001 boleh ditulis "&lt;0,001"; uji → nama uji. Toleransi pembulatan kecil.</p>
      </Card>
      <Card>
        <table className="t w-full">
          <thead><tr><th className="w-10">No</th><th>Isian</th><th className="w-[260px]">Jawaban Anda</th>{(submitted || !exam) && <th>Kunci {exam ? '' : '(Practice)'}</th>}</tr></thead>
          <tbody>
            {shown.map((b, i) => {
              const r = submitted ? results[i] : null;
              return (
                <tr key={b.no} className={r === true ? 'bg-[#f0fdf4]' : r === false ? 'bg-[#fef2f2]' : ''}>
                  <td><b>{b.no}</b></td>
                  <td>{exam ? b.label.replace(/ \(.*?\)$/, '') : b.label}{!exam && b.note ? <div className="text-[11px] text-[#64748b]">{b.note}</div> : null}</td>
                  <td>{ESSAY_NOS.has(b.no) ? <textarea className="field w-full h-16" value={ans[b.no] ?? ''} onChange={(e) => setAns({ ...ans, [b.no]: e.target.value })} /> : <input className="field w-full" value={ans[b.no] ?? ''} onChange={(e) => setAns({ ...ans, [b.no]: e.target.value })} />}</td>
                  {(submitted || !exam) && <td>{submitted || !exam ? <Reveal show={submitted || s.mode === 'practice'} text={ESSAY_NOS.has(b.no) ? 'Lihat Essay Answer Generator' : b.answer} /> : null} {r === true ? '✅' : r === false ? '❌' : ''}</td>}
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
    </Page>
  );
}

function Reveal({ show, text }: { show: boolean; text: string }) {
  const [o, setO] = useState(false);
  if (show && o) return <span className="font-semibold">{text}</span>;
  return <button className="text-[#1f5aa6] underline text-[12px]" onClick={() => setO(true)}>{show ? 'lihat kunci' : 'lihat kunci (Practice)'}</button>;
}

export { Requirements };
