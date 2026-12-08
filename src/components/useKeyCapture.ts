import { onMounted, onUnmounted, ref } from 'vue'
import { interpretKeyboard, interpretMouse, type PressOutcome } from '@/domain/keyboard'
import { useWorkspaceStore, type SlotAddress } from '@/stores/workspace'

// 表のキー入力待ち。一時的な UI の状態なので、ストアではなく表の composable に置く(architecture.md の 3)
export type CaptureState = { kind: 'idle' } | { kind: 'capturing'; address: SlotAddress }

function sameAddress(a: SlotAddress, b: SlotAddress): boolean {
  return a.folderName === b.folderName && a.actionId === b.actionId && a.slot === b.slot
}

export function useKeyCapture() {
  const workspace = useWorkspaceStore()
  const state = ref<CaptureState>({ kind: 'idle' })

  function finish(address: SlotAddress, outcome: PressOutcome) {
    switch (outcome.kind) {
      case 'ignore':
        return
      case 'assign':
        workspace.assignSlot(address, outcome.key)
        break
      case 'clear':
        workspace.assignSlot(address, null)
        break
    }
    state.value = { kind: 'idle' }
  }

  // Tab や Alt、F5 なども記録したいので、ブラウザには処理させない。
  // Ctrl+W のように、ブラウザがページより先に取ってしまうキーは届かない
  function onKeydown(event: KeyboardEvent) {
    if (state.value.kind !== 'capturing') return
    event.preventDefault()
    event.stopPropagation()
    finish(state.value.address, interpretKeyboard(event, workspace.keyboardLayout))
  }

  // 中ボタンの自動スクロールを止める。記録は mouseup で行う
  function onMousedown(event: MouseEvent) {
    if (state.value.kind !== 'capturing') return
    if (interpretMouse(event).kind !== 'ignore') event.preventDefault()
  }

  // 戻る・進むのボタンは、ブラウザが mouseup でページを移動する。
  // それを止めるには mouseup を止める必要があるので、記録も mouseup で行う
  function onMouseup(event: MouseEvent) {
    if (state.value.kind !== 'capturing') return
    const outcome = interpretMouse(event)
    if (outcome.kind === 'ignore') return
    event.preventDefault()
    finish(state.value.address, outcome)
  }

  // 入力待ちの間の左クリックは、どこをクリックしても取り消すだけにする。
  // キーキャップに届くと新しい入力待ちを始めてしまうので、ここで止める。
  // スクロールバーの操作では click が起きないので、取り消さない
  function onClick(event: MouseEvent) {
    if (state.value.kind !== 'capturing') return
    event.preventDefault()
    event.stopPropagation()
    state.value = { kind: 'idle' }
  }

  // ページ全体の入力を、どの要素よりも先に受け取る。入力待ちでなければ、どの処理も何もしない
  const options = { capture: true }
  onMounted(() => {
    window.addEventListener('keydown', onKeydown, options)
    window.addEventListener('mousedown', onMousedown, options)
    window.addEventListener('mouseup', onMouseup, options)
    window.addEventListener('click', onClick, options)
  })
  onUnmounted(() => {
    window.removeEventListener('keydown', onKeydown, options)
    window.removeEventListener('mousedown', onMousedown, options)
    window.removeEventListener('mouseup', onMouseup, options)
    window.removeEventListener('click', onClick, options)
  })

  function start(address: SlotAddress) {
    state.value = { kind: 'capturing', address }
  }

  function isCapturing(address: SlotAddress): boolean {
    return state.value.kind === 'capturing' && sameAddress(state.value.address, address)
  }

  return { start, isCapturing }
}
