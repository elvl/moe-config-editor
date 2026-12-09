import { z } from 'zod'
import { isActionId, type ActionId } from '@/domain/actions'
import { isGameKey } from '@/domain/keyboard'
import type { Binding } from '@/domain/keys'
import type { ColumnId, Layout, Tab } from '@/domain/layout'
import type { Result } from '@/domain/result'
import { isBlankSandboxCharacter, isSandboxColumn, type SandboxCharacter } from '@/domain/sandbox'

// ブラウザに記憶する、ツール自身の状態(spec の M4)。実在のキャラのキー設定は記憶しない(ゲームのファイルが正)。
// ブラウザに残った文字は、古い版のツールが書いたものや壊れたものもありうるので、読むときに形を検査する

export type SavedSandbox = {
  columns: readonly ColumnId[]
  // 空でない架空のキャラだけ。並びにあってここにない列は、空の列
  characters: ReadonlyMap<ColumnId, SandboxCharacter>
}

// sandbox が null なら、サンドボックスを記憶していない(サンドボックスのない前の形式で記憶したもの)
export type SavedWorkspace = { tabs: readonly Tab[]; sandbox: SavedSandbox | null }

export type SavedWorkspaceParseError =
  { kind: 'malformed' } | { kind: 'unsupported-version'; version: unknown }

// 形を変えたら番号を上げ、古い番号の読み方を残す。
// 1: タブだけ。2: サンドボックスを足した(D-025)
const VERSION = 2

const versionSchema = z.object({ version: z.unknown() })

const tabsSchema = z
  .array(z.object({ id: z.string(), name: z.string(), columns: z.array(z.string()) }))
  .min(1)

const slotSchema = z.string().nullable()

const sandboxSchema = z.object({
  columns: z.array(z.string()),
  characters: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      bindings: z.record(z.string(), z.tuple([slotSchema, slotSchema, slotSchema])),
    }),
  ),
})

const version1Schema = z.object({ version: z.literal(1), tabs: tabsSchema })
const version2Schema = z.object({
  version: z.literal(VERSION),
  tabs: tabsSchema,
  sandbox: sandboxSchema,
})

// 空の架空のキャラは、記憶すべきデータではないので書かない(D-025)
export function formatSavedWorkspace(
  layout: Layout,
  characters: ReadonlyMap<ColumnId, SandboxCharacter>,
): string {
  return JSON.stringify({
    version: VERSION,
    tabs: layout.tabs,
    sandbox: {
      columns: layout.sandbox,
      characters: layout.sandbox.flatMap((id) => {
        const character = characters.get(id)
        if (!character || isBlankSandboxCharacter(character)) return []
        return [{ id, name: character.name, bindings: Object.fromEntries(character.bindings) }]
      }),
    },
  })
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    // 壊れた文字は想定内の失敗。呼び出し側で malformed にする
    return undefined
  }
}

// 1つの列は1つのタブにだけ入る(D-024)。実在のキャラのタブには、架空のキャラを入れない
function validTabs(tabs: readonly Tab[], sandboxColumns: readonly ColumnId[]): boolean {
  const columns = [...tabs.flatMap((tab) => tab.columns), ...sandboxColumns]
  return (
    new Set(columns).size === columns.length &&
    tabs.every((tab) => tab.columns.every((column) => !isSandboxColumn(column))) &&
    sandboxColumns.every(isSandboxColumn)
  )
}

// この版のツールが知らない機能は、ほかの版で増えたものかもしれないので読み飛ばす。
// キーは外から来た文字なので、ゲームに書ける表記かを確かめる。書けないものがあれば null
function bindingsOf(
  saved: Record<string, readonly [string | null, string | null, string | null]>,
): Map<ActionId, Binding> | null {
  const bindings = new Map<ActionId, Binding>()
  for (const [actionId, binding] of Object.entries(saved)) {
    if (binding.some((key) => key !== null && !isGameKey(key))) return null
    if (isActionId(actionId)) bindings.set(actionId, binding)
  }
  return bindings
}

function sandboxOf(saved: z.infer<typeof sandboxSchema>): SavedSandbox | null {
  const columns = new Set(saved.columns)
  const characters = new Map<ColumnId, SandboxCharacter>()
  for (const { id, name, bindings } of saved.characters) {
    const parsed = bindingsOf(bindings)
    if (!columns.has(id) || !parsed) return null
    characters.set(id, { name, bindings: parsed })
  }
  return { columns: saved.columns, characters }
}

export function parseSavedWorkspace(
  text: string,
): Result<SavedWorkspace, SavedWorkspaceParseError> {
  const malformed = { ok: false, error: { kind: 'malformed' } } as const
  const json = parseJson(text)
  const versioned = versionSchema.safeParse(json)
  if (versioned.success && versioned.data.version !== 1 && versioned.data.version !== VERSION) {
    return { ok: false, error: { kind: 'unsupported-version', version: versioned.data.version } }
  }
  const version1 = version1Schema.safeParse(json)
  if (version1.success) {
    const { tabs } = version1.data
    return validTabs(tabs, []) ? { ok: true, value: { tabs, sandbox: null } } : malformed
  }
  const parsed = version2Schema.safeParse(json)
  if (!parsed.success) return malformed
  const { tabs } = parsed.data
  const sandbox = sandboxOf(parsed.data.sandbox)
  if (!sandbox || !validTabs(tabs, sandbox.columns)) return malformed
  return { ok: true, value: { tabs, sandbox } }
}
