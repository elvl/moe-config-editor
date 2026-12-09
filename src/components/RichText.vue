<script setup lang="ts">
import type { RichText } from '@/text/text'

// 文言の中の、文字とコードの切れ目の並びを描く。文言を HTML として書かずに済むようにするため(D-035)
defineProps<{ text: RichText }>()
</script>

<template>
  <template v-for="(part, index) in text" :key="index">
    <code v-if="typeof part !== 'string'">{{ part.code }}</code>
    <template v-else>{{ part }}</template>
  </template>
</template>
