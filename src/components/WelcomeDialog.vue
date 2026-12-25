<script setup lang="ts">
import { onMounted, useTemplateRef } from 'vue'
import { useWelcomeStore } from '@/stores/welcome'
import { TEXT } from '@/text/text'

// 初めて開いた人への案内(D-055)。読んだら二度と出さない
const welcome = useWelcomeStore()
const dialog = useTemplateRef('dialog')

onMounted(() => dialog.value?.showModal())
</script>

<template>
  <!-- ボタンでも Esc でも close が起きるので、どちらで閉じても読んだことにする -->
  <dialog
    v-if="!welcome.acknowledged"
    ref="dialog"
    class="welcome-dialog popup"
    :aria-label="TEXT.welcomeDialog.label"
    @close="welcome.acknowledge()"
  >
    <p>{{ TEXT.welcomeDialog.start }}</p>
    <p>
      <strong>{{ TEXT.welcomeDialog.mouseProfile }}</strong>
    </p>
    <form method="dialog">
      <button>{{ TEXT.welcomeDialog.close }}</button>
    </form>
  </dialog>
</template>
