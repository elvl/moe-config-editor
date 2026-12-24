import { test, expect, type Locator, type Page } from '@playwright/test'
import { cellOf, openLoader, testButton } from './binding-grid'
import { dropFolder, fixtureFile, fixtureUserdata } from './drop-folder'
import { TEXT } from '../../src/text/text'

// Llewellyn は3番目のキャラ。keyconfig は macroscut1=s、jump=SPACE、scpage2=x。
// user.dat の1ページ目の1番目のマクロは「ロックターゲット」
const LLEWELLYN = 2

function pane(page: Page) {
  return page.getByRole('complementary', { name: TEXT.emulatorPane.title })
}

function log(page: Page) {
  return pane(page).getByRole('log', { name: TEXT.emulatorPane.log })
}

function shortcutWindow(page: Page, name: string) {
  return page.getByRole('region', { name, exact: true })
}

function slot(page: Page, windowName: string, index: number) {
  return shortcutWindow(page, windowName).getByRole('listitem').nth(index).getByRole('button')
}

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox()
  if (!box) throw new Error('窓が見えない')
  return box
}

async function startWithLlewellyn(page: Page) {
  await dropFolder(await openLoader(page), 'userdata', {
    ...fixtureUserdata(),
    ...fixtureFile('PEARL_L.lewellyn_/user.dat'),
  })
  // 左クリックはキーキャップを押して入力待ちにするので、右クリックでセルを選ぶ
  await cellOf(page, '前進', LLEWELLYN).click({ button: 'right' })
  await testButton(page).click()
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test('始めると右に欄と3つの窓を出し、操作の帯の代わりに知らせを出す。Esc かボタンで終える', async ({
  page,
}) => {
  await testButton(page).click()
  await expect(testButton(page)).toHaveText(TEXT.modeSwitches.stopTest)
  await expect(page.getByRole('toolbar', { name: TEXT.toolbar.label })).toBeHidden()
  await expect(page.getByText(TEXT.testStatus.noTarget)).toBeVisible()
  await expect(pane(page)).toBeVisible()
  for (const name of [
    TEXT.shortcutWindow.names.menu,
    TEXT.shortcutWindow.names.shortcut1,
    TEXT.shortcutWindow.names.shortcut2,
  ]) {
    await expect(shortcutWindow(page, name)).toBeVisible()
  }
  await page.keyboard.press('Escape')
  await expect(pane(page)).toBeHidden()
  await expect(testButton(page)).toHaveText(TEXT.modeSwitches.startTest)
  await expect(page.getByRole('toolbar', { name: TEXT.toolbar.label })).toBeVisible()
  await expect(shortcutWindow(page, TEXT.shortcutWindow.names.menu)).toBeHidden()
  await testButton(page).click()
  await testButton(page).click()
  await expect(pane(page)).toBeHidden()
})

test('始めても終えても、右上のボタンと表示の切り替えの位置は変わらない', async ({ page }) => {
  // テストのボタンは文字が変わると幅も変わりうるので、右端と上端で比べる
  async function corners() {
    const boxes = await Promise.all([
      boxOf(testButton(page)),
      boxOf(page.getByRole('toolbar', { name: TEXT.viewToggles.label })),
    ])
    return boxes.map(({ x, y, width }) => ({ right: Math.round(x + width), top: Math.round(y) }))
  }
  const before = await corners()
  await testButton(page).click()
  await expect(pane(page)).toBeVisible()
  expect(await corners()).toEqual(before)
  await testButton(page).click()
  await expect(pane(page)).toBeHidden()
  expect(await corners()).toEqual(before)
})

test('選んだキャラの名前を出し、スロットにマクロの名前と、枠の外にキーを出す', async ({ page }) => {
  await startWithLlewellyn(page)
  await expect(page.getByText(TEXT.testStatus.testing('Llewellyn'))).toBeVisible()
  const first = slot(page, TEXT.shortcutWindow.names.menu, 0)
  await expect(first).toContainText('ロックターゲット')
  // キーは表と同じく略称で出す。キーキャップの名前はファイル上の表記
  await expect(
    shortcutWindow(page, TEXT.shortcutWindow.names.menu)
      .getByRole('listitem')
      .first()
      .getByLabel('s', { exact: true }),
  ).toHaveText('S')
})

test('割り当てたキーを押すと、押している間スロットが押され、マクロの本文をログに出す', async ({
  page,
}) => {
  await startWithLlewellyn(page)
  await page.keyboard.down('s')
  await expect(slot(page, TEXT.shortcutWindow.names.menu, 0)).toHaveAttribute(
    'data-pressed',
    'true',
  )
  await page.keyboard.up('s')
  await expect(slot(page, TEXT.shortcutWindow.names.menu, 0)).toHaveAttribute(
    'data-pressed',
    'false',
  )
  await expect(log(page).getByRole('listitem').first()).toContainText(
    TEXT.emulatorPane.place(TEXT.shortcutWindow.names.menu, 1, 1),
  )
  await expect(log(page)).toContainText('ロックターゲット')
  await expect(log(page)).toContainText('/locktarget on')
  // コマンドと引数を色分けする
  await expect(log(page).locator('[data-token="command"]').first()).toHaveText('/equipitem')
  await expect(log(page).locator('[data-token="argument"]').first()).toHaveText(
    '[ボウ オブ ウンディーネ]',
  )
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
  await expect(log(page).getByLabel(TEXT.emulatorPane.count(3))).toBeVisible()
  await pane(page).getByRole('button', { name: TEXT.emulatorPane.clear }).click()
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
  await slot(page, TEXT.shortcutWindow.names.menu, 0).click()
  await expect(log(page)).toContainText('ロックターゲット')
  const menu = shortcutWindow(page, TEXT.shortcutWindow.names.menu)
  await menu.getByRole('button', { name: TEXT.shortcutWindow.previousPage }).click()
  await expect(menu.getByLabel(TEXT.shortcutWindow.page, { exact: true })).toHaveText('10')
  await menu.getByRole('button', { name: TEXT.shortcutWindow.nextPage }).click()
  await menu.getByRole('button', { name: TEXT.shortcutWindow.nextPage }).click()
  await expect(menu.getByLabel(TEXT.shortcutWindow.page, { exact: true })).toHaveText('2')
})

test('窓の外枠をつかんで動かすと、位置とページを記憶する', async ({ page }) => {
  await testButton(page).click()
  const menu = shortcutWindow(page, TEXT.shortcutWindow.names.menu)
  await menu.getByRole('button', { name: TEXT.shortcutWindow.nextPage }).click()
  const before = await boxOf(menu)
  // 外枠(左上の角)をつかむ
  await page.mouse.move(before.x + 2, before.y + 2)
  await page.mouse.down()
  await page.mouse.move(before.x + 202, before.y + 52, { steps: 5 })
  await page.mouse.up()
  await expect.poll(async () => (await menu.boundingBox())?.x).toBeCloseTo(before.x + 200, 0)
  await page.reload()
  await testButton(page).click()
  await expect.poll(async () => (await menu.boundingBox())?.x).toBeCloseTo(before.x + 200, 0)
  await expect(menu.getByLabel(TEXT.shortcutWindow.page, { exact: true })).toHaveText('2')
})

test('窓は、表の領域を越えて右の欄の上にも動かせるが、ブラウザの画面からは出ない', async ({
  page,
}) => {
  await testButton(page).click()
  const menu = shortcutWindow(page, TEXT.shortcutWindow.names.menu)
  const before = await boxOf(menu)
  // 欄は右から滑り込むので(D-049)、止まってから位置を測る
  await pane(page).evaluate((element) =>
    Promise.all(element.getAnimations().map((animation) => animation.finished)),
  )
  const paneBox = await boxOf(pane(page))
  await page.mouse.move(before.x + 2, before.y + 2)
  await page.mouse.down()
  await page.mouse.move(paneBox.x + 40, before.y + 2, { steps: 5 })
  await expect.poll(async () => (await boxOf(menu)).x).toBeCloseTo(paneBox.x + 38, 0)
  // 画面の右端より先には出ない
  const width = await page.evaluate(() => window.innerWidth)
  await page.mouse.move(width + 200, before.y + 2, { steps: 5 })
  await page.mouse.up()
  const after = await boxOf(menu)
  expect(after.x + after.width).toBeCloseTo(width, 0)
})

test('エミュレーターの間は、キー設定を編集できず、欄を押しても選んだキャラはそのまま', async ({
  page,
}) => {
  await startWithLlewellyn(page)
  await cellOf(page, '前進', LLEWELLYN).dblclick()
  await expect(page.locator('[data-state="capturing"]')).toHaveCount(0)
  // 元に戻すなどの操作の帯ごと出さない
  await expect(page.getByRole('button', { name: TEXT.toolbar.undo })).toBeHidden()
  await pane(page).getByRole('log').click()
  await expect(page.getByText(TEXT.testStatus.testing('Llewellyn'))).toBeVisible()
})

test('エミュレーターの間は、セルを押すとその列を丸ごと選び、機能名を押しても選択を変えない', async ({
  page,
}) => {
  await startWithLlewellyn(page)
  const llewellyn = page.getByRole('columnheader', { name: /Llewellyn/ })
  await cellOf(page, '後退', LLEWELLYN).click({ button: 'right' })
  await expect(llewellyn).toHaveAttribute('aria-selected', 'true')
  await page.getByRole('rowheader', { name: '自動前進', exact: true }).click()
  await expect(llewellyn).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByText(TEXT.testStatus.testing('Llewellyn'))).toBeVisible()

  // Shift を押していても、ドラッグしても、選ぶのは押した1列だけ
  const torikoboshi = page.getByRole('columnheader', { name: /とりこぼし/ })
  await cellOf(page, '後退', 3).click({ button: 'right', modifiers: ['Shift'] })
  await expect(torikoboshi).toHaveAttribute('aria-selected', 'true')
  await expect(llewellyn).toHaveAttribute('aria-selected', 'false')
  await expect(page.getByText(TEXT.testStatus.testing('とりこぼし'))).toBeVisible()

  // キーキャップを左クリックしても、入力待ちにせず、その列を丸ごと選ぶ
  await cellOf(page, '前進', LLEWELLYN).getByRole('button').first().click()
  await expect(llewellyn).toHaveAttribute('aria-selected', 'true')
  await expect(torikoboshi).toHaveAttribute('aria-selected', 'false')
})

