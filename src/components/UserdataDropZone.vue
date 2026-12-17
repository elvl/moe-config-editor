<script setup lang="ts">
import { ref } from 'vue'
import type { LoadFailure } from '@/stores/workspace'
import { TEXT } from '@/text/text'

// userdata の落とし先。読み込みの画面と、書き出しの前の読み直しで同じものを使う。
// 落とされたものの扱いは呼び出し側が決めるので、ここは受け取って渡すだけ
const { loading, failure } = defineProps<{ loading: boolean; failure: LoadFailure | null }>()
const emit = defineEmits<{ drop: [entry: FileSystemEntry | null] }>()

// 見た目を切り替えるためだけの、このコンポーネントの中の状態
const dragging = ref(false)

function failureMessage(reason: LoadFailure): string {
  switch (reason) {
    case 'not-a-folder':
      return TEXT.userdataDropZone.notAFolder
    case 'game-folder':
      return TEXT.userdataDropZone.gameFolder
    case 'no-characters':
      return TEXT.userdataDropZone.noCharacters
  }
}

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
  emit('drop', event.dataTransfer?.items[0]?.webkitGetAsEntry() ?? null)
}
</script>

<template>
  <section
    class="userdata-drop-zone"
    :aria-label="TEXT.userdataDropZone.label"
    :data-state="dragging ? 'dragging' : loading ? 'loading' : failure ? 'failed' : 'idle'"
    @dragenter.prevent="dragging = true"
    @dragover.prevent
    @dragleave="onDragLeave"
    @drop.prevent="onDrop"
  >
    <p v-if="loading">{{ TEXT.userdataDropZone.loading }}</p>
    <slot v-else />
  </section>
  <p v-if="failure" class="userdata-drop-zone__error" role="alert">
    {{ failureMessage(failure) }}
  </p>
</template>
