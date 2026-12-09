import { describe, expect, test } from 'vitest'
import {
  boundsOf,
  cellRange,
  columnHeaderSelection,
  contains,
  dropEdge,
  moveFocus,
  pasteTargets,
  rowHeaderSelection,
  selectionEdges,
  spansAllColumns,
  spansAllRows,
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

describe('見出しの選択の状態', () => {
  const cell = boundsOf(cellRange({ column: 1, row: 2 }, { column: 2, row: 2 }))

  test('選択がかかっていない行と列の見出しは none', () => {
    expect(columnHeaderSelection(cell, 0, size.rows)).toBe('none')
    expect(rowHeaderSelection(cell, 3, size.columns)).toBe('none')
    expect(columnHeaderSelection(null, 1, size.rows)).toBe('none')
  })

  test('選択がかかっているが、丸ごとではない行と列の見出しは partial', () => {
    expect(columnHeaderSelection(cell, 1, size.rows)).toBe('partial')
    expect(rowHeaderSelection(cell, 2, size.columns)).toBe('partial')
  })

  test('行を丸ごと選ぶと、その行の見出しは full、各列の見出しは partial', () => {
    const row = boundsOf(wholeRows(4, 4, size))
    expect(rowHeaderSelection(row, 4, size.columns)).toBe('full')
    expect([0, 1, 2, 3].map((column) => columnHeaderSelection(row, column, size.rows))).toEqual([
      'partial',
      'partial',
      'partial',
      'partial',
    ])
  })

  test('どう選んだかに関係なく、上端から下端までかかっていれば列の見出しは full', () => {
    const dragged = boundsOf(cellRange({ column: 2, row: 9 }, { column: 2, row: 0 }))
    expect(columnHeaderSelection(dragged, 2, size.rows)).toBe('full')
  })
})

describe('選択範囲の外周', () => {
  const bounds = boundsOf(cellRange({ column: 1, row: 1 }, { column: 3, row: 2 }))

  test('範囲の角のセルは、2つの辺に接する', () => {
    expect(selectionEdges(bounds, { column: 1, row: 1 })).toEqual(['top', 'left'])
    expect(selectionEdges(bounds, { column: 3, row: 2 })).toEqual(['right', 'bottom'])
  })

  test('範囲の辺の途中のセルは1つの辺に、内側のセルはどの辺にも接しない', () => {
    expect(selectionEdges(bounds, { column: 2, row: 1 })).toEqual(['top'])
    const tall = boundsOf(cellRange({ column: 0, row: 0 }, { column: 2, row: 2 }))
    expect(selectionEdges(tall, { column: 1, row: 1 })).toEqual([])
  })

  test('1つのセルだけの選択は、4つの辺すべてに接する', () => {
    const single = boundsOf(cellRange({ column: 0, row: 0 }, { column: 0, row: 0 }))
    expect(selectionEdges(single, { column: 0, row: 0 })).toEqual([
      'top',
      'right',
      'bottom',
      'left',
    ])
  })

  test('範囲の外のセルは、どの辺にも接しない', () => {
    expect(selectionEdges(bounds, { column: 0, row: 1 })).toEqual([])
  })
})

describe('行や列にいっぱいにかかっているか', () => {
  test('左端から右端までかかっていれば、横幅いっぱい', () => {
    expect(spansAllColumns(boundsOf(wholeRows(2, 3, size)), size.columns)).toBe(true)
    expect(
      spansAllColumns(
        boundsOf(cellRange({ column: 0, row: 0 }, { column: 2, row: 0 })),
        size.columns,
      ),
    ).toBe(false)
  })

  test('上端から下端までかかっていれば、高さいっぱい', () => {
    expect(spansAllRows(boundsOf(wholeColumns(1, 1, size)), size.rows)).toBe(true)
    expect(spansAllRows(boundsOf(wholeRows(0, 8, size)), size.rows)).toBe(false)
  })
})

describe('列を入れる位置の線', () => {
  test('入れる位置の右の列の左側に引く', () => {
    expect([0, 1, 2].map((column) => dropEdge(1, column, 3))).toEqual([null, 'left', null])
  })

  test('末尾に入れるときは、最後の列の右側に引く', () => {
    expect([0, 1, 2].map((column) => dropEdge(3, column, 3))).toEqual([null, null, 'right'])
  })

  test('入れる位置がなければ引かない', () => {
    expect([0, 1, 2].map((column) => dropEdge(null, column, 3))).toEqual([null, null, null])
  })
})
