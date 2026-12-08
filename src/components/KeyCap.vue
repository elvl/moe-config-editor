<script setup lang="ts">
import { computed } from 'vue'
import { describeKey, MODIFIER_LABELS, type Key } from '@/domain/keys'

const props = defineProps<{ keyName: Key }>()

const description = computed(() => describeKey(props.keyName))
</script>

<template>
  <!-- 表示は短くしてあるので、ファイル上の表記を名前として持たせる -->
  <kbd class="key-cap" :title="keyName" :aria-label="keyName">
    <span
      v-for="modifier in description.modifiers"
      :key="modifier"
      class="key-cap__modifier"
      :data-modifier="modifier"
      >{{ MODIFIER_LABELS[modifier] }}</span
    ><span class="key-cap__label">{{ description.label }}</span>
  </kbd>
</template>
