import { test, expect, type Locator, type Page } from '@playwright/test'
import { dropTarget } from './binding-grid'
import { dropFolder, textBytes, type FolderContents } from './drop-folder'

function keyconfig() {
  return textBytes('[GameKeyMap]\r\nmoveforward=w|NONE|NONE\r\n')
}

// 既定の並びは A、B、C
const userdata: FolderContents = {
  'PEARL_A.lpha_/keyconfig.ini': keyconfig(),
  'PEARL_B.eta_/keyconfig.ini': keyconfig(),
  'PEARL_C.harlie_/keyconfig.ini': keyconfig(),
}

function characterHeaders(page: Page) {
  return page.getByRole('columnheader').filter({ hasNotText: '機能' })
}

function header(page: Page, name: string) {
  return page.getByRole('columnheader', { name })
}

async function centerOf(locator: Locator) {
  const box = await locator.boundingBox()
  if (!box) throw new Error('画面にない')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

// 見出しをつかんで、target の上まで動かす。離すかどうかは呼ぶ側が決める
async function grab(page: Page, from: Locator, target: Locator) {
  const start = await centerOf(from)
  const end = await centerOf(target)
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(end.x, end.y, { steps: 5 })
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await dropFolder(dropTarget(page), 'userdata', userdata)
  await expect(page.getByRole('grid')).toBeVisible()
})

test('丸ごと選んだ列の見出しを右へ動かすと、乗った列の後ろに入り、動かした列が選ばれたまま', async ({
  page,
}) => {
  await header(page, /Alpha/).click()
  await grab(page, header(page, /Alpha/), header(page, /Charlie/))
  // 入る位置(末尾)を、最後の列の右側の線で示す
  await expect(header(page, /Charlie/)).toHaveAttribute('data-drop-edge', 'right')
  await page.mouse.up()
  await expect(characterHeaders(page)).toHaveText([/Beta/, /Charlie/, /Alpha/])
  await expect(header(page, /Alpha/)).toHaveAttribute('aria-selected', 'true')
  await expect(header(page, /Charlie/)).not.toHaveAttribute('data-drop-edge')
})

test('複数の列を左へ動かすと、乗った列の前に入る。undo で戻せる', async ({ page }) => {
  await header(page, /Beta/).click()
  await header(page, /Charlie/).click({ modifiers: ['Shift'] })
  await grab(page, header(page, /Charlie/), header(page, /Alpha/))
  await expect(header(page, /Alpha/)).toHaveAttribute('data-drop-edge', 'left')
  await page.mouse.up()
  await expect(characterHeaders(page)).toHaveText([/Beta/, /Charlie/, /Alpha/])
  await page.keyboard.press('Control+z')
  await expect(characterHeaders(page)).toHaveText([/Alpha/, /Beta/, /Charlie/])
})

test('動かさずに離すと、押した列だけを選ぶ。Esc を押すと動かすのをやめる', async ({ page }) => {
  await header(page, /Alpha/).click()
  await header(page, /Beta/).click({ modifiers: ['Shift'] })
  await header(page, /Beta/).click()
  await expect(header(page, /Alpha/)).toHaveAttribute('aria-selected', 'false')
  await expect(header(page, /Beta/)).toHaveAttribute('aria-selected', 'true')

  await grab(page, header(page, /Beta/), header(page, /Charlie/))
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await expect(characterHeaders(page)).toHaveText([/Alpha/, /Beta/, /Charlie/])
})

test('列をタブの上に落とすと、そのタブの末尾に移り、次に開いたときも覚えている', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'タブを足す' }).click()
  await page.getByRole('tab', { name: 'タブ 1' }).click()

  await header(page, /Alpha/).click()
  await grab(page, header(page, /Alpha/), page.getByRole('tab', { name: 'タブ 2' }))
  await page.mouse.up()
  await expect(characterHeaders(page)).toHaveText([/Beta/, /Charlie/])
  await expect(page.getByRole('tab', { name: 'タブ 1' })).toHaveAttribute('aria-selected', 'true')

  await page.reload()
  await dropFolder(dropTarget(page), 'userdata', userdata)
  await page.getByRole('tab', { name: 'タブ 2' }).click()
  await expect(characterHeaders(page)).toHaveText([/Alpha/])
})

test('タブの上から出て離すと、移さない', async ({ page }) => {
  await page.getByRole('button', { name: 'タブを足す' }).click()
  await page.getByRole('tab', { name: 'タブ 1' }).click()

  await header(page, /Alpha/).click()
  await grab(page, header(page, /Alpha/), page.getByRole('tab', { name: 'タブ 2' }))
  const outside = await centerOf(page.getByRole('heading', { level: 1 }))
  await page.mouse.move(outside.x, outside.y, { steps: 5 })
  await page.mouse.up()
  await expect(characterHeaders(page)).toHaveText([/Alpha/, /Beta/, /Charlie/])
})
