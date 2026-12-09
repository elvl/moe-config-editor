<script setup lang="ts">
import { computed } from 'vue'
import { SANDBOX_TAB_ID } from '@/domain/layout'
import ExportDialog from '@/components/ExportDialog.vue'
import LoadDialog from '@/components/LoadDialog.vue'
import type { GridInteraction } from '@/components/useGridInteraction'
import { useEmulatorStore } from '@/stores/emulator'
import { useWorkspaceStore } from '@/stores/workspace'
import { TEXT } from '@/text/text'

// 画面の上の操作の並び。ボタンだけを並べ、アイコンにするかどうかは CSS(theme)に任せる。
// できない操作は disabled にして、できるかどうかを見た目に出せるようにする
defineProps<{ grid: GridInteraction }>()

const workspace = useWorkspaceStore()
const emulator = useEmulatorStore()

// エミュレーターの間は、キー設定を編集しないので、元に戻すこともしない(spec の M5)
const editable = computed(() => emulator.mode === 'off')

function toggleEmulator() {
  if (emulator.mode === 'on') emulator.stop()
  else emulator.start()
}

const inSandbox = computed(() => workspace.activeTab?.id === SANDBOX_TAB_ID)
</script>

<template>
  <div class="workspace-toolbar" role="toolbar" :aria-label="TEXT.toolbar.label">
    <LoadDialog />
    <ExportDialog />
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
      @click="grid.toggleDuplicates()"
    >
      {{ TEXT.toolbar.duplicates }}
    </button>
    <!-- 表で選んだキャラのショートカットを動かしてみる。オンの間は右に欄が出る -->
    <button
      type="button"
      class="workspace-toolbar__emulator"
      :aria-pressed="emulator.mode === 'on'"
      @click="toggleEmulator()"
    >
      {{ TEXT.toolbar.emulator }}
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
