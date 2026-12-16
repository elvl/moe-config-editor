<script setup lang="ts">
import { computed } from 'vue'
import type { GridInteraction } from '@/components/useGridInteraction'
import { useAliasesStore } from '@/stores/aliases'
import { TEXT } from '@/text/text'

// 操作の帯と同じ行の右に置く、表の見せ方の切り替え(D-042)。キーテストの間も使える
defineProps<{ grid: GridInteraction }>()

const aliases = useAliasesStore()

// エイリアスのタブを開いている間は表が見えないので、重複キーの表示は押せない(D-039)
const editingAliases = computed(() => aliases.view === 'aliases')
</script>

<template>
  <div class="view-toggles" role="toolbar" :aria-label="TEXT.viewToggles.label">
    <!--
      押す前に重複があるか分かるよう、選んでいるキャラの重複キーの数を出す。
      押すと重複キーの表示を切り替える。ゲームのボタンは押している間だけ強調するが、ここでは押すたびに切り替える(D-022)
    -->
    <button
      type="button"
      class="view-toggles__duplicates"
      :aria-pressed="grid.showDuplicates.value"
      :data-count="grid.duplicateCount.value ?? undefined"
      :disabled="editingAliases"
      @click="grid.toggleDuplicates()"
    >
      {{ TEXT.viewToggles.duplicates(grid.duplicateCount.value) }}
    </button>
    <!-- キーを名前のまま出すか、エイリアスで出すか。2つを並べ、選んでいるほうに aria-pressed を付ける -->
    <div class="view-toggles__key-display">
      <button
        type="button"
        class="view-toggles__key-names"
        :aria-pressed="!aliases.enabled"
        @click="aliases.show(false)"
      >
        {{ TEXT.viewToggles.keyNames }}
      </button>
      <button
        type="button"
        class="view-toggles__aliases"
        :aria-pressed="aliases.enabled"
        @click="aliases.show(true)"
      >
        {{ TEXT.viewToggles.aliases }}
      </button>
    </div>
  </div>
</template>
