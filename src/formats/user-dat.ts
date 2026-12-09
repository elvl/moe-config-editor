import { MACRO_COUNT, type Macro, type MacroBook } from '@/domain/macro'
import type { Result } from '@/domain/result'

// 書式は docs/file-formats.md の「user.dat」。読むだけで、書き出さない。
// ファイルは項目の並びで、「始まり」と「終わり」の項目が入れ子を作る。
// 入れ子を木にしてから、マクロのあるところだけを取り出す。
// 位置や個数を決め打ちにせず入れ子でたどるのは、マクロ以外の部分の大きさが版によって違っても読めるようにするため

export type UserDatParseError = { kind: 'not-user-dat' } | { kind: 'malformed' }

type Item =
  | { kind: 'group'; number: number; children: Item[] }
  | { kind: 'number'; number: number; value: number }
  | { kind: 'text'; number: number; text: string }

const MAGIC = 'PLDT'
const HEADER_SIZE = 20

// 入れ子の中の項目番号(docs/file-formats.md の表)
const MACRO_LIST = 6
const MACRO_RECORD = 1
const FIELD = {
  title: 2,
  color: 3,
  commands: [4, 5, 6, 7, 8, 9],
  synctech: 10,
  icon: 11,
  endNotify: 12,
} as const

const shiftJis = new TextDecoder('shift_jis')

// 項目を読み、入れ子を木にする。どの規則にも当たらないか、ファイルの大きさを超えたら null
function readItems(bytes: Uint8Array): Item[] | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const fits = (offset: number, size: number) => offset + size <= bytes.byteLength
  const root: Item[] = []
  const open: { number: number; children: Item[] }[] = []
  const add = (item: Item) => (open.at(-1)?.children ?? root).push(item)
  let offset = HEADER_SIZE
  while (fits(offset, 4)) {
    const number = view.getUint16(offset, true)
    const low = view.getUint8(offset + 2)
    const high = view.getUint8(offset + 3)
    if (low === 0x02 && high === 0x00) {
      // 最後の項目。開いたままの入れ子があれば壊れている
      return open.length === 0 ? root : null
    }
    if (low === 0x02 && high === 0x01 && fits(offset, 8)) {
      const group = { kind: 'group' as const, number, children: [] }
      add(group)
      open.push(group)
      offset += 8
    } else if (low === 0x02 && high === 0x02 && fits(offset, 8)) {
      if (open.pop()?.number !== number) return null
      offset += 8
    } else if (low === 0x03 && fits(offset, 12)) {
      add({ kind: 'number', number, value: view.getUint32(offset + 8, true) })
      offset += 12
    } else if (high === 0x0a && low > 3 && fits(offset, 12 + (low - 3) * 4)) {
      const size = (low - 3) * 4
      const length = view.getUint32(offset + 8, true)
      if (length > size) return null
      const start = offset + 12
      add({ kind: 'text', number, text: shiftJis.decode(bytes.subarray(start, start + length)) })
      offset += 12 + size
    } else {
      return null
    }
  }
  // 最後の項目がないまま終わった
  return null
}

function groupsOf(items: readonly Item[], number: number) {
  return items.flatMap((item) => (item.kind === 'group' && item.number === number ? [item] : []))
}

function textOf(record: readonly Item[], number: number): string | null {
  const field = record.find((item) => item.number === number)
  return field?.kind === 'text' ? field.text : null
}

function numberOf(record: readonly Item[], number: number): number | null {
  const field = record.find((item) => item.number === number)
  return field?.kind === 'number' ? field.value : null
}

// 項目が1つでも欠けているか、型が違えば null
function macroOf(record: readonly Item[]): Macro | null {
  const title = textOf(record, FIELD.title)
  const color = numberOf(record, FIELD.color)
  const commands = FIELD.commands.map((number) => textOf(record, number))
  const synctech = textOf(record, FIELD.synctech)
  const icon = numberOf(record, FIELD.icon)
  const endNotify = numberOf(record, FIELD.endNotify)
  if (title === null || color === null || synctech === null) return null
  if (icon === null || endNotify === null) return null
  const lines = commands.flatMap((command) => (command === null ? [] : [command]))
  if (lines.length !== commands.length) return null
  return { title, color, commands: lines, synctech, icon, endNotify }
}

const MALFORMED = { ok: false, error: { kind: 'malformed' } } as const

export function parseUserDat(bytes: Uint8Array): Result<MacroBook, UserDatParseError> {
  const magic = String.fromCharCode(...bytes.subarray(0, MAGIC.length))
  if (magic !== MAGIC || bytes.byteLength < HEADER_SIZE) {
    return { ok: false, error: { kind: 'not-user-dat' } }
  }
  const items = readItems(bytes)
  if (!items) return MALFORMED
  // 全体は1つの入れ子に包まれていて、マクロの並びはその直下にある
  const lists = items.flatMap((item) =>
    item.kind === 'group' ? groupsOf(item.children, MACRO_LIST) : [],
  )
  const [list] = lists
  if (!list || lists.length > 1) return MALFORMED
  const records = groupsOf(list.children, MACRO_RECORD)
  const macros = records.flatMap(({ children }) => macroOf(children) ?? [])
  if (records.length !== MACRO_COUNT || macros.length !== MACRO_COUNT) return MALFORMED
  return { ok: true, value: macros }
}
