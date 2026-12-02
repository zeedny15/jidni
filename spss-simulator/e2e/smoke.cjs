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
  for (const v of ['tutorials', 'learn', 'practice', 'cases', 'materi', 'cbt', 'progress', 'settings', 'home', 'simulator']) {
    await page.evaluate((v) => window.__jidni.getState().go(v), v);
    await wait(250);
  }
  // 2. Semua dialog dapat dibuka
  const dialogs = ['frequencies', 'descriptives', 'explore', 'crosstabs', 'qq', 'means', 'ttest1', 'ttestInd', 'ttestPaired', 'oneway', 'corr', 'partial', 'linreg', 'logistic', 'reliability', 'np2ind', 'npKind', 'np2rel', 'npKrel', 'npChisq', 'npKS', 'sortCases', 'selectCases', 'splitFile', 'weightCases', 'duplicates', 'compute', 'recodeDiff', 'recodeSame', 'autoRecode', 'find', 'gotoCase', 'gotoVar', 'variablesInfo', 'openCase', 'about', 'samplesize', 'testChooser',
    'glmUni', 'km', 'cox', 'roc', 'factor', 'kmeans', 'curvefit', 'npBinom', 'npRuns', 'caseSummaries', 'codebook', 'countValues', 'rankCases', 'visualBin', 'replaceMissing', 'transpose', 'aggregate', 'defineProps', 'datasets', 'fileComments', 'chartBuilder', 'syntaxRef'];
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

  // 4. Kaplan-Meier lewat menu (dataset SIMULASI X2)
  await page.evaluate(() => { const s = window.__jidni.getState(); s.go('simulator'); });
  await page.evaluate(() => window.__jidni.getState().openDialog('openCase'));
  await page.evaluate(() => window.__jidni.getState().closeDialog());
  await page.evaluate(() => { const st = window.__jidni.getState(); st.replaceDataset(window.__jidniLoad('X2')); });
  await wait();
  await page.click(T('menu:Analyze')); await page.click(T('mi:Analyze>Survival')); await wait();
  await page.click(T('mi:Analyze>Survival>Kaplan-Meier...')); await wait();
  await page.click(T('src:km:waktu')); await page.click(T('mv:km:time'));
  await page.click(T('src:km:status')); await page.click(T('mv:km:status'));
  await page.click(T('btn:km:Define Event...')); await page.fill(T('inp:km:event'), '1');
  await page.click(T('btn:km.event:Continue')); await wait();
  await page.click(T('src:km:terapi')); await page.click(T('mv:km:factor'));
  await page.click(T('btn:km:OK')); await wait(800);
  const lr = await page.evaluate(() => window.__jidni.getState().output.at(-1).items.find((i) => i.key === 'km.logrank')?.values);
  if (!lr || Math.abs(lr['Log Rank (Mantel-Cox)'] - 0.0435) > 0.0005) errors.push('Log rank KM tidak sesuai: ' + JSON.stringify(lr));
  // 5. Repeated measures: Define → main dialog
  await page.evaluate(() => window.__jidni.getState().openDialog('glmRM'));
  await wait(100);
  if (!(await page.$(T('dlg:glmRM.define')))) errors.push('Dialog Define Factor(s) RM tidak tampil');
  await page.evaluate(() => window.__jidni.getState().closeDialog());
  // 6. Syntax Editor: ketik & jalankan
  await page.evaluate(() => window.__jidni.getState().setUI({ win: 'syntax' }));
  await wait();
  await page.fill(T('syn:editor'), "COMPUTE usia10 = usia / 10.\nVARIABLE LABELS usia10 'Usia per dekade'.\nDESCRIPTIVES VARIABLES=usia10\n  /STATISTICS=MEAN STDDEV.\nROC waktu BY status (1) /PRINT=SE.");
  await page.click(T('syn:runAll')); await wait(800);
  const st = await page.evaluate(() => { const s = window.__jidni.getState(); return { hasVar: s.dataset.variables.some((v) => v.name === 'usia10'), procs: s.output.slice(-3).map((g) => g.procedure) }; });
  if (!st.hasVar || !st.procs.includes('Descriptives') || !st.procs.includes('ROC Curve')) errors.push('Syntax run gagal: ' + JSON.stringify(st));
  // 7. Output: pivot & hide item
  await page.evaluate(() => window.__jidni.getState().setUI({ win: 'output' }));
  await wait();
  const ok7 = await page.evaluate(() => { const s = window.__jidni.getState(); const g = s.output.at(-1); const t = g.items.find((i) => i.kind === 'table'); s.patchOutput(g.id, t.id, { hidden: true }); return window.__jidni.getState().output.at(-1).items.find((i) => i.id === t.id).hidden === true; });
  if (!ok7) errors.push('Hide output item gagal');
  // 8. Simpan .sav memicu unduhan
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 5000 }).catch(() => null), page.evaluate(() => window.__jidniActions.exportSAV())]);
  if (!dl || !/\.sav$/.test(dl.suggestedFilename())) errors.push('Export .sav tidak menghasilkan unduhan');

  // 9. Lobi → Simulasi utama → Materi: setiap simulasi dapat dibuka dan contoh output tampil
  await page.evaluate(() => window.__jidni.getState().go('home')); await wait();
  await page.click(T('home:simulasi')); await wait();
  if (!(await page.$(T('simgroup:1')))) errors.push('Halaman Tutorial SPSS tidak tampil');
  if ((await page.$$('[data-tut^="simtut:"]')).length < 25) errors.push('Tombol tutorial di Tutorial SPSS kurang dari 25');
  await page.click(T('simmateri:3')); await wait();
  for (let n = 1; n <= 10; n++) {
    await page.click(T('materi:nav:' + n)); await wait(150);
    const btn = await page.$('[data-tut^="materi:show:"]');
    if (!btn) { errors.push('Materi ' + n + ' tanpa contoh'); continue; }
    await btn.click(); await wait(250);
    if (!(await page.$('table.pivot caption'))) errors.push('Output contoh materi ' + n + ' tidak tampil');
  }

  await browser.close();
  if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
  console.log('Smoke test OK — halaman, ' + dialogs.length + ' dialog, alur t-test (p = ' + v.p.toFixed(3) + '), Kaplan-Meier, Syntax Editor, Output, dan .sav berjalan.');
})();
