// 表のセルの位置と、選択範囲の計算。
// column は表に並べた順のキャラの番号、row は機能の表(ACTIONS)の番号。どちらも 0 から
export type CellAddress = { column: number; row: number }

// anchor は選択を始めたセル(Shift で広げるときの起点)、focus は今の端のセル
export type CellRange = { anchor: CellAddress; focus: CellAddress }

export type GridSize = { columns: number; rows: number }

export type Bounds = { left: number; top: number; right: number; bottom: number }

export type Direction = 'up' | 'down' | 'left' | 'right'

export type PasteTarget = { target: CellAddress; source: CellAddress }

export function cellRange(anchor: CellAddress, focus: CellAddress): CellRange {
  return { anchor, focus }
}

export function boundsOf({ anchor, focus }: CellRange): Bounds {
  return {
    left: Math.min(anchor.column, focus.column),
    top: Math.min(anchor.row, focus.row),
    right: Math.max(anchor.column, focus.column),
    bottom: Math.max(anchor.row, focus.row),
  }
}

export function contains(range: CellRange, { column, row }: CellAddress): boolean {
  const { left, top, right, bottom } = boundsOf(range)
  return left <= column && column <= right && top <= row && row <= bottom
}

// 行の見出しで選ぶ。anchorRow から focusRow までの行を、左端から右端まで
export function wholeRows(anchorRow: number, focusRow: number, size: GridSize): CellRange {
  return cellRange({ column: 0, row: anchorRow }, { column: size.columns - 1, row: focusRow })
}

export function wholeColumns(anchorColumn: number, focusColumn: number, size: GridSize): CellRange {
  return cellRange({ column: anchorColumn, row: 0 }, { column: focusColumn, row: size.rows - 1 })
}

const STEPS = {
  up: { column: 0, row: -1 },
  down: { column: 0, row: 1 },
  left: { column: -1, row: 0 },
  right: { column: 1, row: 0 },
} as const satisfies Record<Direction, CellAddress>

function clamp(value: number, max: number): number {
  return Math.min(Math.max(value, 0), max)
}

// extend なら起点を残して範囲を広げ、そうでなければ動かした先の1セルだけを選ぶ
export function moveFocus(
  range: CellRange,
  direction: Direction,
  extend: boolean,
  size: GridSize,
): CellRange {
  const step = STEPS[direction]
  const focus = {
    column: clamp(range.focus.column + step.column, size.columns - 1),
    row: clamp(range.focus.row + step.row, size.rows - 1),
  }
  return cellRange(extend ? range.anchor : focus, focus)
}

// コピーした範囲(大きさ copied)のどのセルを、どこに貼るか。
// 選択が1セルなら、そこを左上にしてコピーした大きさのまま貼り、選択が広ければ選択範囲に敷き詰める。
// 表からはみ出す分は捨てる
export function pasteTargets(
  selection: CellRange,
  copied: GridSize,
  size: GridSize,
): PasteTarget[] {
  const { left, top, right, bottom } = boundsOf(selection)
  const single = left === right && top === bottom
  const lastColumn = Math.min(single ? left + copied.columns - 1 : right, size.columns - 1)
  const lastRow = Math.min(single ? top + copied.rows - 1 : bottom, size.rows - 1)
  const targets: PasteTarget[] = []
  for (let row = top; row <= lastRow; row++) {
    for (let column = left; column <= lastColumn; column++) {
      targets.push({
        target: { column, row },
        source: { column: (column - left) % copied.columns, row: (row - top) % copied.rows },
      })
    }
  }
  return targets
}
