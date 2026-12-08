<script setup lang="ts">
import type { Key, SlotIndex } from '@/domain/keys'
import KeyCap from '@/components/KeyCap.vue'
import type { GridInteraction } from '@/components/useGridInteraction'
import type { GridRow } from '@/components/useGridRows'

// 表の1行。選択を1つ動かすたびに全部のセルを描き直すと、キーを押し続けたときに間に合わない。
// そこで行を部品に分け、この行に関係する値だけを props で受け取る。props が変わらない行は描き直されない。
// 描き直しの判定を崩さないよう、ここでは grid の状態を読まず、操作を呼ぶだけにする
const props = defineProps<{
  row: GridRow
  rowIndex: number
  // この行で選択されている列の範囲。選択がこの行になければ null
  selectedLeft: number | null
  selectedRight: number | null
  // この行に入力待ちの枠があれば、その列と枠
  capturingColumn: number | null
  capturingSlot: SlotIndex | null
  duplicates: { column: number; keys: ReadonlySet<Key> } | null
  grid: GridInteraction
}>()

function isSelected(column: number): boolean {
  return (
    props.selectedLeft !== null &&
    props.selectedRight !== null &&
    props.selectedLeft <= column &&
    column <= props.selectedRight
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
      @mousedown="grid.pressRowHeader($event, rowIndex)"
      @mouseenter="grid.enter({ row: rowIndex })"
    >
      {{ row.action.label }}
    </th>
    <td
      v-for="(cell, columnIndex) in row.cells"
      :key="cell.folderName"
      class="binding-grid__cell"
      :data-column="columnIndex"
      :data-row="rowIndex"
      :data-state="cell.kind"
      :data-changed="cell.kind === 'keys' && cell.changed"
      :aria-selected="isSelected(columnIndex)"
      @mousedown="grid.pressCell($event, { column: columnIndex, row: rowIndex })"
      @mouseenter="grid.enter({ column: columnIndex, row: rowIndex })"
    >
      <span v-if="cell.kind === 'absent'" title="ファイルにない(ゲームが次のログインで既定値を足す)"
        >—</span
      >
      <template v-if="cell.kind !== 'error'">
        <button
          v-for="{ slot, key } in cell.slots"
          :key="slot"
          type="button"
          class="binding-grid__slot"
          :data-state="
            capturingColumn === columnIndex && capturingSlot === slot ? 'capturing' : 'idle'
          "
          :data-duplicate="isDuplicate(columnIndex, key)"
          @mousedown="grid.pressSlot"
          @click="
            grid.startCapture(
              { folderName: cell.folderName, actionId: row.action.id, slot },
              { column: columnIndex, row: rowIndex },
            )
          "
        >
          <KeyCap :key-name="key" />
        </button>
      </template>
    </td>
  </tr>
</template>
