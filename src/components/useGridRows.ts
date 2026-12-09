import { computed } from 'vue'
import { ACTIONS, type ActionDefinition, type ActionId } from '@/domain/actions'
import {
  assignedSlots,
  EMPTY_BINDING,
  firstEmptySlot,
  type Binding,
  type Key,
  type SlotIndex,
} from '@/domain/keys'
import type { ColumnId } from '@/domain/layout'
import type { CharacterColumn } from '@/stores/workspace'

// キーキャップ1つが1つの枠のボタンになる。key が null なら空きのキーキャップ
export type SlotButton = { slot: SlotIndex; key: Key | null }

export type GridCell =
  | { kind: 'keys'; columnId: ColumnId; slots: SlotButton[]; changed: boolean }
  | { kind: 'absent'; columnId: ColumnId; slots: SlotButton[] }
  | { kind: 'error'; columnId: ColumnId }

export type GridRow = { action: ActionDefinition; cells: GridCell[] }

function slotsOf(binding: Binding): SlotButton[] {
  const emptySlot = firstEmptySlot(binding)
  return [
    ...assignedSlots(binding),
    ...(emptySlot === null ? [] : [{ slot: emptySlot, key: null }]),
  ]
}

// 割り当てたキーだけを並べ、3つに満たなければ空きのキーキャップを1つ足す。
// 空きのキーキャップは、空いている枠のうち最初のものに対応する(D-016)
function cellOf(column: CharacterColumn, actionId: ActionId): GridCell {
  const columnId = column.id
  switch (column.kind) {
    case 'error':
      return { kind: 'error', columnId }
    case 'sandbox':
      // 架空のキャラにはファイルがないので、行のない機能も「ファイルにない」ではなく空きとして見せる
      return {
        kind: 'keys',
        columnId,
        slots: slotsOf(column.bindings.get(actionId) ?? EMPTY_BINDING),
        changed: false,
      }
    case 'ok': {
      const binding = column.bindings.get(actionId)
      // 行がない機能は、どの枠も空いている
      if (!binding) return { kind: 'absent', columnId, slots: [{ slot: 0, key: null }] }
      return {
        kind: 'keys',
        columnId,
        slots: slotsOf(binding),
        changed: column.changedActions.has(actionId),
      }
    }
  }
}

// 表の行。割り当てが変わったときだけ作り直す(選択を動かしただけでは作り直さない)
export function useGridRows(columns: () => readonly CharacterColumn[]) {
  return computed<GridRow[]>(() =>
    ACTIONS.map((action) => ({
      action,
      cells: columns().map((column) => cellOf(column, action.id)),
    })),
  )
}
