import { test, expect, type Locator, type Page } from '@playwright/test'
import { cellOf, openLoader } from './binding-grid'
import { dropFolder, textBytes, type FolderContents } from './drop-folder'
import { TEXT } from '../../src/text/text'

// 既定の並びは A、B
const userdata: FolderContents = {
  'PEARL_A.lpha_/keyconfig.ini': textBytes('[GameKeyMap]\r\njump=a|NONE|NONE\r\n'),
  'PEARL_B.eta_/keyconfig.ini': textBytes('[GameKeyMap]\r\njump=b|NONE|NONE\r\n'),
}

function characterHeaders(page: Page) {
  return page.getByRole('columnheader').filter({ hasNotText: TEXT.grid.corner })
}

async function centerOf(locator: Locator) {
  const box = await locator.boundingBox()
  if (!box) throw new Error('画面にない')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

async function dragTo(page: Page, from: Locator, target: Locator) {
  const start = await centerOf(from)
  const end = await centerOf(target)
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(end.x, end.y, { steps: 5 })
  await page.mouse.up()
}

function sandboxTab(page: Page) {
  return page.getByRole('tab', { name: TEXT.tabBar.sandbox })
}

async function drop(page: Page) {
  await dropFolder(await openLoader(page), 'userdata', userdata)
  await expect(page.getByRole('grid')).toBeVisible()
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await drop(page)
})

test('サンドボックスは表のタブの最後(エイリアスのタブの前)で、名前のない空の列が10列並び、キーを割り当てられる', async ({
  page,
}) => {
  await expect(page.getByRole('tab')).toHaveText([
    TEXT.tabBar.defaultName(1),
    TEXT.tabBar.sandbox,
    TEXT.tabBar.aliases,
  ])
  await sandboxTab(page).click()
  await expect(characterHeaders(page)).toHaveCount(10)
  // 名前のない列は、左から何番目かで呼ぶ
  await expect(characterHeaders(page).first()).toHaveText(TEXT.grid.unnamed(1))
  await expect(characterHeaders(page).nth(1)).toHaveText(TEXT.grid.unnamed(2))

  await cellOf(page, 'ジャンプ', 0).getByRole('button', { name: TEXT.grid.emptySlot }).click()
  await page.keyboard.press('KeyX')
  await expect(cellOf(page, 'ジャンプ', 0).getByRole('button', { name: 'x' })).toBeVisible()
  // サンドボックスは書き出さないので、変更したキャラとして数えない
  await page.getByRole('button', { name: TEXT.exportDialog.open }).click()
  await expect(page.getByRole('dialog', { name: TEXT.exportDialog.title })).toContainText(
    TEXT.exportDialog.backupOnly,
  )
})

test('見出しをダブルクリックして名前を付けると、次に開いたときも残っている', async ({ page }) => {
  await sandboxTab(page).click()
  await characterHeaders(page).first().dblclick()
  await page.getByRole('textbox', { name: TEXT.grid.nameInput }).fill('テンプレ')
  await page.keyboard.press('Enter')
  await expect(characterHeaders(page).first()).toHaveText('テンプレ')

  await page.reload()
  await drop(page)
  await sandboxTab(page).click()
  await expect(characterHeaders(page).first()).toHaveText('テンプレ')
})

test('実在のキャラの列をサンドボックスのタブに持っていくと、複製になり、元の列は残る', async ({
  page,
}) => {
  const alpha = page.getByRole('columnheader', { name: /Alpha/ })
  await alpha.click()
  await dragTo(page, alpha, sandboxTab(page))
  await expect(characterHeaders(page)).toHaveText([/Alpha/, /Beta/])
  await expect(page.getByRole('log', { name: TEXT.statusLog.label })).toContainText(
    TEXT.statusLog.duplicatedToSandbox(1),
  )

  await sandboxTab(page).click()
  await expect(characterHeaders(page).first()).toHaveText('Alpha')
  await expect(cellOf(page, 'ジャンプ', 0).getByRole('button', { name: 'a' })).toBeVisible()
})

test('サンドボックスの列は、実在のキャラのタブには移らない', async ({ page }) => {
  await sandboxTab(page).click()
  const first = characterHeaders(page).first()
  await first.click()
  await dragTo(page, first, page.getByRole('tab', { name: TEXT.tabBar.defaultName(1) }))
  await expect(characterHeaders(page)).toHaveCount(10)
})

test('列を足し、丸ごと選んだ列を消せる。消しても undo で戻せる', async ({ page }) => {
  await sandboxTab(page).click()
  const remove = page.getByRole('button', { name: TEXT.toolbar.removeColumns })
  await expect(remove).toBeDisabled()
  await page.getByRole('button', { name: TEXT.toolbar.addColumn }).click()
  await expect(characterHeaders(page)).toHaveCount(11)

  await characterHeaders(page).first().click()
  await characterHeaders(page)
    .nth(2)
    .click({ modifiers: ['Shift'] })
  await remove.click()
  await expect(characterHeaders(page)).toHaveCount(8)
  await page.keyboard.press('Control+z')
  await expect(characterHeaders(page)).toHaveCount(11)
})
