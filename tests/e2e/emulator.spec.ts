import { test, expect, type Page } from '@playwright/test'
import { cellOf, openLoader } from './binding-grid'
import { dropFolder, fixtureFile, fixtureUserdata } from './drop-folder'

// Llewellyn は3番目のキャラ。keyconfig は macroscut1=s、jump=SPACE、scpage2=x。
// user.dat の1ページ目の1番目のマクロは「ロックターゲット」
const LLEWELLYN = 2

function toolbarButton(page: Page) {
  return page.getByRole('toolbar', { name: '操作' }).getByRole('button', { name: 'エミュレーター' })
}

function pane(page: Page) {
  return page.getByRole('complementary', { name: '入力テスト' })
}

function log(page: Page) {
  return pane(page).getByRole('log', { name: '入力のログ' })
}

function shortcutWindow(page: Page, name: string) {
  return page.getByRole('region', { name, exact: true })
}

function slot(page: Page, windowName: string, index: number) {
  return shortcutWindow(page, windowName).getByRole('listitem').nth(index).getByRole('button')
}

async function startWithLlewellyn(page: Page) {
  await dropFolder(await openLoader(page), 'userdata', {
    ...fixtureUserdata(),
    ...fixtureFile('PEARL_L.lewellyn_/user.dat'),
  })
  // 左クリックはキーキャップを押して入力待ちにするので、右クリックでセルを選ぶ
  await cellOf(page, '前進', LLEWELLYN).click({ button: 'right' })
  await toolbarButton(page).click()
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test('始めると右に欄と3つの窓を出し、閉じるボタンかツールバーで終える', async ({ page }) => {
  await toolbarButton(page).click()
  await expect(toolbarButton(page)).toHaveAttribute('aria-pressed', 'true')
  await expect(pane(page)).toBeVisible()
  for (const name of ['Menu', 'Shortcut 1', 'Shortcut 2']) {
    await expect(shortcutWindow(page, name)).toBeVisible()
  }
  await pane(page).getByRole('button', { name: 'エミュレーターを終える' }).click()
  await expect(pane(page)).toBeHidden()
  await expect(shortcutWindow(page, 'Menu')).toBeHidden()
  await toolbarButton(page).click()
  await toolbarButton(page).click()
  await expect(pane(page)).toBeHidden()
})

test('選んだキャラの名前を出し、スロットにマクロの名前と、枠の外にキーを出す', async ({ page }) => {
  await startWithLlewellyn(page)
  await expect(pane(page)).toContainText('Llewellyn')
  const first = slot(page, 'Menu', 0)
  await expect(first).toContainText('ロックターゲット')
  await expect(shortcutWindow(page, 'Menu').getByRole('listitem').first()).toContainText('s')
})

test('割り当てたキーを押すと、押している間スロットが押され、マクロの本文をログに出す', async ({
  page,
}) => {
  await startWithLlewellyn(page)
  await page.keyboard.down('s')
  await expect(slot(page, 'Menu', 0)).toHaveAttribute('data-pressed', 'true')
  await page.keyboard.up('s')
  await expect(slot(page, 'Menu', 0)).toHaveAttribute('data-pressed', 'false')
  await expect(log(page).getByRole('listitem').first()).toContainText('Menu 1ページ 1番')
  await expect(log(page)).toContainText('ロックターゲット')
  await expect(log(page)).toContainText('/locktarget on')
})

test('スロット以外の機能は機能名を出し、同じものが続いたら回数のバッジにまとめる', async ({
  page,
}) => {
  await startWithLlewellyn(page)
  await page.keyboard.press('Space')
  await page.keyboard.press('Space')
  await page.keyboard.press('Space')
  await expect(log(page).locator(':scope > li')).toHaveCount(1)
  await expect(log(page)).toContainText('ジャンプ')
  await expect(log(page).getByLabel('3 回')).toBeVisible()
  await pane(page).getByRole('button', { name: 'クリア' }).click()
  await expect(log(page).locator(':scope > li')).toHaveCount(0)
})

test('何も割り当てていないキーには反応しない', async ({ page }) => {
  await startWithLlewellyn(page)
  // Llewellyn は Insert に何も割り当てていない
  await page.keyboard.press('Insert')
  await expect(log(page).locator(':scope > li')).toHaveCount(0)
})

test('スロットをクリックで押せ、ページのボタンで送ると端で回る', async ({ page }) => {
  await startWithLlewellyn(page)
  await slot(page, 'Menu', 0).click()
  await expect(log(page)).toContainText('ロックターゲット')
  const menu = shortcutWindow(page, 'Menu')
  await menu.getByRole('button', { name: '前のページ' }).click()
  await expect(menu.getByLabel('ページ', { exact: true })).toHaveText('10')
  await menu.getByRole('button', { name: '次のページ' }).click()
  await menu.getByRole('button', { name: '次のページ' }).click()
  await expect(menu.getByLabel('ページ', { exact: true })).toHaveText('2')
})

test('窓の外枠をつかんで動かすと、位置とページを記憶する', async ({ page }) => {
  await toolbarButton(page).click()
  const menu = shortcutWindow(page, 'Menu')
  await menu.getByRole('button', { name: '次のページ' }).click()
  const before = await menu.boundingBox()
  if (!before) throw new Error('窓が見えない')
  // 外枠(左上の角)をつかむ
  await page.mouse.move(before.x + 2, before.y + 2)
  await page.mouse.down()
  await page.mouse.move(before.x + 202, before.y + 52, { steps: 5 })
  await page.mouse.up()
  await expect.poll(async () => (await menu.boundingBox())?.x).toBeCloseTo(before.x + 200, 0)
  await page.reload()
  await toolbarButton(page).click()
  await expect.poll(async () => (await menu.boundingBox())?.x).toBeCloseTo(before.x + 200, 0)
  await expect(menu.getByLabel('ページ', { exact: true })).toHaveText('2')
})

test('エミュレーターの間は、キー設定を編集できず、欄を押しても選んだキャラはそのまま', async ({
  page,
}) => {
  await startWithLlewellyn(page)
  await cellOf(page, '前進', LLEWELLYN).dblclick()
  await expect(page.locator('[data-state="capturing"]')).toHaveCount(0)
  await expect(page.getByRole('button', { name: '元に戻す' })).toBeDisabled()
  await pane(page).getByRole('log').click()
  await expect(pane(page)).toContainText('Llewellyn')
})
