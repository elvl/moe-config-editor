import { nextTick, ref, watch, type Ref } from 'vue'

type Point = { x: number; y: number }

// 右クリックのメニューやプルダウン(.popup)を出す位置。押した点やボタンの下に出し、
// ブラウザの画面からはみ出すときは、はみ出さないところまで左や上にずらす。
// 画面の下にあるショートカットの窓で開くと、メニューの項目が画面の外に出て押せないため。
// 大きさは出してみないと分からないので、一度描いてから測ってずらす(画面に描かれる前に済む)
export function usePopupPosition(
  element: Readonly<Ref<HTMLElement | null>>,
  anchor: () => Point | null,
): Readonly<Ref<Point | null>> {
  const position = ref<Point | null>(null)

  watch(
    anchor,
    async (point) => {
      position.value = point
      if (!point) return
      await nextTick()
      const box = element.value?.getBoundingClientRect()
      if (!box) return
      const fit = (start: number, size: number, limit: number) =>
        Math.max(0, Math.min(start, limit - size))
      position.value = {
        x: fit(point.x, box.width, window.innerWidth),
        y: fit(point.y, box.height, window.innerHeight),
      }
    },
    { immediate: true },
  )

  return position
}
