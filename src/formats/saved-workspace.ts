import { z } from 'zod'
import type { Layout } from '@/domain/layout'
import type { Result } from '@/domain/result'

// ブラウザに記憶する、ツール自身の状態(spec の M4)。実在のキャラのキー設定は記憶しない(ゲームのファイルが正)。
// ブラウザに残った文字は、古い版のツールが書いたものや壊れたものもありうるので、読むときに形を検査する

export type SavedWorkspace = { layout: Layout }

export type SavedWorkspaceParseError =
  { kind: 'malformed' } | { kind: 'unsupported-version'; version: unknown }

// 形を変えたら番号を上げ、古い番号の読み方を残す
const VERSION = 1

const versionSchema = z.object({ version: z.unknown() })

const savedSchema = z.object({
  version: z.literal(VERSION),
  tabs: z
    .array(z.object({ id: z.string(), name: z.string(), columns: z.array(z.string()) }))
    .min(1),
})

export function formatSavedWorkspace({ layout }: SavedWorkspace): string {
  return JSON.stringify({ version: VERSION, tabs: layout.tabs })
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    // 壊れた文字は想定内の失敗。呼び出し側で malformed にする
    return undefined
  }
}

// 1つの列は1つのタブにだけ入る(D-024)
function hasDuplicateColumns(layout: Layout): boolean {
  const columns = layout.tabs.flatMap((tab) => tab.columns)
  return new Set(columns).size !== columns.length
}

export function parseSavedWorkspace(
  text: string,
): Result<SavedWorkspace, SavedWorkspaceParseError> {
  const json = parseJson(text)
  const versioned = versionSchema.safeParse(json)
  if (versioned.success && versioned.data.version !== VERSION) {
    return { ok: false, error: { kind: 'unsupported-version', version: versioned.data.version } }
  }
  const parsed = savedSchema.safeParse(json)
  if (!parsed.success) return { ok: false, error: { kind: 'malformed' } }
  const layout = { tabs: parsed.data.tabs }
  if (hasDuplicateColumns(layout)) return { ok: false, error: { kind: 'malformed' } }
  return { ok: true, value: { layout } }
}
