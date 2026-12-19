import { test, expect, type Page } from '@playwright/test'
import { cellOf, duplicatesButton, keyDisplayButton, openLoader, testButton } from './binding-grid'
import { dropFolder, fixtureUserdata } from './drop-folder'
import { TEXT } from '../../src/text/text'

// とりこぼしは4番目のキャラ。targetnearpcnext=SHIFT+NPADMUL
const TORIKOBOSHI = 3
const PC_NEXT = '近い順にPCをターゲット'

function toolbarButton(page: Page, name: string) {
  return page
    .getByRole('toolbar', { name: TEXT.toolbar.label })
    .getByRole('button', { name, exact: true })
}

function aliasTab(page: Page) {
  return page.getByRole('tab', { name: TEXT.tabBar.aliases })
}

// 表に戻るときは、最初の表のタブを押す
function firstGridTab(page: Page) {
  return page.getByRole('tab', { name: TEXT.tabBar.defaultName(1) })
}

// キー名 | エイリアス の、エイリアスのほう
function showAliases(page: Page) {
  return keyDisplayButton(page, TEXT.viewToggles.aliases)
}

function showKeyNames(page: Page) {
  return keyDisplayButton(page, TEXT.viewToggles.keyNames)
}

function aliasTable(page: Page) {
  return page.getByRole('table', { name: TEXT.keyAlias.table })
}

// index 番目(0 から)の行。見出しの行を飛ばす
function aliasRow(page: Page, index: number) {
  return aliasTable(page)
    .getByRole('row')
    .nth(index + 1)
}

// 一番下の空いた行のキーの枠を押して、入力待ちにする
async function captureInBlankRow(page: Page) {
  const blank = aliasTable(page).getByRole('row').last()
  await blank.getByRole('button', { name: TEXT.grid.emptySlot }).click()
  return blank
}

async function chooseIcon(page: Page, rowIndex: number, name: string) {
  await aliasRow(page, rowIndex).getByRole('button', { name: TEXT.keyAlias.choose }).click()
  await page.getByRole('listbox').getByRole('option', { name }).click()
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await dropFolder(await openLoader(page), 'userdata', fixtureUserdata())
})

test('エイリアスのタブを押すと、表の代わりにエイリアスの表を出し、表に働く操作だけを押せなくする', async ({
  page,
}) => {
  await aliasTab(page).click()
  await expect(aliasTab(page)).toHaveAttribute('aria-selected', 'true')
  await expect(firstGridTab(page)).toHaveAttribute('aria-selected', 'false')
  await expect(aliasTable(page)).toBeVisible()
  await expect(page.getByRole('grid')).toBeHidden()
  for (const name of [TEXT.toolbar.undo, TEXT.toolbar.redo]) {
    await expect(toolbarButton(page, name)).toBeDisabled()
  }
  await expect(duplicatesButton(page)).toBeDisabled()
  // テストは押せる。押すと表のタブに戻って始める(D-049)
  await expect(testButton(page)).toBeEnabled()
  await expect(toolbarButton(page, TEXT.loadDialog.open)).toBeEnabled()
  await expect(showAliases(page)).toBeEnabled()
  // 最初は空いた行が1つだけ
  await expect(aliasTable(page).getByRole('row')).toHaveCount(2)
  await firstGridTab(page).click()
  await expect(aliasTable(page)).toBeHidden()
  await expect(page.getByRole('grid')).toBeVisible()
  await expect(firstGridTab(page)).toHaveAttribute('aria-selected', 'true')
})

test('エイリアスのタブでテストを押すと、前に開いていた表のタブに戻してテストを始める', async ({
  page,
}) => {
  await aliasTab(page).click()
  await testButton(page).click()
  await expect(testButton(page)).toHaveText(TEXT.modeSwitches.stopTest)
  await expect(aliasTable(page)).toBeHidden()
  await expect(page.getByRole('grid')).toBeVisible()
  await expect(firstGridTab(page)).toHaveAttribute('aria-selected', 'true')
  // テストを終えても、表のタブのまま
  await page.keyboard.press('Escape')
  await expect(firstGridTab(page)).toHaveAttribute('aria-selected', 'true')
  await expect(aliasTable(page)).toBeHidden()
})

test('エイリアスのタブを開いている間は、見えない表の編集を Ctrl+Z で戻さない', async ({ page }) => {
  // Llewellyn は3番目のキャラ。targetaction=4|5|NONE
  const cell = cellOf(page, 'ターゲットにアクション', 2)
  await cell.getByRole('button', { name: TEXT.grid.emptySlot, exact: true }).click()
  await page.keyboard.press('F5')
  await expect(cell).toHaveText('45F5')
  await aliasTab(page).click()
  await expect(toolbarButton(page, TEXT.toolbar.undo)).toBeDisabled()
  await page.keyboard.press('Control+z')
  await firstGridTab(page).click()
  await expect(cell).toHaveText('45F5')
})

