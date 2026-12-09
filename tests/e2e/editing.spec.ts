import { test, expect, type Locator, type Page } from '@playwright/test'
import { cellOf, openLoader } from './binding-grid'
import { dropFolder, fixtureUserdata } from './drop-folder'
import { TEXT } from '../../src/text/text'

// Llewellyn は3番目のキャラ。targetaction=4|5|NONE
function llewellynTargetAction(page: Page) {
  return cellOf(page, 'ターゲットにアクション', 2)
}

function slotOf(page: Page, keyName: string) {
  return llewellynTargetAction(page).getByRole('button', { name: keyName, exact: true })
}

function capturingSlots(page: Page) {
  return page.locator('[data-state="capturing"]')
}

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox()
  if (!box) throw new Error('画面にない')
  return box
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await dropFolder(await openLoader(page), 'userdata', fixtureUserdata())
})

test('キーキャップをクリックすると、その枠が入力待ちになり、押したキーを記録する', async ({
  page,
}) => {
  await slotOf(page, '4').click()
  await expect(slotOf(page, '4')).toHaveAttribute('data-state', 'capturing')
  await page.keyboard.press('Shift+A')
  await expect(slotOf(page, 'SHIFT+a')).toHaveAttribute('data-state', 'idle')
  await expect(llewellynTargetAction(page)).toHaveText('SA5')
  await expect(capturingSlots(page)).toHaveCount(0)
})

test('記録したセルと、そのキャラの見出しを変更済みとして示す', async ({ page }) => {
  await expect(llewellynTargetAction(page)).toHaveAttribute('data-changed', 'false')
  await slotOf(page, '4').click()
  await page.keyboard.press('F5')
  await expect(llewellynTargetAction(page)).toHaveAttribute('data-changed', 'true')
  await expect(page.getByRole('columnheader', { name: /Llewellyn/ })).toHaveAttribute(
    'data-changed',
    'true',
  )
  await expect(page.getByRole('columnheader', { name: /Quaternion/ })).toHaveAttribute(
    'data-changed',
    'false',
  )
})

test('空きのキーキャップをクリックすると、空いている最初の枠が入力待ちになる', async ({ page }) => {
  await slotOf(page, TEXT.grid.emptySlot).click()
  await page.keyboard.press('F5')
  await expect(llewellynTargetAction(page)).toHaveText('45F5')
  // 3つの枠が埋まったので、空きのキーキャップは消える
  await expect(slotOf(page, TEXT.grid.emptySlot)).toHaveCount(0)
})

test('入力待ちの間に Esc を押すと、その枠を空きにし、キーキャップが消える', async ({ page }) => {
  await slotOf(page, '4').click()
  await page.keyboard.press('Escape')
  await expect(llewellynTargetAction(page)).toHaveText('5')
  await expect(slotOf(page, '4')).toHaveCount(0)
})

test('入力待ちの間に同じセルの別のキーキャップをクリックすると、何も変えずにその枠を入力待ちにする', async ({
  page,
}) => {
  await slotOf(page, '4').click()
  await slotOf(page, '5').click()
  await expect(slotOf(page, '4')).toHaveAttribute('data-state', 'idle')
  await expect(slotOf(page, '5')).toHaveAttribute('data-state', 'capturing')
  await page.keyboard.press('a')
  await expect(llewellynTargetAction(page)).toHaveText('4A')
})

test('入力待ちの間に別のセルのキーキャップをクリックすると、その枠を入力待ちにする', async ({
  page,
}) => {
  // Quaternion は1番目のキャラ。jump=SPACE|...
  const other = cellOf(page, 'ジャンプ', 0).getByRole('button', { name: 'SPACE', exact: true })
  await slotOf(page, '4').click()
  await other.click()
  await expect(capturingSlots(page)).toHaveCount(1)
  await expect(other).toHaveAttribute('data-state', 'capturing')
  await expect(llewellynTargetAction(page)).toHaveText('45')
})

test('入力待ちのキーキャップをもう一度クリックすると、何も変えずに入力待ちを取り消す', async ({
  page,
}) => {
  await slotOf(page, '4').click()
  await slotOf(page, '4').click()
  await expect(capturingSlots(page)).toHaveCount(0)
  await page.keyboard.press('a')
  await expect(llewellynTargetAction(page)).toHaveText('45')
})

test('入力待ちの間にキーキャップ以外をクリックすると、何も変えずに入力待ちを取り消す', async ({
  page,
}) => {
  await slotOf(page, '4').click()
  await page.getByRole('heading', { level: 1 }).click()
  await expect(capturingSlots(page)).toHaveCount(0)
  await page.keyboard.press('a')
  await expect(llewellynTargetAction(page)).toHaveText('45')
})

test('修飾キーだけを押しても記録せず、入力待ちのまま', async ({ page }) => {
  await slotOf(page, '4').click()
  await page.keyboard.press('Shift')
  await page.keyboard.press('Control')
  await expect(slotOf(page, '4')).toHaveAttribute('data-state', 'capturing')
  await page.keyboard.press('Control+B')
  await expect(llewellynTargetAction(page)).toHaveText('CB5')
})

test('マウスの中ボタンを記録する', async ({ page }) => {
  await slotOf(page, '4').click()
  await page.mouse.down({ button: 'middle' })
  await page.mouse.up({ button: 'middle' })
  await expect(llewellynTargetAction(page)).toHaveText('M中5')
})

test('入力待ちの間も、ホイールとスクロールバーで表をスクロールでき、入力待ちは続く', async ({
  page,
}) => {
  await page.setViewportSize({ width: 500, height: 400 })
  await slotOf(page, '4').click()
  const grid = page.getByRole('grid')
  await page.mouse.wheel(0, 3000)
  await expect(page.getByRole('rowheader', { name: '前進', exact: true })).not.toBeInViewport()
  // 表を包む要素の右端の縦のスクロールバーを、つまんで動かす
  const scroller = grid.locator('xpath=..')
  const box = await boxOf(scroller)
  const scrollTop = () => scroller.evaluate((element) => element.scrollTop)
  const before = await scrollTop()
  await page.mouse.move(box.x + box.width - 4, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width - 4, box.y + 40)
  await page.mouse.up()
  expect(await scrollTop()).not.toBe(before)
  await page.keyboard.press('F5')
  await expect(llewellynTargetAction(page)).toHaveText('F55')
})

test('ファイルに行がない機能にも、空きのキーキャップからキーを割り当てられる', async ({ page }) => {
  // Zeephyr は12番目のキャラで、古い形式にはショートカット2 がない
  const cell = cellOf(page, 'ショートカット2 1', 11)
  await cell.getByRole('button', { name: TEXT.grid.emptySlot, exact: true }).click()
  await page.keyboard.press('q')
  await expect(cell).toHaveText('Q')
  await expect(cell).toHaveAttribute('data-state', 'keys')
})
