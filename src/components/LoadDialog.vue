<script setup lang="ts">
import { onMounted, onUnmounted, useTemplateRef, watch } from 'vue'
import RichText from '@/components/RichText.vue'
import UserdataDropZone from '@/components/UserdataDropZone.vue'
import { useWorkspaceStore } from '@/stores/workspace'
import { TEXT } from '@/text/text'

const workspace = useWorkspaceStore()
const dialog = useTemplateRef('dialog')

function open() {
  workspace.dismissLoadFailure()
  dialog.value?.showModal()
}

// 読み込めたら閉じる。失敗したら、理由を見せたまま開いておく
watch(
  () => workspace.loadStatus,
  (now, before) => {
    if (before.kind === 'loading' && now.kind === 'idle') dialog.value?.close()
  },
)

// 落とし先の外に落としたときに、ブラウザがファイルやフォルダを開いて、この画面から離れないようにする。
// 書き出しの画面の落とし先の外もこれで守る(このボタンは常に画面にある)
function preventNavigation(event: DragEvent) {
  event.preventDefault()
}

onMounted(() => {
  window.addEventListener('dragover', preventNavigation)
  window.addEventListener('drop', preventNavigation)
})
onUnmounted(() => {
  window.removeEventListener('dragover', preventNavigation)
  window.removeEventListener('drop', preventNavigation)
})
</script>

<template>
  <button type="button" class="load-dialog__open" @click="open">
    {{ TEXT.loadDialog.open }}
  </button>
  <dialog ref="dialog" class="load-dialog popup" aria-labelledby="load-dialog-title">
    <h2 id="load-dialog-title" class="load-dialog__title">{{ TEXT.loadDialog.title }}</h2>
    <!-- 読み込む場所をここだけにして、どこに落とせばよいかを分かりやすくする(D-030) -->
    <UserdataDropZone
      :loading="workspace.loadStatus.kind === 'loading'"
      :failure="workspace.loadStatus.kind === 'failed' ? workspace.loadStatus.reason : null"
      @drop="workspace.loadDropped"
    >
      <p v-for="(paragraph, index) in TEXT.loadDialog.guide" :key="index">
        <RichText :text="paragraph" />
      </p>
    </UserdataDropZone>
    <form method="dialog" class="load-dialog__actions">
      <button>{{ TEXT.loadDialog.close }}</button>
    </form>
  </dialog>
</template>
