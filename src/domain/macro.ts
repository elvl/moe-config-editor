// ゲームのマクロ。ページが10、1ページのスロットが10で、ちょうど100個ある。
// メニューボタン、ショートカット1、ショートカット2 の3つの窓は、この100個を共有し、
// それぞれの窓で別のページを出して使い分ける(docs/file-formats.md の user.dat)
export const MACRO_PAGES = 10
export const SLOTS_PER_PAGE = 10
export const MACRO_COUNT = MACRO_PAGES * SLOTS_PER_PAGE

// 1 から数えるページとスロットの番号。ゲームの表示と keyconfig の機能名に合わせる
export type PageNumber = number
export type SlotNumber = number

export type Macro = {
  title: string
  color: number
  // 本文の6行。空の行も含めて、ゲームの行の位置のまま持つ
  commands: readonly string[]
  synctech: string
  icon: number
  endNotify: number
}

// 100個のマクロ。並びは (ページ − 1) × 10 + (スロット − 1)
export type MacroBook = readonly Macro[]

export function macroAt(book: MacroBook, page: PageNumber, slot: SlotNumber): Macro | undefined {
  return book[(page - 1) * SLOTS_PER_PAGE + (slot - 1)]
}

// マクロの1行を、色分けのために分けたもの。意味は解釈しない(spec の M5)
export type MacroToken = { kind: 'command' | 'argument' | 'text'; text: string }

const COMMAND = /^\/\S+/
const ARGUMENT = /\[[^\]]*\]/g

// 先頭の / で始まる語がコマンド、[ ] で囲んだところが引数。つなぐと元の行に戻る
export function macroTokens(line: string): MacroToken[] {
  const command = COMMAND.exec(line)?.[0] ?? ''
  const tokens: MacroToken[] = command === '' ? [] : [{ kind: 'command', text: command }]
  const rest = line.slice(command.length)
  let at = 0
  for (const match of rest.matchAll(ARGUMENT)) {
    if (match.index > at) tokens.push({ kind: 'text', text: rest.slice(at, match.index) })
    tokens.push({ kind: 'argument', text: match[0] })
    at = match.index + match[0].length
  }
  if (at < rest.length) tokens.push({ kind: 'text', text: rest.slice(at) })
  return tokens
}
