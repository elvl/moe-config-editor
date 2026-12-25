<script setup lang="ts">
import BindingGrid from '@/components/BindingGrid.vue'
import ModeSwitches from '@/components/ModeSwitches.vue'
import StatusLog from '@/components/StatusLog.vue'
import WelcomeDialog from '@/components/WelcomeDialog.vue'
import { TEXT } from '@/text/text'
</script>

<template>
  <main class="app">
    <header class="app__header">
      <h1 class="app__title">{{ TEXT.app.title }}</h1>
      <ModeSwitches />
    </header>
    <!-- 起動したときから、記憶していたタブとサンドボックスで表を出す。読み込みはツールバーから(D-030) -->
    <BindingGrid />
    <StatusLog />
    <WelcomeDialog />
  </main>
</template>
