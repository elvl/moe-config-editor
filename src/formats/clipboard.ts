import { isGameKey } from '@/domain/keyboard'
import type { Binding, Key } from '@/domain/keys'
import type { Result } from '@/domain/result'
import { formatBindingValue, parseBindingValue } from '@/formats/keyconfig'

// 表のセルの範囲を、OS のクリップボードの文字にする(spec の M3)。
// セルをタブ、行を改行で区切り、1セルを keyconfig.ini と同じ表記(`4|5|NONE`)で書く。
// 表計算ソフトやメモ帳に貼って中身を見られ、ページを開き直しても貼れる

// 行の並び。1行はセルの並び
export type BindingBlock = readonly (readonly Binding[])[]

export type ClipboardParseError = { kind: 'malformed' } | { kind: 'unknown-key'; key: Key }

export function formatClipboard(block: BindingBlock): string {
  return block.map((row) => row.map(formatBindingValue).join('\t')).join('\r\n')
}

function unknownKeyOf(block: BindingBlock): Key | undefined {
  return block.flat(2).find((key): key is Key => key !== null && !isGameKey(key))
}

// 外から貼られた文字もありうるので、形とキー名を検査する。おかしな表記をゲームのファイルに書かないため
export function parseClipboard(text: string): Result<BindingBlock, ClipboardParseError> {
  const malformed = { ok: false, error: { kind: 'malformed' } } as const
  if (text === '') return malformed
  // 表計算ソフトからのコピーは、末尾に改行が付く
  const rows = text.replace(/(\r\n|\n|\r)$/, '').split(/\r\n|\n|\r/)
  const block: Binding[][] = []
  for (const row of rows) {
    const cells: Binding[] = []
    for (const cell of row.split('\t')) {
      const binding = parseBindingValue(cell)
      if (!binding) return malformed
      cells.push(binding)
    }
    block.push(cells)
  }
  if (block.some((cells) => cells.length !== block[0]?.length)) return malformed
  const unknownKey = unknownKeyOf(block)
  if (unknownKey !== undefined)
    return { ok: false, error: { kind: 'unknown-key', key: unknownKey } }
  return { ok: true, value: block }
}
