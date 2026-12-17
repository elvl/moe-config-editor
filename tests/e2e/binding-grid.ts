import type { Page } from '@playwright/test'
import { TEXT, type RichText } from '../../src/text/text'

// ツールバーの「読み込む…」でモーダルを開き、userdata の落とし先を返す
export async function openLoader(page: Page) {
  await page.getByRole('button', { name: TEXT.loadDialog.open }).click()
  return page
    .getByRole('dialog', { name: TEXT.loadDialog.title })
    .getByRole('region', { name: TEXT.userdataDropZone.label })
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

// 表示の切り替えの、重複キーのボタン。文字に件数が入るので、並びの最初のボタンとして探す
export function duplicatesButton(page: Page) {
  return page.getByRole('toolbar', { name: TEXT.viewToggles.label }).getByRole('button').first()
}

// 右上のテストのボタン。文字が今の状態を表すので、並びの最初のボタンとして探す
export function testButton(page: Page) {
  return page.getByRole('toolbar', { name: TEXT.modeSwitches.label }).getByRole('button').first()
}

// キー名 | エイリアス のどちらかのボタン
export function keyDisplayButton(page: Page, name: string) {
  return page
    .getByRole('toolbar', { name: TEXT.viewToggles.label })
    .getByRole('button', { name, exact: true })
}
