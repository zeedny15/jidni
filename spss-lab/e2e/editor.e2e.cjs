const { chromium } = require('playwright');
const OUT = require('os').tmpdir() + '/';
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await p.goto('http://localhost:4173/');
  await p.evaluate(() => localStorage.clear()); await p.reload();
  // Guided crosstabs: screenshot with dialog + highlight
  await p.evaluate(() => { const s = window.__lab.getState(); s.setMode('guided'); s.startTutorial('soal2-active'); s.setActive('stroke'); s.setView('data'); });
  await p.waitForTimeout(500);
  await p.locator('[data-tutor="menu:Analyze"]').dispatchEvent('mousedown');
  await p.locator('[data-tutor="menu:Analyze/Descriptive Statistics"]').hover();
  await p.waitForTimeout(300);
  await p.screenshot({ path: OUT + '10-menu.png' });
  await p.locator('[data-tutor="menu:Analyze/Descriptive Statistics/Crosstabs..."]').dispatchEvent('mousedown');
  await p.waitForTimeout(500);
  await p.screenshot({ path: OUT + '11-dialog.png' });
  await p.evaluate(() => window.__lab.getState().stopTutorial());
  await p.evaluate(() => window.__lab.getState().closeDialog());
  // Edit data: type in a cell
  await p.locator('[data-cell="0-3"]').click();
  await p.keyboard.type('99'); await p.keyboard.press('Enter');
  const v = await p.evaluate(() => window.__lab.getState().datasets.stroke.rows[0][3]);
  console.log('edited age row1 =', v);
  // copy-paste block
  await p.locator('[data-cell="0-1"]').click();
  await p.locator('[data-cell="1-2"]').click({ modifiers: ['Shift'] });
  await p.keyboard.press('Control+c');
  const clip = await p.evaluate(() => navigator.clipboard.readText());
  console.log('clipboard', JSON.stringify(clip));
  await p.locator('[data-cell="205"]').count();
  // paste at new rows at end
  await p.evaluate(() => navigator.clipboard.writeText('1\t2\n3\t1'));
  await p.locator('[data-cell="200-1"]').click();
  await p.keyboard.press('Control+v');
  const n = await p.evaluate(() => window.__lab.getState().datasets.stroke.rows.length);
  console.log('rows after paste', n, await p.evaluate(() => JSON.stringify(window.__lab.getState().datasets.stroke.rows.slice(200))));
  // run frequencies directly via dialog API and check that result reflects data (N=202)
  await p.evaluate(() => { const s = window.__lab.getState(); s.remember('freq', { vars: ['gender'], table: true }); s.openDialog('frequencies'); });
  await p.locator('[data-tutor="freq:btn:OK"]').click();
  await p.waitForTimeout(300);
  const txt = await p.locator('.out-pane').innerText();
  console.log('freq has Total 202:', /Total\s+202/.test(txt));
  // reset dataset
  await p.evaluate(() => window.__lab.getState().resetDataset('stroke'));
  console.log('rows after reset', await p.evaluate(() => window.__lab.getState().datasets.stroke.rows.length));
  await p.screenshot({ path: OUT + '12-stale.png' });
  // import .sav through file chooser
  await p.evaluate(() => window.__lab.getState().setView('library'));
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('button:has-text("Buka file .sav/.csv")')]);
  await fc.setFiles(require('path').join(__dirname, '../tests/c.sav'));
  await p.waitForTimeout(400);
  await p.screenshot({ path: OUT + '13-import.png' });
  await p.click('.dlg button:has-text("OK")');
  console.log('imported vars', await p.evaluate(() => window.__lab.getState().datasets.stroke.variables.map(v=>v.name).join(',')), 'sim?', await p.evaluate(() => window.__lab.getState().datasets.stroke.simulated));
  // regenerate back
  await p.evaluate(() => window.__lab.getState().regenerate('stroke', 20241, 200));
  // exam check
  await p.evaluate(() => { const s = window.__lab.getState(); s.setMode('exam'); s.setView('exam'); });
  await p.waitForTimeout(300);
  const key = await p.evaluate(() => 1);
  const inputs = p.locator('table.t input.field');
  await inputs.nth(0).fill('62'); await inputs.nth(1).fill('83');
  await p.click('button:has-text("Periksa jawaban")');
  await p.waitForTimeout(200);
  console.log((await p.locator('text=Skor:').innerText()));
  await p.screenshot({ path: OUT + '14-exam.png' });
  // decision guide clicks
  await p.evaluate(() => window.__lab.getState().setView('guide'));
  await p.click('button:has-text("Dua variabel NUMERIK")'); await p.click('button:has-text("Salah satu / keduanya")');
  await p.screenshot({ path: OUT + '15-guide.png' });
  // compute variable
  await p.evaluate(() => { const s = window.__lab.getState(); s.setView('data'); s.openDialog('compute'); });
  await p.fill('input[placeholder="mis. ln_cost"]', 'ln_cost'); await p.fill('textarea', 'LN(cost)');
  await p.click('.dlg button:has-text("OK")');
  console.log('vars', await p.evaluate(() => window.__lab.getState().datasets.stroke.variables.map(v=>v.name).join(',')), await p.evaluate(() => window.__lab.getState().datasets.stroke.rows[0].slice(-2)));
  console.log('ERRORS', errs.length, errs.slice(0, 10).join('\n'));
  await b.close();
})();
