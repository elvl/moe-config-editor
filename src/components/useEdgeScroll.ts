import { onUnmounted, watch, type Ref } from 'vue'

export type Point = { x: number; y: number }

// 表のうち、固定した見出しに隠れずに見えている範囲(画面の座標)
export type VisibleArea = { left: number; top: number; right: number; bottom: number }

export function visibleArea(container: HTMLElement): VisibleArea | null {
  // 左上の角の見出しは、行の見出しの幅と列の見出しの高さを持ち、常に左上に固定されている
  const corner = container.querySelector('thead th')
  if (!corner) return null
  const view = container.getBoundingClientRect()
  const headers = corner.getBoundingClientRect()
  return {
    left: headers.right,
    top: headers.bottom,
    right: view.left + container.clientWidth,
    bottom: view.top + container.clientHeight,
  }
}

// 端からこの距離に入るとスクロールし始める
const EDGE = 40
// 1フレームに動かす最大の量。端に近いほど、端を越えるほど速くする(表計算ソフトと同じ)
const MAX_SPEED = 24

function speedAt(position: number, start: number, end: number): number {
  const depth = Math.max(start + EDGE - position, position - (end - EDGE), 0)
  const speed = Math.ceil(Math.min(MAX_SPEED, (MAX_SPEED * depth) / EDGE))
  return position < start + EDGE ? -speed : speed
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

// ドラッグ中に表の端へ近づいたら、その方向へスクロールし続ける。axes が null の間は何もしない。
// スクロールしてもマウスは動いていないので、mouseenter が起きないことがある。そこで、スクロールするたびに、
// 見えている範囲に収めたマウスの位置を onScroll に渡す。呼ぶ側はそこにあるセルまでドラッグを広げる
export function useEdgeScroll(
  scroller: Readonly<Ref<HTMLElement | null>>,
  options: {
    axes: () => { x: boolean; y: boolean } | null
    pointer: () => Point | null
    onScroll: (point: Point) => void
  },
) {
  let frame: number | null = null

  function tick() {
    frame = requestAnimationFrame(tick)
    const axes = options.axes()
    const pointer = options.pointer()
    const container = scroller.value
    const area = container ? visibleArea(container) : null
    if (!axes || !pointer || !container || !area) return
    const { scrollLeft, scrollTop } = container
    if (axes.x) container.scrollLeft += speedAt(pointer.x, area.left, area.right)
    if (axes.y) container.scrollTop += speedAt(pointer.y, area.top, area.bottom)
    if (container.scrollLeft === scrollLeft && container.scrollTop === scrollTop) return
    options.onScroll({
      x: clamp(pointer.x, area.left + 1, area.right - 1),
      y: clamp(pointer.y, area.top + 1, area.bottom - 1),
    })
  }

  function stop() {
    if (frame !== null) cancelAnimationFrame(frame)
    frame = null
  }

  watch(
    () => options.axes() !== null,
    (active) => {
      if (!active) stop()
      else if (frame === null) frame = requestAnimationFrame(tick)
    },
  )
  onUnmounted(stop)
}
