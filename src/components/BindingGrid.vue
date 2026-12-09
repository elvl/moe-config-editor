<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { SANDBOX_TAB_ID } from '@/domain/layout'
import BindingGridTable from '@/components/BindingGridTable.vue'
import TabBar from '@/components/TabBar.vue'
import { useGridInteraction } from '@/components/useGridInteraction'
import { useWorkspaceStore } from '@/stores/workspace'

const workspace = useWorkspaceStore()

// タブごとにスクロールする枠を持つ。タブを切り替えても、それぞれのスクロールの位置が残る
const scrollers = useTemplateRef<HTMLElement[]>('scrollers')
const activeScroller = computed(
  () => scrollers.value?.find((el) => el.dataset.tabId === workspace.activeTab?.id) ?? null,
)

const grid = useGridInteraction(useTemplateRef('root'), activeScroller)

const inSandbox = computed(() => workspace.activeTab?.id === SANDBOX_TAB_ID)
</script>

<template>
  <section ref="root" class="binding-grid" :data-moving="grid.movingEffect.value ?? undefined">
    <TabBar :grid="grid" />
    <div class="binding-grid__toolbar">
      <!-- ゲームのボタンは押している間だけ強調するが、ここでは押すたびに切り替える(D-022) -->
      <button
        type="button"
        class="binding-grid__duplicates"
        :aria-pressed="grid.showDuplicates.value"
        @click="grid.showDuplicates.value = !grid.showDuplicates.value"
      >
        重複キー
      </button>
      <!-- サンドボックスの列は足したり消したりできる(D-025)。消すのに確認はしない(undo で戻せる) -->
      <template v-if="inSandbox">
        <button
          type="button"
          class="binding-grid__add-column"
          @click="workspace.addSandboxColumn()"
        >
          列を足す
        </button>
        <button
          type="button"
          class="binding-grid__remove-columns"
          :disabled="grid.wholeSelectedColumns.value.length === 0"
          @click="workspace.removeSandboxColumns(grid.wholeSelectedColumns.value)"
        >
          選んだ列を消す
        </button>
      </template>
      <p v-if="grid.notice.value" class="binding-grid__notice" role="alert">
        {{ grid.notice.value }}
      </p>
    </div>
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
    </div>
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
