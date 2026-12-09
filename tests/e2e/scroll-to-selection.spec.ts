import { test, expect, type Page } from '@playwright/test'
import { cellOf, openLoader } from './binding-grid'
import { dropFolder, fixtureUserdata } from './drop-folder'

// 表を包む、スクロールする要素
function scroller(page: Page) {
  return page.getByRole('grid').locator('xpath=..')
}

function scrollPosition(page: Page) {
  return scroller(page).evaluate((element) => ({
    left: element.scrollLeft,
    top: element.scrollTop,
  }))
}

async function pressTimes(page: Page, key: string, times: number) {
  for (let i = 0; i < times; i++) await page.keyboard.press(key)
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 600, height: 400 })
  await page.goto('/')
  await dropFolder(await openLoader(page), 'userdata', fixtureUserdata())
})

test('行を丸ごと選んで Shift+矢印キーで広げても、横にはスクロールしない', async ({ page }) => {
  await page.getByRole('rowheader', { name: '後退', exact: true }).click()
  await page.keyboard.press('Shift+ArrowDown')
  await expect(page.getByRole('rowheader', { selected: true })).toHaveCount(2)
  expect((await scrollPosition(page)).left).toBe(0)
})

test('列を丸ごと選んで Shift+矢印キーで広げても、縦にはスクロールしない', async ({ page }) => {
  await page.getByRole('columnheader', { name: /Quaternion/ }).click()
  await page.keyboard.press('Shift+ArrowRight')
  await expect(page.getByRole('columnheader', { selected: true })).toHaveCount(2)
  expect((await scrollPosition(page)).top).toBe(0)
})

test('矢印キーで動かした選択が画面の外に出たら、見出しに隠れない位置までスクロールする', async ({
  page,
}) => {
  await cellOf(page, '前進', 0).click({ button: 'right' })
  await pressTimes(page, 'ArrowDown', 20)
  expect((await scrollPosition(page)).top).toBeGreaterThan(0)
  await pressTimes(page, 'ArrowUp', 20)
  // 一番上の行に戻ると、固定した見出しの下に隠れず、見出しのすぐ下に見える
  const header = await page.getByRole('columnheader', { name: /Quaternion/ }).boundingBox()
  const cell = await cellOf(page, '前進', 0).boundingBox()
  expect(cell?.y).toBeGreaterThanOrEqual((header?.y ?? 0) + (header?.height ?? 0) - 1)
})
