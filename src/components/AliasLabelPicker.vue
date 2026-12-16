<script setup lang="ts">
import { nextTick, onUnmounted, ref, useTemplateRef } from 'vue'
import { MOUSE_ICONS, MOUSE_ICON_NAMES, type AliasLabel } from '@/domain/key-alias'
import MouseIcon from '@/components/MouseIcon.vue'
import { usePopupPosition } from '@/components/usePopupPosition'
import { TEXT } from '@/text/text'

// エイリアスの表の、表示の列のプルダウン(spec の M6)。上からマウスのアイコンを並べ、一番下で任意の文字を選ぶ。
// ネイティブの select は、項目の中のフォントや見た目がブラウザと OS で揃わず、アイコンが出ないことがあるので使わない(D-036)
const props = defineProps<{ label: AliasLabel | null }>()
const emit = defineEmits<{ choose: [label: AliasLabel] }>()

const button = useTemplateRef<HTMLButtonElement>('button')
const list = useTemplateRef<HTMLElement>('list')
const input = useTemplateRef<HTMLInputElement>('input')

// 開いているときの、一覧を出す位置(ボタンの左下)。開いているかどうかは画面だけの状態なので、ストアには置かない
const openAt = ref<{ x: number; y: number } | null>(null)
const listAt = usePopupPosition(list, () => openAt.value)

const options = { capture: true }

async function open() {
  const box = button.value?.getBoundingClientRect()
  if (!box) return
  openAt.value = { x: box.left, y: box.bottom }
  window.addEventListener('mousedown', onWindowMousedown, options)
  await nextTick()
  // 選んでいる項目から始める。まだ選んでいなければ一番上から
  const items = optionsIn()
  const selected = items.find((item) => item.getAttribute('aria-selected') === 'true')
  const first = selected ?? items[0]
  first?.focus()
}

function close() {
  openAt.value = null
  window.removeEventListener('mousedown', onWindowMousedown, options)
}

function toggle() {
  if (openAt.value) close()
  else void open()
}

function choose(label: AliasLabel) {
  emit('choose', label)
  close()
  button.value?.focus()
}

// 任意の文字を選んだら、すぐ打ち込めるよう入力欄に移る。今の文字があれば残す
async function chooseCustom() {
  choose({ kind: 'text', text: props.label?.kind === 'text' ? props.label.text : '' })
  await nextTick()
  input.value?.focus()
}

function onInput(event: Event) {
  if (event.target instanceof HTMLInputElement) {
    emit('choose', { kind: 'text', text: event.target.value })
  }
}

function optionsIn(): HTMLElement[] {
  return [...(list.value?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])]
}

// 上下の矢印で項目を移り、Esc で閉じてボタンに戻る
function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault()
    close()
    button.value?.focus()
    return
  }
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
  event.preventDefault()
  const all = optionsIn()
  const current = all.findIndex((item) => item === document.activeElement)
  const step = event.key === 'ArrowDown' ? 1 : -1
  all.at((current + step) % all.length)?.focus()
}

// 一覧の外を押したら閉じる。ボタンを押したときは、ボタンの click(toggle)に任せる
function onWindowMousedown(event: MouseEvent) {
  const target = event.target instanceof Node ? event.target : null
  if (target && (list.value?.contains(target) || button.value?.contains(target))) return
  close()
}

onUnmounted(close)
</script>

<template>
  <div class="alias-label-picker" :data-label="label?.kind ?? 'none'">
    <button
      ref="button"
      type="button"
      class="alias-label-picker__button inline-button"
      aria-haspopup="listbox"
      :aria-expanded="openAt !== null"
      @click="toggle"
    >
      <template v-if="label === null">{{ TEXT.keyAlias.choose }}</template>
      <template v-else-if="label.kind === 'icon'"
        ><MouseIcon :icon="label.icon" /><span class="alias-label-picker__name">{{
          MOUSE_ICON_NAMES[label.icon]
        }}</span></template
      >
      <template v-else>{{ TEXT.keyAlias.custom }}</template>
    </button>
    <input
      v-if="label?.kind === 'text'"
      ref="input"
      type="text"
      class="alias-label-picker__text"
      :aria-label="TEXT.keyAlias.customInput"
      :value="label.text"
      @input="onInput"
    />
    <!-- 表のスクロールの枠で切れないよう、body に出す -->
    <Teleport to="body">
      <div
        v-if="openAt"
        ref="list"
        class="alias-label-picker__list popup popup-menu"
        role="listbox"
        :aria-label="TEXT.keyAlias.labelColumn"
        :style="listAt && { left: `${listAt.x}px`, top: `${listAt.y}px` }"
        @keydown="onKeydown"
      >
        <button
          v-for="icon in MOUSE_ICONS"
          :key="icon"
          type="button"
          class="alias-label-picker__option popup-menu__item"
          role="option"
          :aria-selected="label?.kind === 'icon' && label.icon === icon"
          @click="choose({ kind: 'icon', icon })"
        >
          <MouseIcon :icon="icon" /><span class="alias-label-picker__name">{{
            MOUSE_ICON_NAMES[icon]
          }}</span>
        </button>
        <button
          type="button"
          class="alias-label-picker__option popup-menu__item"
          role="option"
          data-custom
          :aria-selected="label?.kind === 'text'"
          @click="chooseCustom"
        >
          {{ TEXT.keyAlias.custom }}
        </button>
      </div>
    </Teleport>
  </div>
</template>
