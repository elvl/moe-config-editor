import { isActionId, type ActionId } from '@/domain/actions'
import type { Binding, Key } from '@/domain/keys'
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

// 機能IDは = を含まないので、最初の = で分ける(キー名には = がありうる)
const BINDING_LINE = /^([a-z0-9_]+)=([^|]+)\|([^|]+)\|([^|]+)$/

function slotOf(text: string): Key | null {
  return text === EMPTY_SLOT ? null : text
}

function bindingText(actionId: string, binding: Binding): string {
  return `${actionId}=${binding.map((key) => key ?? EMPTY_SLOT).join('|')}`
}

function parseLine(text: string, lineBreak: string): KeyconfigLine {
  const match = BINDING_LINE.exec(text)
  const [, actionId, first, second, third] = match ?? []
  if (
    actionId === undefined ||
    first === undefined ||
    second === undefined ||
    third === undefined
  ) {
    return { kind: 'other', text, lineBreak }
  }
  // この正規表現に合う行は、bindingText で作り直すと元の行と同じ文字列になる。だから書き出しても元に戻る
  return {
    kind: 'binding',
    actionId,
    binding: [slotOf(first), slotOf(second), slotOf(third)],
    lineBreak,
  }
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

// 機能ごとのキー。ファイルに行がない機能(古い形式のファイルなど)は含まない。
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
