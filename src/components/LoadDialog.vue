<script setup lang="ts">
import { onMounted, onUnmounted, ref, useTemplateRef, watch } from 'vue'
import RichText from '@/components/RichText.vue'
import { useWorkspaceStore, type LoadStatus } from '@/stores/workspace'
import { TEXT } from '@/text/text'

// disabled はエイリアスの表を開いている間。表に戻ってから読み込む(spec の M6)
defineProps<{ disabled: boolean }>()

const workspace = useWorkspaceStore()
const dialog = useTemplateRef('dialog')

// 見た目を切り替えるためだけの、このコンポーネントの中の状態
const dragging = ref(false)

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

function failureMessage(status: LoadStatus): string | null {
  if (status.kind !== 'failed') return null
  switch (status.reason) {
    case 'not-a-folder':
      return TEXT.loadDialog.notAFolder
    case 'no-characters':
      return TEXT.loadDialog.noCharacters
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
  const entry = event.dataTransfer?.items[0]?.webkitGetAsEntry() ?? null
  void workspace.loadDropped(entry)
}

// 落とし先の外に落としたときに、ブラウザがファイルやフォルダを開いて、この画面から離れないようにする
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
  <button type="button" class="load-dialog__open" :disabled="disabled" @click="open">
    {{ TEXT.loadDialog.open }}
  </button>
  <dialog ref="dialog" class="load-dialog popup" aria-labelledby="load-dialog-title">
    <h2 id="load-dialog-title" class="load-dialog__title">{{ TEXT.loadDialog.title }}</h2>
    <!-- 読み込む場所をここだけにして、どこに落とせばよいかを分かりやすくする(D-030) -->
    <section
      class="load-dialog__drop-zone"
      :aria-label="TEXT.loadDialog.dropZone"
      :data-state="dragging ? 'dragging' : workspace.loadStatus.kind"
      @dragenter.prevent="dragging = true"
      @dragover.prevent
      @dragleave="onDragLeave"
      @drop.prevent="onDrop"
    >
      <p v-if="workspace.loadStatus.kind === 'loading'">{{ TEXT.loadDialog.loading }}</p>
      <template v-else>
        <p v-for="(paragraph, index) in TEXT.loadDialog.guide" :key="index">
          <RichText :text="paragraph" />
        </p>
      </template>
    </section>
    <p v-if="failureMessage(workspace.loadStatus)" class="load-dialog__error" role="alert">
      {{ failureMessage(workspace.loadStatus) }}
    </p>
    <form method="dialog" class="load-dialog__actions">
      <button>{{ TEXT.loadDialog.close }}</button>
    </form>
  </dialog>
</template>
