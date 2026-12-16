import { describe, expect, test } from 'vitest'
import {
  INITIAL_WINDOW,
  INITIAL_WINDOWS,
  applyCommand,
  shortcutCommandOf,
  slotActionOf,
  type ShortcutWindows,
} from '@/domain/shortcut'

const windows: ShortcutWindows = {
  menu: INITIAL_WINDOW,
  shortcut1: INITIAL_WINDOW,
  shortcut2: INITIAL_WINDOW,
}

describe('初めて出すときの窓', () => {
  test('Menu は縦向き、Shortcut 1 と 2 は横向きで、どれもまだ動かしていない', () => {
    expect(INITIAL_WINDOWS.menu.orientation).toBe('vertical')
    expect(INITIAL_WINDOWS.shortcut1.orientation).toBe('horizontal')
    expect(INITIAL_WINDOWS.shortcut2.orientation).toBe('horizontal')
    for (const window of Object.values(INITIAL_WINDOWS)) expect(window.position).toBeNull()
  })
})

describe('キー設定の機能から、ショートカットの窓への命令', () => {
  test('スロットの機能は、その窓のスロットを押す', () => {
    expect(shortcutCommandOf('macroscut1')).toEqual({ kind: 'press', window: 'menu', slot: 1 })
    expect(shortcutCommandOf('actionscut10')).toEqual({
      kind: 'press',
      window: 'shortcut1',
      slot: 10,
    })
    expect(shortcutCommandOf('actionscut2_3')).toEqual({
      kind: 'press',
      window: 'shortcut2',
      slot: 3,
    })
  })

  test('ページの機能は、その窓のページを選ぶ', () => {
    expect(shortcutCommandOf('macropage10')).toEqual({
      kind: 'select-page',
      window: 'menu',
      page: 10,
    })
    expect(shortcutCommandOf('scpage2')).toEqual({
      kind: 'select-page',
      window: 'shortcut1',
      page: 2,
    })
    expect(shortcutCommandOf('scpage2_1')).toEqual({
      kind: 'select-page',
      window: 'shortcut2',
      page: 1,
    })
  })

  test('ページアップとダウンは、ページを1つ送る', () => {
    expect(shortcutCommandOf('menu_page_up')).toEqual({
      kind: 'step-page',
      window: 'menu',
      delta: 1,
    })
    expect(shortcutCommandOf('sc2_page_down')).toEqual({
      kind: 'step-page',
      window: 'shortcut2',
      delta: -1,
    })
  })

  test('ショートカットウィンドウのトグルは、窓の表示を切り替える', () => {
    expect(shortcutCommandOf('tgl_macro')).toEqual({ kind: 'toggle', window: 'shortcut1' })
    expect(shortcutCommandOf('tgl_macro2')).toEqual({ kind: 'toggle', window: 'shortcut2' })
  })

  test('ショートカットに関係しない機能は、命令にならない', () => {
    expect(shortcutCommandOf('jump')).toBeNull()
    expect(shortcutCommandOf('tgtpalscut1')).toBeNull()
  })

  test('3つの窓の10個のスロットには、どれもキー設定の機能がある', () => {
    for (const window of ['menu', 'shortcut1', 'shortcut2'] as const) {
      for (let slot = 1; slot <= 10; slot++) {
        const actionId = slotActionOf(window, slot)
        expect(actionId && shortcutCommandOf(actionId)).toEqual({ kind: 'press', window, slot })
      }
    }
  })
})

describe('命令を窓に当てる', () => {
  test('ページを選ぶと、その窓だけのページが変わる', () => {
    const next = applyCommand(windows, { kind: 'select-page', window: 'shortcut1', page: 4 })
    expect([next.menu.page, next.shortcut1.page, next.shortcut2.page]).toEqual([1, 4, 1])
  })

  test('ページ送りは、端で反対の端に回る', () => {
    const last = applyCommand(windows, { kind: 'select-page', window: 'menu', page: 10 })
    expect(applyCommand(last, { kind: 'step-page', window: 'menu', delta: 1 }).menu.page).toBe(1)
    expect(applyCommand(windows, { kind: 'step-page', window: 'menu', delta: -1 }).menu.page).toBe(
      10,
    )
  })

  test('トグルは、窓の表示と非表示を入れ替える', () => {
    const hidden = applyCommand(windows, { kind: 'toggle', window: 'shortcut2' })
    expect(hidden.shortcut2.visible).toBe(false)
    expect(applyCommand(hidden, { kind: 'toggle', window: 'shortcut2' }).shortcut2.visible).toBe(
      true,
    )
  })

  test('スロットを押しても、窓の状態は変わらない', () => {
    expect(applyCommand(windows, { kind: 'press', window: 'menu', slot: 1 })).toBe(windows)
  })
})
