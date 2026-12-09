// potrace の出力(M/L/C/Z、絶対座標)を、入れ子の深さで向きを交互にした輪郭に直す。
// フォントは nonzero で塗るので、穴は外側と逆向きでないと塗りつぶされる。
const parse = (d) =>
  d.split(/(?=M)/).map((sub) => {
    const toks = sub.replace(/,/g, ' ').trim().split(/\s+|(?=[A-Za-z])|(?<=[A-Za-z])/).filter(Boolean)
    let i = 0, cmd = ''
    const num = () => parseFloat(toks[i++])
    const segs = [] // {type:'L'|'C', pts:[...]} 終点を含む
    let start
    while (i < toks.length) {
      if (/[A-Za-z]/.test(toks[i])) cmd = toks[i++]
      if (cmd === 'M') { start = [num(), num()]; cmd = 'L0' }
      else if (cmd === 'L' || cmd === 'L0') segs.push({ type: 'L', pts: [[num(), num()]] })
      else if (cmd === 'C') segs.push({ type: 'C', pts: [[num(), num()], [num(), num()], [num(), num()]] })
      else if (cmd === 'Z') { i = toks.length }
      else throw new Error('unknown ' + cmd)
    }
    return { start, segs }
  })

const flatten = ({ start, segs }) => {
  const poly = [start]; let p = start
  for (const s of segs) {
    if (s.type === 'L') poly.push((p = s.pts[0]))
    else {
      const [a, b, c] = s.pts
      for (let t = 0.125; t <= 1; t += 0.125) {
        const u = 1 - t
        poly.push([u*u*u*p[0] + 3*u*u*t*a[0] + 3*u*t*t*b[0] + t*t*t*c[0], u*u*u*p[1] + 3*u*u*t*a[1] + 3*u*t*t*b[1] + t*t*t*c[1]])
      }
      p = c
    }
  }
  return poly
}
const area = (poly) => poly.reduce((s, [x, y], i) => { const [x2, y2] = poly[(i + 1) % poly.length]; return s + x * y2 - x2 * y }, 0)
const inside = ([x, y], poly) => {
  let c = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c
  }
  return c
}
const reverse = ({ start, segs }) => {
  // 各区間の始点を集めて、逆順にたどる
  const starts = [start]
  segs.forEach((s) => starts.push(s.pts.at(-1)))
  const out = []
  for (let k = segs.length - 1; k >= 0; k--) {
    const s = segs[k], from = starts[k]
    out.push(s.type === 'L' ? { type: 'L', pts: [from] } : { type: 'C', pts: [s.pts[1], s.pts[0], from] })
  }
  return { start: starts.at(-1), segs: out }
}
const fmt = (n) => +n.toFixed(2)
const write = ({ start, segs }) =>
  `M${fmt(start[0])} ${fmt(start[1])}` + segs.map((s) => s.type + s.pts.map(([x, y]) => `${fmt(x)} ${fmt(y)}`).join(' ')).join('') + 'Z'

export const fixWinding = (d) => {
  const subs = parse(d)
  const polys = subs.map(flatten)
  return subs
    .map((sub, i) => {
      const depth = polys.filter((q, j) => j !== i && inside(polys[i][0], q)).length
      const wantPositive = depth % 2 === 0
      return (area(polys[i]) > 0) === wantPositive ? sub : reverse(sub)
    })
    .map(write)
    .join('')
}
