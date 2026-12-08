<script setup lang="ts">
import { computed } from 'vue'
import { ACTIONS, type ActionId } from '@/domain/actions'
import { SERVER_ABBREVIATIONS } from '@/domain/character'
import { assignedSlots, firstEmptySlot, type Key, type SlotIndex } from '@/domain/keys'
import KeyCap from '@/components/KeyCap.vue'
import { useKeyCapture } from '@/components/useKeyCapture'
import { useWorkspaceStore, type CharacterColumn, type LoadError } from '@/stores/workspace'

const workspace = useWorkspaceStore()
const capture = useKeyCapture()

function errorMessage(error: LoadError): string {
  switch (error.kind) {
    case 'missing':
      return 'keyconfig.ini がない'
    case 'unreadable':
      return `keyconfig.ini を読めない: ${error.message}`
    case 'missing-header':
      return 'keyconfig.ini の形式が違う'
    case 'duplicate-action':
      return `keyconfig.ini に同じ機能が2行ある: ${error.actionId}`
  }
}

// キーキャップ1つが1つの枠のボタンになる。key が null なら空きのキーキャップ
type SlotButton = { slot: SlotIndex; key: Key | null }

type Cell =
  | { kind: 'keys'; folderName: string; slots: SlotButton[]; changed: boolean }
  | { kind: 'absent'; folderName: string; slots: SlotButton[] }
  | { kind: 'error'; folderName: string }

// 割り当てたキーだけを並べ、3つに満たなければ空きのキーキャップを1つ足す。
// 空きのキーキャップは、空いている枠のうち最初のものに対応する(D-016)
function cellOf(column: CharacterColumn, actionId: ActionId): Cell {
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

const rows = computed(() =>
  ACTIONS.map((action) => ({
    action,
    cells: workspace.columns.map((column) => cellOf(column, action.id)),
  })),
)
</script>

<template>
  <div class="binding-grid">
    <table class="binding-grid__table" role="grid" aria-label="キー設定">
      <thead>
        <tr>
          <th class="binding-grid__corner" scope="col">機能</th>
          <th
            v-for="column in workspace.columns"
            :key="column.character.folderName"
            class="binding-grid__character"
            scope="col"
            :data-state="column.kind"
            :data-changed="column.kind === 'ok' && column.changedActions.size > 0"
          >
            <span class="binding-grid__server">{{
              SERVER_ABBREVIATIONS[column.character.server]
            }}</span>
            <span class="binding-grid__name">{{ column.character.name }}</span>
            <span v-if="column.kind === 'error'" class="binding-grid__error">{{
              errorMessage(column.error)
            }}</span>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="row.action.id">
          <th class="binding-grid__action" scope="row">{{ row.action.label }}</th>
          <td
            v-for="cell in row.cells"
            :key="cell.folderName"
            class="binding-grid__cell"
            :data-state="cell.kind"
            :data-changed="cell.kind === 'keys' && cell.changed"
          >
            <span
              v-if="cell.kind === 'absent'"
              title="ファイルにない(ゲームが次のログインで既定値を足す)"
              >—</span
            >
            <template v-if="cell.kind !== 'error'">
              <button
                v-for="{ slot, key } in cell.slots"
                :key="slot"
                type="button"
                class="binding-grid__slot"
                :data-state="
                  capture.isCapturing({
                    folderName: cell.folderName,
                    actionId: row.action.id,
                    slot,
                  })
                    ? 'capturing'
                    : 'idle'
                "
                @click="
                  capture.start({ folderName: cell.folderName, actionId: row.action.id, slot })
                "
              >
                <KeyCap :key-name="key" />
              </button>
            </template>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
