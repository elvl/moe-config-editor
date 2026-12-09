<script setup lang="ts">
import BindingGrid from '@/components/BindingGrid.vue'
import StatusLog from '@/components/StatusLog.vue'
</script>

<template>
  <main class="app">
    <header class="app__header">
      <h1 class="app__title">Master of Epic キー設定管理</h1>
    </header>
    <!-- 起動したときから、記憶していたタブとサンドボックスで表を出す。読み込みはツールバーから(D-030) -->
    <BindingGrid />
    <StatusLog />
  </main>
</template>
