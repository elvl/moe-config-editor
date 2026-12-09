import { onUnmounted, ref } from 'vue'
import { interpretKeyboard, interpretMouse, type PressOutcome } from '@/domain/keyboard'
import { useAliasesStore } from '@/stores/aliases'
import { useWorkspaceStore } from '@/stores/workspace'

// エイリアスの表の、キーの列の入力待ち(spec の M6)。拾い方はキャラの表の入力待ちと同じ(D-019)。
// Esc で空にし、左右のボタンは拾わない。入力待ちの枠のほかを左クリックしたら取り消す
export function useAliasCapture() {
  const aliases = useAliasesStore()
  const workspace = useWorkspaceStore()

  // 入力待ちの行の番号。行の数と同じなら、一番下の空いた行
  const capturing = ref<number | null>(null)

  const options = { capture: true }

  function start(row: number) {
    if (capturing.value === null) {
      window.addEventListener('keydown', onKeydown, options)
      window.addEventListener('mousedown', onMousedown, options)
      window.addEventListener('mouseup', onMouseup, options)
      window.addEventListener('click', onClick, options)
    }
    capturing.value = row
  }

  function stop() {
    capturing.value = null
    window.removeEventListener('keydown', onKeydown, options)
    window.removeEventListener('mousedown', onMousedown, options)
    window.removeEventListener('mouseup', onMouseup, options)
    window.removeEventListener('click', onClick, options)
  }

  function finish(outcome: PressOutcome) {
    const row = capturing.value
    if (row === null || outcome.kind === 'ignore') return
    aliases.setKey(row, outcome.kind === 'assign' ? outcome.key : null)
    stop()
  }

  // Tab や Ctrl+Z もキーとして記録するので、ブラウザにもほかの処理(表の undo)にも渡さない
  function onKeydown(event: KeyboardEvent) {
    event.preventDefault()
    event.stopImmediatePropagation()
    finish(interpretKeyboard(event, workspace.keyboardLayout))
  }

  // 中ボタンの自動スクロールなどを止める。記録は mouseup で行う
  function onMousedown(event: MouseEvent) {
    if (interpretMouse(event).kind !== 'ignore') event.preventDefault()
  }

  function onMouseup(event: MouseEvent) {
    const outcome = interpretMouse(event)
    if (outcome.kind === 'ignore') return
    event.preventDefault()
    finish(outcome)
  }

  // キーの列の枠を押したなら、その枠の処理(start)に任せる。ほかの場所なら取り消すだけにする
  function onClick(event: MouseEvent) {
    const target = event.target instanceof Element ? event.target : null
    if (target?.closest('[data-alias-key]')) return
    event.preventDefault()
    event.stopPropagation()
    stop()
  }

  onUnmounted(stop)

  return { capturing, start, stop }
}
