// node tools/lab.cjs <id> '[{...}]' → lab_<id>N.png
const { chromium } = require('playwright')
;(async () => { const [, , id, js, w = 640, h = 640] = process.argv, S = process.env.OUT || '/tmp/claude-0/s/524467008904/scratchpad/', b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: +w, height: +h } })
  p.on('console', (m) => { const t = m.text(); if (!/GPU stall|GL Driver|vite\]/.test(t)) console.log(t.slice(0, 900)) }); p.on('pageerror', (e) => console.log('PE', e.message, (e.stack || '').slice(0, 400)) || process.exit(1)); await p.goto('http://127.0.0.1:5173/lab.html?id=' + id); await p.waitForFunction('window.ready', null, { timeout: 60000 }); let i = 0
  for (const o of JSON.parse(js)) { console.log(JSON.stringify(await p.evaluate((o) => window.go(o), o))); await p.screenshot({ path: `${S}lab_${id}${i++}.png` }) } await b.close() })()
