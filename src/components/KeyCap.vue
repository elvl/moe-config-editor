<script setup lang="ts">
import { computed } from 'vue'
import { describeKey, MODIFIER_LABELS, type Key } from '@/domain/keys'
import { TEXT } from '@/text/text'

// null は空きの枠。Space キーと見分けられるよう、文字を出さずに形だけで示す(D-016)
const props = defineProps<{ keyName: Key | null }>()

const shown = computed(() =>
  props.keyName === null ? null : { name: props.keyName, ...describeKey(props.keyName) },
)
</script>

<template>
  <kbd
    v-if="shown === null"
    class="key-cap"
    data-state="empty"
    :aria-label="TEXT.grid.emptySlot"
  ></kbd>
  <!-- 表示は短くしてあるので、ファイル上の表記を名前として持たせる -->
  <kbd v-else class="key-cap" :title="shown.name" :aria-label="shown.name">
    <span
      v-for="modifier in shown.modifiers"
      :key="modifier"
      class="key-cap__modifier"
      :data-modifier="modifier"
      >{{ MODIFIER_LABELS[modifier] }}</span
    ><span class="key-cap__label">{{ shown.label }}</span>
  </kbd>
</template>
