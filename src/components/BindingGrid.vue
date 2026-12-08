<script setup lang="ts">
import { computed } from 'vue'
import { ACTIONS, type ActionId } from '@/domain/actions'
import { SERVER_ABBREVIATIONS } from '@/domain/character'
import type { Key } from '@/domain/keys'
import KeyCap from '@/components/KeyCap.vue'
import { useWorkspaceStore, type CharacterColumn, type LoadError } from '@/stores/workspace'

const workspace = useWorkspaceStore()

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

type Cell =
  | { kind: 'keys'; folderName: string; keys: Key[] }
  | { kind: 'absent'; folderName: string }
  | { kind: 'error'; folderName: string }

// 空きの枠は並べない(D-016)
function cellOf(column: CharacterColumn, actionId: ActionId): Cell {
  const folderName = column.character.folderName
  if (column.kind === 'error') return { kind: 'error', folderName }
  const binding = column.bindings.get(actionId)
  if (!binding) return { kind: 'absent', folderName }
  return { kind: 'keys', folderName, keys: binding.filter((key) => key !== null) }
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
          >
            <template v-if="cell.kind === 'keys'">
              <KeyCap v-for="(key, slot) in cell.keys" :key="slot" :key-name="key" />
            </template>
            <span
              v-else-if="cell.kind === 'absent'"
              title="ファイルにない(ゲームが次のログインで既定値を足す)"
              >—</span
            >
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
