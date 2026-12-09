<script setup lang="ts">
import { computed } from 'vue'
import { SERVER_ABBREVIATIONS } from '@/domain/character'
import { columnHeaderSelection, dropEdge } from '@/domain/grid'
import type { Tab } from '@/domain/layout'
import BindingGridRow from '@/components/BindingGridRow.vue'
import type { GridInteraction } from '@/components/useGridInteraction'
import { useGridRows } from '@/components/useGridRows'
import { useWorkspaceStore, type LoadError } from '@/stores/workspace'

// 1つのタブの表。開いていないタブの表も、隠して残しておく(D-027)。
// 選択や入力待ちは開いているタブにしかないので、active でないときは grid の状態を読まない。
// 読まなければ、選択を動かしても隠れた表は描き直されない
const props = defineProps<{ tab: Tab; active: boolean; grid: GridInteraction }>()

const workspace = useWorkspaceStore()
const columns = computed(() => workspace.columnsOf(props.tab))
const rows = useGridRows(() => columns.value)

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

const bounds = computed(() => (props.active ? props.grid.selectionBounds.value : null))

// 行の部品には、その行に関係するときだけ値が入る形で渡す(BindingGridRow.vue、D-023)
function selectionIn(row: number) {
  const selection = bounds.value
  return selection && selection.top <= row && row <= selection.bottom ? selection : null
}

function columnSelection(column: number) {
  return columnHeaderSelection(bounds.value, column, rows.value.length)
}

function capturingIn(row: number) {
  const capturing = props.active ? props.grid.capturing.value : null
  return capturing?.cell.row === row ? capturing : null
}

const dropBefore = computed(() => (props.active ? props.grid.dropBefore.value : null))

const duplicates = computed(() => (props.active ? props.grid.duplicates.value : null))
</script>

<template>
  <!-- 右クリックは選択に使うので、表の上ではブラウザのメニューを出さない(D-021) -->
  <table
    class="binding-grid__table"
    role="grid"
    aria-label="キー設定"
    aria-multiselectable="true"
    tabindex="0"
    @keydown="grid.onGridKeydown"
    @copy="grid.onCopy"
    @cut="grid.onCut"
    @paste="grid.onPaste"
    @contextmenu.prevent
  >
    <thead>
      <tr>
        <th class="binding-grid__corner" scope="col">機能</th>
        <th
          v-for="(column, columnIndex) in columns"
          :key="column.character.folderName"
          class="binding-grid__character"
          scope="col"
          :data-column="columnIndex"
          :data-selection="columnSelection(columnIndex)"
          :aria-selected="columnSelection(columnIndex) === 'full'"
          :data-state="column.kind"
          :data-changed="column.kind === 'ok' && column.changedActions.size > 0"
          :data-new="workspace.newColumns.has(column.character.folderName)"
          :data-drop-edge="dropEdge(dropBefore, columnIndex, columns.length) ?? undefined"
          @mousedown="grid.pressColumnHeader($event, columnIndex)"
          @mouseenter="grid.enter({ column: columnIndex })"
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
      <BindingGridRow
        v-for="(row, rowIndex) in rows"
        :key="row.action.id"
        :row="row"
        :row-index="rowIndex"
        :selection="selectionIn(rowIndex)"
        :column-count="columns.length"
        :capturing-column="capturingIn(rowIndex)?.cell.column ?? null"
        :capturing-slot="capturingIn(rowIndex)?.slot ?? null"
        :duplicates="duplicates"
        :grid="grid"
      />
    </tbody>
  </table>
</template>
