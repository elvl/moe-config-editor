import { computed, nextTick, onMounted, onUnmounted, ref, watch, type Ref } from 'vue'
import { ACTIONS } from '@/domain/actions'
import {
  boundsOf,
  cellRange,
  moveFocus,
  spansAllColumns,
  spansAllRows,
  wholeColumns,
  wholeRows,
  type CellAddress,
  type CellRange,
  type Direction,
} from '@/domain/grid'
import { interpretKeyboard, interpretMouse, type PressOutcome } from '@/domain/keyboard'
import { duplicateKeys } from '@/domain/keys'
import { SANDBOX_TAB_ID, type ColumnId, type TabId } from '@/domain/layout'
import { useEdgeScroll, visibleArea, type Point } from '@/components/useEdgeScroll'
import { useAliasesStore } from '@/stores/aliases'
import { useEmulatorStore } from '@/stores/emulator'
import { useStatusLogStore } from '@/stores/status-log'
import { TEXT } from '@/text/text'
import { useWorkspaceStore, type PasteError, type SlotAddress } from '@/stores/workspace'

// 表の操作の状態。一時的な UI の状態なので、ストアではなく表の composable に置く(architecture.md の 3)。
// 選択と入力待ちは同時には起きないので、1つの値で表す
export type GridMode =
  | SettledMode
  // マウスのボタンを押したまま範囲を広げている。by は、セル、行の見出し、列の見出しのどれから始めたか
  | { kind: 'dragging'; range: CellRange; by: 'cells' | 'rows' | 'columns' }
  // キーキャップの上で左ボタンを押している。離せばクリック(入力待ち)、別のセルに出れば範囲の選択になる。
  // どちらになるかが決まるまでは、押す前の状態(resume)をそのまま見せる
  | { kind: 'pressing'; cell: CellAddress; resume: SettledMode }
  // 丸ごと選んだ列の見出しを押したまま、列を動かしている。pressed は押した列。
  // grip は、動かしている列の幅と、その左端からつかんだ位置まで。マウスについてくる影(ゴースト)を描くのに使う
  | {
      kind: 'moving'
      range: CellRange
      pressed: number
      drop: ColumnDrop
      grip: { offset: number; width: number } | null
    }

// 列を動かしている途中に、ボタンを離すと何が起きるか
export type ColumnDrop =
  // まだどこにも動いていない。離せば、表計算ソフトと同じく押した列だけを選ぶ
  | { kind: 'none' }
  // 動かしている列の上や表の外にいる。離しても何もしない
  | { kind: 'stay' }
  // column 番目の列の前に入れる。column が列の数なら末尾に入れる
  | { kind: 'before'; column: number }
  // 別のタブに移す
  | { kind: 'tab'; tabId: TabId }
  // 実在のキャラの列を、サンドボックスに複製する(D-025)
  | { kind: 'sandbox' }

// マウスのボタンを押していない間の状態
type SettledMode =
  | { kind: 'idle' }
  | { kind: 'selected'; range: CellRange }
  // 入力を終えるか取り消すと、range の選択に戻る
  | { kind: 'capturing'; address: SlotAddress; range: CellRange }

const ARROW_KEYS: Readonly<Record<string, Direction>> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
}

function sameAddress(a: SlotAddress, b: SlotAddress): boolean {
  return a.columnId === b.columnId && a.actionId === b.actionId && a.slot === b.slot
}

// [start, end] を、見える範囲 [viewStart, viewEnd] に入れるのに要るスクロール量。入っていれば 0
function scrollDelta(start: number, end: number, viewStart: number, viewEnd: number): number {
  if (start < viewStart) return start - viewStart
  if (end > viewEnd) return end - viewEnd
  return 0
}

// 押しても選択を残す場所。表の枠(スクロールバーを含む)と、操作の部品。
// 操作の部品(選んだ列を消すボタンなど)は選択に対して働くので、押した瞬間に選択を解いてはいけない。
// それ以外は、ツールバーやタブの並びの空いているところも含めて、表の外とみなす(D-031)。
// data-keeps-selection は、表の選択に対して働く部品の領域(エミュレーターの窓と欄。選んだキャラについて動く)
const KEEPS_SELECTION = '[role="tabpanel"], button, input, select, textarea, [data-keeps-selection]'