test.describe('窓の右クリックのメニュー', () => {
  function menuOf(page: Page) {
    return page.getByRole('menu', { name: TEXT.shortcutWindow.names.shortcut1 })
  }

  async function openMenu(page: Page) {
    const window = shortcutWindow(page, TEXT.shortcutWindow.names.shortcut1)
    const box = await boxOf(window)
    await page.mouse.click(box.x + 2, box.y + 2, { button: 'right' })
    return menuOf(page)
  }

  test('見出しに窓の名前を出し、組ごとに選んでいるほうに印を付ける', async ({ page }) => {
    await testButton(page).click()
    const menu = await openMenu(page)
    await expect(page.getByText(TEXT.shortcutWindow.names.shortcut1, { exact: true })).toBeVisible()
    // Shortcut 1 は、初めは横向き
    await expect(menu.getByRole('menuitemradio', { checked: true })).toHaveText([
      TEXT.shortcutMenu.horizontal,
      TEXT.shortcutMenu.showMacro,
      TEXT.shortcutMenu.showOutside,
    ])
  })

  test('向き、枠の中に出すもの、枠外の表示を切り替え、記憶する', async ({ page }) => {
    await startWithLlewellyn(page)
    const window = shortcutWindow(page, TEXT.shortcutWindow.names.shortcut1)
    await (
      await openMenu(page)
    )
      .getByRole('menuitemradio', { name: TEXT.shortcutMenu.vertical })
      .click()
    await expect(menuOf(page)).toBeHidden()
    await expect(window).toHaveAttribute('data-orientation', 'vertical')
    await (
      await openMenu(page)
    )
      .getByRole('menuitemradio', { name: TEXT.shortcutMenu.showKey })
      .click()
    // ショートカット1 の1番は NPAD1。枠の中にキーを略称で、枠の外にマクロの名前を出す
    await expect(slot(page, TEXT.shortcutWindow.names.shortcut1, 0).getByLabel('NPAD1')).toHaveText(
      'N1',
    )
    await (
      await openMenu(page)
    )
      .getByRole('menuitemradio', { name: TEXT.shortcutMenu.hideOutside })
      .click()
    await expect(window.getByRole('listitem').first()).toHaveText(/^1\s*N1$/)
    await page.reload()
    await testButton(page).click()
    await expect(window).toHaveAttribute('data-orientation', 'vertical')
    await expect(window).toHaveAttribute('data-label', 'key')
    await expect(window).toHaveAttribute('data-outside', 'false')
  })

  test('表示を消した窓は、欄のボタンで全部出し直せる', async ({ page }) => {
    await testButton(page).click()
    await (await openMenu(page)).getByRole('menuitem', { name: TEXT.shortcutMenu.hide }).click()
    await expect(shortcutWindow(page, TEXT.shortcutWindow.names.shortcut1)).toBeHidden()
    await pane(page).getByRole('button', { name: TEXT.emulatorPane.showWindows }).click()
    await expect(shortcutWindow(page, TEXT.shortcutWindow.names.shortcut1)).toBeVisible()
  })

  test('Esc か、メニューの外を押すと閉じる', async ({ page }) => {
    await testButton(page).click()
    await openMenu(page)
    await page.keyboard.press('Escape')
    await expect(menuOf(page)).toBeHidden()
    // メニューを閉じる Esc では、テストを終えない
    await expect(pane(page)).toBeVisible()
    await openMenu(page)
    await page.getByRole('heading', { level: 1 }).click()
    await expect(menuOf(page)).toBeHidden()
  })
})
