import type { ActionId } from '@/domain/actions'
import { EMPTY_BINDING, sameBinding, type Binding } from '@/domain/keys'
import type { ColumnId } from '@/domain/layout'
import { TEXT } from '@/text/text'

// サンドボックスの架空のキャラ(D-025)。ゲームのファイルには書かないので、keyconfig.ini の文字ではなく割り当てだけを持つ。
// bindings にない機能は、すべての枠が空き
export type SandboxCharacter = {
  name: string
  bindings: ReadonlyMap<ActionId, Binding>
}

export const BLANK_SANDBOX_CHARACTER: SandboxCharacter = { name: '', bindings: new Map() }

// 最初に並べる空の列の数。表計算ソフトのように、すぐ書き込める状態で始める(D-025)
export const INITIAL_SANDBOX_COLUMNS = 10

// 画面での呼び名。名前は空でもよいが、空のままだと見分けにくいので、左から何番目かで呼ぶ。index は 0 から
export function sandboxName(name: string, index: number): string {
  return name === '' ? TEXT.grid.unnamed(index + 1) : name
}

const PREFIX = 'sandbox/'

// 架空のキャラは名前が空のこともあるので、フォルダ名の代わりに一意の ID を付ける。
// 実在のキャラのフォルダ名は「サーバー_名前_」の形なので、この接頭辞とは重ならない
export function sandboxColumnId(uuid: string): ColumnId {
  return `${PREFIX}${uuid}`
}

export function isSandboxColumn(id: ColumnId): boolean {
  return id.startsWith(PREFIX)
}

// 名前かキーのどれかがあれば、記憶すべきデータとみなす(D-025)
export function isBlankSandboxCharacter({ name, bindings }: SandboxCharacter): boolean {
  return (
    name === '' && [...bindings.values()].every((binding) => sameBinding(binding, EMPTY_BINDING))
  )
}

export function withSandboxBinding(
  character: SandboxCharacter,
  actionId: ActionId,
  binding: Binding,
): SandboxCharacter {
  if (sameBinding(character.bindings.get(actionId) ?? EMPTY_BINDING, binding)) return character
  return { ...character, bindings: new Map(character.bindings).set(actionId, binding) }
}
