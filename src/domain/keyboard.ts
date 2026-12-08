import { MODIFIERS, type Key, type Modifier } from '@/domain/keys'

// ブラウザで押されたキーやマウスのボタンを、keyconfig.ini の表記に変える。
// 表記はキーボードではなく Windows の配列の設定で決まる(docs/file-formats.md のキー名の節)。
// ブラウザの KeyboardEvent.code はキーの物理的な位置なので、配列と組み合わせて表記を決める(D-018)
export type KeyboardLayout = 'us' | 'jis'

// KeyboardEvent と MouseEvent の修飾キーの状態。イベントをそのまま渡せるように同じ名前にする
export type HeldModifiers = {
  readonly shiftKey: boolean
  readonly ctrlKey: boolean
  readonly altKey: boolean
}

export type KeyboardPress = HeldModifiers & { readonly code: string }
export type MousePress = HeldModifiers & { readonly button: number }

// 入力待ちの枠への入力の結果。clear はその枠を空き(NONE)にする
export type PressOutcome = { kind: 'assign'; key: Key } | { kind: 'clear' } | { kind: 'ignore' }

const MODIFIER_FLAGS = {
  SHIFT: 'shiftKey',
  CTRL: 'ctrlKey',
  ALT: 'altKey',
} as const satisfies Record<Modifier, keyof HeldModifiers>

function letterKeys(): [string, Key][] {
  return Array.from('abcdefghijklmnopqrstuvwxyz', (letter) => [
    `Key${letter.toUpperCase()}`,
    letter,
  ])
}

function digitKeys(): [string, Key][] {
  return Array.from('0123456789', (digit) => [`Digit${digit}`, digit])
}

function numpadDigitKeys(): [string, Key][] {
  return Array.from('0123456789', (digit) => [`Numpad${digit}`, `NPAD${digit}`])
}

function functionKeys(): [string, Key][] {
  return Array.from({ length: 15 }, (_, i) => [`F${i + 1}`, `F${i + 1}`])
}

// どちらの配列でも同じ表記になるキー
const COMMON_KEYS: ReadonlyMap<string, Key> = new Map([
  ...letterKeys(),
  ...digitKeys(),
  ...numpadDigitKeys(),
  ...functionKeys(),
  // ゲームに名前がないキーは、スキャンコードを `x` と大文字の16進数で書く。
  // F16、F19、F24 は確かめた。ほかはスキャンコードの番号どおりとみなした
  ['F16', 'x67'],
  ['F17', 'x68'],
  ['F18', 'x69'],
  ['F19', 'x6A'],
  ['F20', 'x6B'],
  ['F21', 'x6C'],
  ['F22', 'x6D'],
  ['F23', 'x6E'],
  ['F24', 'x76'],
  ['Minus', '-'],
  ['Semicolon', ';'],
  ['Comma', ','],
  ['Period', '.'],
  ['Slash', '/'],
  ['NumpadDivide', 'NPADDIV'],
  ['NumpadMultiply', 'NPADMUL'],
  ['NumpadSubtract', 'NPADSUB'],
  ['NumpadAdd', 'NPADADD'],
  ['NumpadDecimal', 'NPADDEC'],
  ['NumpadEnter', 'ENTER'],
  ['ArrowUp', 'UP'],
  ['ArrowDown', 'DOWN'],
  ['ArrowLeft', 'LEFT'],
  ['ArrowRight', 'RIGHT'],
  ['Insert', 'INS'],
  ['Delete', 'DEL'],
  ['Backspace', 'BS'],
  ['Home', 'HOME'],
  ['End', 'END'],
  ['PageUp', 'PGUP'],
  ['PageDown', 'PGDN'],
  ['Space', 'SPACE'],
  ['Tab', 'TAB'],
  ['Enter', 'ENTER'],
  // 日本語キーボードの英数も、この位置のキー
  ['CapsLock', 'CAPSLOCK'],
  ['ScrollLock', 'SCROLL'],
  ['NumLock', 'NUMLOCK'],
  ['Pause', 'PAUSE'],
  ['PrintScreen', 'SYSRQ'],
  ['ContextMenu', 'APPS'],
  ['MetaLeft', 'LWIN'],
  ['MetaRight', 'RWIN'],
  ['IntlYen', 'YEN'],
  ['NonConvert', 'NOCONVERT'],
  ['Convert', 'CONVERT'],
  ['KanaMode', 'KANA'],
])

// 配列によって表記が変わるキー。位置は英語キーボードの刻印で呼ぶ
const LAYOUT_KEYS = {
  us: new Map([
    ['Backquote', '`'],
    ['Equal', '='],
    ['BracketLeft', '['],
    ['BracketRight', ']'],
    ['Backslash', '\\'],
    ['Quote', "'"],
    ['IntlRo', 'ABNTC1'],
    ['IntlBackslash', 'OEM102'],
  ]),
  // IntlBackslash(ISO 配列の左 Shift の隣)は、日本語配列での表記を確かめていない
  jis: new Map([
    ['Backquote', 'KANJI'],
    ['Equal', 'PREVTRACK'],
    ['BracketLeft', 'AT'],
    ['BracketRight', '['],
    ['Backslash', ']'],
    ['Quote', 'COLON'],
    ['IntlRo', '\\'],
  ]),
} as const satisfies Record<KeyboardLayout, ReadonlyMap<string, Key>>

// マウスの左右のボタンは、ゲームの操作に使うので割り当てられない
const MOUSE_BUTTONS: ReadonlyMap<number, Key> = new Map([
  [1, 'MSBTNM'],
  [3, 'MSBTNS1'],
  [4, 'MSBTNS2'],
])

function withModifiers(base: Key, held: HeldModifiers): PressOutcome {
  const modifiers = MODIFIERS.filter((modifier) => held[MODIFIER_FLAGS[modifier]])
  return { kind: 'assign', key: [...modifiers, base].join('+') }
}

// Esc はゲームでも割り当てられず、入力待ちの枠を空きにする。
// 修飾キーだけを押したときは、表にないので何もしない
export function interpretKeyboard(press: KeyboardPress, layout: KeyboardLayout): PressOutcome {
  if (press.code === 'Escape') return { kind: 'clear' }
  const base = COMMON_KEYS.get(press.code) ?? LAYOUT_KEYS[layout].get(press.code)
  return base === undefined ? { kind: 'ignore' } : withModifiers(base, press)
}

export function interpretMouse(press: MousePress): PressOutcome {
  const base = MOUSE_BUTTONS.get(press.button)
  return base === undefined ? { kind: 'ignore' } : withModifiers(base, press)
}

// ブラウザの配列の対応表(KeyboardLayoutMap)から見分ける。日本語配列では、英語キーボードの [ の位置が @ になる
export function layoutOf(layoutMap: ReadonlyMap<string, string>): KeyboardLayout {
  return layoutMap.get('BracketLeft') === '@' ? 'jis' : 'us'
}
