// 線画 → 2倍で描画 → potrace で塗りの輪郭に → SVG フォント → TTF → WOFF2
import { Resvg } from '@resvg/resvg-js'
import potrace from 'potrace'
import SVGIcons2SVGFontStream from 'svgicons2svgfont'
import svg2ttf from 'svg2ttf'
import ttf2woff2 from 'ttf2woff2'
import { Readable } from 'node:stream'
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { glyphs, toSvg } from './glyphs.mjs'
import { fixWinding } from './winding.mjs'

const SCALE = 2 // 輪郭の座標 = 原図 × 2(フォントの 1em = 2000)
const FIRST = 0xe000
mkdirSync('out/glyphs', { recursive: true })
// アプリが読むフォント。out/ は .gitignore で除かれるので、リポジトリに入れる場所へ直接書く
const APP_FONT = fileURLToPath(new URL('../../src/assets/fonts/moe-mouse.woff2', import.meta.url))

const trace = (png) =>
  new Promise((ok, ng) =>
    potrace.trace(png, { threshold: 128, turdSize: 20, optTolerance: 0.4 }, (e, svg) => (e ? ng(e) : ok(svg))),
  )

const outlines = []
for (const [name, , inner] of glyphs) {
  const png = new Resvg(toSvg(inner), { background: '#fff', fitTo: { mode: 'zoom', value: SCALE } }).render().asPng()
  const traced = await trace(png)
  const d = fixWinding(traced.match(/ d="([^"]+)"/)[1])
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${700 * SCALE}" height="${1000 * SCALE}" viewBox="0 0 ${700 * SCALE} ${1000 * SCALE}"><path d="${d}"/></svg>`
  writeFileSync(`out/glyphs/${name}.svg`, svg)
  outlines.push([name, svg])
}

const font = new SVGIcons2SVGFontStream({
  fontName: 'MoE Mouse',
  fontHeight: 1000 * SCALE,
  descent: 150 * SCALE,
  normalize: false,
  log: () => {},
})
const chunks = []
font.on('data', (c) => chunks.push(c))
const done = new Promise((ok) => font.on('end', ok))
outlines.forEach(([name, svg], i) => {
  const s = Readable.from([svg])
  s.metadata = { name, unicode: [String.fromCodePoint(FIRST + i)] }
  font.write(s)
})
font.end()
await done
const ttf = Buffer.from(svg2ttf(Buffer.concat(chunks).toString(), { copyright: '', description: 'MoE mouse buttons', version: '1.0', ts: 0 }).buffer)
writeFileSync('out/moe-mouse.ttf', ttf)
writeFileSync(APP_FONT, ttf2woff2(ttf))
console.log(glyphs.map(([n, ja], i) => `U+${(FIRST + i).toString(16).toUpperCase()} ${n} ${ja}`).join('\n'))
