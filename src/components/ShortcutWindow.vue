<script setup lang="ts">
import { computed, onUnmounted, ref, useTemplateRef } from 'vue'
import { macroAt, SLOTS_PER_PAGE, type SlotNumber } from '@/domain/macro'
import {
  SHORTCUT_WINDOW_NAMES,
  slotActionOf,
  type ShortcutWindowId,
  type WindowPosition,
} from '@/domain/shortcut'
import type { Key } from '@/domain/keys'
import KeyCap from '@/components/KeyCap.vue'
import ShortcutWindowMenu from '@/components/ShortcutWindowMenu.vue'
import { POINTER_SOURCE } from '@/components/useEmulatorInput'
import { useAliasesStore } from '@/stores/aliases'
import { useEmulatorStore, type EmulatorTarget } from '@/stores/emulator'
import { TEXT } from '@/text/text'

// ショートカットの窓1つ。スロットを 32px 四方で並べ、下にページの表示と送りのボタンを置く(spec の M5)。
const props = defineProps<{ id: ShortcutWindowId; target: EmulatorTarget | null }>()

const emulator = useEmulatorStore()
const aliases = useAliasesStore()
const state = computed(() => emulator.windows[props.id])
const name = computed(() => SHORTCUT_WINDOW_NAMES[props.id])

// スロットの番号。ゲームの表示と同じく、10番目は 0 と出す
const slotNumbers = Array.from({ length: SLOTS_PER_PAGE }, (_, index) => index + 1)

// 横向きのときは、ゲームと同じく 3、4、3 個ずつの組に分けて並べる。組の先頭のスロット
const GROUP_STARTS: ReadonlySet<SlotNumber> = new Set([4, 8])

function macroTitle(slot: SlotNumber): string {
  const macros = props.target?.macros
  return macros ? (macroAt(macros, state.value.page, slot)?.title ?? '') : ''
}

// スロットの機能の、一番左のキー(作業者)
function keyOf(slot: SlotNumber): Key | null {
  const actionId = slotActionOf(props.id, slot)
  const binding = actionId ? props.target?.bindings.get(actionId) : undefined
  return binding?.find((key) => key !== null) ?? null
}

// 枠の中や外に出すもの。キーは表と同じく略称やエイリアスで出す(spec の M6)
type SlotContent = { kind: 'text'; text: string } | { kind: 'key'; key: Key }

// スロットごとの、枠の中に出すものと、枠の外に出すもの(選ばなかったほう)
const slots = computed(() =>
  slotNumbers.map((slot) => {
    const title = macroTitle(slot)
    const key = keyOf(slot)
    const macro: SlotContent = { kind: 'text', text: title }
    const keyContent: SlotContent = key === null ? { kind: 'text', text: '' } : { kind: 'key', key }
    const macroInside = state.value.label === 'macro'
    return {
      slot,
      inside: macroInside ? macro : keyContent,
      outside: macroInside ? keyContent : macro,
      empty: title === '',
    }
  }),
)

function press(slot: SlotNumber) {
  emulator.pressSlot(props.target, props.id, slot, POINTER_SOURCE)
}

// 右クリックのメニューを開いている位置。開いているかどうかは画面だけの状態なので、ストアには置かない
const menuAt = ref<WindowPosition | null>(null)

function openMenu(event: MouseEvent) {
  menuAt.value = { x: event.clientX, y: event.clientY }
}

// --- 動かす ---
// スロットのまわりの外枠をつかんで動かす(ゲームではスロットの隙間や装飾の枠をつかむ)。
// 動かしている間の位置はこの部品だけで持ち、離したときに記憶する。動かすたびに記憶し直さないため

const root = useTemplateRef<HTMLElement>('root')
const drag = ref<{ grab: WindowPosition; position: WindowPosition } | null>(null)

const position = computed(() => drag.value?.position ?? state.value.position)

// 位置を測る元(重ねている表の領域)。記憶する位置は、この左上からの距離
function areaOf(element: HTMLElement) {
  const parent = element.offsetParent
  return parent instanceof HTMLElement ? parent.getBoundingClientRect() : null
}

