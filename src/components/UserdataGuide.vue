<script setup lang="ts">
import { useWorkspaceStore } from '@/stores/workspace'

const workspace = useWorkspaceStore()
</script>

<template>
  <section class="userdata-guide" :data-state="workspace.loadState.kind">
    <p v-if="workspace.loadState.kind === 'loading'">読み込み中…</p>
    <template v-else>
      <p v-if="workspace.loadState.kind === 'rejected'" class="userdata-guide__error" role="alert">
        フォルダではないものが落とされました。
      </p>
      <p
        v-else-if="workspace.loadState.kind === 'loaded'"
        class="userdata-guide__error"
        role="alert"
      >
        キャラのフォルダが見つかりませんでした。
      </p>
      <p>
        ゲームの
        <code>userdata</code>
        フォルダを、エクスプローラーからこの画面にドラッグ&amp;ドロップしてください。
      </p>
      <p>
        例:
        <code>C:\Program Files (x86)\…\Master of Epic\userdata</code
        >。ゲームのフォルダごと落としても読み込めます。
      </p>
    </template>
  </section>
</template>
