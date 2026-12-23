// Projects the 3D skeleton into synthetic radiographs: node tools/bake-xray.cjs [names]
const { chromium } = require('playwright'), fs = require('fs')
const split = (n, ax, at, f, back = '') => `${n}:def('${n}',v=>{ if(v.${ax}<${at}){${f}} ${back} })`
const S = {
  chest: { bone: '^b_(cervical|thoracic|ribs|costal|sternum|clavicle|scapula|humerus|lumbar)', bm: 9, bs: .014, soft: '^m_', sm: 2.2, heart: 1, c: [0, 1.25, .05], d: [0, 0, -1], r: .235, w: 560, h: 560, g: 1.1 },
  wristN: { bone: '^b_(handR|radiusR|ulnaR)', soft: '^m_(flexors|extensors)', c: 'hand', d: [0, 0, 1], r: .10 },
}
module.exports = S
if (require.main === module) (async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 700, height: 800 } }); p.on('pageerror', (e) => console.log(e.message)); p.on('console', (m) => /rror/.test(m.text()) && console.log(m.text().slice(0, 300))); await p.goto('http://127.0.0.1:5173/xray.html'); await p.waitForFunction('window.ready', null, { timeout: 40000 }); const J = JSON.parse(process.argv[2] || '{}'); if (J.bb) console.log(JSON.stringify(await p.evaluate((l) => l.map((n) => [n, window.bbx(n)]), J.bb))); for (const [k, o] of Object.entries(J.shots || {})) { await p.evaluate((o) => window.shot(o), o); const u = await p.evaluate(() => document.querySelector('canvas').toDataURL('image/webp', .82)); fs.writeFileSync((J.out || '/tmp/claude-0/s/524467008904/scratchpad/x_') + k + '.webp', Buffer.from(u.split(',')[1], 'base64')) } await b.close() })()
