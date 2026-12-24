<script setup lang="ts">
import { computed } from 'vue'
import { SANDBOX_TAB_ID } from '@/domain/layout'
import ExportDialog from '@/components/ExportDialog.vue'
import LoadDialog from '@/components/LoadDialog.vue'
import type { GridInteraction } from '@/components/useGridInteraction'
import { useAliasesStore } from '@/stores/aliases'
import { namedBindingsOf, useWorkspaceStore } from '@/stores/workspace'
import { TEXT } from '@/text/text'

// 押すとすぐ終わる操作の帯。モードを切り替えるもの(テスト、表示の切り替え)は置かない(D-042)。
// ボタンだけを並べ、アイコンにするかどうかは CSS に任せる。
// できない操作は disabled にして、できるかどうかを見た目に出せるようにする
const props = defineProps<{ grid: GridInteraction }>()

const workspace = useWorkspaceStore()
const aliases = useAliasesStore()

// エイリアスの表を開いている間は、キー設定を編集しないので、元に戻すこともしない
const editable = computed(() => props.grid.editable.value)

// 画像にするキャラ。重複キーの表示と同じく、選択の終点のセルの列のキャラ
const cardTarget = computed(() => {
  const column = props.grid.focusColumn.value
  return column === null ? null : namedBindingsOf(workspace.columns[column], column)
})

// 列を足したり消したりするのは、サンドボックスの表が見えているときだけ
const inSandbox = computed(
  () => aliases.view === 'grid' && workspace.activeTab?.id === SANDBOX_TAB_ID,
)
</script>

<template>
  <div class="workspace-toolbar" role="toolbar" :aria-label="TEXT.toolbar.label">
    <LoadDialog />
    <ExportDialog :card-target="cardTarget" />
    <button
      type="button"
      class="workspace-toolbar__undo"
      :disabled="!editable || !workspace.canUndo"
      @click="workspace.undo()"
    >
      {{ TEXT.toolbar.undo }}
    </button>
    <button
      type="button"
      class="workspace-toolbar__redo"
      :disabled="!editable || !workspace.canRedo"
      @click="workspace.redo()"
    >
      {{ TEXT.toolbar.redo }}
    </button>
    <!-- 開いているタブによって増える操作。サンドボックスの列は足したり消したりできる(D-025) -->
    <template v-if="inSandbox">
      <button
        type="button"
        class="workspace-toolbar__add-column"
        @click="workspace.addSandboxColumn()"
      >
        {{ TEXT.toolbar.addColumn }}
      </button>
      <!-- 消すのに確認はしない(undo で戻せる) -->
      <button
        type="button"
        class="workspace-toolbar__remove-columns"
        :disabled="grid.wholeSelectedColumns.value.length === 0"
        @click="workspace.removeSandboxColumns(grid.wholeSelectedColumns.value)"
      >
        {{ TEXT.toolbar.removeColumns }}
      </button>
    </template>
  </div>
</template>
