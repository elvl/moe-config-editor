import { z } from 'zod'
import { MOUSE_ICONS, type AliasRow } from '@/domain/key-alias'
import type { Result } from '@/domain/result'
import { parseStoredJson } from '@/formats/stored-json'

// ブラウザに記憶する、キーのエイリアス(spec の M6)。どのキャラでも共通。
// 使う人の手元の機器に合わせた見た目の好みなので、タブの構成やショートカットの窓とは別に記憶する

export type SavedAliases = {
  // ツールバーでエイリアスの表示をオンにしているか
  enabled: boolean
  rows: readonly AliasRow[]
}

export type SavedAliasesParseError =
  { kind: 'malformed' } | { kind: 'unsupported-version'; version: unknown }

// 形を変えたら番号を上げ、古い番号の読み方を残す
const VERSION = 1

const labelSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('icon'), icon: z.enum(MOUSE_ICONS) }),
  z.object({ kind: z.literal('text'), text: z.string() }),
])

const savedSchema = z.object({
  version: z.literal(VERSION),
  enabled: z.boolean(),
  rows: z.array(z.object({ key: z.string().nullable(), label: labelSchema.nullable() })),
})

const versionSchema = z.object({ version: z.unknown() })

export function formatSavedAliases(aliases: SavedAliases): string {
  return JSON.stringify({ version: VERSION, ...aliases })
}

export function parseSavedAliases(text: string): Result<SavedAliases, SavedAliasesParseError> {
  const json = parseStoredJson(text)
  const versioned = versionSchema.safeParse(json)
  if (versioned.success && versioned.data.version !== VERSION) {
    return { ok: false, error: { kind: 'unsupported-version', version: versioned.data.version } }
  }
  const parsed = savedSchema.safeParse(json)
  if (!parsed.success) return { ok: false, error: { kind: 'malformed' } }
  return { ok: true, value: { enabled: parsed.data.enabled, rows: parsed.data.rows } }
}
