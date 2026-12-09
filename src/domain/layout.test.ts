import { describe, expect, test } from 'vitest'
import {
  addSandboxColumns,
  addTab,
  initialLayout,
  moveColumns,
  nextTabName,
  placeNewColumns,
  removeSandboxColumns,
  removeTab,
  SANDBOX_TAB_ID,
  sandboxTab,
  renameTab,
  type Layout,
} from '@/domain/layout'
import { TEXT } from '@/text/text'

const two: Layout = {
  tabs: [
    { id: 't1', name: 'メイン', columns: ['a', 'b'] },
    { id: 't2', name: '生産', columns: ['c'] },
  ],
  sandbox: [],
}

describe('タブの構成', () => {
  test('初めは、すべての列を既定の順で1つのタブに入れる', () => {
    expect(initialLayout('t1', ['a', 'b', 'c'], ['sandbox/1'])).toEqual({
      tabs: [{ id: 't1', name: TEXT.tabBar.defaultName(1), columns: ['a', 'b', 'c'] }],
      sandbox: ['sandbox/1'],
    })
  })

  test('前回の並びにない列は、最初のタブの先頭に、渡した順で入れる', () => {
    const { layout, added } = placeNewColumns(two, ['a', 'x', 'b', 'c', 'y'])
    expect(added).toEqual(['x', 'y'])
    expect(layout.tabs[0]?.columns).toEqual(['x', 'y', 'a', 'b'])
    expect(layout.tabs[1]?.columns).toEqual(['c'])
  })

  test('前回の並びにあって、今回ない列は、並びから消さない', () => {
    const { layout, added } = placeNewColumns(two, ['b'])
    expect(added).toEqual([])
    expect(layout).toEqual(two)
  })

  test('新しいタブは最後に足す', () => {
    expect(addTab(two, 't3', '採集').tabs.map(({ name }) => name)).toEqual([
      'メイン',
      '生産',
      '採集',
    ])
  })

  test('新しいタブの名前は、まだ使っていない番号にする', () => {
    expect(nextTabName(two)).toBe(TEXT.tabBar.defaultName(3))
    expect(
      nextTabName({
        tabs: [{ id: 't1', name: TEXT.tabBar.defaultName(3), columns: [] }],
        sandbox: [],
      }),
    ).toBe(TEXT.tabBar.defaultName(2))
  })

  test('タブの名前を変える', () => {
    expect(renameTab(two, 't2', '戦闘').tabs[1]?.name).toBe('戦闘')
  })

  test('タブを消すと、中の列は最初のタブの末尾に戻る', () => {
    expect(removeTab(two, 't2')).toEqual({
      tabs: [{ id: 't1', name: 'メイン', columns: ['a', 'b', 'c'] }],
      sandbox: [],
    })
  })

  test('最初のタブを消すと、中の列は次のタブの末尾に移る', () => {
    expect(removeTab(two, 't1')).toEqual({
      tabs: [{ id: 't2', name: '生産', columns: ['c', 'a', 'b'] }],
      sandbox: [],
    })
  })

  test('タブが1つしかなければ、消さない', () => {
    const one = initialLayout('t1', ['a'], [])
    expect(removeTab(one, 't1')).toBe(one)
  })
})

describe('列の移動', () => {
  const three: Layout = {
    tabs: [
      { id: 't1', name: 'メイン', columns: ['a', 'b', 'c', 'd', 'e'] },
      { id: 't2', name: '生産', columns: ['x', 'y'] },
    ],
    sandbox: ['sandbox/1', 'sandbox/2', 'sandbox/3'],
  }

  function columnsOf(layout: Layout) {
    return layout.tabs.map(({ columns }) => columns)
  }

  test('同じタブの中で、指定した列の前に、渡した順で入れる', () => {
    expect(columnsOf(moveColumns(three, ['d', 'e'], { tabId: 't1', before: 'b' }))).toEqual([
      ['a', 'd', 'e', 'b', 'c'],
      ['x', 'y'],
    ])
    expect(columnsOf(moveColumns(three, ['a', 'b'], { tabId: 't1', before: 'e' }))).toEqual([
      ['c', 'd', 'a', 'b', 'e'],
      ['x', 'y'],
    ])
  })

  test('前に入れる列を指定しなければ、末尾に入れる', () => {
    expect(columnsOf(moveColumns(three, ['a'], { tabId: 't1', before: null }))).toEqual([
      ['b', 'c', 'd', 'e', 'a'],
      ['x', 'y'],
    ])
  })

  test('別のタブに移すと、元のタブからはなくなる(1つの列は1つのタブにだけ入る)', () => {
    expect(columnsOf(moveColumns(three, ['b', 'c'], { tabId: 't2', before: null }))).toEqual([
      ['a', 'd', 'e'],
      ['x', 'y', 'b', 'c'],
    ])
  })

  test('動かなければ、同じものを返す(undo の履歴に何もしない操作を積まない)', () => {
    expect(moveColumns(three, ['b', 'c'], { tabId: 't1', before: 'd' })).toBe(three)
    expect(moveColumns(three, ['y'], { tabId: 't2', before: null })).toBe(three)
  })

  test('並びの変わらないタブは、元のものをそのまま使う', () => {
    expect(moveColumns(three, ['a', 'b'], { tabId: 't1', before: 'e' }).tabs[1]).toBe(three.tabs[1])
  })

  test('サンドボックスの中でも並べ替えられる', () => {
    expect(
      moveColumns(three, ['sandbox/3'], { tabId: SANDBOX_TAB_ID, before: 'sandbox/1' }).sandbox,
    ).toEqual(['sandbox/3', 'sandbox/1', 'sandbox/2'])
  })

  test('実在のキャラとサンドボックスの列は、互いのタブに移さない(実在のキャラは複製にする。D-025)', () => {
    expect(moveColumns(three, ['a'], { tabId: SANDBOX_TAB_ID, before: null })).toBe(three)
    expect(moveColumns(three, ['sandbox/1'], { tabId: 't2', before: null })).toBe(three)
  })

  test('ないタブには移さない', () => {
    expect(moveColumns(three, ['a'], { tabId: 'none', before: null })).toBe(three)
  })
})

describe('サンドボックスの列', () => {
  const layout: Layout = { tabs: two.tabs, sandbox: ['sandbox/1', 'sandbox/2'] }

  test('サンドボックスは、最後に置く1つのタブとして扱う', () => {
    expect(sandboxTab(layout.sandbox)).toEqual({
      id: SANDBOX_TAB_ID,
      name: TEXT.tabBar.sandbox,
      columns: ['sandbox/1', 'sandbox/2'],
    })
  })

  test('列は末尾に足す', () => {
    expect(addSandboxColumns(layout, ['sandbox/3']).sandbox).toEqual([
      'sandbox/1',
      'sandbox/2',
      'sandbox/3',
    ])
  })

  test('列を消す。サンドボックスにない列は消さない', () => {
    expect(removeSandboxColumns(layout, ['sandbox/1', 'a'])).toEqual({
      tabs: two.tabs,
      sandbox: ['sandbox/2'],
    })
    expect(removeSandboxColumns(layout, ['a'])).toBe(layout)
  })
})
