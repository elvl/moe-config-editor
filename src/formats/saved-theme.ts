import { z } from 'zod'
import type { Result } from '@/domain/result'
import { parseStoredJson } from '@/formats/stored-json'

// ブラウザに記憶する、画面の色(D-041)。使う人の好みなので、ほかの記憶とは別にする

export const THEMES = ['light', 'dark'] as const

export type Theme = (typeof THEMES)[number]

export type SavedThemeParseError =
  { kind: 'malformed' } | { kind: 'unsupported-version'; version: unknown }

// 形を変えたら番号を上げ、古い番号の読み方を残す
const VERSION = 1

const savedSchema = z.object({ version: z.literal(VERSION), theme: z.enum(THEMES) })

const versionSchema = z.object({ version: z.unknown() })

export function formatSavedTheme(theme: Theme): string {
  return JSON.stringify({ version: VERSION, theme })
}

export function parseSavedTheme(text: string): Result<Theme, SavedThemeParseError> {
  const json = parseStoredJson(text)
  const versioned = versionSchema.safeParse(json)
  if (versioned.success && versioned.data.version !== VERSION) {
    return { ok: false, error: { kind: 'unsupported-version', version: versioned.data.version } }
  }
  const parsed = savedSchema.safeParse(json)
  if (!parsed.success) return { ok: false, error: { kind: 'malformed' } }
  return { ok: true, value: parsed.data.theme }
}
