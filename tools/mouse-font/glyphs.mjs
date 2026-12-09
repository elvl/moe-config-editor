// 線で描いた原図。座標は 700x1000 の箱(x は 150〜850 を使う)。
// フォントにするときは build.mjs が塗りの輪郭に変える。

export const STROKE = 60

// 上から見たマウス。前(ボタン側)が上
const TOP =
  'M 500 90 C 680 90 780 190 780 340 L 772 640 C 766 820 660 910 500 910 C 340 910 234 820 228 640 L 220 340 C 220 190 320 90 500 90 Z'

// 左側面。前が上、底面が左、背(手のひらの側)が右。ロジクールの設定ツールにならい、
// ボタンの「上・下」は底面を下とした呼び名なので、図では上=右、下=左になる
const SIDE =
  'M 290 100 L 520 100 C 580 100 620 135 652 195 L 718 320 C 758 400 776 500 772 600 C 766 790 690 900 560 900 L 290 900 C 258 900 240 882 240 850 L 240 150 C 240 118 258 100 290 100 Z'

const BUTTON_Y = 420 // 左右クリックの下端

// 側面の4つのボタンの、上(右)と下(左)の境目。前の段も後ろの段も同じ線にして 2×2 の格子に見せる
const SPLIT_X = 490

// 本体の内側だけに描く線(本体の外へはみ出す部分は切る)
const inside = (body, inner) => `
  <clipPath id="c"><path d="${body}"/></clipPath>
  <g clip-path="url(#c)" fill="none">${inner}</g>
  <path d="${body}" fill="none"/>`

const dot = (cx, cy, rx, ry) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#000" stroke="none"/>`

// 順番 = 割り当てる文字コード U+E000 から
export const glyphs = [
  ['mouse-left', '左クリック', inside(TOP, `<path d="M 500 0 V ${BUTTON_Y} H 100"/>`)],
  ['mouse-right', '右クリック', inside(TOP, `<path d="M 500 0 V ${BUTTON_Y} H 900"/>`)],
  [
    'mouse-wheel',
    'ホイールクリック',
    inside(TOP, `<path d="M 440 0 V 360 A 60 60 0 0 0 560 360 V 0"/>`),
  ],
  [
    'mouse-wheel-below',
    'ホイール下のボタン',
    inside(TOP, `<circle cx="500" cy="470" r="62"/>`),
  ],
  [
    'wheel-up',
    'ホイール上回転',
    inside(TOP, '') + dot(500, 230, 130, 68) + dot(500, 390, 90, 46) + dot(500, 515, 38, 36),
  ],
  [
    'wheel-down',
    'ホイール下回転',
    inside(TOP, '') + dot(500, 205, 38, 36) + dot(500, 330, 90, 46) + dot(500, 490, 130, 68),
  ],
  [
    'tilt-right',
    'ホイール右チルト',
    inside(TOP, '') + dot(330, 330, 36, 38) + dot(466, 330, 50, 90) + dot(636, 330, 72, 125),
  ],
  [
    'tilt-left',
    'ホイール左チルト',
    inside(TOP, '') + dot(364, 330, 72, 125) + dot(534, 330, 50, 90) + dot(670, 330, 36, 38),
  ],
  ['side-front', 'サイドボタン前', inside(SIDE, `<path d="M 100 245 H 900"/>`)],
  [
    'side-upper-front',
    'サイドボタン上前',
    inside(SIDE, `<path d="M 900 320 H ${SPLIT_X} V 560 H 900"/>`),
  ],
  ['side-upper-back', 'サイドボタン上後', inside(SIDE, `<path d="M 900 620 H ${SPLIT_X} V 1000"/>`)],
  ['side-lower-back', 'サイドボタン下後', inside(SIDE, `<path d="M 100 620 H ${SPLIT_X} V 1000"/>`)],
  [
    'side-lower-front',
    'サイドボタン下前',
    inside(SIDE, `<path d="M 100 320 H ${SPLIT_X} V 560 H 100"/>`),
  ],
]

export const toSvg = (inner) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="150 0 700 1000" width="700" height="1000">
  <g stroke="#000" stroke-width="${STROKE}" stroke-linecap="round" stroke-linejoin="round">${inner}</g>
</svg>`