// 文字を入力する欄(タブや架空のキャラの名前など)。キーをそこでの文字の入力に任せる
export function isTypingTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    (target instanceof HTMLElement && target.isContentEditable)
  )
}

function singleCell(cell: CellAddress): CellRange {
  return cellRange(cell, cell)
}

// root は表の部品全体(上のボタンの並びを含む)。
// scroller は表をスクロールさせる要素。キーボードで動かした選択を、画面に入るようスクロールするために使う
export function useGridInteraction(
  root: Readonly<Ref<HTMLElement | null>>,
  scroller: Readonly<Ref<HTMLElement | null>>,
) {
  const workspace = useWorkspaceStore()
  const statusLog = useStatusLogStore()
  const emulator = useEmulatorStore()
  const aliases = useAliasesStore()
  const mode = ref<GridMode>({ kind: 'idle' })

  // エミュレーターの間は、キー設定を編集しない。選択は、エミュレーターで動かすキャラを選ぶのに使う(spec の M5)。
  // エイリアスの表を開いている間は表が見えないので、見えない編集(undo を含む)をしない(spec の M6)
  const editable = computed(() => emulator.mode === 'off' && aliases.view === 'grid')
  const showDuplicates = ref(false)

  function toggleDuplicates() {
    showDuplicates.value = !showDuplicates.value
  }
  // ドラッグ中のマウスの位置。端での自動スクロールと、列の影を描くのに使う
  const pointer = ref<Point | null>(null)

  const size = computed(() => ({ columns: workspace.columns.length, rows: ACTIONS.length }))

  // キーキャップを押している途中は、押す前の状態を見せる
  const settled = computed<SettledMode | Extract<GridMode, { kind: 'dragging' | 'moving' }>>(() =>
    mode.value.kind === 'pressing' ? mode.value.resume : mode.value,
  )

  const selection = computed(() => (settled.value.kind === 'idle' ? null : settled.value.range))

  // 別の userdata を読み込んだときと、開いているタブやその並びが変わったときは、
  // 選択が指していた列が別のキャラになるので選択を解く。割り当ての編集では列は変わらないので解かない。
  // 見る値を1つの配列にまとめて返すと、編集のたびに新しい配列になって「変わった」とみなされるので、1つずつ渡す。
  // 並びを変えたその場で解く(sync)。列を並べ替えた処理が、その後で動かした先の列を選び直せるようにするため
  watch(
    [() => workspace.state.baseline, () => workspace.activeTab?.columns],
    () => {
      mode.value = { kind: 'idle' }
    },
    { flush: 'sync' },
  )

  // キーキャップを押すとそのボタンにフォーカスが移り、編集でボタンが消えると、フォーカスも表の外に落ちて
  // 矢印キーが効かなくなる。描き直す前に、消えない表そのものへフォーカスを移しておく(D-051)
  watch(
    () => workspace.columns,
    () => {
      const slot = document.activeElement?.closest('[data-slot]')
      if (!slot || !scroller.value?.contains(slot)) return
      slot.closest('table')?.focus({ preventScroll: true })
    },
    { flush: 'pre' },
  )

  function columnAt(column: number) {
    return workspace.columns[column]
  }

  // --- 入力待ち ---

  // 入力待ちのキーキャップをもう一度クリックしたら、取り消す。
  // 編集できないときは、入力待ちにせず、セルを押したときと同じ選び方をする
  function startCapture(address: SlotAddress, cell: CellAddress) {
    if (emulator.mode === 'on') {
      selectColumnForEmulator(cell.column)
      return
    }
    if (!editable.value) {
      mode.value = { kind: 'selected', range: singleCell(cell) }
      return
    }
    if (mode.value.kind === 'capturing' && sameAddress(mode.value.address, address)) {
      endCapture()
      return
    }
    mode.value = { kind: 'capturing', address, range: singleCell(cell) }
  }

  function endCapture() {
    if (mode.value.kind === 'capturing') mode.value = { kind: 'selected', range: mode.value.range }
  }

  // 入力待ちのままエミュレーターを始めたりエイリアスの表を開いたりしたら、入力待ちをやめる
  watch(editable, (next) => {
    if (!next) endCapture()
  })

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
    endCapture()
  }

  // Tab や Alt、F5 なども記録したいので、ブラウザには処理させない(D-019)
  function onWindowKeydown(event: KeyboardEvent) {
    // 列を動かしている途中の Esc は、動かすのをやめる
    if (mode.value.kind === 'moving' && event.key === 'Escape') {
      event.preventDefault()
      mode.value = { kind: 'selected', range: mode.value.range }
      return
    }
    if (mode.value.kind !== 'capturing') return
    event.preventDefault()
    event.stopPropagation()
    finish(mode.value.address, interpretKeyboard(event, workspace.keyboardLayout))
  }

  // undo と redo は、タブの操作も戻すので、表にフォーカスがなくても受け付ける。
  // 入力待ちの間は、上の処理がキーとして記録して止めるので、ここには届かない。
  // 文字を入力する欄(タブの名前など)では、ブラウザの文字の undo に任せる
  function onWindowUndoKeydown(event: KeyboardEvent) {
    if (!editable.value || isTypingTarget(event.target) || !(event.ctrlKey || event.metaKey)) return
    const key = event.key.toLowerCase()
    if (key !== 'z' && key !== 'y') return
    event.preventDefault()
    if (key === 'y' || event.shiftKey) workspace.redo()
    else workspace.undo()
  }

  function onWindowMousemove(event: MouseEvent) {
    if (mode.value.kind === 'dragging' || mode.value.kind === 'moving')
      pointer.value = { x: event.clientX, y: event.clientY }
  }

  // 表の外を左か右のボタンで押したら、選択を解く(入力待ちも取り消す)。
  // 中ボタンの自動スクロールを止める。記録は mouseup で行う(D-019)
  function onWindowMousedown(event: MouseEvent) {
    // 押した位置から、ドラッグの自動スクロールや列の影を始める
    pointer.value = { x: event.clientX, y: event.clientY }
    const keeps = event.target instanceof Element && event.target.closest(KEEPS_SELECTION) !== null
    if (!keeps && isSelectButton(event)) {
      mode.value = { kind: 'idle' }
      return
    }
    if (mode.value.kind !== 'capturing') return
    if (interpretMouse(event).kind !== 'ignore') event.preventDefault()
  }

  function onWindowMouseup(event: MouseEvent) {
    // キーキャップの上で押して、別のセルに出ずに離した。続く click がキーキャップの処理を呼ぶ
    if (mode.value.kind === 'pressing') {
      mode.value = mode.value.resume
      return
    }
    if (mode.value.kind === 'dragging') {
      mode.value = { kind: 'selected', range: mode.value.range }
      return
    }
    if (mode.value.kind === 'moving') {
      dropColumns(mode.value)
      return
    }
    if (mode.value.kind !== 'capturing') return
    const outcome = interpretMouse(event)
    if (outcome.kind === 'ignore') return
    event.preventDefault()
    finish(mode.value.address, outcome)
  }

  // 入力待ちの間の左クリック。キーキャップなら、そのキーキャップの処理(startCapture)に任せて、すぐその枠を入力待ちにする。
  // それ以外なら、取り消すだけにする。
  // スクロールバーの操作では click が起きないので、取り消さない(D-019)
  function onWindowClick(event: MouseEvent) {
    if (mode.value.kind !== 'capturing') return
    const slot = event.target instanceof Element ? event.target.closest('[data-slot]') : null
    if (slot && root.value?.contains(slot)) return
    event.preventDefault()
    event.stopPropagation()
    endCapture()
  }

  // ページ全体の入力を、どの要素よりも先に受け取る。入力待ちやドラッグ中でなければ、どの処理も何もしない
  const options = { capture: true }
  onMounted(() => {
    window.addEventListener('keydown', onWindowKeydown, options)
    window.addEventListener('mousedown', onWindowMousedown, options)
    window.addEventListener('mousemove', onWindowMousemove, options)
    window.addEventListener('mouseup', onWindowMouseup, options)
    window.addEventListener('click', onWindowClick, options)
    window.addEventListener('keydown', onWindowUndoKeydown)
  })
  onUnmounted(() => {
    window.removeEventListener('keydown', onWindowKeydown, options)
    window.removeEventListener('mousedown', onWindowMousedown, options)
    window.removeEventListener('mousemove', onWindowMousemove, options)
    window.removeEventListener('mouseup', onWindowMouseup, options)
    window.removeEventListener('click', onWindowClick, options)
    window.removeEventListener('keydown', onWindowUndoKeydown)
  })

  // --- マウスでの選択(D-021) ---

  // 左ボタンと右ボタンのどちらでも選べる。キーが3つ埋まったセルは、空いているところが狭いため
  function isSelectButton(event: MouseEvent): boolean {
    return event.button === 0 || event.button === 2
  }

  function startDrag(range: CellRange, by: 'cells' | 'rows' | 'columns') {
    mode.value = { kind: 'dragging', range, by }
  }

  // エミュレーターの間の選択は、動かすキャラを選ぶためだけにある。押した列を丸ごと1列だけ選び、
  // 広げたりドラッグしたりしない。範囲の終わりが画面の外のキャラになって、どのキャラか分からなくなるため(作業者)
  function selectColumnForEmulator(column: number) {
    mode.value = { kind: 'selected', range: wholeColumns(column, column, size.value) }
  }

  function pressCell(event: MouseEvent, cell: CellAddress) {
    if (!isSelectButton(event)) return
    if (emulator.mode === 'on') {
      selectColumnForEmulator(cell.column)
      return
    }
    // Shift を押していれば、今の起点から広げる
    const anchor = event.shiftKey && selection.value ? selection.value.anchor : cell
    startDrag(cellRange(anchor, cell), 'cells')
  }

  function pressRowHeader(event: MouseEvent, row: number) {
    // エミュレーターの間は、行を選んでもキャラが決まらないので、選択を変えない
    if (!isSelectButton(event) || emulator.mode === 'on') return
    const anchorRow = event.shiftKey && selection.value ? selection.value.anchor.row : row
    startDrag(wholeRows(anchorRow, row, size.value), 'rows')
  }

  function pressColumnHeader(event: MouseEvent, column: number) {
    if (!isSelectButton(event)) return
    if (emulator.mode === 'on') {
      selectColumnForEmulator(column)
      return
    }
    // 丸ごと選んだ列の見出しを左ボタンで押したら、選び直さずに列を動かし始める(表計算ソフトと同じ)
    const range = settled.value.kind === 'selected' ? settled.value.range : null
    if (event.button === 0 && !event.shiftKey && range && isWholeColumn(range, column)) {
      mode.value = {
        kind: 'moving',
        range,
        pressed: column,
        drop: { kind: 'none' },
        grip: gripOf(range, event.clientX),
      }
      return
    }
    const anchorColumn = event.shiftKey && selection.value ? selection.value.anchor.column : column
    startDrag(wholeColumns(anchorColumn, column, size.value), 'columns')
  }

  // ドラッグ中にマウスが乗ったセルや見出しまで、範囲を広げる。行で選んでいれば行の、列で選んでいれば列の番号だけを使う。
  // 列を動かしているときは、乗った列のどちら側に入れるかを決める
  function enter(target: Partial<CellAddress>) {
    if (mode.value.kind === 'moving') {
      if (target.column !== undefined)
        mode.value = { ...mode.value, drop: dropAt(mode.value.range, target.column) }
      return
    }
    // キーキャップの上で押したまま別のセルや見出しに出たら、押したセルを起点に範囲の選択を始める
    if (mode.value.kind === 'pressing') {
      const { cell } = mode.value
      if (target.column === cell.column && target.row === cell.row) return
      mode.value = { kind: 'dragging', range: singleCell(cell), by: 'cells' }
    }
    if (mode.value.kind !== 'dragging') return
    const { range, by } = mode.value
    const focus = {
      column: by === 'rows' ? range.focus.column : (target.column ?? range.focus.column),
      row: by === 'columns' ? range.focus.row : (target.row ?? range.focus.row),
    }
    mode.value = { kind: 'dragging', range: cellRange(range.anchor, focus), by }
  }

  // --- 列の並べ替えと、タブへの移動(M4) ---

  function isWholeColumn(range: CellRange, column: number): boolean {
    const bounds = boundsOf(range)
    return spansAllRows(bounds, size.value.rows) && bounds.left <= column && column <= bounds.right
  }

  function columnIdsIn(left: number, right: number): ColumnId[] {
    return workspace.columns.slice(left, right + 1).map(({ id }) => id)
  }

  // 動かす列の見出しの位置から、影の幅と、つかんだ位置を測る
  function gripOf(range: CellRange, x: number) {
    const { left, right } = boundsOf(range)
    const first = scroller.value?.querySelector(`thead [data-column="${left}"]`)
    const last = scroller.value?.querySelector(`thead [data-column="${right}"]`)
    if (!first || !last) return null
    const start = first.getBoundingClientRect().left
    return { offset: x - start, width: last.getBoundingClientRect().right - start }
  }

  // 動かしている列より左の列に乗ればその前に、右の列に乗ればその後ろに入れる。
  // 乗った列の向こう側に入れるので、マウスを動かした方向に列がついてくる
  function dropAt(range: CellRange, column: number): ColumnDrop {
    const { left, right } = boundsOf(range)
    if (column < left) return { kind: 'before', column }
    if (column > right) return { kind: 'before', column: column + 1 }
    return { kind: 'stay' }
  }

  // 実在のキャラをサンドボックスに持っていけば複製になる。サンドボックスの列は、実在のキャラのタブには持っていけない
  function dropOnTab(tabId: TabId): ColumnDrop {
    const fromSandbox = workspace.activeTab?.id === SANDBOX_TAB_ID
    if (tabId === workspace.activeTab?.id || fromSandbox) return { kind: 'stay' }
    return tabId === SANDBOX_TAB_ID ? { kind: 'sandbox' } : { kind: 'tab', tabId }
  }

  function enterTab(tabId: TabId) {
    if (mode.value.kind !== 'moving') return
    mode.value = { ...mode.value, drop: dropOnTab(tabId) }
  }

  // タブから出たら、そのタブには移さない。表に戻れば、乗った列で入れる位置が決まり直す
  function leaveTab() {
    if (mode.value.kind !== 'moving') return
    if (mode.value.drop.kind === 'tab' || mode.value.drop.kind === 'sandbox')
      mode.value = { ...mode.value, drop: { kind: 'stay' } }
  }

  function dropColumns({ range, pressed, drop }: Extract<GridMode, { kind: 'moving' }>) {
    const { left, right } = boundsOf(range)
    const moving = columnIdsIn(left, right)
    const activeTabId = workspace.activeTab?.id
    switch (drop.kind) {
      case 'none':
        mode.value = { kind: 'selected', range: wholeColumns(pressed, pressed, size.value) }
        return
      case 'stay':
        mode.value = { kind: 'selected', range }
        return
      case 'before': {
        if (activeTabId === undefined) return
        const before = workspace.columns[drop.column]?.id ?? null
        workspace.moveColumns(moving, { tabId: activeTabId, before })
        // 動かした先の列を選び直す。続けて動かしたり、コピーしたりできるように
        const newLeft = drop.column > right ? drop.column - moving.length : drop.column
        mode.value = {
          kind: 'selected',
          range: wholeColumns(newLeft, newLeft + moving.length - 1, size.value),
        }
        return
      }
      case 'tab':
        // 移した列はこのタブからなくなるので、選択は残さない(並びが変わった時点で解ける)
        workspace.moveColumns(moving, { tabId: drop.tabId, before: null })
        return
      case 'sandbox':
        // 複製なので、元の列はこのタブに残り、選択もそのまま
        workspace.duplicateToSandbox(moving)
        mode.value = { kind: 'selected', range }
        return
    }
  }

  // --- ドラッグ中の、表の端での自動スクロール ---

  // 行を丸ごと選んでいれば縦に、列を丸ごと選んでいるか列を動かしていれば横にだけスクロールする。
  // 列をタブの上に持っていっている間は、スクロールしない
  function edgeScrollAxes() {
    const current = mode.value
    if (current.kind === 'moving')
      return current.drop.kind === 'tab' || current.drop.kind === 'sandbox'
        ? null
        : { x: true, y: false }
    if (current.kind === 'dragging')
      return { x: current.by !== 'rows', y: current.by !== 'columns' }
    return null
  }

  // スクロールした後に、マウスの下にあるセルまでドラッグを広げる
  function enterAt({ x, y }: Point) {
    const cell = document.elementFromPoint(x, y)?.closest('[data-column][data-row]')
    if (!(cell instanceof HTMLElement)) return
    enter({ column: Number(cell.dataset.column), row: Number(cell.dataset.row) })
  }

  useEdgeScroll(scroller, {
    axes: edgeScrollAxes,
    pointer: () => pointer.value,
    onScroll: enterAt,
  })

  // キーキャップの左クリックは入力。左ボタンを押したときにセルの選択が始まらないよう、セルに届けず、
  // 離すか別のセルに出るかが決まるまで待つ(D-021)。右ボタンはセルに届けて、選択にする
  function pressSlot(event: MouseEvent, cell: CellAddress) {
    if (event.button !== 0) return
    event.stopPropagation()
    // エミュレーターの間は入力しないので、押した時点でセルと同じく列を選ぶ。ドラッグで範囲を広げない
    if (emulator.mode === 'on') {
      selectColumnForEmulator(cell.column)
      return
    }
    const current = settled.value
    mode.value = {
      kind: 'pressing',
      cell,
      resume:
        current.kind === 'dragging' || current.kind === 'moving'
          ? { kind: 'selected', range: current.range }
          : current,
    }
  }

  // --- キーボード ---

  // 選択の端のセルが、固定した見出しに隠れずに見えるようにスクロールする。
  // 行を丸ごと選んでいれば横に、列を丸ごと選んでいれば縦にはスクロールしない。
  // 選択が画面の外まで及んでいるのは分かりきっていて、端まで動くと今見ている場所を見失うため
  function scrollToFocus() {
    const range = selection.value
    if (!range) return
    const bounds = boundsOf(range)
    const horizontal = !spansAllColumns(bounds, size.value.columns)
    const vertical = !spansAllRows(bounds, size.value.rows)
    const { column, row } = range.focus
    void nextTick(() => {
      const container = scroller.value
      const cell = container?.querySelector(`[data-column="${column}"][data-row="${row}"]`)
      const area = container ? visibleArea(container) : null
      if (!container || !cell || !area) return
      const target = cell.getBoundingClientRect()
      if (horizontal)
        container.scrollLeft += scrollDelta(target.left, target.right, area.left, area.right)
      if (vertical)
        container.scrollTop += scrollDelta(target.top, target.bottom, area.top, area.bottom)
    })
  }

  function startCaptureAtFocus(range: CellRange) {
    const { column, row } = range.focus
    const target = columnAt(column)
    const action = ACTIONS[row]
    if (!target || target.kind === 'error' || !action) return
    // 1つ目の枠を変えたいことが圧倒的に多い(D-021)
    startCapture({ columnId: target.id, actionId: action.id, slot: 0 }, range.focus)
  }

  // 表にフォーカスがあるときのキー。入力待ちの間は、window で先に受け取るのでここには届かない
  function onGridKeydown(event: KeyboardEvent) {
    const direction = ARROW_KEYS[event.key]
    if (direction) {
      event.preventDefault()
      const range = selection.value ?? singleCell({ column: 0, row: 0 })
      mode.value = {
        kind: 'selected',
        range: selection.value ? moveFocus(range, direction, event.shiftKey, size.value) : range,
      }
      scrollToFocus()
      return
    }
    const range = selection.value
    if (!range || !editable.value) return
    switch (event.key) {
      case 'Enter':
        // キーキャップのボタンにフォーカスがあっても、ボタンを押したことにしない
        event.preventDefault()
        startCaptureAtFocus(range)
        return
      case 'Delete':
      case 'Backspace':
        event.preventDefault()
        workspace.clearRange(range)
        return
      case 'Escape':
        mode.value = { kind: 'idle' }
        return
    }
  }

  // --- コピーと貼り付け ---

  function onCopy(event: ClipboardEvent) {
    const range = selection.value
    if (!range || !event.clipboardData) return
    event.preventDefault()
    event.clipboardData.setData('text/plain', workspace.copyRange(range))
  }

  function onCut(event: ClipboardEvent) {
    const range = selection.value
    if (!range || !editable.value) return
    onCopy(event)
    workspace.clearRange(range)
  }

  function pasteErrorMessage(error: PasteError): string {
    switch (error.kind) {
      case 'malformed':
        return TEXT.statusLog.pasteMalformed
      case 'unknown-key':
        return TEXT.statusLog.pasteUnknownKey(error.key)
    }
  }

  function onPaste(event: ClipboardEvent) {
    const range = selection.value
    if (!range || !event.clipboardData || !editable.value) return
    event.preventDefault()
    const result = workspace.pasteRange(range, event.clipboardData.getData('text/plain'))
    // 知らせはステータスログに残す。ツールバーにはボタンだけを並べる
    if (!result.ok) statusLog.post('error', pasteErrorMessage(result.error))
  }

  // --- 表示のための値 ---
  // 行の部品(BindingGridRow)には、関係する行のときだけ値が変わる形で渡す。
  // 選択を1つ動かしたときに、全部の行を描き直さないため

  // 列を入れる位置。開いているタブの表に、入る場所の線を引くのに使う
  const dropBefore = computed(() =>
    mode.value.kind === 'moving' && mode.value.drop.kind === 'before'
      ? mode.value.drop.column
      : null,
  )

  // 列を移すか複製する先のタブ
  const dropTab = computed(() => {
    if (mode.value.kind !== 'moving') return null
    const { drop } = mode.value
    if (drop.kind === 'tab') return drop.tabId
    return drop.kind === 'sandbox' ? SANDBOX_TAB_ID : null
  })

  // 列を動かしている間の、離したときの効果。カーソルの形で示す
  const movingEffect = computed(() => {
    if (mode.value.kind !== 'moving') return null
    return mode.value.drop.kind === 'sandbox' ? 'copy' : 'move'
  })

  // 丸ごと選んでいる列。サンドボックスで、選んだ列を消すのに使う
  const wholeSelectedColumns = computed(() => {
    const range = settled.value.kind === 'selected' ? settled.value.range : null
    if (!range) return []
    const bounds = boundsOf(range)
    return spansAllRows(bounds, size.value.rows) ? columnIdsIn(bounds.left, bounds.right) : []
  })

  // 列を動かしている間、マウスについてくる影。動かす列と同じ幅で、表の高さいっぱいに描く。
  // 押したときから出して、離せば選択ではなく移動になることを、動かし始める前から分かるようにする
  const ghost = computed(() => {
    const current = mode.value
    const container = scroller.value
    if (current.kind !== 'moving' || !current.grip || !pointer.value || !container) return null
    const view = container.getBoundingClientRect()
    return {
      left: pointer.value.x - current.grip.offset,
      top: view.top,
      width: current.grip.width,
      height: container.clientHeight,
    }
  })

  const selectionBounds = computed(() => (selection.value ? boundsOf(selection.value) : null))

  // 入力待ちの枠があるセルと、その枠の番号
  const capturing = computed(() =>
    settled.value.kind === 'capturing'
      ? { cell: settled.value.range.focus, slot: settled.value.address.slot }
      : null,
  )

  // 重複キーの表示は、選択の終点のセルのキャラについて出す。選択が別のキャラに移れば追いかける(D-022)。
  // 列の番号だけに依存させ、同じキャラの中で選択を動かしても作り直さない
  const focusColumn = computed(() => selection.value?.focus.column ?? null)
  const focusDuplicates = computed(() => {
    const column = focusColumn.value
    const target = column === null ? undefined : columnAt(column)
    if (column === null || !target || target.kind === 'error') return null
    return { column, keys: duplicateKeys(target.bindings.values()) }
  })
  // 表に出す重複キー。表示をオンにしているときだけ
  const duplicates = computed(() => (showDuplicates.value ? focusDuplicates.value : null))
  // 選んでいるキャラの重複キーの数。押す前に重複があるか分かるよう、表示がオフでも数える(D-042)。
  // キャラを選んでいなければ null
  const duplicateCount = computed(() => focusDuplicates.value?.keys.size ?? null)

  return {
    editable,
    showDuplicates,
    toggleDuplicates,
    startCapture,
    pressCell,
    pressRowHeader,
    pressColumnHeader,
    pressSlot,
    enter,
    enterTab,
    leaveTab,
    onGridKeydown,
    onCopy,
    onCut,
    onPaste,
    selectionBounds,
    focusColumn,
    dropBefore,
    dropTab,
    movingEffect,
    wholeSelectedColumns,
    ghost,
    capturing,
    duplicates,
    duplicateCount,
  }
}

export type GridInteraction = ReturnType<typeof useGridInteraction>
