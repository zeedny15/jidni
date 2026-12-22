// usage: node tools/shots.cjs out.jpg '[{shot},...]' [w h]   -> contact sheet from the studio page
const { chromium } = require('playwright'); const fs = require('fs')
;(async () => { const [, , out, js, w = 520, h = 680] = process.argv; const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const p = await b.newPage({ viewport: { width: +w, height: +h } })
  p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 1500))); p.on('pageerror', (e) => console.log('PE', e.message))
  await p.goto(`http://localhost:5173/studio.html?w=${w}&h=${h}`); await p.waitForFunction('window.ready', null, { timeout: 60000 }); const L = JSON.parse(js); let i = 0
  for (const s of L) { await p.evaluate((s) => window.shot(s), s); await p.screenshot({ path: `${out}.${i++}.png` }) } await b.close() })()
