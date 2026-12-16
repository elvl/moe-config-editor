import { onMounted, onUnmounted } from 'vue'
import { interpretKeyboard, interpretMouse } from '@/domain/keyboard'
import { isTypingTarget } from '@/components/useGridInteraction'
import { useEmulatorStore, type EmulatorTarget } from '@/stores/emulator'
import { useWorkspaceStore } from '@/stores/workspace'

// スロットをクリックで押したときの、押したものの目印
export const POINTER_SOURCE = 'pointer'

// エミュレーターの間、キーとマウスのボタン(中、戻る、進む)を、ゲームのキーとしてエミュレーターに渡す。
// ゲームと同じく、どのキーもブラウザや表の操作には使わせない(キー設定の編集はできない。spec の M5)。
// ブラウザが手放さないキー(Ctrl+W など)は受け取れない。
// 表のキー操作より先に受け取って止めるため、ウィンドウの capture で受ける
export function useEmulatorInput(target: () => EmulatorTarget | null) {
  const emulator = useEmulatorStore()
  const workspace = useWorkspaceStore()

  // 文字の入力欄と、窓の右クリックのメニュー(矢印や Esc で操作する)のキーは、そちらに任せる
  function onKeydown(event: KeyboardEvent) {
    const inMenu = event.target instanceof Element && event.target.closest('[role="menu"]') !== null
    if (isTypingTarget(event.target) || inMenu) return
    event.preventDefault()
    event.stopPropagation()
    // Esc はゲームのキー設定に割り当てられないので、テストを終えるのに使う(D-042)
    if (event.key === 'Escape') {
      emulator.stop()
      return
    }
    // 押しっぱなしの繰り返しは、もう一度押したことにしない
    if (event.repeat) return
    const outcome = interpretKeyboard(event, workspace.keyboardLayout)
    const current = target()
    if (outcome.kind !== 'assign' || !current) return
    // 離したときに押した状態を消すため、修飾キーに左右されないキーの位置を目印にする
    emulator.pressKey(current, outcome.key, event.code)
  }

  function onKeyup(event: KeyboardEvent) {
    emulator.release(event.code)
  }

  function mouseSource(event: MouseEvent): string {
    return `mouse${event.button}`
  }

  // 中ボタンの自動スクロールを止める
  function onMousedown(event: MouseEvent) {
    const outcome = interpretMouse(event)
    const current = target()
    if (outcome.kind !== 'assign') return
    event.preventDefault()
    if (current) emulator.pressKey(current, outcome.key, mouseSource(event))
  }

  // 戻る、進むのボタンで、ブラウザが前のページに戻らないようにする(D-019)
  function onMouseup(event: MouseEvent) {
    if (event.button === 0) emulator.release(POINTER_SOURCE)
    if (interpretMouse(event).kind === 'ignore') return
    event.preventDefault()
    emulator.release(mouseSource(event))
  }

  const options = { capture: true }
  onMounted(() => {
    window.addEventListener('keydown', onKeydown, options)
    window.addEventListener('keyup', onKeyup, options)
    window.addEventListener('mousedown', onMousedown, options)
    window.addEventListener('mouseup', onMouseup, options)
  })
  onUnmounted(() => {
    window.removeEventListener('keydown', onKeydown, options)
    window.removeEventListener('keyup', onKeyup, options)
    window.removeEventListener('mousedown', onMousedown, options)
    window.removeEventListener('mouseup', onMouseup, options)
  })
}
