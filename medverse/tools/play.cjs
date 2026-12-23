// node tools/play.cjs out.json-steps...  Drives the real game page and takes pictures. Dev only.
const { chromium } = require('playwright'), S = process.env.SCR || '/tmp/claude-0/s/524467008904/scratchpad', fs = require('fs')
;(async () => {
  const [name, vp, ...steps] = process.argv.slice(2), [w, h, touch] = vp.split('x').map(Number), b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), c = await b.newContext({ deviceScaleFactor: +(process.env.DPR || 1), viewport: { width: w, height: h }, hasTouch: !!touch, isMobile: !!touch }), p = await c.newPage(), errs = []; if (process.env.SAFE) { const [top, right, bottom, left] = process.env.SAFE.split(',').map(Number), q = await c.newCDPSession(p); await q.send('Emulation.setSafeAreaInsetsOverride', { insets: { top, right, bottom, left } }) }
  p.on('pageerror', (e) => { errs.push(String(e)); console.log('PAGEERR', String(e).slice(0, 400)) }); p.on('console', (m) => { if (m.type() === 'error') console.log('ERR', m.text().slice(0, 400)) })
  await p.goto(`${process.env.URL || 'http://127.0.0.1:5173/'}?test&q=${process.env.Q || 'low'}`); const t0 = Date.now()
  await p.waitForFunction(() => window.S && (S.getState().screen === 'title' || S.getState().load.err), null, { timeout: 170000, polling: 500 }); console.log('boot', Date.now() - t0, await p.evaluate(() => S.getState().load.err || 'ok'))
  await p.evaluate(() => { G.dev = true; G.E.dyn = false; G.E.stop(); window.run = (n = 20, dt = 1 / 30) => { for (let i = 0; i < n; i++) { G.E.step(dt); G.E.onFrame?.(dt) } G.E.draw(dt); G.E.draw(dt) } })
  let i = 0
  for (const s of steps) { try { if (s.startsWith('shot')) { const n = +s.slice(4) || 20; await p.waitForTimeout(700); await p.evaluate((n) => run(n), n); await p.waitForTimeout(600); await p.screenshot({ path: `${S}/${name}${i++}.png` }) } else if (s.startsWith('click:')) await p.getByText(s.slice(6), { exact: false }).first().click({ timeout: 5000 }); else if (s.startsWith('key:')) await p.keyboard.press(s.slice(4)); else if (s.startsWith('wait:')) await p.waitForTimeout(+s.slice(5)); else { const r = await p.evaluate(s); if (r !== undefined && r !== null) console.log(JSON.stringify(r)) } } catch (e) { console.log('STEP', s, String(e).slice(0, 300)) } }
  console.log('errors', errs.length); await b.close()
})()