function onDragMove(event: MouseEvent) {
  const element = root.value
  const current = drag.value
  const area = element ? areaOf(element) : null
  if (!element || !current || !area) return
  // 動ける範囲はブラウザの画面全体。表の領域に限ると、右のエミュレーターの欄に重ねられず、
  // 画面を狭めた後なら越えられる、という食い違いが出る(作業者)
  const clamp = (value: number, min: number, max: number) =>
    Math.min(Math.max(value, min), Math.max(max, min))
  drag.value = {
    ...current,
    position: {
      x: clamp(
        event.clientX - area.left - current.grab.x,
        -area.left,
        window.innerWidth - area.left - element.offsetWidth,
      ),
      y: clamp(
        event.clientY - area.top - current.grab.y,
        -area.top,
        window.innerHeight - area.top - element.offsetHeight,
      ),
    },
  }
}

function onDragEnd() {
  if (drag.value) emulator.updateWindow(props.id, { position: drag.value.position })
  drag.value = null
  stopListening()
}

function stopListening() {
  window.removeEventListener('mousemove', onDragMove)
  window.removeEventListener('mouseup', onDragEnd)
}

// ボタン(スロットとページ送り)の上で押したときは、動かさない
function startDrag(event: MouseEvent) {
  const element = root.value
  const area = element ? areaOf(element) : null
  const onButton = event.target instanceof Element && event.target.closest('button') !== null
  if (event.button !== 0 || onButton || !element || !area) return
  // 文字の選択を始めない
  event.preventDefault()
  const box = element.getBoundingClientRect()
  drag.value = {
    grab: { x: event.clientX - box.left, y: event.clientY - box.top },
    position: { x: box.left - area.left, y: box.top - area.top },
  }
  window.addEventListener('mousemove', onDragMove)
  window.addEventListener('mouseup', onDragEnd)
}

onUnmounted(stopListening)

// 動かした窓は位置を style で渡す。まだ動かしていない窓の既定の位置は、窓の名前(data-window)ごとに CSS で決める(D-033)
const placement = computed(() =>
  position.value ? { left: `${position.value.x}px`, top: `${position.value.y}px` } : undefined,
)
</script>

<template>
  <!-- 窓や欄を押しても、表の選択(エミュレーターで動かすキャラ)を解かない -->
  <section
    ref="root"
    class="shortcut-window"
    :aria-label="name"
    :data-window="id"
    data-keeps-selection
    :data-orientation="state.orientation"
    :data-label="state.label"
    :data-outside="state.outside"
    :data-placed="position !== null"
    :data-dragging="drag !== null"
    :style="placement"
    @mousedown="startDrag"
    @contextmenu.prevent="openMenu"
  >
    <ol class="shortcut-window__slots">
      <li
        v-for="{ slot, inside, outside, empty } in slots"
        :key="slot"
        class="shortcut-window__slot-item"
        :data-group-start="GROUP_STARTS.has(slot)"
      >
        <button
          type="button"
          class="shortcut-window__slot"
          :data-pressed="emulator.isPressed(id, slot)"
          :data-empty="empty"
          @mousedown.left="press(slot)"
        >
          <span class="shortcut-window__number">{{ slot % SLOTS_PER_PAGE }}</span>
          <span class="shortcut-window__inside"
            ><KeyCap v-if="inside.kind === 'key'" :key-name="inside.key" :aliases="aliases.shown" />
            <template v-else>{{ inside.text }}</template></span
          >
        </button>
        <span v-if="state.outside" class="shortcut-window__outside"
          ><KeyCap v-if="outside.kind === 'key'" :key-name="outside.key" :aliases="aliases.shown" />
          <template v-else>{{ outside.text }}</template></span
        >
      </li>
    </ol>
    <div class="shortcut-window__pager">
      <button
        type="button"
        class="shortcut-window__page-down"
        :aria-label="TEXT.shortcutWindow.previousPage"
        @click="emulator.stepPage(id, -1)"
      >
        {{ TEXT.shortcutWindow.previousPageMark }}
      </button>
      <output class="shortcut-window__page" :aria-label="TEXT.shortcutWindow.page">{{
        state.page
      }}</output>
      <button
        type="button"
        class="shortcut-window__page-up"
        :aria-label="TEXT.shortcutWindow.nextPage"
        @click="emulator.stepPage(id, 1)"
      >
        {{ TEXT.shortcutWindow.nextPageMark }}
      </button>
    </div>
    <ShortcutWindowMenu v-if="menuAt" :id="id" :x="menuAt.x" :y="menuAt.y" @close="menuAt = null" />
  </section>
</template>
