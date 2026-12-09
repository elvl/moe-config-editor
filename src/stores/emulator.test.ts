import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, test } from 'vitest'
import type { ActionId } from '@/domain/actions'
import type { Binding } from '@/domain/keys'
import { MACRO_COUNT, type Macro } from '@/domain/macro'
import { formatSavedEmulator } from '@/formats/saved-emulator'
import { INITIAL_WINDOWS, updateWindow } from '@/domain/shortcut'
import { createMemoryPreferenceStorage } from '@/io/memory-preference-storage'
import { useEmulatorStore, type EmulatorTarget } from '@/stores/emulator'

const EMPTY_MACRO: Macro = {
  title: '',
  color: 0,
  commands: ['', '', '', '', '', ''],
  synctech: '',
  icon: 0,
  endNotify: 0,
}

// 1ページ目の1番目と、2ページ目の1番目にだけマクロがある
const macros = Array.from({ length: MACRO_COUNT }, (_, index): Macro => {
  if (index === 0)
    return { ...EMPTY_MACRO, title: 'ジャンプ', commands: ['/jump', '', '/sit', '', '', ''] }
  if (index === 10)
    return { ...EMPTY_MACRO, title: '2ページ', commands: ['/cmd [a]', '', '', '', '', ''] }
  return EMPTY_MACRO
})

function targetWith(bindings: [ActionId, Binding][]): EmulatorTarget {
  return { name: 'Alice', bindings: new Map(bindings), macros }
}

const target = targetWith([
  ['macroscut1', ['1', null, null]],
  ['actionscut1', ['1', null, null]],
  ['actionscut2', ['2', null, null]],
  ['jump', [null, 'SPACE', null]],
  ['scpage2', ['SHIFT+2', null, null]],
  ['sc_page_down', ['NPAD0', null, null]],
  ['tgl_macro2', ['F9', null, null]],
])

describe('エミュレーターのキー', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  test('キーを押すと、割り当てた機能を全部実行し、スロットはそのページのマクロの本文を出す', () => {
    const emulator = useEmulatorStore()
    emulator.pressKey(target, '1', 'Digit1')
    expect(emulator.log.map(({ event }) => event)).toEqual([
      {
        kind: 'macro',
        window: 'shortcut1',
        page: 1,
        slot: 1,
        title: 'ジャンプ',
        lines: ['/jump', '/sit'],
      },
      {
        kind: 'macro',
        window: 'menu',
        page: 1,
        slot: 1,
        title: 'ジャンプ',
        lines: ['/jump', '/sit'],
      },
    ])
    expect(emulator.isPressed('menu', 1)).toBe(true)
    expect(emulator.isPressed('shortcut1', 1)).toBe(true)
    emulator.release('Digit1')
    expect(emulator.isPressed('menu', 1)).toBe(false)
  })

  test('マクロのないスロットは、何ページ目の何番目かだけを出す', () => {
    const emulator = useEmulatorStore()
    emulator.pressKey(target, '2', 'Digit2')
    expect(emulator.log.map(({ event }) => event)).toEqual([
      { kind: 'empty-slot', window: 'shortcut1', page: 1, slot: 2 },
    ])
  })

  test('スロット以外の機能は、機能を出す。ページの機能は窓のページも変える', () => {
    const emulator = useEmulatorStore()
    emulator.pressKey(target, 'SPACE', 'Space')
    emulator.pressKey(target, 'SHIFT+2', 'Digit2')
    emulator.pressKey(target, '1', 'Digit1')
    expect(emulator.windows.shortcut1.page).toBe(2)
    expect(emulator.log.map(({ event }) => event)).toEqual([
      { kind: 'action', actionId: 'jump' },
      { kind: 'action', actionId: 'scpage2' },
      {
        kind: 'macro',
        window: 'shortcut1',
        page: 2,
        slot: 1,
        title: '2ページ',
        lines: ['/cmd [a]'],
      },
      {
        kind: 'macro',
        window: 'menu',
        page: 1,
        slot: 1,
        title: 'ジャンプ',
        lines: ['/jump', '/sit'],
      },
    ])
  })

  test('ページ送りは端で回り、トグルは窓を隠す', () => {
    const emulator = useEmulatorStore()
    emulator.pressKey(target, 'NPAD0', 'Numpad0')
    emulator.pressKey(target, 'F9', 'F9')
    expect(emulator.windows.shortcut1.page).toBe(10)
    expect(emulator.windows.shortcut2.visible).toBe(false)
    emulator.showAllWindows()
    expect(emulator.windows.shortcut2.visible).toBe(true)
  })

  test('何も割り当てていないキーには反応しない', () => {
    const emulator = useEmulatorStore()
    emulator.pressKey(target, 'q', 'KeyQ')
    expect(emulator.log).toEqual([])
  })

  test('同じ出来事が続いたら、行を増やさずに回数を数える', () => {
    const emulator = useEmulatorStore()
    emulator.pressKey(target, 'SPACE', 'Space')
    emulator.pressKey(target, 'SPACE', 'Space')
    emulator.pressKey(target, 'SPACE', 'Space')
    emulator.pressKey(target, '2', 'Digit2')
    emulator.pressKey(target, 'SPACE', 'Space')
    expect(emulator.log.map(({ count }) => count)).toEqual([3, 1, 1])
    emulator.clearLog()
    expect(emulator.log).toEqual([])
  })

  test('スロットをクリックで押すと、その窓のページのマクロを出す', () => {
    const emulator = useEmulatorStore()
    emulator.stepPage('menu', 1)
    emulator.pressSlot(target, 'menu', 1, 'pointer')
    expect(emulator.log.map(({ event }) => event)).toEqual([
      { kind: 'macro', window: 'menu', page: 2, slot: 1, title: '2ページ', lines: ['/cmd [a]'] },
    ])
    expect(emulator.isPressed('menu', 1)).toBe(true)
  })

  test('止めると、押したままのスロットも離す', () => {
    const emulator = useEmulatorStore()
    emulator.start()
    emulator.pressKey(target, '1', 'Digit1')
    emulator.stop()
    expect(emulator.mode).toBe('off')
    expect(emulator.isPressed('menu', 1)).toBe(false)
  })
})

describe('ショートカットの窓の状態の記憶', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  test('記憶していた状態で始め、変えるたびに記憶する', () => {
    const saved = updateWindow(INITIAL_WINDOWS, 'menu', { orientation: 'horizontal' })
    const storage = createMemoryPreferenceStorage(formatSavedEmulator(saved))
    const emulator = useEmulatorStore()
    emulator.connectStorage(storage)
    expect(emulator.windows).toEqual(saved)
    emulator.updateWindow('menu', { position: { x: 10, y: 20 } })
    expect(storage.saved()).toBe(
      formatSavedEmulator(updateWindow(saved, 'menu', { position: { x: 10, y: 20 } })),
    )
  })

  test('記憶していた文字が壊れていたら、既定の状態で始める', () => {
    const emulator = useEmulatorStore()
    emulator.connectStorage(createMemoryPreferenceStorage('{'))
    expect(emulator.windows).toEqual(INITIAL_WINDOWS)
  })
})
