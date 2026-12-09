<script setup lang="ts">
import { computed } from 'vue'
import { actionLabel } from '@/domain/actions'
import { SHORTCUT_WINDOW_NAMES, type ShortcutWindowId } from '@/domain/shortcut'
import { macroTokens, type PageNumber, type SlotNumber } from '@/domain/macro'
import { useEmulatorInput } from '@/components/useEmulatorInput'
import { useEmulatorStore, type EmulatorTarget } from '@/stores/emulator'
import { TEXT } from '@/text/text'

// エミュレーターの間だけ、表の右に出す欄。キーボードの設定ツールのテストモードのように、押したものを流す(spec の M5)。
// この部品があるあいだ、キーとマウスのボタンをエミュレーターに渡す
const props = defineProps<{ target: EmulatorTarget | null }>()

const emulator = useEmulatorStore()

useEmulatorInput(() => props.target)

// 新しいものを DOM の先頭に置き、CSS の column-reverse で下に表示する(StatusLog.vue と同じ)
const newestFirst = computed(() => emulator.log.toReversed())

function placeOf(window: ShortcutWindowId, page: PageNumber, slot: SlotNumber): string {
  return TEXT.emulatorPane.place(SHORTCUT_WINDOW_NAMES[window], page, slot)
}
</script>

<template>
  <!-- 欄を押しても、表の選択(エミュレーターで動かすキャラ)を解かない -->
  <aside class="emulator-pane" :aria-label="TEXT.emulatorPane.title" data-keeps-selection>
    <header class="emulator-pane__header">
      <h2 class="emulator-pane__title">{{ TEXT.emulatorPane.title }}</h2>
      <button
        type="button"
        class="emulator-pane__close"
        :aria-label="TEXT.emulatorPane.close"
        @click="emulator.stop()"
      >
        {{ TEXT.emulatorPane.closeMark }}
      </button>
    </header>
    <div class="emulator-pane__actions">
      <button type="button" class="emulator-pane__clear" @click="emulator.clearLog()">
        {{ TEXT.emulatorPane.clear }}
      </button>
      <button type="button" class="emulator-pane__show-windows" @click="emulator.showAllWindows()">
        {{ TEXT.emulatorPane.showWindows }}
      </button>
    </div>
    <p class="emulator-pane__target" :data-empty="target === null">
      {{ target ? target.name : TEXT.emulatorPane.noTarget }}
    </p>
    <ol class="emulator-pane__log" role="log" :aria-label="TEXT.emulatorPane.log">
      <li
        v-for="{ id, count, event } in newestFirst"
        :key="id"
        class="emulator-pane__entry"
        :data-kind="event.kind"
      >
        <p class="emulator-pane__heading">
          <template v-if="event.kind === 'action'">
            <span class="emulator-pane__action">{{ actionLabel(event.actionId) }}</span>
          </template>
          <template v-else>
            <span class="emulator-pane__place">{{
              placeOf(event.window, event.page, event.slot)
            }}</span>
            <span v-if="event.kind === 'macro'" class="emulator-pane__macro-title">{{
              event.title
            }}</span>
          </template>
          <!-- 同じものが続いた回数。連打で行が流れないよう、1行にまとめる -->
          <span
            v-if="count > 1"
            class="emulator-pane__count"
            :aria-label="TEXT.emulatorPane.count(count)"
            >{{ count }}</span
          >
        </p>
        <ol v-if="event.kind === 'macro' && event.lines.length > 0" class="emulator-pane__lines">
          <li v-for="(line, index) in event.lines" :key="index" class="emulator-pane__line">
            <!-- コマンドと引数を色分けする。意味は解釈しない -->
            <span
              v-for="(token, tokenIndex) in macroTokens(line)"
              :key="tokenIndex"
              class="emulator-pane__token"
              :data-token="token.kind"
              >{{ token.text }}</span
            >
          </li>
        </ol>
      </li>
    </ol>
  </aside>
</template>
