<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import type { TabId } from '@/domain/layout'
import { SHORTCUT_WINDOWS } from '@/domain/shortcut'
import BindingGridTable from '@/components/BindingGridTable.vue'
import EmulatorPane from '@/components/EmulatorPane.vue'
import KeyAliasTable from '@/components/KeyAliasTable.vue'
import ShortcutWindow from '@/components/ShortcutWindow.vue'
import TabBar from '@/components/TabBar.vue'
import ViewToggles from '@/components/ViewToggles.vue'
import WorkspaceToolbar from '@/components/WorkspaceToolbar.vue'
import { useGridInteraction } from '@/components/useGridInteraction'
import { useAliasesStore } from '@/stores/aliases'
import { useEmulatorStore, type EmulatorTarget } from '@/stores/emulator'
import { useWorkspaceStore } from '@/stores/workspace'
import { TEXT } from '@/text/text'

const workspace = useWorkspaceStore()
const emulator = useEmulatorStore()
const aliases = useAliasesStore()

// 見えているタブの表。エイリアスのタブを開いている間は、どのタブの表も見せない(作り直さずに隠すだけ。D-027)
function isShown(tabId: TabId): boolean {
  return aliases.view === 'grid' && tabId === workspace.activeTab?.id
}

// タブごとにスクロールする枠を持つ。タブを切り替えても、それぞれのスクロールの位置が残る
const scrollers = useTemplateRef<HTMLElement[]>('scrollers')
const activeScroller = computed(
  () => scrollers.value?.find((el) => el.dataset.tabId === workspace.activeTab?.id) ?? null,
)

const grid = useGridInteraction(useTemplateRef('root'), activeScroller)

// エミュレーターで動かすキャラ。重複キーの表示と同じく、選択の終点のセルの列のキャラ(spec の M5)。
// 読み込めなかったキャラはキーの割り当てがないので、動かさない
const emulatorTarget = computed<EmulatorTarget | null>(() => {
  const column = grid.focusColumn.value
  if (column === null) return null
  const target = workspace.columns[column]
  switch (target?.kind) {
    case 'ok':
      return {
        name: target.character.name,
        bindings: target.bindings,
        macros: workspace.macrosOf(target.id),
      }
    case 'sandbox':
      return {
        name: target.name === '' ? TEXT.grid.unnamed(column + 1) : target.name,
        bindings: target.bindings,
        macros: null,
      }
    case 'error':
    case undefined:
      return null
  }
})
</script>

<template>
  <section ref="root" class="binding-grid" :data-moving="grid.movingEffect.value ?? undefined">
    <!-- タイトルの行(App.vue が渡す)。キーテストの欄の左に置くため、表の部品の格子に入れる -->
    <slot name="header" />
    <!-- ツールバーも表の部品の中に置く。外に置くと、押した瞬間に「表の外のクリック」として選択が解け、
         選んだ列を消すなどの、選択に対する操作ができない(D-030) -->
    <!--
      左に操作の帯、右に表示の切り替え。キーテストの間は編集できないので、帯の代わりにテスト中の知らせを出す(D-042)
    -->
    <div class="binding-grid__bar">
      <WorkspaceToolbar v-if="emulator.mode === 'off'" :grid="grid" />
      <p v-else class="binding-grid__test-status" role="status">
        {{
          emulatorTarget ? TEXT.testStatus.testing(emulatorTarget.name) : TEXT.testStatus.noTarget
        }}
      </p>
      <ViewToggles :grid="grid" />
    </div>
    <TabBar :grid="grid" />
    <!--
      開いていないタブの表も消さずに隠しておく。作り直すと、50キャラを超える表では切り替えに1秒以上かかる(D-027)。
      inert で、隠した表を操作や読み上げの対象から外す
    -->
    <div class="binding-grid__sheets">
      <div
        v-for="tab in workspace.allTabs"
        :key="tab.id"
        ref="scrollers"
        class="binding-grid__scroller"
        role="tabpanel"
        :aria-label="tab.name"
        :data-tab-id="tab.id"
        :data-active="isShown(tab.id)"
        :inert="!isShown(tab.id)"
      >
        <BindingGridTable :tab="tab" :active="tab.id === workspace.activeTab?.id" :grid="grid" />
      </div>
      <!-- エイリアスの表は、キャラの表と同じ場所に、タブの中身として出す(spec の M6、D-039) -->
      <KeyAliasTable v-if="aliases.view === 'aliases'" />
      <!-- ショートカットの窓は、表の上に重ねる。窓の外のクリックは下の表に届く -->
      <div v-if="emulator.mode === 'on'" class="binding-grid__shortcut-windows">
        <template v-for="id in SHORTCUT_WINDOWS" :key="id">
          <ShortcutWindow v-if="emulator.windows[id].visible" :id="id" :target="emulatorTarget" />
        </template>
      </div>
    </div>
    <!-- 欄は右から滑り込ませる。消えるときも動かすので、v-if を Transition で包む -->
    <Transition name="emulator-pane">
      <EmulatorPane v-if="emulator.mode === 'on'" :target="emulatorTarget" />
    </Transition>
    <!-- 位置と大きさはマウスに合わせて毎回変わるので、style で渡す。見た目は CSS で付ける -->
    <div
      v-if="grid.ghost.value"
      class="binding-grid__ghost"
      aria-hidden="true"
      :style="{
        left: `${grid.ghost.value.left}px`,
        top: `${grid.ghost.value.top}px`,
        width: `${grid.ghost.value.width}px`,
        height: `${grid.ghost.value.height}px`,
      }"
    ></div>
  </section>
</template>
