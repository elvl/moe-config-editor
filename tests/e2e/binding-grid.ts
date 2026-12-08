import type { Page } from '@playwright/test'

// どこに落としても読み込めるので、いつも画面にある見出しに落とす
export function dropTarget(page: Page) {
  return page.getByRole('heading', { level: 1 })
}

// 機能の名前の行の、characterIndex 番目(0 から)のキャラのセル
export function cellOf(page: Page, actionLabel: string, characterIndex: number) {
  return page
    .getByRole('row')
    .filter({ has: page.getByRole('rowheader', { name: actionLabel, exact: true }) })
    .getByRole('gridcell')
    .nth(characterIndex)
}
