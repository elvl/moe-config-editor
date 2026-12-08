import { describe, expect, test } from 'vitest'
import {
  boundsOf,
  cellRange,
  contains,
  moveFocus,
  pasteTargets,
  wholeColumns,
  wholeRows,
} from '@/domain/grid'

const size = { columns: 4, rows: 10 }

describe('選択範囲', () => {
  test('起点と終点がどちら向きでも、左上と右下を求める', () => {
    expect(boundsOf(cellRange({ column: 3, row: 1 }, { column: 1, row: 4 }))).toEqual({
      left: 1,
      top: 1,
      right: 3,
      bottom: 4,
    })
  })

  test('範囲に含まれるセルかを判定する', () => {
    const range = cellRange({ column: 1, row: 1 }, { column: 2, row: 3 })
    expect(contains(range, { column: 2, row: 3 })).toBe(true)
    expect(contains(range, { column: 0, row: 2 })).toBe(false)
  })

  test('行を丸ごと選ぶと、左端から右端までの範囲になる', () => {
    expect(boundsOf(wholeRows(5, 2, size))).toEqual({ left: 0, top: 2, right: 3, bottom: 5 })
  })

  test('列を丸ごと選ぶと、上端から下端までの範囲になる', () => {
    expect(boundsOf(wholeColumns(1, 1, size))).toEqual({ left: 1, top: 0, right: 1, bottom: 9 })
  })
})

describe('矢印キーでの移動', () => {
  const range = cellRange({ column: 1, row: 1 }, { column: 1, row: 1 })

  test('選択を1つのセルにして、隣へ動かす', () => {
    const wide = cellRange({ column: 0, row: 0 }, { column: 1, row: 1 })
    expect(moveFocus(wide, 'down', false, size)).toEqual(
      cellRange({ column: 1, row: 2 }, { column: 1, row: 2 }),
    )
  })

  test('Shift を押していれば、起点を残して範囲を広げる', () => {
    expect(moveFocus(range, 'right', true, size)).toEqual(
      cellRange({ column: 1, row: 1 }, { column: 2, row: 1 }),
    )
  })

  test('表の端より外には動かない', () => {
    const corner = cellRange({ column: 0, row: 0 }, { column: 0, row: 0 })
    expect(moveFocus(corner, 'up', false, size)).toEqual(corner)
    expect(moveFocus(corner, 'left', false, size)).toEqual(corner)
  })
})

describe('貼り付け先', () => {
  test('選択が1つのセルなら、そこを左上にしてコピーした大きさのまま貼る', () => {
    const selection = cellRange({ column: 2, row: 0 }, { column: 2, row: 0 })
    expect(pasteTargets(selection, { columns: 2, rows: 2 }, size)).toEqual([
      { target: { column: 2, row: 0 }, source: { column: 0, row: 0 } },
      { target: { column: 3, row: 0 }, source: { column: 1, row: 0 } },
      { target: { column: 2, row: 1 }, source: { column: 0, row: 1 } },
      { target: { column: 3, row: 1 }, source: { column: 1, row: 1 } },
    ])
  })

  test('表からはみ出す分は捨てる', () => {
    const selection = cellRange({ column: 3, row: 9 }, { column: 3, row: 9 })
    expect(pasteTargets(selection, { columns: 2, rows: 2 }, size)).toEqual([
      { target: { column: 3, row: 9 }, source: { column: 0, row: 0 } },
    ])
  })

  test('選択が複数のセルなら、コピーした範囲を選択範囲に敷き詰める', () => {
    const selection = cellRange({ column: 0, row: 0 }, { column: 2, row: 0 })
    expect(pasteTargets(selection, { columns: 2, rows: 1 }, size)).toEqual([
      { target: { column: 0, row: 0 }, source: { column: 0, row: 0 } },
      { target: { column: 1, row: 0 }, source: { column: 1, row: 0 } },
      { target: { column: 2, row: 0 }, source: { column: 0, row: 0 } },
    ])
  })
})
