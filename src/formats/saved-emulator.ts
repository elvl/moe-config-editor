import { z } from 'zod'
import { MACRO_PAGES } from '@/domain/macro'
import type { ShortcutWindows } from '@/domain/shortcut'
import type { Result } from '@/domain/result'
import { parseStoredJson } from '@/formats/stored-json'

// ブラウザに記憶する、ショートカットの窓の状態(spec の M5)。どのキャラでも共通。
// タブの構成(saved-workspace)とは別に記憶する。編集の内容ではなく、見た目の好みなので

export type SavedEmulatorParseError =
  { kind: 'malformed' } | { kind: 'unsupported-version'; version: unknown }

// 形を変えたら番号を上げ、古い番号の読み方を残す
const VERSION = 1

const windowSchema = z.object({
  visible: z.boolean(),
  orientation: z.enum(['vertical', 'horizontal']),
  label: z.enum(['macro', 'key']),
  outside: z.boolean(),
  position: z.object({ x: z.number(), y: z.number() }).nullable(),
  page: z.number().int().min(1).max(MACRO_PAGES),
})

const savedSchema = z.object({
  version: z.literal(VERSION),
  windows: z.object({ menu: windowSchema, shortcut1: windowSchema, shortcut2: windowSchema }),
})

const versionSchema = z.object({ version: z.unknown() })

export function formatSavedEmulator(windows: ShortcutWindows): string {
  return JSON.stringify({ version: VERSION, windows })
}

export function parseSavedEmulator(text: string): Result<ShortcutWindows, SavedEmulatorParseError> {
  const json = parseStoredJson(text)
  const versioned = versionSchema.safeParse(json)
  if (versioned.success && versioned.data.version !== VERSION) {
    return { ok: false, error: { kind: 'unsupported-version', version: versioned.data.version } }
  }
  const parsed = savedSchema.safeParse(json)
  if (!parsed.success) return { ok: false, error: { kind: 'malformed' } }
  return { ok: true, value: parsed.data.windows }
}
