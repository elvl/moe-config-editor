<script setup lang="ts">
import { computed } from 'vue'
import { useStatusLogStore } from '@/stores/status-log'
import { TEXT } from '@/text/text'

const statusLog = useStatusLogStore()

// 新しいものを DOM の先頭に置き、CSS の column-reverse で下に表示する。
// こうするとスクロールの位置が下端に張り付き、新しい知らせが常に見える(スクロールを JS で動かさずに済む)
const newestFirst = computed(() => statusLog.entries.toReversed())
</script>

<template>
  <footer class="status-log" role="log" :aria-label="TEXT.statusLog.label">
    <p
      v-for="entry in newestFirst"
      :key="entry.id"
      class="status-log__entry"
      :data-level="entry.level"
    >
      {{ entry.message }}
    </p>
  </footer>
</template>
