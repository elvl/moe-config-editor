import { describe, expect, test } from 'vitest'
import {
  addTab,
  initialLayout,
  nextTabName,
  placeNewColumns,
  removeTab,
  renameTab,
  type Layout,
} from '@/domain/layout'

const two: Layout = {
  tabs: [
    { id: 't1', name: 'メイン', columns: ['a', 'b'] },
    { id: 't2', name: '生産', columns: ['c'] },
  ],
}

describe('タブの構成', () => {
  test('初めは、すべての列を既定の順で1つのタブに入れる', () => {
    expect(initialLayout('t1', ['a', 'b', 'c'])).toEqual({
      tabs: [{ id: 't1', name: 'タブ 1', columns: ['a', 'b', 'c'] }],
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
    expect(nextTabName(two)).toBe('タブ 3')
    expect(nextTabName({ tabs: [{ id: 't1', name: 'タブ 3', columns: [] }] })).toBe('タブ 2')
  })

  test('タブの名前を変える', () => {
    expect(renameTab(two, 't2', '戦闘').tabs[1]?.name).toBe('戦闘')
  })

  test('タブを消すと、中の列は最初のタブの末尾に戻る', () => {
    expect(removeTab(two, 't2')).toEqual({
      tabs: [{ id: 't1', name: 'メイン', columns: ['a', 'b', 'c'] }],
    })
  })

  test('最初のタブを消すと、中の列は次のタブの末尾に移る', () => {
    expect(removeTab(two, 't1')).toEqual({
      tabs: [{ id: 't2', name: '生産', columns: ['c', 'a', 'b'] }],
    })
  })

  test('タブが1つしかなければ、消さない', () => {
    const one = initialLayout('t1', ['a'])
    expect(removeTab(one, 't1')).toBe(one)
  })
})
