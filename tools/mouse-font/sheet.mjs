import { Resvg } from '@resvg/resvg-js'
import { writeFileSync } from 'node:fs'
import { glyphs, STROKE } from './glyphs.mjs'
const cell = 700, n = glyphs.length
let body = ''
glyphs.forEach(([, , inner], i) => {
  body += `<svg x="${i * cell}" y="0" width="700" height="1000" viewBox="150 0 700 1000"><g stroke="#000" stroke-width="${STROKE}" stroke-linecap="round" stroke-linejoin="round">${inner.replaceAll('id="c"', `id="c${i}"`).replaceAll('#c)', `#c${i})`)}</g></svg>`
})
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${cell * n} 1000" width="${cell * n}" height="1000"><rect width="100%" height="100%" fill="#fff"/>${body}</svg>`
writeFileSync('sheet.png', new Resvg(svg, { fitTo: { mode: 'width', value: 1800 } }).render().asPng())
