import { test, expect, type Page } from '@playwright/test'
import { TEXT } from '../../src/text/text'

function html(page: Page) {
  return page.locator('html')
}

// 右上の、画面の色の切り替えボタン。文字が今の色を表すので、どちらの文字でも探す
function themeButton(page: Page) {
  return page.getByRole('toolbar', { name: TEXT.modeSwitches.label }).getByRole('button', {
    name: new RegExp(`^(${TEXT.modeSwitches.lightTheme}|${TEXT.modeSwitches.darkTheme})$`),
  })
}

test.describe('OS がダークのとき', () => {
  test.use({ colorScheme: 'dark' })

  test('初めはダークで、押すとライトになり、読み込み直しても残る', async ({ page }) => {
    await page.goto('/')
    await expect(html(page)).toHaveAttribute('data-theme', 'dark')
    await expect(themeButton(page)).toHaveText(TEXT.modeSwitches.darkTheme)
    await themeButton(page).click()
    await expect(html(page)).toHaveAttribute('data-theme', 'light')
    await expect(themeButton(page)).toHaveText(TEXT.modeSwitches.lightTheme)
    await page.reload()
    await expect(html(page)).toHaveAttribute('data-theme', 'light')
  })
})

test.describe('OS がライトのとき', () => {
  test.use({ colorScheme: 'light' })

  test('初めはライトにする', async ({ page }) => {
    await page.goto('/')
    await expect(html(page)).toHaveAttribute('data-theme', 'light')
  })
})
