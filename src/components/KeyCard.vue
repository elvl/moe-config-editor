<script setup lang="ts">
import { computed } from 'vue'
import type { ActionId } from '@/domain/actions'
import type { AliasMap } from '@/domain/key-alias'
import { cardRows } from '@/domain/key-card'
import type { Binding } from '@/domain/keys'
import KeyCap from '@/components/KeyCap.vue'

// 1人のキャラのキー設定を1枚にまとめたカード。何を並べるかは domain/key-card.ts の表で決める
const props = defineProps<{
  name: string
  bindings: ReadonlyMap<ActionId, Binding>
  aliases: AliasMap | null
}>()

const rows = computed(() => cardRows(props.bindings))
</script>

<template>
  <article class="key-card" :aria-label="name">
    <h3 class="key-card__name">{{ name }}</h3>
    <dl class="key-card__rows">
      <template v-for="row in rows" :key="row.name">
        <dt class="key-card__category">{{ row.name }}</dt>
        <dd class="key-card__keys">
          <span v-for="{ action, label, key } in row.keys" :key="action" class="key-card__key">
            <span v-if="label !== null" class="key-card__label">{{ label }}</span>
            <KeyCap :key-name="key" :aliases="aliases" />
          </span>
        </dd>
      </template>
    </dl>
  </article>
</template>
