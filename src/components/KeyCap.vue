<script setup lang="ts">
import { computed } from 'vue'
import { displayKey, type AliasMap } from '@/domain/key-alias'
import { MODIFIER_LABELS, type Key } from '@/domain/keys'
import MouseIcon from '@/components/MouseIcon.vue'
import { TEXT } from '@/text/text'

// null は空きの枠。Space キーと見分けられるよう、文字を出さずに形だけで示す(D-016)。
// aliases はキーのエイリアス(spec の M6)。null なら略称で出す
const props = defineProps<{ keyName: Key | null; aliases: AliasMap | null }>()

const shown = computed(() =>
  props.keyName === null
    ? null
    : { name: props.keyName, ...displayKey(props.keyName, props.aliases) },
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
    ><span class="key-cap__label" :data-label="shown.label.kind"
      ><MouseIcon v-if="shown.label.kind === 'icon'" :icon="shown.label.icon" /><template v-else>{{
        shown.label.text
      }}</template></span
    >
  </kbd>
</template>
