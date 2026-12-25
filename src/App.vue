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
      <!-- README を読みに行けるように、リポジトリへのリンクにする。編集中の内容が消えないよう、別のタブで開く -->
      <h1 class="app__title">
        <a
          class="app__repository-link"
          href="https://github.com/elvl/moe-config-editor"
          target="_blank"
          >{{ TEXT.app.title }}</a
        >
      </h1>
      <ModeSwitches />
    </header>
    <!-- 起動したときから、記憶していたタブとサンドボックスで表を出す。読み込みはツールバーから(D-030) -->
    <BindingGrid />
    <StatusLog />
    <WelcomeDialog />
  </main>
</template>
