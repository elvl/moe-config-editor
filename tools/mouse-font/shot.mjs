// playwright はリポジトリの直下に入っているものを使う
import { chromium } from 'playwright'
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 940, height: 200 }, deviceScaleFactor: 2 })
await p.goto('file://' + process.cwd() + '/preview.html'); await p.evaluate(() => document.fonts.ready)
await p.screenshot({ path: 'out/preview.png' }); await b.close()
