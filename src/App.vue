<script setup lang="ts">
import BindingGrid from '@/components/BindingGrid.vue'
import UserdataDropZone from '@/components/UserdataDropZone.vue'
import UserdataGuide from '@/components/UserdataGuide.vue'
import { useWorkspaceStore } from '@/stores/workspace'

const workspace = useWorkspaceStore()
</script>

<template>
  <UserdataDropZone>
    <main class="app">
      <h1 class="app__title">Master of Epic キー設定管理</h1>
      <!-- 読み込んだ後も、別の userdata を落とせば読み込み直す -->
      <BindingGrid v-if="workspace.columns.length > 0" />
      <UserdataGuide v-else />
    </main>
  </UserdataDropZone>
</template>
