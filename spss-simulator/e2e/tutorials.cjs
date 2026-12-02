// Menjalankan tutorial klik-demi-klik secara otomatis: tiap langkah diklik sesuai elemen yang disorot.
// Jalankan: npm run build:single && node e2e/tutorials.cjs [id ...]
const path = require('path');
const { chromium } = require('playwright');
const INPUT = { 'inp:glmRM:factorName': 'waktu', 'inp:glmRM:nLevels': '3', 'inp:km:event': '1', 'inp:cox:event': '1', 'inp:roc:stateValue': '1' };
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
      if (info.end) { done = true; break; }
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
      if (info.target in INPUT) await page.fill(sel, INPUT[info.target]);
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
