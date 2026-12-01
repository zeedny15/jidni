import { useStore } from '../../store';
import { fmtNum, fmtP } from '../../analysis/output';
import { loadCase } from '../../data/datasets';

export default function SettingsPage() {
  const s = useStore((x) => x.settings);
  const set = useStore((x) => x.setSettings);
  const row = (label: string, ctl: React.ReactNode, hint?: string) => (
    <div className="grid md:grid-cols-[260px_1fr] gap-2 py-2 border-b items-center"><div className="text-[13px] font-semibold">{label}{hint && <div className="text-[11.5px] font-normal text-gray-500">{hint}</div>}</div><div className="text-[13px]">{ctl}</div></div>
  );
  return (
    <div className="page">
      <h1 className="text-[22px] font-bold text-[#163f6b]">⚙️ Settings (Edit → Options)</h1>
      <div className="card p-4 mt-3">
        {row('Tanda desimal', <div className="flex gap-4"><label><input type="radio" checked={s.decimal === ','} onChange={() => set({ decimal: ',' })} /> Koma (0,05) — SPSS bahasa Indonesia</label><label><input type="radio" checked={s.decimal === '.'} onChange={() => set({ decimal: '.' })} /> Titik (0.05)</label></div>, 'Berlaku untuk output, Data View, dan input sel.')}
        {row('Nol di depan desimal', <label><input type="checkbox" checked={s.leadingZero} onChange={(e) => set({ leadingZero: e.target.checked })} /> Tampilkan 0,013 (bukan ,013 seperti SPSS default)</label>)}
        {row('Output Labels (variabel)', <select className="inp" value={s.varDisplay ?? 'labels'} onChange={(e) => set({ varDisplay: e.target.value as 'labels' })}><option value="labels">Labels</option><option value="names">Names</option><option value="both">Labels and Names</option></select>, 'Setara Edit → Options → Output → Outline/Pivot Table Labeling di SPSS.')}
        {row('Tampilan Sig. sangat kecil', <div className="flex gap-4"><label><input type="radio" checked={s.pStyle === 'lt'} onChange={() => set({ pStyle: 'lt' })} /> {fmtP(0.00001, s)} (dianjurkan)</label><label><input type="radio" checked={s.pStyle === 'spss'} onChange={() => set({ pStyle: 'spss' })} /> {fmtNum(0, 3, s)} (gaya SPSS)</label></div>, 'Kalimat laporan selalu memakai p < 0,001.')}
        {row('Tingkat signifikansi (α)', <select className="inp" value={s.alpha} onChange={(e) => set({ alpha: Number(e.target.value) })}><option value={0.05}>0,05</option><option value={0.01}>0,01</option><option value={0.1}>0,10</option></select>, 'Dipakai Interpretation Assistant & sorotan sel Sig.')}
        {row('Ukuran huruf', <input type="range" min={0.85} max={1.3} step={0.05} value={s.fontScale} onChange={(e) => set({ fontScale: Number(e.target.value) })} />, `${Math.round(s.fontScale * 100)}%`)}
        {row('Daftar variabel di dialog', <label><input type="checkbox" checked={s.showLabelsInLists} onChange={(e) => set({ showLabelsInLists: e.target.checked })} /> Tampilkan label [nama] (bukan hanya nama)</label>)}
        {row('Output Viewer', <label><input type="checkbox" checked={s.autoOpenOutput} onChange={(e) => set({ autoOpenOutput: e.target.checked })} /> Buka Output Viewer otomatis setelah analisis</label>)}
        {row('Interpretation Assistant', <label><input type="checkbox" checked={s.showInterp} onChange={(e) => set({ showInterp: e.target.checked })} /> Tampilkan panel penjelasan otomatis</label>)}
        {row('Reset', <div className="flex gap-2 flex-wrap">
          <button type="button" className="btn" onClick={() => confirm('Hapus seluruh progres belajar?') && useStore.getState().setProgress(() => ({ chapters: {}, tutorials: {}, practice: {}, cbt: [] }))}>Reset progres</button>
          <button type="button" className="btn" onClick={() => { if (confirm('Kembalikan dataset ke contoh A dan hapus output?')) { useStore.getState().replaceDataset(loadCase('A')); useStore.getState().clearOutput(); } }}>Reset dataset & output</button>
        </div>)}
      </div>
      <div className="text-[12px] text-gray-500 mt-3">Bahasa antarmuka: menu & istilah SPSS dalam bahasa Inggris (seperti SPSS asli); penjelasan dalam bahasa Indonesia.</div>
    </div>
  );
}
