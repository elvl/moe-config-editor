<script setup lang="ts">
import { onMounted, onUnmounted, useTemplateRef } from 'vue'
import KeyCard from '@/components/KeyCard.vue'
import { useAliasesStore } from '@/stores/aliases'
import { useWorkspaceStore, type NamedBindings } from '@/stores/workspace'
import { TEXT } from '@/text/text'

// カードの画像と、それをクリップボードに入れるボタン。
// canvas の中に置いた本物の HTML を、そのまま canvas に描く(HTML in Canvas。D-053)。
// 見えている canvas がコピーされる画像そのものなので、プレビューを別に作らない
defineProps<{ target: NamedBindings }>()

const workspace = useWorkspaceStore()
const aliases = useAliasesStore()
const canvas = useTemplateRef('canvas')

// 拡大しても文字がぼやけないよう、画面の大きさの2倍で描く
const SCALE = 2

const supported = 'drawElementImage' in CanvasRenderingContext2D.prototype

// 中の HTML の見た目が変わるたびに、ブラウザが paint で知らせる。フォントが後から届いたときや、色を切り替えたときも
function draw() {
  const element = canvas.value
  const card = element?.firstElementChild
  const context = element?.getContext('2d')
  if (!element || !(card instanceof HTMLElement) || !context) return
  const style = getComputedStyle(card)
  const cardWidth = parseFloat(style.width)
  const cardHeight = parseFloat(style.height)
  // カードの大きさには小数があるので、画像の端に塗り残しの線が出ないよう、画像の大きさは切り捨てる
  const width = Math.floor(cardWidth * SCALE)
  const height = Math.floor(cardHeight * SCALE)
  // 大きさを入れ直すと canvas が作り直されるので、変わったときだけにする
  if (element.width !== width) element.width = width
  if (element.height !== height) element.height = height
  element.style.width = `${cardWidth}px`
  context.clearRect(0, 0, width, height)
  context.drawElementImage?.(card, 0, 0, cardWidth * SCALE, cardHeight * SCALE)
}

// paint は新しいイベントで、Vue のテンプレートの型にないので、ここで登録する
onMounted(() => canvas.value?.addEventListener('paint', draw))
onUnmounted(() => canvas.value?.removeEventListener('paint', draw))

function toPng(element: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    element.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error(TEXT.keyCard.encodeFailed))),
      'image/png',
    )
  })
}

function copy() {
  if (canvas.value) void workspace.copyCardImage(toPng(canvas.value))
}
</script>

<template>
  <div class="key-card-image">
    <template v-if="supported">
      <button type="button" @click="copy">{{ TEXT.keyCard.copy }}</button>
      <canvas ref="canvas" class="key-card-image__canvas" content="drawable">
        <KeyCard
          drawable
          :name="target.name"
          :bindings="target.bindings"
          :aliases="aliases.shown"
        />
      </canvas>
    </template>
    <p v-else>{{ TEXT.keyCard.unsupported }}</p>
  </div>
</template>
