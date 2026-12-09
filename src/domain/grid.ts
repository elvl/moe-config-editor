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

// 範囲が左端から右端まで(行を丸ごと)かかっているか
export function spansAllColumns(bounds: Bounds, columnCount: number): boolean {
  return bounds.left === 0 && bounds.right === columnCount - 1
}

// 範囲が上端から下端まで(列を丸ごと)かかっているか
export function spansAllRows(bounds: Bounds, rowCount: number): boolean {
  return bounds.top === 0 && bounds.bottom === rowCount - 1
}

// 行や列の見出しの、選択の状態。選択がかかっていない、一部にかかっている、丸ごと選ばれている。
// どの見出しをクリックしたかは覚えず、選択範囲から求める
export type HeaderSelection = 'none' | 'partial' | 'full'

// 列の見出し。上端から下端までかかっていれば丸ごと
export function columnHeaderSelection(
  bounds: Bounds | null,
  column: number,
  rowCount: number,
): HeaderSelection {
  if (!bounds || column < bounds.left || bounds.right < column) return 'none'
  return spansAllRows(bounds, rowCount) ? 'full' : 'partial'
}

// 行の見出し。左端から右端までかかっていれば丸ごと
export function rowHeaderSelection(
  bounds: Bounds | null,
  row: number,
  columnCount: number,
): HeaderSelection {
  if (!bounds || row < bounds.top || bounds.bottom < row) return 'none'
  return spansAllColumns(bounds, columnCount) ? 'full' : 'partial'
}

export type Edge = 'top' | 'right' | 'bottom' | 'left'

// 選択範囲の外周のうち、このセルが接している辺。範囲全体を1つの枠で囲んで見せるために使う
export function selectionEdges(bounds: Bounds, { column, row }: CellAddress): Edge[] {
  const inside =
    bounds.left <= column && column <= bounds.right && bounds.top <= row && row <= bounds.bottom
  if (!inside) return []
  const edges: [Edge, boolean][] = [
    ['top', row === bounds.top],
    ['right', column === bounds.right],
    ['bottom', row === bounds.bottom],
    ['left', column === bounds.left],
  ]
  return edges.flatMap(([edge, touches]) => (touches ? [edge] : []))
}

// 列を before 番目の前に入れるときに、column 番目の列のどちら側に線を引くか。
// 列の間の線は、右の列の左側に引く。末尾に入れるときだけ、右の列がないので最後の列の右側に引く
export function dropEdge(
  before: number | null,
  column: number,
  columnCount: number,
): 'left' | 'right' | null {
  if (before === column) return 'left'
  if (before === columnCount && column === columnCount - 1) return 'right'
  return null
}
