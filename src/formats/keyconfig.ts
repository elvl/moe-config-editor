import { ACTIONS, isActionId, type ActionId } from '@/domain/actions'
import {
  EMPTY_BINDING,
  sameBinding,
  withSlot,
  type Binding,
  type Key,
  type SlotIndex,
} from '@/domain/keys'
import type { Result } from '@/domain/result'

// 書式は docs/file-formats.md の「keyconfig.ini」。
// 変更していない部分を元のバイト列のまま書き出すため(D-009)、ファイルを行の並びとして丸ごと持つ。
// 文字列は1文字が1バイトに対応する(コード 0〜255)。ファイルはほぼ ASCII だが、どんなバイトでも失わずに往復できる
export type KeyconfigLine =
  | { kind: 'binding'; actionId: string; binding: Binding; lineBreak: string }
  | { kind: 'other'; text: string; lineBreak: string }

export type Keyconfig = {
  lines: readonly KeyconfigLine[]
}

export type KeyconfigParseError =
  { kind: 'missing-header' } | { kind: 'duplicate-action'; actionId: string }

const HEADER = '[GameKeyMap]'
const EMPTY_SLOT = 'NONE'
// ゲームが書くファイルの改行
const LINE_BREAK = '\r\n'

// 機能IDは = を含まないので、最初の = で分ける(キー名には = がありうる)
const BINDING_LINE = /^([a-z0-9_]+)=(.*)$/
const BINDING_VALUE = /^([^|]+)\|([^|]+)\|([^|]+)$/

function slotOf(text: string): Key | null {
  return text === EMPTY_SLOT ? null : text
}

// 1つの機能の3つの枠の表記(例: `4|5|NONE`)。クリップボードの1セルにも同じ表記を使う
export function formatBindingValue(binding: Binding): string {
  return binding.map((key) => key ?? EMPTY_SLOT).join('|')
}

export function parseBindingValue(text: string): Binding | null {
  const [, first, second, third] = BINDING_VALUE.exec(text) ?? []
  if (first === undefined || second === undefined || third === undefined) return null
  return [slotOf(first), slotOf(second), slotOf(third)]
}

function bindingText(actionId: string, binding: Binding): string {
  return `${actionId}=${formatBindingValue(binding)}`
}

function parseLine(text: string, lineBreak: string): KeyconfigLine {
  const [, actionId, value] = BINDING_LINE.exec(text) ?? []
  const binding = value === undefined ? null : parseBindingValue(value)
  if (actionId === undefined || binding === null) return { kind: 'other', text, lineBreak }
  // この形の行は、bindingText で作り直すと元の行と同じ文字列になる。だから書き出しても元に戻る
  return { kind: 'binding', actionId, binding, lineBreak }
}

export function parseKeyconfig(bytes: Uint8Array): Result<Keyconfig, KeyconfigParseError> {
  const content = Array.from(bytes, (byte) => String.fromCharCode(byte)).join('')
  // 区切りを含めて分けると、行と改行が交互に並ぶ
  const parts = content.split(/(\r\n|\n|\r)/)
  const lines: KeyconfigLine[] = []
  for (let i = 0; i < parts.length; i += 2) {
    lines.push(parseLine(parts[i] ?? '', parts[i + 1] ?? ''))
  }
  const first = lines[0]
  if (first?.kind !== 'other' || first.text !== HEADER) {
    return { ok: false, error: { kind: 'missing-header' } }
  }
  const seen = new Set<string>()
  for (const line of lines) {
    if (line.kind !== 'binding') continue
    if (seen.has(line.actionId)) {
      return { ok: false, error: { kind: 'duplicate-action', actionId: line.actionId } }
    }
    seen.add(line.actionId)
  }
  return { ok: true, value: { lines } }
}

// すべての機能が空きのファイル。keyconfig.ini がないキャラの、編集の始まりにする(D-050)。
// 編集した機能の行だけを書くと、ゲームが残りを既定値で埋めて、表に見えていた空きと食い違う。
// 行の順番はゲームが気にしないので(docs/file-formats.md)、定義表の順のまま並べる
export function blankKeyconfig(): Keyconfig {
  return {
    lines: [
      { kind: 'other', text: HEADER, lineBreak: LINE_BREAK },
      ...ACTIONS.map(({ id }) => ({
        kind: 'binding' as const,
        actionId: id,
        binding: EMPTY_BINDING,
        lineBreak: LINE_BREAK,
      })),
      { kind: 'other', text: '', lineBreak: '' },
    ],
  }
}

export function serializeKeyconfig(keyconfig: Keyconfig): Uint8Array {
  const content = keyconfig.lines
    .map((line) => {
      switch (line.kind) {
        case 'binding':
          return bindingText(line.actionId, line.binding) + line.lineBreak
        case 'other':
          return line.text + line.lineBreak
      }
    })
    .join('')
  return Uint8Array.from(content, (char) => char.charCodeAt(0))
}

// 機能ごとのキー。ファイルに行がない機能(古い形式のファイルなど)は含まない。使う側は空きとみなす(D-050)。
// 知らない機能IDの行は、行としては保持するが、ここには出さない
export function readBindings(keyconfig: Keyconfig): ReadonlyMap<ActionId, Binding> {
  const bindings = new Map<ActionId, Binding>()
  for (const line of keyconfig.lines) {
    if (line.kind === 'binding' && isActionId(line.actionId)) {
      bindings.set(line.actionId, line.binding)
    }
  }
  return bindings
}

// 改行で終わるファイルでは、最後の改行の後ろに空の行がある
function isEndOfFile(line: KeyconfigLine): boolean {
  return line.kind === 'other' && line.text === '' && line.lineBreak === ''
}

// ゲームと同じく、足りない機能の行はファイルの末尾に足す(D-017)
function appendLine(lines: readonly KeyconfigLine[], line: KeyconfigLine): KeyconfigLine[] {
  const lastIndex = lines.length - 1
  const last = lines[lastIndex]
  if (last && isEndOfFile(last)) return lines.toSpliced(lastIndex, 0, line)
  // 改行で終わらないファイルは、最後の行に改行を足してから続ける
  return [
    ...lines.map((each, i) => (i === lastIndex ? { ...each, lineBreak: LINE_BREAK } : each)),
    line,
  ]
}

// 機能の3つの枠を書き換えた新しい Keyconfig を返す。割り当てが変わらなければ、同じ Keyconfig を返す
export function setBinding(keyconfig: Keyconfig, actionId: ActionId, binding: Binding): Keyconfig {
  const index = keyconfig.lines.findIndex(
    (line) => line.kind === 'binding' && line.actionId === actionId,
  )
  const line = keyconfig.lines[index]
  if (line?.kind === 'binding') {
    if (sameBinding(line.binding, binding)) return keyconfig
    return { lines: keyconfig.lines.with(index, { ...line, binding }) }
  }
  // 行がない機能に空きの行を足すと、ゲームが次のログインで既定値を入れなくなるので足さない
  if (sameBinding(binding, EMPTY_BINDING)) return keyconfig
  return {
    lines: appendLine(keyconfig.lines, {
      kind: 'binding',
      actionId,
      binding,
      lineBreak: LINE_BREAK,
    }),
  }
}

// 1つの枠を書き換えた新しい Keyconfig を返す。key が null なら、その枠を空きにする
export function assignSlot(
  keyconfig: Keyconfig,
  actionId: ActionId,
  slot: SlotIndex,
  key: Key | null,
): Keyconfig {
  const current = readBindings(keyconfig).get(actionId) ?? EMPTY_BINDING
  return setBinding(keyconfig, actionId, withSlot(current, slot, key))
}
