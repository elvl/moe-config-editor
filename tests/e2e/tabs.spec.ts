import { test, expect, type Page } from '@playwright/test'
import { openLoader } from './binding-grid'
import { dropFolder, textBytes, type FolderContents } from './drop-folder'

function keyconfig() {
  return textBytes('[GameKeyMap]\r\nmoveforward=w|NONE|NONE\r\n')
}

const twoCharacters: FolderContents = {
  'PEARL_A.lpha_/keyconfig.ini': keyconfig(),
  'PEARL_B.eta_/keyconfig.ini': keyconfig(),
}

function characterHeaders(page: Page) {
  // 角の「機能」の見出しを除いた、キャラの見出し
  return page.getByRole('columnheader').filter({ hasNotText: '機能' })
}

function statusLog(page: Page) {
  return page.getByRole('log', { name: 'ステータスログ' })
}

async function drop(page: Page, contents: FolderContents) {
  await dropFolder(await openLoader(page), 'userdata', contents)
  await expect(page.getByRole('grid')).toBeVisible()
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test('初めて読み込んだときは、件数だけを知らせ、新しいキャラの印を付けない', async ({ page }) => {
  await drop(page, twoCharacters)
  // 合成した userdata には user.dat がないので、マクロを読めなかった知らせも並ぶ。件数の知らせの行だけを見る
  await expect(statusLog(page).getByText('2 キャラを読み込みました', { exact: true })).toBeVisible()
  await expect(characterHeaders(page)).toHaveCount(2)
  for (const header of await characterHeaders(page).all()) {
    await expect(header).toHaveAttribute('data-new', 'false')
  }
  await expect(page.getByRole('tab', { name: 'タブ 1' })).toHaveAttribute('aria-selected', 'true')
})

test('前回なかったキャラは最初のタブの先頭に印を付けて並べ、既存と新規の件数を知らせる', async ({
  page,
}) => {
  await drop(page, twoCharacters)
  await page.reload()
  await drop(page, { ...twoCharacters, 'PEARL_C.harlie_/keyconfig.ini': keyconfig() })
  await expect(characterHeaders(page)).toHaveText([/Charlie/, /Alpha/, /Beta/])
  await expect(characterHeaders(page).first()).toHaveAttribute('data-new', 'true')
  await expect(characterHeaders(page).nth(1)).toHaveAttribute('data-new', 'false')
  await expect(statusLog(page)).toContainText('3 キャラを読み込みました(既存 2、新規 1)')
})

test('タブを足すと空のタブを開き、消すと元のタブに戻る', async ({ page }) => {
  await drop(page, twoCharacters)
  await page.getByRole('button', { name: 'タブを足す' }).click()
  await expect(page.getByRole('tab', { name: 'タブ 2' })).toHaveAttribute('aria-selected', 'true')
  await expect(characterHeaders(page)).toHaveCount(0)

  await page.getByRole('tab', { name: 'タブ 1' }).click()
  await expect(characterHeaders(page)).toHaveCount(2)

  await page.getByRole('button', { name: 'タブ 2 を消す' }).click()
  await expect(page.getByRole('tab')).toHaveText(['タブ 1', 'サンドボックス'])
  // 最後の1つは消せない
  await expect(page.getByRole('button', { name: 'タブ 1 を消す' })).toHaveCount(0)
})

test('タブの名前はダブルクリックで書き換え、次に開いたときも覚えている', async ({ page }) => {
  await drop(page, twoCharacters)
  await page.getByRole('tab', { name: 'タブ 1' }).dblclick()
  await page.getByRole('textbox', { name: 'タブの名前' }).fill('メイン')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('tab', { name: 'メイン' })).toBeVisible()

  // Esc は書き換えをやめる
  await page.getByRole('tab', { name: 'メイン' }).dblclick()
  await page.getByRole('textbox', { name: 'タブの名前' }).fill('やめる')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('tab', { name: 'メイン' })).toBeVisible()

  await page.reload()
  await drop(page, twoCharacters)
  await expect(page.getByRole('tab', { name: 'メイン' })).toBeVisible()
})

test('表の外にフォーカスがあっても、undo と redo が効く。タブの名前の入力欄では文字の undo になる', async ({
  page,
}) => {
  await drop(page, twoCharacters)
  await page.getByRole('button', { name: 'タブを足す' }).click()
  await page.getByRole('button', { name: 'タブ 2 を消す' }).click()
  await expect(page.getByRole('tab')).toHaveText(['タブ 1', 'サンドボックス'])

  await page.keyboard.press('Control+z')
  await expect(page.getByRole('tab')).toHaveText(['タブ 1', 'タブ 2', 'サンドボックス'])
  await page.keyboard.press('Control+y')
  await expect(page.getByRole('tab')).toHaveText(['タブ 1', 'サンドボックス'])

  await page.getByRole('tab', { name: 'タブ 1' }).dblclick()
  await page.keyboard.press('Control+z')
  await expect(page.getByRole('tab')).toHaveText(['サンドボックス'])
  await expect(page.getByRole('textbox', { name: 'タブの名前' })).toBeVisible()
})
