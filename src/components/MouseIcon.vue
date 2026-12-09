<script setup lang="ts">
import { mouseIconChar, type MouseIcon } from '@/domain/key-alias'

// マウスのボタンの絵。フォント(MoE Mouse)の私用領域の文字で描く。
// 文字そのものには意味がないので読み上げさせず、名前は使う側が添える
defineProps<{ icon: MouseIcon }>()
</script>

<template>
  <span class="mouse-icon" :data-icon="icon" aria-hidden="true">{{ mouseIconChar(icon) }}</span>
</template>
