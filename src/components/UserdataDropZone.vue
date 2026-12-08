<script setup lang="ts">
import { ref } from 'vue'
import { useWorkspaceStore } from '@/stores/workspace'

const workspace = useWorkspaceStore()

// 見た目を切り替えるためだけの、このコンポーネントの中の状態
const dragging = ref(false)

function onDragLeave(event: DragEvent) {
  // 子要素の上に移っただけでも dragleave が来るので、枠の外に出たときだけ戻す
  const { currentTarget, relatedTarget } = event
  if (currentTarget instanceof Node && relatedTarget instanceof Node) {
    if (currentTarget.contains(relatedTarget)) return
  }
  dragging.value = false
}

function onDrop(event: DragEvent) {
  dragging.value = false
  const entry = event.dataTransfer?.items[0]?.webkitGetAsEntry() ?? null
  void workspace.loadDropped(entry)
}
</script>

<template>
  <div
    class="drop-zone"
    :data-state="dragging ? 'dragging' : 'idle'"
    @dragenter.prevent="dragging = true"
    @dragover.prevent
    @dragleave="onDragLeave"
    @drop.prevent="onDrop"
  >
    <slot />
  </div>
</template>
