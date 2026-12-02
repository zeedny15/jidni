// Menjalankan tutorial klik-demi-klik secara otomatis: tiap langkah diklik sesuai elemen yang disorot.
// Jalankan: npm run build:single && node e2e/tutorials.cjs [id ...]
const path = require('path');
const { chromium } = require('playwright');
const INPUT = { 'inp:glmRM:factorName': 'waktu', 'inp:glmRM:nLevels': '3', 'inp:km:event': '1', 'inp:cox:event': '1', 'inp:roc:stateValue': '1' };
const T = (x) => `[data-tut="${x}"]`;
const rule = (lo, hi, nv) => async (p) => { await p.fill(T('inp:recodeDiff:lo'), lo); await p.fill(T('inp:recodeDiff:hi'), hi); await p.fill(T('inp:recodeDiff:new'), nv); await p.click(T('btn:recodeDiff:Add')); };
const groups = (dlg, a, b, ka = 'g1', kb = 'g2') => async (p) => { await p.fill(T(`inp:${dlg}:${ka}`), a); await p.fill(T(`inp:${dlg}:${kb}`), b); };
const pair = (dlg, x, y) => async (p) => { await p.click(T(`src:${dlg}:${x}`)); await p.click(T(`src:${dlg}:${y}`), { modifiers: ['Control'] }); await p.click(T(`mv:${dlg}:pairs`)); };
// Langkah yang butuh ketikan/pemilihan khusus (berdasarkan judul langkah)
const SCRIPT = {
  'Beri nama variabel baru': async (p) => { await p.fill(T('inp:recodeDiff:name'), 'kat_pre'); await p.click(T('btn:recodeDiff:Change')); },
  'Tambah aturan 80 thru 100 → 1': rule('80', '100', '1'),
  'Tambah aturan 60 thru 79,99 → 2': rule('60', '79.99', '2'),
  'LOWEST through 59,99 → 3': async (p) => { await p.fill(T('inp:recodeDiff:lowest'), '59.99'); await p.fill(T('inp:recodeDiff:new'), '3'); await p.click(T('btn:recodeDiff:Add')); },
  'Beri Value Labels': async (p) => { await p.evaluate(() => { const s = window.__jidni.getState(); const v = s.dataset.variables.find((x) => x.name === 'kat_pre'); s.commit({ ...s.dataset, variables: s.dataset.variables.map((x) => (x === v ? { ...x, values: [{ value: 1, label: 'Baik' }, { value: 2, label: 'Sedang' }, { value: 3, label: 'Buruk' }] } : x)) }); }); },
  'Isi Group 1 = 1 dan Group 2 = 2': groups('ttestInd', '1', '2'),
  'Group 1 = 1, Group 2 = 2': groups('np2ind', '1', '2'),
  'Minimum 1, Maximum 3': groups('npKind', '1', '3', 'min', 'max'),
  'Pilih Spearman': async (p) => { await p.click(T('chk:corr:pearson')); await p.click(T('chk:corr:spearman')); },
  "Pilih Kendall's tau-b": async (p) => { await p.click(T('chk:corr:pearson')); await p.click(T('chk:corr:kendall')); },
  'Target Variable: TOTAL': async (p) => { await p.fill(T('inp:compute:target'), 'TOTAL'); },
  'Numeric Expression': async (p) => { await p.fill(T('inp:compute:expr'), 'P1 + P2 + P3 + P4 + P5 + P6'); },
  'Masukkan P1–P6 dan TOTAL': async (p) => { for (const n of ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'TOTAL']) await p.dblclick(T(`src:corr:${n}`)); },
  'Masukkan P1–P6 ke Items': async (p) => { for (const n of ['P1', 'P2', 'P3', 'P4', 'P5', 'P6']) await p.dblclick(T(`src:reliability:${n}`)); },
};
const PAIRS = { 'ttest-paired': ['ttestPaired', 'hb_sebelum', 'hb_sesudah'], wilcoxon: ['np2rel', 'crp_sebelum', 'crp_sesudah'] };

