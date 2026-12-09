// タブの構成と、タブごとの列の並び(D-024)。1つの列は1つのタブにだけ入る
// 列の ID。実在のキャラはフォルダ名
export type ColumnId = string

export type TabId = string

export type Tab = { id: TabId; name: string; columns: readonly ColumnId[] }

// タブは少なくとも1つある
export type Layout = { tabs: readonly Tab[] }

function tabName(number: number): string {
  return `タブ ${number}`
}

export function initialLayout(tabId: TabId, columns: readonly ColumnId[]): Layout {
  return { tabs: [{ id: tabId, name: tabName(1), columns }] }
}

// 前回の並びにない列(新しく作ったキャラ)を、最初のタブの先頭に入れる。
// 気づきやすく、すぐ隣の既存のキャラからコピーしやすい位置にするため(D-024)。
// 今回ない列(引退したキャラなど)は、別の userdata を落とすこともあるので並びから消さない
export function placeNewColumns(
  layout: Layout,
  present: readonly ColumnId[],
): { layout: Layout; added: ColumnId[] } {
  const known = new Set(layout.tabs.flatMap((tab) => tab.columns))
  const added = present.filter((column) => !known.has(column))
  if (added.length === 0) return { layout, added }
  return {
    layout: {
      tabs: layout.tabs.map((tab, index) =>
        index === 0 ? { ...tab, columns: [...added, ...tab.columns] } : tab,
      ),
    },
    added,
  }
}

export function addTab(layout: Layout, id: TabId, name: string): Layout {
  return { tabs: [...layout.tabs, { id, name, columns: [] }] }
}

// 何番目のタブかを表す番号の名前。その名前が使われていれば、次の番号にする
export function nextTabName(layout: Layout): string {
  const names = new Set(layout.tabs.map(({ name }) => name))
  let number = layout.tabs.length + 1
  while (names.has(tabName(number))) number++
  return tabName(number)
}

export function renameTab(layout: Layout, id: TabId, name: string): Layout {
  return { tabs: layout.tabs.map((tab) => (tab.id === id ? { ...tab, name } : tab)) }
}

// 中の列は、残ったタブのうち最初のものの末尾に移す。タブが1つしかなければ消さない
export function removeTab(layout: Layout, id: TabId): Layout {
  const removed = layout.tabs.find((tab) => tab.id === id)
  const rest = layout.tabs.filter((tab) => tab.id !== id)
  if (!removed || rest.length === 0) return layout
  return {
    tabs: rest.map((tab, index) =>
      index === 0 ? { ...tab, columns: [...tab.columns, ...removed.columns] } : tab,
    ),
  }
}

// 列を入れる先。before の列の前に入れる。null なら末尾に入れる。
// 位置を番号ではなく列で指すのは、表に出ていない列(落とした userdata にないキャラ)が間にあってもずれないようにするため
export type ColumnDestination = { tabId: TabId; before: ColumnId | null }

function sameColumns(a: readonly ColumnId[], b: readonly ColumnId[]): boolean {
  return a.length === b.length && a.every((column, index) => column === b[index])
}

// 列を、どのタブにあっても取り出して、入れる先に渡した順で入れる。
// タブの中の並べ替えも、別のタブへの移動も、この1つの操作で表す。
// 並びの変わらないタブは元のまま返す。タブごとの表が、関係のないときに描き直されないようにするため
export function moveColumns(
  layout: Layout,
  columns: readonly ColumnId[],
  destination: ColumnDestination,
): Layout {
  if (!layout.tabs.some((tab) => tab.id === destination.tabId)) return layout
  const moving = new Set(columns)
  const tabs = layout.tabs.map((tab) => {
    const rest = tab.columns.filter((column) => !moving.has(column))
    let next = rest
    if (tab.id === destination.tabId) {
      const at = destination.before === null ? -1 : rest.indexOf(destination.before)
      const index = at === -1 ? rest.length : at
      next = [...rest.slice(0, index), ...columns, ...rest.slice(index)]
    }
    return sameColumns(next, tab.columns) ? tab : { ...tab, columns: next }
  })
  return tabs.every((tab, index) => tab === layout.tabs[index]) ? layout : { tabs }
}
