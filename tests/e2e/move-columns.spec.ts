import { test, expect, type Locator, type Page } from '@playwright/test'
import { openLoader } from './binding-grid'
import { dropFolder, fixtureUserdata, textBytes, type FolderContents } from './drop-folder'
import { TEXT } from '../../src/text/text'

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
  return page.getByRole('columnheader').filter({ hasNotText: TEXT.grid.corner })
}

function header(page: Page, name: string) {
  return page.getByRole('columnheader', { name })
}

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox()
  if (!box) throw new Error('画面にない')
  return box
}

async function centerOf(locator: Locator) {
  const box = await boxOf(locator)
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
  await dropFolder(await openLoader(page), 'userdata', userdata)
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
  await page.getByRole('button', { name: TEXT.tabBar.add }).click()
  await page.getByRole('tab', { name: TEXT.tabBar.defaultName(1) }).click()

  await header(page, /Alpha/).click()
  await grab(
    page,
    header(page, /Alpha/),
    page.getByRole('tab', { name: TEXT.tabBar.defaultName(2) }),
  )
  await page.mouse.up()
  await expect(characterHeaders(page)).toHaveText([/Beta/, /Charlie/])
  await expect(page.getByRole('tab', { name: TEXT.tabBar.defaultName(1) })).toHaveAttribute(
    'aria-selected',
    'true',
  )

  await page.reload()
  await dropFolder(await openLoader(page), 'userdata', userdata)
  await page.getByRole('tab', { name: TEXT.tabBar.defaultName(2) }).click()
  await expect(characterHeaders(page)).toHaveText([/Alpha/])
})

test('タブの上から出て離すと、移さない', async ({ page }) => {
  await page.getByRole('button', { name: TEXT.tabBar.add }).click()
  await page.getByRole('tab', { name: TEXT.tabBar.defaultName(1) }).click()

  await header(page, /Alpha/).click()
  await grab(
    page,
    header(page, /Alpha/),
    page.getByRole('tab', { name: TEXT.tabBar.defaultName(2) }),
  )
  const outside = await centerOf(page.getByRole('heading', { level: 1 }))
  await page.mouse.move(outside.x, outside.y, { steps: 5 })
  await page.mouse.up()
  await expect(characterHeaders(page)).toHaveText([/Alpha/, /Beta/, /Charlie/])
})

test.describe('ドラッグ中に表の端へ近づくと、スクロールする', () => {
  test.use({ viewport: { width: 800, height: 500 } })

  test.beforeEach(async ({ page }) => {
    await page.goto('/')
    await dropFolder(await openLoader(page), 'userdata', fixtureUserdata())
    await expect(page.getByRole('grid')).toBeVisible()
  })

  function scrollerBox(page: Page) {
    return boxOf(page.getByRole('tabpanel', { name: TEXT.tabBar.defaultName(1) }))
  }

  test('列をつかんで右の端に置いたままにすると、末尾までスクロールして、末尾に入れられる', async ({
    page,
  }) => {
    const first = header(page, /Quaternion/)
    await first.click()
    const box = await scrollerBox(page)
    const start = await centerOf(first)
    await page.mouse.move(start.x, start.y)
    await page.mouse.down()
    await page.screenshot({ path: test.info().outputPath('ghost.png') })
    await page.mouse.move(box.x + box.width - 25, start.y, { steps: 5 })
    await expect(characterHeaders(page).last()).toHaveAttribute('data-drop-edge', 'right')
    await page.mouse.up()
    await expect(characterHeaders(page).last()).toHaveText(/Quaternion/)
  })

  test('セルの範囲を下の端までドラッグすると、下へスクロールして範囲が広がる', async ({ page }) => {
    const box = await scrollerBox(page)
    // セルの右端の、キーキャップのないところをつかむ
    const cellBox = await boxOf(page.getByRole('gridcell').first())
    const x = cellBox.x + cellBox.width - 3
    await page.mouse.move(x, cellBox.y + cellBox.height / 2)
    await page.mouse.down()
    await page.mouse.move(x, box.y + box.height - 25, { steps: 5 })
    await expect
      .poll(async () => page.getByRole('gridcell', { selected: true }).count())
      .toBeGreaterThan(30)
    await page.mouse.up()
  })
})