test('キーを記録してアイコンを選ぶと、エイリアスをオンにしている間だけ表のキーをアイコンで出す', async ({
  page,
}) => {
  await aliasTab(page).click()
  await captureInBlankRow(page)
  await page.keyboard.press('NumpadMultiply')
  // 記録した行の下に、次の空いた行が出る
  await expect(aliasRow(page, 0).getByRole('button', { name: 'NPADMUL' })).toHaveText('N*')
  await expect(aliasTable(page).getByRole('row')).toHaveCount(3)
  await chooseIcon(page, 0, TEXT.keyAlias.icons['side-front'])
  await expect(aliasRow(page, 0)).toContainText(TEXT.keyAlias.icons['side-front'])

  await firstGridTab(page).click()
  const key = cellOf(page, PC_NEXT, TORIKOBOSHI).getByLabel('SHIFT+NPADMUL')
  await expect(key).toHaveText('SN*')
  await showAliases(page).click()
  await expect(showAliases(page)).toHaveAttribute('aria-pressed', 'true')
  await expect(showKeyNames(page)).toHaveAttribute('aria-pressed', 'false')
  // 修飾キーは添えたまま、キー本体をアイコンにする
  await expect(key.locator('.mouse-icon[data-icon="side-front"]')).toBeVisible()
  await expect(key.locator('[data-modifier="SHIFT"]')).toBeVisible()
  await showKeyNames(page).click()
  await expect(showKeyNames(page)).toHaveAttribute('aria-pressed', 'true')
  await expect(key).toHaveText('SN*')
})

test('任意の文字を選ぶと、好きな名前を付けられる', async ({ page }) => {
  await showAliases(page).click()
  await aliasTab(page).click()
  await captureInBlankRow(page)
  await page.keyboard.press('NumpadMultiply')
  await chooseIcon(page, 0, TEXT.keyAlias.custom)
  // 選ぶとすぐ打ち込める
  await expect(aliasRow(page, 0).getByLabel(TEXT.keyAlias.customInput)).toBeFocused()
  await page.keyboard.type('親指')
  await firstGridTab(page).click()
  await expect(cellOf(page, PC_NEXT, TORIKOBOSHI).getByLabel('SHIFT+NPADMUL')).toHaveText('S親指')
})

test('マウスのボタンも記録でき、別の行にあるキーを入れると、その行から移して知らせる', async ({
  page,
}) => {
  await aliasTab(page).click()
  const blank = await captureInBlankRow(page)
  await blank.getByRole('button', { name: TEXT.grid.emptySlot }).click({ button: 'middle' })
  await expect(aliasRow(page, 0).getByRole('button', { name: 'MSBTNM' })).toBeVisible()
  await captureInBlankRow(page)
  await page.mouse.down({ button: 'middle' })
  await page.mouse.up({ button: 'middle' })
  // 1行目はキーも表示もなくなったので消え、MSBTNM は1行だけに残る
  await expect(aliasTable(page).getByRole('row')).toHaveCount(3)
  await expect(aliasTable(page).getByRole('button', { name: 'MSBTNM' })).toHaveCount(1)
  await expect(page.getByRole('log', { name: TEXT.statusLog.label })).toContainText(
    TEXT.statusLog.aliasMoved('MSBTNM', 1),
  )
})

test('行を消せる。一番下の空いた行は消せない', async ({ page }) => {
  await aliasTab(page).click()
  await captureInBlankRow(page)
  await page.keyboard.press('F5')
  await expect(aliasTable(page).getByRole('row')).toHaveCount(3)
  await expect(
    aliasTable(page)
      .getByRole('row')
      .last()
      .getByRole('button', { name: TEXT.keyAlias.remove(2) }),
  ).toHaveCount(0)
  await aliasRow(page, 0)
    .getByRole('button', { name: TEXT.keyAlias.remove(1) })
    .click()
  await expect(aliasTable(page).getByRole('row')).toHaveCount(2)
})

test('エイリアスとオンかオフかを記憶する', async ({ page }) => {
  await showAliases(page).click()
  await aliasTab(page).click()
  await captureInBlankRow(page)
  await page.keyboard.press('NumpadMultiply')
  await chooseIcon(page, 0, TEXT.keyAlias.icons['wheel-up'])
  await page.reload()
  await dropFolder(await openLoader(page), 'userdata', fixtureUserdata())
  await expect(showAliases(page)).toHaveAttribute('aria-pressed', 'true')
  await expect(
    cellOf(page, PC_NEXT, TORIKOBOSHI).getByLabel('SHIFT+NPADMUL').locator('.mouse-icon'),
  ).toHaveAttribute('data-icon', 'wheel-up')
})

test('ショートカットの窓のキーにも、エイリアスを使う', async ({ page }) => {
  // Llewellyn は3番目のキャラで、macroscut1=s
  await showAliases(page).click()
  await aliasTab(page).click()
  await captureInBlankRow(page)
  await page.keyboard.press('s')
  await chooseIcon(page, 0, TEXT.keyAlias.custom)
  await page.keyboard.type('親指')
  await firstGridTab(page).click()
  await cellOf(page, '前進', 2).click({ button: 'right' })
  await testButton(page).click()
  await expect(aliasTab(page)).toBeDisabled()
  const menu = page.getByRole('region', { name: TEXT.shortcutWindow.names.menu, exact: true })
  await expect(menu.getByRole('listitem').first().getByLabel('s', { exact: true })).toHaveText(
    '親指',
  )
})
