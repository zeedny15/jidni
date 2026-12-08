import { useStore } from '../store';
import { readSav } from '../lib/sav';
import { csvToDataset } from '../lib/csv';

/** Buka pemilih file (.sav/.csv), lalu tanyakan slot dataset tujuan lewat dialog. */
export function pickFile() {
  const inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = '.sav,.csv,.tsv,.txt';
  inp.onchange = async () => {
    const f = inp.files?.[0];
    if (!f) return;
    const s = useStore.getState();
    try {
      const ds = /\.sav$/i.test(f.name) ? readSav(await f.arrayBuffer(), f.name) : csvToDataset(await f.text(), f.name);
      const guess = /diab|gluc|cost/i.test(f.name) && !/stroke/i.test(f.name) ? 'diabetes' : 'stroke';
      s.openDialog('import', { ds, guess });
    } catch (e) {
      s.notify(`Gagal membaca ${f.name}: ${(e as Error).message}`, 'error');
    }
  };
  inp.click();
}
