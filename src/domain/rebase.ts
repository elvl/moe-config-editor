import type { ActionId } from '@/domain/actions'
import { EMPTY_BINDING, sameBinding, type Binding } from '@/domain/keys'

// 読み込んだ後にゲームでも設定が変わっていたとき、ディスクの最新の内容に、ツールでの編集を機能ごとに乗せ直す(D-045)。
// 割り当てにない機能(ファイルに行がない機能)は、空きとみなす(D-050)

// ゲームとツールの両方で、同じ機能を違う割り当てに変えたもの
export type EditConflict = { actionId: ActionId; game: Binding; tool: Binding }

// kept は、ぶつからずに乗せる、ツールで変えた割り当て。conflicts は、どちらを使うかをユーザーに選んでもらう
export type RebasePlan = {
  kept: ReadonlyMap<ActionId, Binding>
  conflicts: readonly EditConflict[]
}

export function planRebase(
  original: ReadonlyMap<ActionId, Binding>,
  edited: ReadonlyMap<ActionId, Binding>,
  latest: ReadonlyMap<ActionId, Binding>,
): RebasePlan {
  const kept = new Map<ActionId, Binding>()
  const conflicts: EditConflict[] = []
  // 編集で行が消えることはないので、編集後の側から見れば、ツールで変えた機能をすべて拾える
  for (const [actionId, tool] of edited) {
    const before = original.get(actionId) ?? EMPTY_BINDING
    if (sameBinding(tool, before)) continue
    const game = latest.get(actionId) ?? EMPTY_BINDING
    // 両方で同じ割り当てにしたなら、乗せなくてもディスクがすでにそうなっている
    if (sameBinding(game, tool)) continue
    if (sameBinding(game, before)) kept.set(actionId, tool)
    else conflicts.push({ actionId, game, tool })
  }
  return { kept, conflicts }
}
