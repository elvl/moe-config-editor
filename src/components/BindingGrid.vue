<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { UNNAMED_SANDBOX_CHARACTER } from '@/domain/sandbox'
import { SHORTCUT_WINDOWS } from '@/domain/shortcut'
import BindingGridTable from '@/components/BindingGridTable.vue'
import EmulatorPane from '@/components/EmulatorPane.vue'
import ShortcutWindow from '@/components/ShortcutWindow.vue'
import TabBar from '@/components/TabBar.vue'
import WorkspaceToolbar from '@/components/WorkspaceToolbar.vue'
import { useGridInteraction } from '@/components/useGridInteraction'
import { useEmulatorStore, type EmulatorTarget } from '@/stores/emulator'
import { useWorkspaceStore } from '@/stores/workspace'

const workspace = useWorkspaceStore()
const emulator = useEmulatorStore()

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
  const target = column === null ? undefined : workspace.columns[column]
  switch (target?.kind) {
    case 'ok':
      return {
        name: target.character.name,
        bindings: target.bindings,
        macros: workspace.macrosOf(target.id),
      }
    case 'sandbox':
      return {
        name: target.name === '' ? UNNAMED_SANDBOX_CHARACTER : target.name,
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
    <!-- ツールバーも表の部品の中に置く。外に置くと、押した瞬間に「表の外のクリック」として選択が解け、
         選んだ列を消すなどの、選択に対する操作ができない(D-030) -->
    <WorkspaceToolbar :grid="grid" />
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
        :data-active="tab.id === workspace.activeTab?.id"
        :inert="tab.id !== workspace.activeTab?.id"
      >
        <BindingGridTable :tab="tab" :active="tab.id === workspace.activeTab?.id" :grid="grid" />
      </div>
      <!-- ショートカットの窓は、表の上に重ねる。窓の外のクリックは下の表に届く -->
      <div v-if="emulator.mode === 'on'" class="binding-grid__shortcut-windows">
        <template v-for="(id, index) in SHORTCUT_WINDOWS" :key="id">
          <ShortcutWindow
            v-if="emulator.windows[id].visible"
            :id="id"
            :index="index"
            :target="emulatorTarget"
          />
        </template>
      </div>
    </div>
    <EmulatorPane v-if="emulator.mode === 'on'" :target="emulatorTarget" />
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
