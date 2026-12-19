<script setup lang="ts">
import { useAliasesStore } from '@/stores/aliases'
import { useEmulatorStore } from '@/stores/emulator'
import { useThemeStore } from '@/stores/theme'
import { TEXT } from '@/text/text'

// 画面の右上の、モードの切り替え(D-042)。
// キーテストは操作の帯のほとんどの操作とぶつかるので、帯から離してここに置く
const emulator = useEmulatorStore()
const aliases = useAliasesStore()
const theme = useThemeStore()

// エイリアスとテストを行き来しやすいように、エイリアスのタブからでも始められる。
// テストは表を前提にするので、表のタブに戻してから始める(D-049)
function toggleTest() {
  if (emulator.mode === 'on') {
    emulator.stop()
    return
  }
  aliases.closeEditor()
  emulator.start()
}
</script>

<template>
  <div class="mode-switches" role="toolbar" :aria-label="TEXT.modeSwitches.label">
    <!--
      文字が今の状態を表すので、aria-pressed は付けない(D-039)。data-testing は、テスト中の目立つ見た目の手がかり
    -->
    <button
      type="button"
      class="mode-switches__test"
      :data-testing="emulator.mode === 'on'"
      @click="toggleTest()"
    >
      {{ emulator.mode === 'on' ? TEXT.modeSwitches.stopTest : TEXT.modeSwitches.startTest }}
    </button>
    <!-- 画面の色(D-041)。data-theme は、スライドのスイッチの見た目にするときの手がかり -->
    <button
      type="button"
      class="mode-switches__theme"
      :data-theme="theme.theme"
      @click="theme.toggle()"
    >
      {{ theme.theme === 'light' ? TEXT.modeSwitches.lightTheme : TEXT.modeSwitches.darkTheme }}
    </button>
  </div>
</template>