(async () => {
  const ids = process.argv.slice(2).length ? process.argv.slice(2) : ['recode', 'cleaning', 'frequencies', 'normality', 'ttest-ind', 'ttest-paired', 'anova', 'mannwhitney', 'wilcoxon', 'kruskal', 'chisquare', 'fisher', 'pearson', 'spearman', 'kendall', 'multireg', 'logistic', 'validity', 'reliability', 'glm-twoway', 'glm-rm', 'factor-analysis', 'km', 'cox', 'roc'];
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('dialog', (d) => d.accept());
  await page.goto('file://' + path.resolve(__dirname, '../../spss/index.html'));
  for (const id of ids) {
    // mulai dari laman Materi Tutorial SPSS, seperti pengguna
    const key = { frequencies: 'univariat', normality: 'univariat', 'ttest-ind': 'bivariat-beda', 'ttest-paired': 'bivariat-beda', anova: 'bivariat-beda', mannwhitney: 'bivariat-beda', wilcoxon: 'bivariat-beda', kruskal: 'bivariat-beda', chisquare: 'bivariat-kategorik', fisher: 'bivariat-kategorik', pearson: 'bivariat-korelasi', spearman: 'bivariat-korelasi', kendall: 'bivariat-korelasi', multireg: 'multivariat-regresi', logistic: 'multivariat-regresi', validity: 'instrumen', reliability: 'instrumen', recode: 'persiapan', cleaning: 'persiapan', 'glm-twoway': 'multivariat-glm', 'glm-rm': 'multivariat-glm', 'factor-analysis': 'instrumen', km: 'survival', cox: 'survival', roc: 'diagnostik' }[id];
    await page.evaluate((k) => window.__jidni.getState().go('materi', { simKey: k }), key);
    await page.waitForTimeout(250);
    await page.click(`[data-tut="materi:tut:${id}"]`);
    await page.waitForTimeout(450);
    let guard = 0, done = false, miss = 0;
    while (guard++ < 200) {
      const info = await page.evaluate((id) => {
        const s = window.__jidni.getState();
        if (!s.tutorial) return { end: true };
        const t = window.__jidniTutorials.find((x) => x.id === id);
        const st = t.steps[s.tutorial.step];
        const target = typeof st.target === 'function' ? st.target(s) : st.target;
        return { step: s.tutorial.step, n: t.steps.length, target, hasCheck: !!st.check, title: st.title };
      }, id);
      if (info.end || await page.$('[aria-label="Tutorial selesai"]')) { done = true; break; }
      if (process.env.DBG) console.log(id, info.step, info.title, info.target);
      const sel = info.target ? `[data-tut="${info.target}"]` : null;
      if (!info.hasCheck) {
        // langkah membaca output → Next / Selesai
        const btn = await page.$('.tut-card button.primary');
        if (btn && !(await btn.isVisible() && await btn.evaluate((b) => { const r = b.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth; }))) { const box = await page.evaluate(() => document.querySelector('.tut-card').getBoundingClientRect().toJSON()); errors.push(`${id}: kartu tutorial di luar layar pada "${info.title}" ${JSON.stringify(box)}`); await page.screenshot({ path: '/tmp/claude-0/-home-user-jidni/8a25cb29-c0d2-5cf9-abba-07a4f791a405/scratchpad/tutfail.png' }); break; }
        if (!btn) { errors.push(`${id}: tombol Next tidak ada pada "${info.title}"`); break; }
        await btn.click(); await page.waitForTimeout(150);
        if (info.step === info.n - 1) { done = true; break; }
        continue;
      }
      if (sel && !(await page.$(sel))) { if (++miss > 4) { errors.push(`${id}: target tidak ditemukan pada langkah ${info.step + 1} "${info.title}" (${info.target})`); break; } await page.waitForTimeout(900); continue; }
      miss = 0;
      if (!sel) { errors.push(`${id}: target tidak ditemukan pada langkah ${info.step + 1} "${info.title}" (${info.target})`); break; }
      const scripted = SCRIPT[info.title];
      if (scripted) { await scripted(page, id); await page.waitForTimeout(300); continue; }
      if (info.target.startsWith('dlg:')) {
        // langkah "centang beberapa opsi": centang semua kotak di dialog itu; bila belum cukup, lanjut dengan Next
        for (const cb of await page.$$(sel + ' input[type=checkbox]:not(:checked)')) await cb.click();
        await page.waitForTimeout(400);
        const still = await page.evaluate((st) => window.__jidni.getState().tutorial?.step === st, info.step);
        if (still) await page.click('.tut-card button.primary');
      } else if (info.target.startsWith('srcbox:') && PAIRS[id]) {
        await pair(...PAIRS[id])(page);
      } else if (info.target.startsWith('srcbox:') && info.target !== 'srcbox:factor') {
        await page.click('.tut-card button.primary');
      } else if (info.target.startsWith('chk:') && await page.$(sel + ' input[type=checkbox]:checked')) {
        await page.waitForTimeout(500); // sudah tercentang (bawaan dialog): langkah lolos sendiri
      } else if (info.target in INPUT) await page.fill(sel, INPUT[info.target]);
      else if (info.target === 'srcbox:factor') {
        await page.click('[data-tut="src:factor:P1"]'); await page.click('[data-tut="src:factor:P8"]', { modifiers: ['Shift'] }); await page.click('[data-tut="mv:factor:vars"]');
      } else await page.click(sel);
      await page.waitForTimeout(300);
    }
    const out = await page.evaluate(() => { const g = window.__jidni.getState().output.at(-1); return g ? g.procedure + ' :: ' + g.items.map((i) => (i.key || i.title) + (i.text ? '=' + i.text.slice(0, 80) : '')).join(' / ') : ''; });
    if (!done) errors.push(`${id}: tutorial tidak sampai selesai`);
    console.log(`${id}: ${done ? 'selesai' : 'GAGAL'} — output terakhir: ${out}`);
    await page.evaluate(() => { const s = window.__jidni.getState(); s.stopTutorial(); s.closeDialog(); });
  }
  await browser.close();
  if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
  console.log('Semua tutorial klik-demi-klik berjalan sampai selesai.');
})();
