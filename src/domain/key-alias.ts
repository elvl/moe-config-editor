import { describeKey, splitModifiers, type Key, type Modifier } from '@/domain/keys'
import { TEXT } from '@/text/text'

// キーのエイリアス(spec の M6)。多ボタンマウスや左手デバイスのボタンに割り当てた N1 などのキーを、
// 人が思い浮かべるボタンの名前や絵で表示する。表示だけを変え、keyconfig.ini には関わらない(D-036)

// マウスのボタンのアイコン。並びは src/assets/fonts/moe-mouse.woff2 の文字の順(tools/mouse-font/glyphs.mjs)
export const MOUSE_ICONS = [
  'mouse-left',
  'mouse-right',
  'mouse-wheel',
  'mouse-wheel-below',
  'wheel-up',
  'wheel-down',
  'tilt-right',
  'tilt-left',
  'side-front',
  'side-upper-front',
  'side-upper-back',
  'side-lower-back',
  'side-lower-front',
] as const

export type MouseIcon = (typeof MOUSE_ICONS)[number]

export const MOUSE_ICON_NAMES = TEXT.keyAlias.icons satisfies Record<MouseIcon, string>

// フォントは私用領域の U+E000 から並べて文字を割り当てている
const FIRST_ICON_CODE_POINT = 0xe000

export function mouseIconChar(icon: MouseIcon): string {
  return String.fromCodePoint(FIRST_ICON_CODE_POINT + MOUSE_ICONS.indexOf(icon))
}

// エイリアスの表示。アイコンか、ユーザーが付けた文字のどちらか。
// 記憶するのはアイコンの文字ではなく名前なので、フォントの文字の割り当てを変えても記憶は壊れない
export type AliasLabel = { kind: 'icon'; icon: MouseIcon } | { kind: 'text'; text: string }

// エイリアスの表の1行。キーと表示のどちらから入れてもよいので、片方だけの途中の行もある
export type AliasRow = { key: Key | null; label: AliasLabel | null }

export type AliasMap = ReadonlyMap<Key, AliasLabel>

// キーと表示の両方がそろった行だけを使う。空の文字は、表示が消えてしまうので使わない
export function aliasMap(rows: readonly AliasRow[]): AliasMap {
  return new Map(
    rows.flatMap(({ key, label }) =>
      key === null || label === null || (label.kind === 'text' && label.text === '')
        ? []
        : [[key, label]],
    ),
  )
}

// キーキャップに出すもの。label はキー本体の表示(略称かエイリアス)
export type KeyDisplay = { modifiers: Modifier[]; label: AliasLabel }

// aliases が null なら、エイリアスを使わない。
// キーそのもの(SHIFT+NPAD1)のエイリアスを優先し、修飾キーを添えない。左手デバイスが組み合わせのキーを送る場合のため。
// なければキー本体(NPAD1)のエイリアスに修飾キーを添える。マウスのボタンを Shift と組み合わせても同じ絵で分かるように
export function displayKey(key: Key, aliases: AliasMap | null): KeyDisplay {
  const whole = aliases?.get(key)
  if (whole) return { modifiers: [], label: whole }
  const { modifiers, label } = describeKey(key)
  const base = aliases?.get(splitModifiers(key).base)
  return { modifiers, label: base ?? { kind: 'text', text: label } }
}

// キーを入れたときに、そのキーがあった別の行。row は書き換える前の行の番号。
// exchanged は、その行に代わりに渡したキー(入れた行の元のキー)。null なら、その行からキーを移しただけ
export type DisplacedAlias = { row: number; key: Key; exchanged: Key | null }

export type AliasKeyChange = { rows: AliasRow[]; displaced: DisplacedAlias | null }

// 行を書き換える。index が行の数と同じなら、一番下の空いた行(画面にだけある行)に入れる。
// キーも表示も空になった行は消す
function withRow(
  rows: readonly AliasRow[],
  index: number,
  change: (row: AliasRow) => AliasRow,
): AliasRow[] {
  const current = rows[index] ?? { key: null, label: null }
  const next = change(current)
  const replaced = index < rows.length ? rows.with(index, next) : [...rows, next]
  return replaced.filter((row) => row.key !== null || row.label !== null)
}

// 同じキーが2行にあると、どちらの表示を使うか決まらないので、キーは表に1つだけにする。
// 別の行にあるキーを入れたら、その行とキーを入れ替える。断ると、2行のキーを入れ替えたいときに
// どちらも先に変えられず行き詰まるため(D-048)
export function setAliasKey(
  rows: readonly AliasRow[],
  index: number,
  key: Key | null,
): AliasKeyChange {
  const other = key === null ? -1 : rows.findIndex((row, i) => i !== index && row.key === key)
  const otherRow = rows[other]
  if (key === null || !otherRow) {
    return { rows: withRow(rows, index, (row) => ({ ...row, key })), displaced: null }
  }
  const exchanged = rows[index]?.key ?? null
  // 先に相手の行を書き換える。withRow は空になった行を消すので、番号がずれないよう、入れる行は後で書き換える
  const swapped = rows.with(other, { ...otherRow, key: exchanged })
  return {
    rows: withRow(swapped, index, (row) => ({ ...row, key })),
    displaced: { row: other, key, exchanged },
  }
}

export function setAliasLabel(
  rows: readonly AliasRow[],
  index: number,
  label: AliasLabel | null,
): AliasRow[] {
  return withRow(rows, index, (row) => ({ ...row, label }))
}

export function removeAliasRow(rows: readonly AliasRow[], index: number): AliasRow[] {
  return rows.filter((_, i) => i !== index)
}
