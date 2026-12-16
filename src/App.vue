<script setup lang="ts">
import BindingGrid from '@/components/BindingGrid.vue'
import ModeSwitches from '@/components/ModeSwitches.vue'
import StatusLog from '@/components/StatusLog.vue'
import { TEXT } from '@/text/text'
</script>

<template>
  <main class="app">
    <!--
      起動したときから、記憶していたタブとサンドボックスで表を出す。読み込みはツールバーから(D-030)。
      タイトルの行は表の部品の一番上の行に入れる。キーテストの欄を、タイトルの行から表の下端までの高さで右に出し、
      右寄せのもの(モードの切り替えと表示の切り替え)を、欄の左に縦に揃えるため(D-042)
    -->
    <BindingGrid>
      <template #header>
        <header class="app__header">
          <h1 class="app__title">{{ TEXT.app.title }}</h1>
          <ModeSwitches />
        </header>
      </template>
    </BindingGrid>
    <StatusLog />
  </main>
</template>
