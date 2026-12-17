import type { ActionId } from '@/domain/actions'
import { sameBinding, type Binding } from '@/domain/keys'

// 読み込んだ後にゲームでも設定が変わっていたとき、ディスクの最新の内容に、ツールでの編集を機能ごとに乗せ直す(D-045)。
// 割り当ては、ファイルに行がある機能だけを持つ(行がない機能はキーを持たない)

// ゲームとツールの両方で、同じ機能を違う割り当てに変えたもの。game が null なら、ゲームのファイルから行が消えた
export type EditConflict = { actionId: ActionId; game: Binding | null; tool: Binding }

// kept は、ぶつからずに乗せる、ツールで変えた割り当て。conflicts は、どちらを使うかをユーザーに選んでもらう
export type RebasePlan = {
  kept: ReadonlyMap<ActionId, Binding>
  conflicts: readonly EditConflict[]
}

function same(a: Binding | undefined, b: Binding | undefined): boolean {
  return a === undefined || b === undefined ? a === b : sameBinding(a, b)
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
    const before = original.get(actionId)
    if (same(tool, before)) continue
    const game = latest.get(actionId)
    // 両方で同じ割り当てにしたなら、乗せなくてもディスクがすでにそうなっている
    if (same(game, tool)) continue
    if (same(game, before)) kept.set(actionId, tool)
    else conflicts.push({ actionId, game: game ?? null, tool })
  }
  return { kept, conflicts }
}
