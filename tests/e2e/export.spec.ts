import { readFileSync } from 'node:fs'
import { test, expect, type Page } from '@playwright/test'
import { unzipSync } from 'fflate'
import { cellOf, openLoader, plainText } from './binding-grid'
import { dropFolder, fixtureFile, fixtureUserdata } from './drop-folder'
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

// fixtureUserdata は keyconfig.ini だけなので、バックアップを確かめる2キャラには user.dat も置く
function userdataWithMacros() {
  return {
    ...fixtureUserdata(),
    ...fixtureFile('PEARL_L.lewellyn_/user.dat'),
    ...fixtureFile('PEARL_L.ateefah_/user.dat'),
  }
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await dropFolder(await openLoader(page), 'userdata', userdataWithMacros())
})

test('何も変更していなくても、全キャラのバックアップだけを書き出せる', async ({ page }) => {
  // バックアップを取るためだけに書き出したい人がいる
  await openButton(page).click()
  const dialog = page.getByRole('dialog', { name: TEXT.exportDialog.title })
  await expect(dialog).toContainText(TEXT.exportDialog.backupOnly)
  await expect(
    dialog.getByRole('checkbox', { name: TEXT.exportDialog.backupChangedOnly }),
  ).toHaveCount(0)
  const paths = Object.keys(await downloadedEntries(page))
  expect(paths.every((path) => /^backup\/\d{8}-\d{6}\/userdata\//.test(path))).toBe(true)
  // 全キャラの keyconfig.ini と、user.dat を置いた2キャラの user.dat
  expect(paths).toHaveLength(Object.keys(userdataWithMacros()).length)
})

test('書き出しの確認画面に、変更したキャラと展開の手順を出す', async ({ page }) => {
  await editLlewellyn(page)
  await openButton(page).click()
  const dialog = page.getByRole('dialog', { name: TEXT.exportDialog.title })
  // サーバーごとにまとめ、変更したキャラのいないサーバーは出さない
  const characters = dialog.getByRole('list', { name: TEXT.exportDialog.characters })
  await expect(characters.getByRole('list')).toHaveCount(1)
  await expect(characters.getByRole('list', { name: TEXT.servers.PEARL })).toHaveText('Llewellyn')
  await expect(
    dialog.getByRole('checkbox', { name: TEXT.exportDialog.backupChangedOnly }),
  ).toBeChecked()
  await expect(
    dialog.getByRole('checkbox', { name: TEXT.exportDialog.backupUserDat }),
  ).toBeChecked()
  await expect(dialog.getByRole('region', { name: TEXT.exportDialog.stepsTitle })).toContainText(
    plainText(TEXT.exportDialog.steps[1]),
  )
})

test('変更したキャラの keyconfig.ini を userdata フォルダの下に、元のファイルのバックアップを backup の下に入れた ZIP をダウンロードする', async ({
  page,
}) => {
  await editLlewellyn(page)
  await openButton(page).click()
  const entries = await downloadedEntries(page)
  const userdata = userdataWithMacros()
  const original = userdata['PEARL_L.lewellyn_/keyconfig.ini']
  const paths = Object.keys(entries)
  expect(paths).toHaveLength(3)
  // 変えた行のほかは、元のバイト列のまま
  expect(text(entries['userdata/PEARL_L.lewellyn_/keyconfig.ini'])).toBe(
    text(original).replace('\r\ntargetaction=4|5|NONE\r\n', '\r\ntargetaction=4|5|F5\r\n'),
  )
  const backupOf = (fileName: string) =>
    paths.find((path) => path.startsWith('backup/') && path.endsWith(fileName)) ?? ''
  expect(backupOf('keyconfig.ini')).toMatch(
    /^backup\/\d{8}-\d{6}\/userdata\/PEARL_L\.lewellyn_\/keyconfig\.ini$/,
  )
  expect(entries[backupOf('keyconfig.ini')]).toEqual(original)
  expect(backupOf('user.dat')).not.toBe('')
  expect(entries[backupOf('user.dat')]).toEqual(userdata['PEARL_L.lewellyn_/user.dat'])
})

test('user.dat を外すと、バックアップに keyconfig.ini だけを入れる', async ({ page }) => {
  await editLlewellyn(page)
  await openButton(page).click()
  await page.getByRole('checkbox', { name: TEXT.exportDialog.backupUserDat }).uncheck()
  const backups = Object.keys(await downloadedEntries(page)).filter((path) =>
    path.startsWith('backup/'),
  )
  expect(backups).toEqual([expect.stringMatching(/\/PEARL_L\.lewellyn_\/keyconfig\.ini$/)])
})

test('バックアップを編集したキャラだけにしなければ、全キャラのファイルを入れる', async ({
  page,
}) => {
  await editLlewellyn(page)
  await openButton(page).click()
  await page.getByRole('checkbox', { name: TEXT.exportDialog.backupChangedOnly }).uncheck()
  const entries = await downloadedEntries(page)
  const userdata = userdataWithMacros()
  const backups = Object.keys(entries).filter((path) => path.startsWith('backup/'))
  // 全キャラの keyconfig.ini と、user.dat を置いた2キャラの user.dat
  expect(backups).toHaveLength(Object.keys(userdata).length)
  const ateefah = backups.find((path) => path.endsWith('/PEARL_L.ateefah_/user.dat'))
  expect(ateefah).toBeDefined()
  expect(entries[ateefah ?? '']).toEqual(userdata['PEARL_L.ateefah_/user.dat'])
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

// 読み込んだ後にゲームで設定を変えたことにした userdata。fixtures の keyconfig.ini の1行を書き換える
function withKeyconfigLine(folder: string, from: string, to: string) {
  const userdata = fixtureUserdata()
  const path = `${folder}/keyconfig.ini`
  const original = text(userdata[path])
  if (!original.includes(`\r\n${from}\r\n`)) throw new Error(`行がない: ${from}`)
  const changed = original.replace(`\r\n${from}\r\n`, `\r\n${to}\r\n`)
  return { ...userdata, [path]: Uint8Array.from(changed, (char) => char.charCodeAt(0)) }
}

test.describe('書き出しの前に、ゲームで変更されたか確かめる', () => {
  // 最後の読み込みから2分たったことにする
  test.beforeEach(async ({ page }) => {
    await editLlewellyn(page)
    await page.clock.install()
    await page.clock.fastForward('02:00')
    await openButton(page).click()
  })

  function exportDialog(page: Page) {
    return page.getByRole('dialog', { name: TEXT.exportDialog.title })
  }

  async function recheckWith(page: Page, userdata: ReturnType<typeof fixtureUserdata>) {
    const dialog = exportDialog(page)
    await expect(dialog).toContainText(TEXT.exportDialog.askRecheck(2))
    await dialog.getByRole('button', { name: TEXT.exportDialog.recheck }).click()
    await dropFolder(
      dialog.getByRole('region', { name: TEXT.userdataDropZone.label }),
      'userdata',
      userdata,
    )
  }

  test('確かめずに書き出すこともできる', async ({ page }) => {
    await exportDialog(page).getByRole('button', { name: TEXT.exportDialog.skipRecheck }).click()
    expect(Object.keys(await downloadedEntries(page))).toContain(
      'userdata/PEARL_L.lewellyn_/keyconfig.ini',
    )
  })

  test('ゲームで変わった内容を取り込み、ツールでの編集を残したまま書き出す', async ({ page }) => {
    // Lateefah は2番目のキャラ。jump=SPACE|NONE|NONE
    await recheckWith(
      page,
      withKeyconfigLine('PEARL_L.ateefah_', 'jump=SPACE|NONE|NONE', 'jump=x|NONE|NONE'),
    )
    await expect(exportDialog(page).getByRole('status')).toHaveText(
      TEXT.exportDialog.updated('P Lateefah'),
    )
    const entries = await downloadedEntries(page)
    expect(text(entries['userdata/PEARL_L.lewellyn_/keyconfig.ini'])).toContain(
      '\r\ntargetaction=4|5|F5\r\n',
    )
    await page.getByRole('dialog').getByRole('button', { name: TEXT.exportDialog.close }).click()
    await expect(cellOf(page, 'ジャンプ', 1)).toHaveText('X')
  })

  test('ゲームとツールで同じ機能を違うキーにしていたら、どちらを使うか選ぶ', async ({ page }) => {
    await recheckWith(
      page,
      withKeyconfigLine('PEARL_L.lewellyn_', 'targetaction=4|5|NONE', 'targetaction=4|5|F6'),
    )
    const dialog = exportDialog(page)
    await expect(dialog.getByRole('row', { name: /Llewellyn/ })).toHaveText(
      /ターゲットにアクション.*4 5 F6.*4 5 F5/,
    )
    await dialog.getByRole('button', { name: TEXT.exportDialog.useGame }).click()
    // ゲームの内容を選ぶと変更がなくなるので、バックアップだけを書き出す画面になる
    await expect(dialog).toContainText(TEXT.exportDialog.backupOnly)
    await dialog.getByRole('button', { name: TEXT.exportDialog.close }).click()
    await expect(cellOf(page, 'ターゲットにアクション', 2)).toHaveText('45F6')
  })

  test('ゲームのフォルダを落とすと、userdata を落とすよう案内する', async ({ page }) => {
    const dialog = exportDialog(page)
    await dialog.getByRole('button', { name: TEXT.exportDialog.recheck }).click()
    await dropFolder(
      dialog.getByRole('region', { name: TEXT.userdataDropZone.label }),
      'Master of Epic',
      {
        'MasterOfEpic.exe': new Uint8Array(),
      },
    )
    await expect(dialog.getByRole('alert')).toHaveText(TEXT.userdataDropZone.gameFolder)
  })
})
