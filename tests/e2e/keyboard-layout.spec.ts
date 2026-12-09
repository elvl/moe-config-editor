import { test, expect } from '@playwright/test'
import { cellOf, openLoader } from './binding-grid'
import { dropFolder, fixtureUserdata } from './drop-folder'

// 日本語配列の Windows では、英語キーボードの [ の位置が @ になる。
// ブラウザの配列の対応表を、日本語配列のものに差し替える
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const japanese = new Map([
      ['BracketLeft', '@'],
      ['BracketRight', '['],
    ])
    Object.defineProperty(navigator, 'keyboard', {
      value: { getLayoutMap: () => Promise.resolve(japanese) },
    })
  })
  await page.goto('/')
  await dropFolder(await openLoader(page), 'userdata', fixtureUserdata())
})

test('日本語配列なら、同じ位置のキーを日本語配列の表記で記録する', async ({ page }) => {
  // Llewellyn は3番目のキャラ。targetaction=4|5|NONE
  const cell = cellOf(page, 'ターゲットにアクション', 2)
  await cell.getByRole('button', { name: '4', exact: true }).click()
  await page.keyboard.press('BracketLeft')
  await expect(cell.getByRole('button', { name: 'AT', exact: true })).toHaveText('@')
})
