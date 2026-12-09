<script setup lang="ts">
import { computed } from 'vue'
import { SANDBOX_TAB_ID } from '@/domain/layout'
import ExportDialog from '@/components/ExportDialog.vue'
import LoadDialog from '@/components/LoadDialog.vue'
import type { GridInteraction } from '@/components/useGridInteraction'
import { useAliasesStore } from '@/stores/aliases'
import { useEmulatorStore } from '@/stores/emulator'
import { useWorkspaceStore } from '@/stores/workspace'
import { TEXT } from '@/text/text'

// 画面の上の操作の並び。ボタンだけを並べ、アイコンにするかどうかは CSS(theme)に任せる。
// できない操作は disabled にして、できるかどうかを見た目に出せるようにする
const props = defineProps<{ grid: GridInteraction }>()

const workspace = useWorkspaceStore()
const emulator = useEmulatorStore()
const aliases = useAliasesStore()

// エミュレーターの間とエイリアスの表を開いている間は、キー設定を編集しないので、元に戻すこともしない
const editable = computed(() => props.grid.editable.value)

function toggleEmulator() {
  if (emulator.mode === 'on') emulator.stop()
  else emulator.start()
}

// エイリアスの表を開いている間は、表に戻るボタンのほかは押せなくする。
// 表が見えないのに表に働く操作を押せると、何が起きたか分からないので(作業者)
const editingAliases = computed(() => aliases.view === 'aliases')

// 列を足したり消したりするのは、サンドボックスの表が見えているときだけ
const inSandbox = computed(
  () => aliases.view === 'grid' && workspace.activeTab?.id === SANDBOX_TAB_ID,
)
</script>

<template>
  <div class="workspace-toolbar" role="toolbar" :aria-label="TEXT.toolbar.label">
    <LoadDialog :disabled="editingAliases" />
    <ExportDialog :disabled="editingAliases" />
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
    <!-- ゲームのボタンは押している間だけ強調するが、ここでは押すたびに切り替える(D-022) -->
    <button
      type="button"
      class="workspace-toolbar__duplicates"
      :aria-pressed="grid.showDuplicates.value"
      :disabled="editingAliases"
      @click="grid.toggleDuplicates()"
    >
      {{ TEXT.toolbar.duplicates }}
    </button>
    <!-- 表で選んだキャラのショートカットを動かしてみる。オンの間は右に欄が出る -->
    <button
      type="button"
      class="workspace-toolbar__emulator"
      :aria-pressed="emulator.mode === 'on'"
      :disabled="editingAliases"
      @click="toggleEmulator()"
    >
      {{ TEXT.toolbar.emulator }}
    </button>
    <!-- キーをエイリアスで表示するか。表とショートカットの窓の両方に効く(spec の M6) -->
    <button
      type="button"
      class="workspace-toolbar__aliases"
      :aria-pressed="aliases.enabled"
      :disabled="editingAliases"
      @click="aliases.toggle()"
    >
      {{ TEXT.toolbar.aliases }}
    </button>
    <!--
      表の代わりにエイリアスの表を出す。開いている間は、表に戻るボタンになる(作業者)。
      文字で今の状態が分かるので、aria-pressed は付けない(名前と押した状態の両方で示すと意味が二重になる)
    -->
    <button
      type="button"
      class="workspace-toolbar__edit-aliases"
      :data-editing="editingAliases"
      :disabled="emulator.mode === 'on'"
      @click="aliases.toggleEditor()"
    >
      {{ editingAliases ? TEXT.toolbar.backToGrid : TEXT.toolbar.editAliases }}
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
