import { computed } from 'vue'
import { ACTIONS, type ActionDefinition, type ActionId } from '@/domain/actions'
import { assignedSlots, firstEmptySlot, type Key, type SlotIndex } from '@/domain/keys'
import { useWorkspaceStore, type CharacterColumn } from '@/stores/workspace'

// キーキャップ1つが1つの枠のボタンになる。key が null なら空きのキーキャップ
export type SlotButton = { slot: SlotIndex; key: Key | null }

export type GridCell =
  | { kind: 'keys'; folderName: string; slots: SlotButton[]; changed: boolean }
  | { kind: 'absent'; folderName: string; slots: SlotButton[] }
  | { kind: 'error'; folderName: string }

export type GridRow = { action: ActionDefinition; cells: GridCell[] }

// 割り当てたキーだけを並べ、3つに満たなければ空きのキーキャップを1つ足す。
// 空きのキーキャップは、空いている枠のうち最初のものに対応する(D-016)
function cellOf(column: CharacterColumn, actionId: ActionId): GridCell {
  const folderName = column.character.folderName
  if (column.kind === 'error') return { kind: 'error', folderName }
  const binding = column.bindings.get(actionId)
  // 行がない機能は、どの枠も空いている
  if (!binding) return { kind: 'absent', folderName, slots: [{ slot: 0, key: null }] }
  const emptySlot = firstEmptySlot(binding)
  return {
    kind: 'keys',
    folderName,
    slots: [
      ...assignedSlots(binding),
      ...(emptySlot === null ? [] : [{ slot: emptySlot, key: null }]),
    ],
    changed: column.changedActions.has(actionId),
  }
}

// 表の行。割り当てが変わったときだけ作り直す(選択を動かしただけでは作り直さない)
export function useGridRows() {
  const workspace = useWorkspaceStore()
  return computed<GridRow[]>(() =>
    ACTIONS.map((action) => ({
      action,
      cells: workspace.columns.map((column) => cellOf(column, action.id)),
    })),
  )
}
