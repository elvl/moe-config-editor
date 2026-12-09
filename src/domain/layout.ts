import { isSandboxColumn } from '@/domain/sandbox'
import { TEXT } from '@/text/text'

// タブの構成と、タブごとの列の並び(D-024)。1つの列は1つのタブにだけ入る
// 列の ID。実在のキャラはフォルダ名
export type ColumnId = string

export type TabId = string

export type Tab = { id: TabId; name: string; columns: readonly ColumnId[] }

// tabs は実在のキャラのタブで、少なくとも1つある。
// sandbox はサンドボックスのタブの列の並び。サンドボックスは1つだけで、消せず、最後に固定するので(D-025)、
// tabs とは別に持ち、そうでない形を作れないようにする
export type Layout = { tabs: readonly Tab[]; sandbox: readonly ColumnId[] }

// サンドボックスのタブを開いていることを表す ID。ほかのタブの ID(UUID)とは重ならない
export const SANDBOX_TAB_ID: TabId = 'sandbox'

// 画面では、サンドボックスもほかのタブと同じく1つのタブとして扱う。columns は Layout の sandbox
export function sandboxTab(columns: readonly ColumnId[]): Tab {
  return { id: SANDBOX_TAB_ID, name: TEXT.tabBar.sandbox, columns }
}

function tabName(number: number): string {
  return TEXT.tabBar.defaultName(number)
}

export function initialLayout(
  tabId: TabId,
  columns: readonly ColumnId[],
  sandbox: readonly ColumnId[],
): Layout {
  return { tabs: [{ id: tabId, name: tabName(1), columns }], sandbox }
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
      ...layout,
      tabs: layout.tabs.map((tab, index) =>
        index === 0 ? { ...tab, columns: [...added, ...tab.columns] } : tab,
      ),
    },
    added,
  }
}

export function addTab(layout: Layout, id: TabId, name: string): Layout {
  return { ...layout, tabs: [...layout.tabs, { id, name, columns: [] }] }
}

// 何番目のタブかを表す番号の名前。その名前が使われていれば、次の番号にする
export function nextTabName(layout: Layout): string {
  const names = new Set(layout.tabs.map(({ name }) => name))
  let number = layout.tabs.length + 1
  while (names.has(tabName(number))) number++
  return tabName(number)
}

export function renameTab(layout: Layout, id: TabId, name: string): Layout {
  return { ...layout, tabs: layout.tabs.map((tab) => (tab.id === id ? { ...tab, name } : tab)) }
}

// 中の列は、残ったタブのうち最初のものの末尾に移す。タブが1つしかなければ消さない
export function removeTab(layout: Layout, id: TabId): Layout {
  const removed = layout.tabs.find((tab) => tab.id === id)
  const rest = layout.tabs.filter((tab) => tab.id !== id)
  if (!removed || rest.length === 0) return layout
  return {
    ...layout,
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
// 実在のキャラとサンドボックスの列は、互いのタブには移さない。実在のキャラをサンドボックスに持っていくのは複製(D-025)。
// 並びの変わらないタブは元のまま返す。タブごとの表が、関係のないときに描き直されないようにするため
export function moveColumns(
  layout: Layout,
  columns: readonly ColumnId[],
  destination: ColumnDestination,
): Layout {
  const toSandbox = destination.tabId === SANDBOX_TAB_ID
  if (!toSandbox && !layout.tabs.some((tab) => tab.id === destination.tabId)) return layout
  if (columns.some((column) => isSandboxColumn(column) !== toSandbox)) return layout
  const moving = new Set(columns)
  const place = (current: readonly ColumnId[], isDestination: boolean) => {
    const rest = current.filter((column) => !moving.has(column))
    if (!isDestination) return sameColumns(rest, current) ? current : rest
    const at = destination.before === null ? -1 : rest.indexOf(destination.before)
    const index = at === -1 ? rest.length : at
    const next = [...rest.slice(0, index), ...columns, ...rest.slice(index)]
    return sameColumns(next, current) ? current : next
  }
  const tabs = layout.tabs.map((tab) => {
    const next = place(tab.columns, tab.id === destination.tabId)
    return next === tab.columns ? tab : { ...tab, columns: next }
  })
  const sandbox = place(layout.sandbox, toSandbox)
  const unchanged = sandbox === layout.sandbox && tabs.every((tab, i) => tab === layout.tabs[i])
  return unchanged ? layout : { tabs, sandbox }
}

export function addSandboxColumns(layout: Layout, columns: readonly ColumnId[]): Layout {
  return { ...layout, sandbox: [...layout.sandbox, ...columns] }
}

// 実在のキャラの列は消さない。消しても、次に読み込めば新しいキャラとして戻ってくるだけなので
export function removeSandboxColumns(layout: Layout, columns: readonly ColumnId[]): Layout {
  const removing = new Set(columns)
  const sandbox = layout.sandbox.filter((column) => !removing.has(column))
  return sandbox.length === layout.sandbox.length ? layout : { ...layout, sandbox }
}
