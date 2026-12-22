// node tools/world.cjs out '[{...}]' [w h] [quality]
const { chromium } = require('playwright')
;(async () => { const [, , out, js, w = 1280, h = 720, q = 'high'] = process.argv, S = process.env.OUT || '/tmp/claude-0/s/524467008904/scratchpad/'
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: +w, height: +h } })
  p.on('console', (m) => { const t = m.text(); if (!/GPU stall|GL Driver/.test(t)) console.log(t.slice(0, 1200)) }); p.on('pageerror', (e) => console.log('PE', e.message, (e.stack || '').slice(0, 500)))
  await p.goto('http://localhost:5173/world.html?q=' + q); await p.waitForFunction('window.ready', null, { timeout: 170000 }); const L = JSON.parse(js); let i = 0
  for (const o of L) { console.log(JSON.stringify(await p.evaluate((o) => window.go(o), o))); await p.screenshot({ path: S + out + i++ + '.png', timeout: 120000 }) } await b.close() })()
