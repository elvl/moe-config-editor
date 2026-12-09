import type { Page } from '@playwright/test'
import { TEXT, type RichText } from '../../src/text/text'

// ツールバーの「読み込む…」でモーダルを開き、userdata の落とし先を返す
export async function openLoader(page: Page) {
  await page.getByRole('button', { name: TEXT.loadDialog.open }).click()
  return page
    .getByRole('dialog', { name: TEXT.loadDialog.title })
    .getByRole('region', { name: TEXT.loadDialog.dropZone })
}

// 文字とコードの切れ目の並びの文言(RichText)を、画面に出る文字にする
export function plainText(text: RichText): string {
  return text.map((part) => (typeof part === 'string' ? part : part.code)).join('')
}

// 機能の名前の行の、characterIndex 番目(0 から)のキャラのセル
export function cellOf(page: Page, actionLabel: string, characterIndex: number) {
  return page
    .getByRole('row')
    .filter({ has: page.getByRole('rowheader', { name: actionLabel, exact: true }) })
    .getByRole('gridcell')
    .nth(characterIndex)
}
