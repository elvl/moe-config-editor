import { readFileSync } from 'node:fs'
import { test, expect, type Page } from '@playwright/test'
import { unzipSync } from 'fflate'
import { cellOf, openLoader, plainText } from './binding-grid'
import { dropFolder, fixtureUserdata } from './drop-folder'
import { TEXT } from '../../src/text/text'

function openButton(page: Page) {
  return page.getByRole('button', { name: TEXT.exportDialog.open })
}

// Llewellyn は3番目のキャラ。targetaction=4|5|NONE
async function editLlewellyn(page: Page) {
  const cell = cellOf(page, 'ターゲットにアクション', 2)
  await cell.getByRole('button', { name: TEXT.grid.emptySlot, exact: true }).click()
  await page.keyboard.press('F5')
  await expect(cell).toHaveText('45F5')
}

async function downloadedEntries(page: Page) {
  const downloading = page.waitForEvent('download')
  await page.getByRole('dialog').getByRole('button', { name: TEXT.exportDialog.download }).click()
  const download = await downloading
  expect(download.suggestedFilename()).toMatch(/^moe-keyconfig-\d{8}-\d{6}\.zip$/)
  return unzipSync(new Uint8Array(readFileSync(await download.path())))
}

function text(bytes: Uint8Array | undefined): string {
  return String.fromCharCode(...(bytes ?? []))
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await dropFolder(await openLoader(page), 'userdata', fixtureUserdata())
})

test('何も変更していなければ、書き出せない', async ({ page }) => {
  await expect(openButton(page)).toBeDisabled()
})

test('書き出しの確認画面に、変更したキャラと展開の手順を出す', async ({ page }) => {
  await editLlewellyn(page)
  await openButton(page).click()
  const dialog = page.getByRole('dialog', { name: TEXT.exportDialog.title })
  await expect(dialog.getByRole('list', { name: TEXT.exportDialog.characters })).toHaveText(
    'P Llewellyn',
  )
  await expect(
    dialog.getByRole('checkbox', { name: TEXT.exportDialog.includeBackup }),
  ).toBeChecked()
  await expect(dialog.getByRole('region', { name: TEXT.exportDialog.stepsTitle })).toContainText(
    plainText(TEXT.exportDialog.steps[1]),
  )
})

test('変更したキャラの keyconfig.ini と、元のファイルのバックアップを ZIP でダウンロードする', async ({
  page,
}) => {
  await editLlewellyn(page)
  await openButton(page).click()
  const entries = await downloadedEntries(page)
  const original = fixtureUserdata()['PEARL_L.lewellyn_/keyconfig.ini']
  const paths = Object.keys(entries)
  expect(paths).toHaveLength(2)
  expect(paths).toContain('PEARL_L.lewellyn_/keyconfig.ini')
  // 変えた行のほかは、元のバイト列のまま
  expect(text(entries['PEARL_L.lewellyn_/keyconfig.ini'])).toBe(
    text(original).replace('\r\ntargetaction=4|5|NONE\r\n', '\r\ntargetaction=4|5|F5\r\n'),
  )
  const backup = paths.find((path) => path.startsWith('backup/'))
  expect(backup).toMatch(/^backup\/\d{8}-\d{6}\/PEARL_L\.lewellyn_\/keyconfig\.ini$/)
  expect(entries[backup ?? '']).toEqual(original)
})

test('バックアップを外すと、書き換えたファイルだけを入れる', async ({ page }) => {
  await editLlewellyn(page)
  await openButton(page).click()
  await page.getByRole('checkbox', { name: TEXT.exportDialog.includeBackup }).uncheck()
  expect(Object.keys(await downloadedEntries(page))).toEqual(['PEARL_L.lewellyn_/keyconfig.ini'])
})

test('書き出した後も、変更したキャラは変更済みのまま示す', async ({ page }) => {
  await editLlewellyn(page)
  await openButton(page).click()
  await downloadedEntries(page)
  await page.getByRole('dialog').getByRole('button', { name: TEXT.exportDialog.close }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(page.getByRole('columnheader', { name: /Llewellyn/ })).toHaveAttribute(
    'data-changed',
    'true',
  )
})
