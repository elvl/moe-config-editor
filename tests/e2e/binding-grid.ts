import type { Page } from '@playwright/test'

// ツールバーの「読み込む…」でモーダルを開き、userdata の落とし先を返す
export async function openLoader(page: Page) {
  await page.getByRole('button', { name: '読み込む…' }).click()
  return page
    .getByRole('dialog', { name: '読み込み' })
    .getByRole('region', { name: 'userdata の落とし先' })
}

// 機能の名前の行の、characterIndex 番目(0 から)のキャラのセル
export function cellOf(page: Page, actionLabel: string, characterIndex: number) {
  return page
    .getByRole('row')
    .filter({ has: page.getByRole('rowheader', { name: actionLabel, exact: true }) })
    .getByRole('gridcell')
    .nth(characterIndex)
}
