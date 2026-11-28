// Smoke test UI end-to-end (Playwright) terhadap build satu berkas ../spss/index.html.
// Jalankan: npm run build:single && node e2e/smoke.cjs   (butuh paket `playwright` + Chromium)
const path = require('path');
const { chromium } = require('playwright');

(async () => {
  const url = 'file://' + path.resolve(__dirname, '../../spss/index.html');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push('console: ' + m.text()));
  page.on('dialog', (d) => d.accept());
  const T = (s) => `[data-tut="${s}"]`;
  const wait = (ms = 350) => page.waitForTimeout(ms);
  await page.goto(url);

  // 1. Semua halaman terbuka
  for (const v of ['tutorials', 'learn', 'practice', 'cases', 'cbt', 'progress', 'settings', 'home', 'simulator']) {
    await page.evaluate((v) => window.__jidni.getState().go(v), v);
    await wait(250);
  }
  // 2. Semua dialog dapat dibuka
  const dialogs = ['frequencies', 'descriptives', 'explore', 'crosstabs', 'qq', 'means', 'ttest1', 'ttestInd', 'ttestPaired', 'oneway', 'corr', 'partial', 'linreg', 'logistic', 'reliability', 'np2ind', 'npKind', 'np2rel', 'npKrel', 'npChisq', 'npKS', 'sortCases', 'selectCases', 'splitFile', 'weightCases', 'duplicates', 'compute', 'recodeDiff', 'recodeSame', 'autoRecode', 'find', 'gotoCase', 'gotoVar', 'variablesInfo', 'openCase', 'about', 'samplesize', 'testChooser'];
  for (const d of dialogs) {
    await page.evaluate((d) => window.__jidni.getState().openDialog(d), d);
    await wait(80);
    if (!(await page.$(T('dlg:' + d)))) errors.push('dialog tidak tampil: ' + d);
    await page.evaluate(() => window.__jidni.getState().closeDialog());
  }
  // 3. Alur Independent-Samples T Test lewat menu & dialog (dataset B)
  await page.evaluate(() => window.__jidni.getState().go('tutorials'));
  await page.click(T('tut:ttest-ind')); await wait();
  await page.click(T('menu:Analyze')); await page.click(T('mi:Analyze>Compare Means')); await wait();
  await page.click(T('mi:Analyze>Compare Means>Independent-Samples T Test...')); await wait();
  await page.click(T('src:ttestInd:hb')); await page.click(T('mv:ttestInd:vars'));
  await page.click(T('src:ttestInd:jk')); await page.click(T('mv:ttestInd:group'));
  await page.click(T('btn:ttestInd:Define Groups...'));
  await page.fill(T('inp:ttestInd:g1'), '1'); await page.fill(T('inp:ttestInd:g2'), '2');
  await page.click(T('btn:ttestInd.define:Continue')); await wait();
  await page.click(T('btn:ttestInd:OK')); await wait(800);
  const v = await page.evaluate(() => window.__jidni.getState().output.at(-1).items.find((i) => i.key === 'ttest.independent').values);
  if (Math.abs(v.p - 0.013) > 0.0005) errors.push('p t-test tidak sesuai e-book: ' + v.p);

  await browser.close();
  if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
  console.log('Smoke test OK — semua halaman, dialog, dan alur t-test berjalan (p = ' + v.p.toFixed(3) + ').');
})();
