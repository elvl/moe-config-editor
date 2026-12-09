<script setup lang="ts">
import BindingGrid from '@/components/BindingGrid.vue'
import ExportDialog from '@/components/ExportDialog.vue'
import StatusLog from '@/components/StatusLog.vue'
import UserdataDropZone from '@/components/UserdataDropZone.vue'
import UserdataGuide from '@/components/UserdataGuide.vue'
import { useWorkspaceStore } from '@/stores/workspace'

const workspace = useWorkspaceStore()
</script>

<template>
  <UserdataDropZone>
    <main class="app">
      <header class="app__header">
        <h1 class="app__title">Master of Epic キー設定管理</h1>
        <ExportDialog v-if="workspace.hasCharacters" />
      </header>
      <!-- 読み込んだ後も、別の userdata を落とせば読み込み直す -->
      <BindingGrid v-if="workspace.hasCharacters" />
      <UserdataGuide v-else />
      <StatusLog />
    </main>
  </UserdataDropZone>
</template>
