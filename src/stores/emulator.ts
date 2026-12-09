import { defineStore } from 'pinia'
import { ref, shallowRef, watch } from 'vue'
import { ACTIONS, type ActionId } from '@/domain/actions'
import type { Binding, Key } from '@/domain/keys'
import { macroAt, type MacroBook, type PageNumber, type SlotNumber } from '@/domain/macro'
import {
  INITIAL_WINDOWS,
  SHORTCUT_WINDOWS,
  applyCommand,
  shortcutCommandOf,
  updateWindow as updateShortcutWindow,
  type ShortcutWindowId,
  type ShortcutWindowState,
  type ShortcutWindows,
} from '@/domain/shortcut'
import { formatSavedEmulator, parseSavedEmulator } from '@/formats/saved-emulator'
import type { PreferenceStorage } from '@/io/preference-storage'
import { useStatusLogStore } from '@/stores/status-log'

// ショートカットのエミュレーター(spec の M5)。
// どのキャラについて動かすかは表の選択で決まるので、操作のたびに呼び出し側が渡す(EmulatorTarget)

// 窓とキーが働くキャラ。macros が null なら、マクロがない(サンドボックスの列、user.dat を読めなかった)
export type EmulatorTarget = {
  name: string
  bindings: ReadonlyMap<ActionId, Binding>
  macros: MacroBook | null
}

export type SlotRef = { window: ShortcutWindowId; slot: SlotNumber }

// ログに出す出来事。
// macro: マクロのあるスロットを押した。lines は本文の空でない行
// empty-slot: マクロのないスロットを押した
// action: ショートカットのスロット以外の機能を、キーで実行した
export type EmulatorEvent =
  | {
      kind: 'macro'
      window: ShortcutWindowId
      page: PageNumber
      slot: SlotNumber
      title: string
      lines: readonly string[]
    }
  | { kind: 'empty-slot'; window: ShortcutWindowId; page: PageNumber; slot: SlotNumber }
  | { kind: 'action'; actionId: ActionId }

// count は、同じ出来事が続いた回数。連打で行が流れないよう、1行にまとめる(作業者)
export type EmulatorLogEntry = { id: number; count: number; event: EmulatorEvent }

// 古いものから捨てる。ずっと使い続けても増え続けないように
const MAX_LOG_ENTRIES = 500

function sameEvent(a: EmulatorEvent, b: EmulatorEvent): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

function slotEvent(
  target: EmulatorTarget,
  window: ShortcutWindowId,
  page: PageNumber,
  slot: SlotNumber,
): EmulatorEvent {
  const macro = target.macros ? macroAt(target.macros, page, slot) : undefined
  const lines = macro?.commands.filter((line) => line !== '') ?? []
  if (!macro || (macro.title === '' && lines.length === 0)) {
    return { kind: 'empty-slot', window, page, slot }
  }
  return { kind: 'macro', window, page, slot, title: macro.title, lines }
}

// キーを割り当てた機能。ゲーム内のキー設定画面の順に並べる
function actionsOf(target: EmulatorTarget, key: Key): ActionId[] {
  return ACTIONS.flatMap(({ id }) => (target.bindings.get(id)?.includes(key) ? [id] : []))
}

export const useEmulatorStore = defineStore('emulator', () => {
  const statusLog = useStatusLogStore()

  // エミュレーターの間は、キー設定の編集をしない(spec の M5)
  const mode = ref<'off' | 'on'>('off')

  const windows = shallowRef<ShortcutWindows>(INITIAL_WINDOWS)

  // いま押されているスロット。押したもの(キーの位置かマウス)ごとに持ち、離したらそのぶんだけ消す。
  // 1つのキーが複数のスロットを押すこともある
  const pressed = shallowRef<ReadonlyMap<string, readonly SlotRef[]>>(new Map())

  const log = shallowRef<readonly EmulatorLogEntry[]>([])
  let nextLogId = 1

  let storage: PreferenceStorage | null = null

  function connectStorage(next: PreferenceStorage) {
    storage = next
    const text = storage.read()
    if (text === null) return
    const saved = parseSavedEmulator(text)
    if (saved.ok) windows.value = saved.value
    else
      statusLog.post(
        'error',
        '記憶していたショートカットの窓の状態が読めなかったので、既定に戻しました。',
      )
  }

  watch(
    windows,
    (next) => {
      if (!storage) return
      const written = storage.write(formatSavedEmulator(next))
      if (!written.ok) {
        statusLog.post(
          'error',
          `ショートカットの窓の状態を記憶できませんでした: ${written.message}`,
        )
      }
    },
    { flush: 'sync' },
  )

  function start() {
    mode.value = 'on'
  }

  function stop() {
    mode.value = 'off'
    pressed.value = new Map()
  }

  function post(event: EmulatorEvent) {
    const last = log.value.at(-1)
    if (last && sameEvent(last.event, event)) {
      log.value = [...log.value.slice(0, -1), { ...last, count: last.count + 1 }]
      return
    }
    log.value = [...log.value, { id: nextLogId++, count: 1, event }].slice(-MAX_LOG_ENTRIES)
  }

  function clearLog() {
    log.value = []
  }

  function hold(source: string, slots: readonly SlotRef[]) {
    if (slots.length === 0) return
    pressed.value = new Map([...pressed.value, [source, slots]])
  }

  function release(source: string) {
    if (!pressed.value.has(source)) return
    const next = new Map(pressed.value)
    next.delete(source)
    pressed.value = next
  }

  function isPressed(window: ShortcutWindowId, slot: SlotNumber): boolean {
    for (const slots of pressed.value.values()) {
      if (slots.some((ref) => ref.window === window && ref.slot === slot)) return true
    }
    return false
  }

  // スロットをクリックで押す。source は離したときに押した状態を消すための目印
  function pressSlot(
    target: EmulatorTarget | null,
    window: ShortcutWindowId,
    slot: SlotNumber,
    source: string,
  ) {
    hold(source, [{ window, slot }])
    if (target) post(slotEvent(target, window, windows.value[window].page, slot))
  }

  // キーを押す。割り当てた機能を全部実行する。何も割り当てていなければ何もしない(作業者)。
  // スロットの機能は、押した時点のページのマクロを出す。ページを変える機能は、ページを変えたことを機能名で出す
  function pressKey(target: EmulatorTarget, key: Key, source: string) {
    const slots: SlotRef[] = []
    for (const actionId of actionsOf(target, key)) {
      const command = shortcutCommandOf(actionId)
      if (command?.kind === 'press') {
        const { window, slot } = command
        slots.push({ window, slot })
        post(slotEvent(target, window, windows.value[window].page, slot))
        continue
      }
      if (command) windows.value = applyCommand(windows.value, command)
      post({ kind: 'action', actionId })
    }
    hold(source, slots)
  }

  // ページ送りのボタン。キー設定の機能ではないので、ログには出さない
  function stepPage(window: ShortcutWindowId, delta: 1 | -1) {
    windows.value = applyCommand(windows.value, { kind: 'step-page', window, delta })
  }

  function updateWindow(window: ShortcutWindowId, change: Partial<ShortcutWindowState>) {
    windows.value = updateShortcutWindow(windows.value, window, change)
  }

  function showAllWindows() {
    windows.value = SHORTCUT_WINDOWS.reduce(
      (next, window) => updateShortcutWindow(next, window, { visible: true }),
      windows.value,
    )
  }

  return {
    mode,
    windows,
    log,
    connectStorage,
    start,
    stop,
    clearLog,
    release,
    isPressed,
    pressSlot,
    pressKey,
    stepPage,
    updateWindow,
    showAllWindows,
  }
})
