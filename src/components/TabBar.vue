<script setup lang="ts">
import { nextTick, ref } from 'vue'
import type { TabId } from '@/domain/layout'
import type { GridInteraction } from '@/components/useGridInteraction'
import { useWorkspaceStore } from '@/stores/workspace'
import { TEXT } from '@/text/text'

// 表の列をタブの上に落として移すので、表の操作の状態を受け取る
defineProps<{ grid: GridInteraction }>()

const workspace = useWorkspaceStore()

// 名前を書き換えている最中のタブ。書き換えは画面だけの一時的な状態なのでストアには置かない
const renaming = ref<{ id: TabId; name: string } | null>(null)
const nameInput = ref<HTMLInputElement[]>([])

async function startRename(id: TabId, name: string) {
  renaming.value = { id, name }
  await nextTick()
  nameInput.value[0]?.select()
}

// 空の名前ではタブを見分けられないので、元の名前のままにする
function finishRename() {
  const editing = renaming.value
  if (!editing) return
  renaming.value = null
  const name = editing.name.trim()
  if (name !== '') workspace.renameTab(editing.id, name)
}

function cancelRename() {
  renaming.value = null
}
</script>

<template>
  <div class="tab-bar">
    <div class="tab-bar__tabs" role="tablist" :aria-label="TEXT.tabBar.tabs">
      <div
        v-for="tab in workspace.tabs"
        :key="tab.id"
        class="tab-bar__item"
        :data-drop-target="grid.dropTab.value === tab.id"
        @mouseenter="grid.enterTab(tab.id)"
        @mouseleave="grid.leaveTab()"
      >
        <input
          v-if="renaming?.id === tab.id"
          ref="nameInput"
          v-model="renaming.name"
          class="tab-bar__name-input"
          :aria-label="TEXT.tabBar.nameInput"
          @keydown.enter="finishRename"
          @keydown.escape="cancelRename"
          @blur="finishRename"
        />
        <button
          v-else
          type="button"
          role="tab"
          class="tab-bar__tab inline-button"
          :aria-selected="workspace.activeTab?.id === tab.id"
          @click="workspace.selectTab(tab.id)"
          @dblclick="startRename(tab.id, tab.name)"
        >
          {{ tab.name }}
        </button>
        <!-- 最後の1つは消せない(D-024)。消してもキャラは最初のタブへ移り、undo で戻せるので確認しない -->
        <button
          v-if="workspace.tabs.length > 1"
          type="button"
          class="tab-bar__remove inline-button mark-button"
          :aria-label="TEXT.tabBar.remove(tab.name)"
          @click="workspace.removeTab(tab.id)"
        >
          {{ TEXT.tabBar.removeMark }}
        </button>
      </div>
      <!-- サンドボックスは1つだけで、消せず、最後に固定する。名前も変えない(D-025) -->
      <div
        class="tab-bar__item"
        data-sandbox="true"
        :data-drop-target="grid.dropTab.value === workspace.sandboxTab.id"
        @mouseenter="grid.enterTab(workspace.sandboxTab.id)"
        @mouseleave="grid.leaveTab()"
      >
        <button
          type="button"
          role="tab"
          class="tab-bar__tab inline-button"
          :aria-selected="workspace.activeTab?.id === workspace.sandboxTab.id"
          @click="workspace.selectTab(workspace.sandboxTab.id)"
        >
          {{ workspace.sandboxTab.name }}
        </button>
      </div>
    </div>
    <button
      type="button"
      class="tab-bar__add inline-button mark-button"
      :aria-label="TEXT.tabBar.add"
      @click="workspace.addTab()"
    >
      {{ TEXT.tabBar.addMark }}
    </button>
  </div>
</template>
