<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, useTemplateRef } from 'vue'
import {
  SHORTCUT_WINDOW_NAMES,
  type ShortcutWindowId,
  type ShortcutWindowState,
} from '@/domain/shortcut'
import { usePopupPosition } from '@/components/usePopupPosition'
import { useEmulatorStore } from '@/stores/emulator'
import { TEXT } from '@/text/text'

// ショートカットの窓を右クリックしたときのメニュー。ゲーム内のメニューに合わせる(spec の M5)。
// 切り替えは、スライドのスイッチではなく、両方の項目を文で並べて選んでいるほうに印を付ける(作業者)
const props = defineProps<{ id: ShortcutWindowId; x: number; y: number }>()
const emit = defineEmits<{ close: [] }>()

const emulator = useEmulatorStore()
const state = computed(() => emulator.windows[props.id])

type Choice = { label: string; change: Partial<ShortcutWindowState>; checked: boolean }

// 組ごとの、2つの項目
const groups = computed((): { label: string; choices: Choice[] }[] => [
  {
    label: TEXT.shortcutMenu.orientation,
    choices: [
      {
        label: TEXT.shortcutMenu.vertical,
        change: { orientation: 'vertical' },
        checked: state.value.orientation === 'vertical',
      },
      {
        label: TEXT.shortcutMenu.horizontal,
        change: { orientation: 'horizontal' },
        checked: state.value.orientation === 'horizontal',
      },
    ],
  },
  {
    label: TEXT.shortcutMenu.inside,
    choices: [
      {
        label: TEXT.shortcutMenu.showMacro,
        change: { label: 'macro' },
        checked: state.value.label === 'macro',
      },
      {
        label: TEXT.shortcutMenu.showKey,
        change: { label: 'key' },
        checked: state.value.label === 'key',
      },
    ],
  },
  {
    label: TEXT.shortcutMenu.outside,
    choices: [
      {
        label: TEXT.shortcutMenu.showOutside,
        change: { outside: true },
        checked: state.value.outside,
      },
      {
        label: TEXT.shortcutMenu.hideOutside,
        change: { outside: false },
        checked: !state.value.outside,
      },
    ],
  },
])

function choose(change: Partial<ShortcutWindowState>) {
  emulator.updateWindow(props.id, change)
  emit('close')
}

const menu = useTemplateRef<HTMLElement>('menu')
const position = usePopupPosition(menu, () => ({ x: props.x, y: props.y }))

function items(): HTMLElement[] {
  return [...(menu.value?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])]
}

// 上下の矢印で項目を移り、Esc で閉じる
function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault()
    emit('close')
    return
  }
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
  event.preventDefault()
  const all = items()
  const current = all.findIndex((item) => item === document.activeElement)
  const step = event.key === 'ArrowDown' ? 1 : -1
  all.at((current + step) % all.length)?.focus()
}

// メニューの外を押したら閉じる
function onWindowMousedown(event: MouseEvent) {
  if (event.target instanceof Node && menu.value?.contains(event.target)) return
  emit('close')
}

onMounted(async () => {
  window.addEventListener('mousedown', onWindowMousedown, { capture: true })
  await nextTick()
  items()[0]?.focus()
})
onUnmounted(() => {
  window.removeEventListener('mousedown', onWindowMousedown, { capture: true })
})
</script>

<template>
  <!--
    窓の中に置くと、窓の重なりの順や変形の中に閉じ込められるので、body に出す。
    メニューを押しても、表の選択(エミュレーターで動かすキャラ)を解かない
  -->
  <Teleport to="body">
    <div
      ref="menu"
      class="shortcut-window-menu popup popup-menu"
      data-keeps-selection
      :style="position && { left: `${position.x}px`, top: `${position.y}px` }"
      @keydown="onKeydown"
      @contextmenu.prevent
    >
      <!-- どの窓のメニューかを見出しで示す。でないと、どれがどれだか分からなくなる(作業者) -->
      <p :id="`shortcut-window-menu-${id}`" class="shortcut-window-menu__header">
        {{ SHORTCUT_WINDOW_NAMES[id] }}
      </p>
      <div role="menu" :aria-labelledby="`shortcut-window-menu-${id}`">
        <div
          v-for="group in groups"
          :key="group.label"
          class="shortcut-window-menu__group"
          role="group"
          :aria-label="group.label"
        >
          <button
            v-for="choice in group.choices"
            :key="choice.label"
            type="button"
            class="shortcut-window-menu__item popup-menu__item"
            role="menuitemradio"
            :aria-checked="choice.checked"
            @click="choose(choice.change)"
          >
            {{ choice.label }}
          </button>
        </div>
        <button
          type="button"
          class="shortcut-window-menu__item popup-menu__item"
          role="menuitem"
          @click="choose({ visible: false })"
        >
          {{ TEXT.shortcutMenu.hide }}
        </button>
      </div>
    </div>
  </Teleport>
</template>
