<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { SERVER_ABBREVIATIONS } from '@/domain/character'
import { columnHeaderSelection, dropEdge } from '@/domain/grid'
import type { ColumnId, Tab } from '@/domain/layout'
import BindingGridRow from '@/components/BindingGridRow.vue'
import type { GridInteraction } from '@/components/useGridInteraction'
import { useGridRows } from '@/components/useGridRows'
import { useAliasesStore } from '@/stores/aliases'
import { useWorkspaceStore, type LoadError } from '@/stores/workspace'
import { TEXT } from '@/text/text'

// 1つのタブの表。開いていないタブの表も、隠して残しておく(D-027)。
// 選択や入力待ちは開いているタブにしかないので、active でないときは grid の状態を読まない。
// 読まなければ、選択を動かしても隠れた表は描き直されない
const props = defineProps<{ tab: Tab; active: boolean; grid: GridInteraction }>()

const workspace = useWorkspaceStore()
const aliases = useAliasesStore()
const columns = computed(() => workspace.columnsOf(props.tab))
const rows = useGridRows(() => columns.value)

// 名前を書き換えている最中の架空のキャラ。書き換えは画面だけの一時的な状態なのでストアには置かない
const renaming = ref<{ id: ColumnId; name: string } | null>(null)
const nameInput = ref<HTMLInputElement[]>([])

async function startRename(id: ColumnId, name: string) {
  renaming.value = { id, name }
  await nextTick()
  nameInput.value[0]?.select()
}

// 架空のキャラの名前は空でもよい(D-025)
function finishRename() {
  const editing = renaming.value
  if (!editing) return
  renaming.value = null
  workspace.renameSandboxCharacter(editing.id, editing.name.trim())
}

// 入力欄のキーは、表の操作(矢印での選択の移動、Backspace でのクリアなど)に渡さない
function onNameKeydown(event: KeyboardEvent) {
  event.stopPropagation()
  if (event.key === 'Enter') finishRename()
  if (event.key === 'Escape') renaming.value = null
}

function errorMessage(error: LoadError): string {
  switch (error.kind) {
    case 'missing':
      return TEXT.grid.keyconfigMissing
    case 'unreadable':
      return TEXT.grid.keyconfigUnreadable(error.message)
    case 'missing-header':
      return TEXT.grid.keyconfigMalformed
    case 'duplicate-action':
      return TEXT.grid.keyconfigDuplicate(error.actionId)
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
    class="binding-grid__table sheet"
    role="grid"
    :aria-label="TEXT.grid.label"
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
        <th class="binding-grid__corner" scope="col">{{ TEXT.grid.corner }}</th>
        <th
          v-for="(column, columnIndex) in columns"
          :key="column.id"
          class="binding-grid__character"
          scope="col"
          :data-column="columnIndex"
          :data-selection="columnSelection(columnIndex)"
          :aria-selected="columnSelection(columnIndex) === 'full'"
          :data-state="column.kind"
          :data-changed="column.kind === 'ok' && column.changedActions.size > 0"
          :data-new="workspace.newColumns.has(column.id)"
          :data-drop-edge="dropEdge(dropBefore, columnIndex, columns.length) ?? undefined"
          @mousedown="grid.pressColumnHeader($event, columnIndex)"
          @mouseenter="grid.enter({ column: columnIndex })"
          @dblclick="column.kind === 'sandbox' && startRename(column.id, column.name)"
        >
          <template v-if="column.kind === 'sandbox'">
            <!-- 入力欄の操作は、表の選択やコピーと貼り付けに渡さない -->
            <input
              v-if="renaming?.id === column.id"
              ref="nameInput"
              v-model="renaming.name"
              class="binding-grid__name-input"
              :aria-label="TEXT.grid.nameInput"
              @keydown="onNameKeydown"
              @blur="finishRename"
              @mousedown.stop
              @copy.stop
              @cut.stop
              @paste.stop
            />
            <!--
              名前は空でもよいが、見出しが空だと列を見分けにくいので、左から何番目かで呼ぶ。
              記憶する名前ではなく、出すときだけの呼び名なので、列を並べ替えると番号も変わる
            -->
            <span v-else class="binding-grid__name" :data-empty="column.name === ''">{{
              column.name === '' ? TEXT.grid.unnamed(columnIndex + 1) : column.name
            }}</span>
          </template>
          <template v-else>
            <span class="binding-grid__server">{{
              SERVER_ABBREVIATIONS[column.character.server]
            }}</span>
            <span class="binding-grid__name">{{ column.character.name }}</span>
            <span v-if="column.kind === 'error'" class="binding-grid__error">{{
              errorMessage(column.error)
            }}</span>
          </template>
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
        :aliases="aliases.shown"
        :grid="grid"
      />
    </tbody>
  </table>
</template>
