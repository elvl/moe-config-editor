<script setup lang="ts">
import { computed } from 'vue'
import { rowHeaderSelection, selectionEdges, type Bounds } from '@/domain/grid'
import type { AliasMap } from '@/domain/key-alias'
import type { Key, SlotIndex } from '@/domain/keys'
import KeyCap from '@/components/KeyCap.vue'
import type { GridInteraction } from '@/components/useGridInteraction'
import type { GridRow } from '@/components/useGridRows'
import { TEXT } from '@/text/text'

// 表の1行。選択を1つ動かすたびに全部のセルを描き直すと、キーを押し続けたときに間に合わない。
// そこで行を部品に分け、この行に関係する値だけを props で受け取る。props が変わらない行は描き直されない。
// 描き直しの判定を崩さないよう、ここでは grid の状態を読まず、操作を呼ぶだけにする
const props = defineProps<{
  row: GridRow
  rowIndex: number
  // 選択範囲。選択がこの行にかかっていなければ null
  selection: Bounds | null
  columnCount: number
  // この行に入力待ちの枠があれば、その列と枠
  capturingColumn: number | null
  capturingSlot: SlotIndex | null
  duplicates: { column: number; keys: ReadonlySet<Key> } | null
  // キーのエイリアス。オフなら null。表の全部の行で同じものを渡す
  aliases: AliasMap | null
  grid: GridInteraction
}>()

const headerSelection = computed(() =>
  rowHeaderSelection(props.selection, props.rowIndex, props.columnCount),
)

// 範囲の外周に接する辺。範囲全体を1つの枠で囲んで見せる。空白で区切り、CSS の ~= で当てる
function edgesOf(column: number): string | undefined {
  if (!props.selection) return undefined
  const edges = selectionEdges(props.selection, { column, row: props.rowIndex })
  return edges.length > 0 ? edges.join(' ') : undefined
}

function isSelected(column: number): boolean {
  return (
    props.selection !== null && props.selection.left <= column && column <= props.selection.right
  )
}

function isDuplicate(column: number, key: Key | null): boolean {
  return key !== null && props.duplicates?.column === column && props.duplicates.keys.has(key)
}
</script>

<template>
  <tr>
    <th
      class="binding-grid__action"
      scope="row"
      :data-selection="headerSelection"
      :aria-selected="headerSelection === 'full'"
      @mousedown="grid.pressRowHeader($event, rowIndex)"
      @mouseenter="grid.enter({ row: rowIndex })"
    >
      {{ row.action.label }}
    </th>
    <td
      v-for="(cell, columnIndex) in row.cells"
      :key="cell.columnId"
      class="binding-grid__cell"
      :data-column="columnIndex"
      :data-row="rowIndex"
      :data-state="cell.kind"
      :data-changed="cell.kind === 'keys' && cell.changed"
      :aria-selected="isSelected(columnIndex)"
      :data-selection-edge="edgesOf(columnIndex)"
      @mousedown="grid.pressCell($event, { column: columnIndex, row: rowIndex })"
      @mouseenter="grid.enter({ column: columnIndex, row: rowIndex })"
    >
      <span v-if="cell.kind === 'absent'" :title="TEXT.grid.absentHint">{{
        TEXT.grid.absent
      }}</span>
      <template v-if="cell.kind !== 'error'">
        <button
          v-for="{ slot, key } in cell.slots"
          :key="slot"
          type="button"
          class="binding-grid__slot key-slot"
          :data-slot="slot"
          :data-state="
            capturingColumn === columnIndex && capturingSlot === slot ? 'capturing' : 'idle'
          "
          :data-duplicate="isDuplicate(columnIndex, key)"
          @mousedown="grid.pressSlot($event, { column: columnIndex, row: rowIndex })"
          @click="
            grid.startCapture(
              { columnId: cell.columnId, actionId: row.action.id, slot },
              { column: columnIndex, row: rowIndex },
            )
          "
        >
          <KeyCap :key-name="key" :aliases="aliases" />
        </button>
      </template>
    </td>
  </tr>
</template>
