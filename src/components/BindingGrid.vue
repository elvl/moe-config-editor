<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { SERVER_ABBREVIATIONS } from '@/domain/character'
import { columnHeaderSelection } from '@/domain/grid'
import BindingGridRow from '@/components/BindingGridRow.vue'
import TabBar from '@/components/TabBar.vue'
import { useGridInteraction } from '@/components/useGridInteraction'
import { useGridRows } from '@/components/useGridRows'
import { useWorkspaceStore, type LoadError } from '@/stores/workspace'

const workspace = useWorkspaceStore()
const grid = useGridInteraction(useTemplateRef('root'), useTemplateRef('scroller'))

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

const rows = useGridRows()

// 行の部品には、その行に関係するときだけ値が入る形で渡す(BindingGridRow.vue、D-023)
function selectionIn(row: number) {
  const bounds = grid.selectionBounds.value
  return bounds && bounds.top <= row && row <= bounds.bottom ? bounds : null
}

function columnSelection(column: number) {
  return columnHeaderSelection(grid.selectionBounds.value, column, rows.value.length)
}

function capturingIn(row: number) {
  const capturing = grid.capturing.value
  return capturing?.cell.row === row ? capturing : null
}
</script>

<template>
  <section ref="root" class="binding-grid">
    <TabBar />
    <div class="binding-grid__toolbar">
      <!-- ゲームのボタンは押している間だけ強調するが、ここでは押すたびに切り替える(D-022) -->
      <button
        type="button"
        class="binding-grid__duplicates"
        :aria-pressed="grid.showDuplicates.value"
        @click="grid.showDuplicates.value = !grid.showDuplicates.value"
      >
        重複キー
      </button>
      <p v-if="grid.notice.value" class="binding-grid__notice" role="alert">
        {{ grid.notice.value }}
      </p>
    </div>
    <div ref="scroller" class="binding-grid__scroller">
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
              v-for="(column, columnIndex) in workspace.columns"
              :key="column.character.folderName"
              class="binding-grid__character"
              scope="col"
              :data-selection="columnSelection(columnIndex)"
              :aria-selected="columnSelection(columnIndex) === 'full'"
              :data-state="column.kind"
              :data-changed="column.kind === 'ok' && column.changedActions.size > 0"
              :data-new="workspace.newColumns.has(column.character.folderName)"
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
            :column-count="workspace.columns.length"
            :capturing-column="capturingIn(rowIndex)?.cell.column ?? null"
            :capturing-slot="capturingIn(rowIndex)?.slot ?? null"
            :duplicates="grid.duplicates.value"
            :grid="grid"
          />
        </tbody>
      </table>
    </div>
  </section>
</template>
