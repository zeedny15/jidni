const { chromium } = require('playwright');
const OUT = require('os').tmpdir() + '/';
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await p.goto('http://localhost:4173/');
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.screenshot({ path: OUT + '01-dashboard.png' });
  const tuts = ['soal1-freq', 'soal1-age', 'soal2-gender', 'soal2-active', 'soal2-smoker', 'soal2-diabetes', 'soal3-cost', 'soal3-age', 'soal4-glucose', 'soal4-age'];
  for (const tid of tuts) {
    await p.evaluate((t) => { const s = window.__lab.getState(); s.setMode('guided'); s.startTutorial(t); }, tid);
    let guard = 0;
    while (guard++ < 80) {
      const st = await p.evaluate(() => { const t = window.__lab.getState().tutor; if (!t) return null; const s = t.steps[t.step]; return { done: t.done, step: t.step, kind: s.kind || 'action', target: s.target, click: s.click, correct: s.quiz?.correct }; });
      if (!st || st.done) break;
      if (st.kind === 'read') { await p.click('button:has-text("Lanjut ▶")'); }
      else if (st.kind === 'quiz') { await p.locator('.fixed button.text-left').nth(st.correct).click(); await p.click('button:has-text("Lanjut ▶")'); }
      else {
        const sel = `[data-tutor="${st.target}"]`;
        const el = p.locator(sel).last();
        if (await el.count() === 0) { console.log('MISSING target', tid, st.step, st.target); break; }
        if (st.target.includes(':field:')) {
          const m = /Group \d (?:dengan kode |= )(\d+)/.exec(st.click.replace(/\*\*/g, ''));
          await el.fill(m ? m[1] : '1');
        } else if (st.target.startsWith('menu:') && st.target.split('/').length > 1 && !/\.\.\.$/.test(st.target)) {
          await el.hover(); await el.dispatchEvent('mousedown');
        } else if (st.target.startsWith('menu:')) {
          await el.dispatchEvent('mousedown');
        } else if (st.target.includes(':chk:')) {
          const want = !st.click.includes('TIDAK');
          if ((await el.locator('input').isChecked()) !== want) await el.locator('input').click();
        } else if (st.target.includes(':radio:')) {
          await el.locator('input').click();
        } else {
          await el.dispatchEvent('mousedown'); await el.click();
        }
      }
      await p.waitForTimeout(320);
      const after = await p.evaluate(() => window.__lab.getState().tutor?.step);
      if (after === st.step && st.kind === 'action') { const t2 = await p.evaluate(() => window.__lab.getState().tutor?.done); if (!t2) { console.log('STUCK', tid, st.step, st.target); await p.screenshot({ path: OUT + `stuck-${tid}.png` }); break; } }
    }
    const fin = await p.evaluate(() => window.__lab.getState().tutor);
    console.log(tid, fin?.done ? 'DONE' : 'NOT DONE', 'steps', fin?.steps.length);
    if (tid === 'soal2-active') await p.screenshot({ path: OUT + '02-output-crosstabs.png' });
    if (tid === 'soal3-cost') await p.screenshot({ path: OUT + '03-output-mw.png' });
  }
  const status = await p.evaluate(() => window.__lab.getState().status);
  console.log('status', JSON.stringify(status));
  await p.evaluate(() => window.__lab.getState().stopTutorial());
  for (const v of ['soal2', 'essay', 'exam', 'guide', 'library', 'bank', 'soal1', 'soal3', 'soal4', 'tutorial', 'analyze']) {
    await p.evaluate((x) => window.__lab.getState().setView(x), v);
    await p.waitForTimeout(200);
    await p.screenshot({ path: OUT + `v-${v}.png` });
  }
  await p.evaluate(() => { const s = window.__lab.getState(); s.setActive('stroke'); s.setView('data'); });
  await p.screenshot({ path: OUT + 'v-data.png' });
  await p.evaluate(() => { const s = window.__lab.getState(); s.setDataTab('variable'); });
  await p.screenshot({ path: OUT + 'v-varview.png' });
  console.log('ERRORS', errs.length, errs.slice(0, 10).join('\n'));
  await b.close();
})();
