<script setup lang="ts">
import { ref, useTemplateRef } from 'vue'
import { SERVER_ABBREVIATIONS } from '@/domain/character'
import RichText from '@/components/RichText.vue'
import { useWorkspaceStore } from '@/stores/workspace'
import { TEXT } from '@/text/text'

// disabled はエイリアスの表を開いている間。表に戻ってから書き出す(spec の M6)
defineProps<{ disabled: boolean }>()

const workspace = useWorkspaceStore()
const dialog = useTemplateRef('dialog')
// 元に戻せることを優先して、開くたびにオンから始める(D-009)
const includeBackup = ref(true)

function open() {
  includeBackup.value = true
  dialog.value?.showModal()
}
</script>

<template>
  <button
    type="button"
    class="export-dialog__open"
    :disabled="disabled || workspace.changedCharacters.length === 0"
    @click="open"
  >
    {{ TEXT.exportDialog.open }}
  </button>
  <dialog ref="dialog" class="export-dialog" aria-labelledby="export-dialog-title">
    <h2 id="export-dialog-title" class="export-dialog__title">{{ TEXT.exportDialog.title }}</h2>
    <p>{{ TEXT.exportDialog.summary(workspace.changedCharacters.length) }}</p>
    <ul class="export-dialog__characters" :aria-label="TEXT.exportDialog.characters">
      <li v-for="character in workspace.changedCharacters" :key="character.folderName">
        {{ SERVER_ABBREVIATIONS[character.server] }} {{ character.name }}
      </li>
    </ul>
    <label class="export-dialog__backup">
      <input v-model="includeBackup" type="checkbox" />
      {{ TEXT.exportDialog.includeBackup }}
    </label>
    <section class="export-dialog__steps" aria-labelledby="export-dialog-steps-title">
      <h3 id="export-dialog-steps-title">{{ TEXT.exportDialog.stepsTitle }}</h3>
      <ol>
        <li v-for="(step, index) in TEXT.exportDialog.steps" :key="index">
          <RichText :text="step" />
        </li>
        <li v-if="includeBackup"><RichText :text="TEXT.exportDialog.restoreStep" /></li>
      </ol>
    </section>
    <form method="dialog" class="export-dialog__actions">
      <button type="button" @click="workspace.downloadExport(includeBackup)">
        {{ TEXT.exportDialog.download }}
      </button>
      <button>{{ TEXT.exportDialog.close }}</button>
    </form>
  </dialog>
</template>
