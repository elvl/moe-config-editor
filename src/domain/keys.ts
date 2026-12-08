// キーは keyconfig.ini の表記のまま持つ(例: `SHIFT+u`、`NPAD7`、`MSBTNS1`)。表記の一覧は docs/file-formats.md
export type Key = string

// 1つの機能に割り当てる3つの枠。空きは null(ファイル上は NONE)
export type Binding = readonly [Key | null, Key | null, Key | null]

export const EMPTY_BINDING: Binding = [null, null, null]

// 枠の番号。ファイルの `|` で区切った順
export type SlotIndex = 0 | 1 | 2

const SLOTS = [0, 1, 2] as const satisfies readonly SlotIndex[]

export type AssignedSlot = { slot: SlotIndex; key: Key }

export function assignedSlots(binding: Binding): AssignedSlot[] {
  return SLOTS.flatMap((slot) => {
    const key = binding[slot]
    return key === null ? [] : [{ slot, key }]
  })
}

export function firstEmptySlot(binding: Binding): SlotIndex | null {
  return SLOTS.find((slot) => binding[slot] === null) ?? null
}

export function withSlot(binding: Binding, slot: SlotIndex, key: Key | null): Binding {
  const [first, second, third] = binding
  switch (slot) {
    case 0:
      return [key, second, third]
    case 1:
      return [first, key, third]
    case 2:
      return [first, second, key]
  }
}

export function sameBinding(a: Binding, b: Binding): boolean {
  return SLOTS.every((slot) => a[slot] === b[slot])
}

// ゲームはこの順に並べて書く(docs/file-formats.md)
export const MODIFIERS = ['SHIFT', 'CTRL', 'ALT'] as const

export type Modifier = (typeof MODIFIERS)[number]

// キーキャップに小さく添える修飾キーの表示
export const MODIFIER_LABELS = {
  SHIFT: 'S',
  CTRL: 'C',
  ALT: 'A',
} as const satisfies Record<Modifier, string>

export type KeyDescription = {
  modifiers: Modifier[]
  label: string
}

// 表示を短くするための対応。ゲーム内の表記と同じである必要はなく、人が分かればよい(D-016)
// ここにないキーはファイルの表記のまま表示する
const LABELS: Readonly<Record<string, string>> = {
  UP: '↑',
  DOWN: '↓',
  LEFT: '←',
  RIGHT: '→',
  SPACE: 'Space',
  ENTER: 'Enter',
  TAB: 'Tab',
  BS: 'BS',
  INS: 'Ins',
  DEL: 'Del',
  HOME: 'Home',
  END: 'End',
  PGUP: 'PgUp',
  PGDN: 'PgDn',
  CAPSLOCK: 'Caps',
  SCROLL: 'ScrLk',
  NUMLOCK: 'NumLk',
  PAUSE: 'Pause',
  SYSRQ: 'PrtSc',
  APPS: 'Menu',
  LWIN: 'LWin',
  RWIN: 'RWin',
  NPADADD: 'N+',
  NPADSUB: 'N-',
  NPADMUL: 'N*',
  NPADDIV: 'N/',
  NPADDEC: 'N.',
  MSBTNM: 'M中',
  MSBTNS1: 'M戻',
  MSBTNS2: 'M進',
  YEN: '¥',
  COLON: ':',
  AT: '@',
  // DirectInput で ^ と前の曲が同じ番号なので、ゲームは日本語キーボードの ^ をこの名前で書く
  PREVTRACK: '^',
  KANJI: '半/全',
  ABNTC1: 'ろ',
  NOCONVERT: '無変換',
  CONVERT: '変換',
  KANA: 'かな',
}

function isModifier(text: string): text is Modifier {
  return MODIFIERS.some((modifier) => modifier === text)
}

function labelOf(base: string): string {
  const numpad = /^NPAD(\d)$/.exec(base)
  if (numpad) return `N${numpad[1]}`
  if (/^[a-z]$/.test(base)) return base.toUpperCase()
  return LABELS[base] ?? base
}

// 修飾キーとキー本体に分ける。修飾キーは並べられた順のまま返す
export function splitModifiers(key: Key): { modifiers: Modifier[]; base: string } {
  const modifiers: Modifier[] = []
  let base = key
  // 修飾キーは `SHIFT+CTRL+a` のように先頭に並ぶ。キー本体の `=` や `,` は記号のまま残る
  for (;;) {
    const plus = base.indexOf('+')
    const head = base.slice(0, plus)
    if (plus <= 0 || !isModifier(head)) break
    modifiers.push(head)
    base = base.slice(plus + 1)
  }
  return { modifiers, base }
}

// 修飾キーとキー本体から、ゲームの表記を作る。修飾キーはゲームと同じ順に並べる
export function joinModifiers(modifiers: readonly Modifier[], base: string): Key {
  return [...MODIFIERS.filter((modifier) => modifiers.includes(modifier)), base].join('+')
}

export function describeKey(key: Key): KeyDescription {
  const { modifiers, base } = splitModifiers(key)
  return { modifiers, label: labelOf(base) }
}

// 2つ以上の機能に割り当てられたキー。同じ機能の2つの枠に同じキーがあるだけなら、動作がぶつからないので含めない(D-022)
export function duplicateKeys(bindings: Iterable<Binding>): Set<Key> {
  const seen = new Set<Key>()
  const duplicates = new Set<Key>()
  for (const binding of bindings) {
    for (const key of new Set(binding)) {
      if (key === null) continue
      if (seen.has(key)) duplicates.add(key)
      seen.add(key)
    }
  }
  return duplicates
}
