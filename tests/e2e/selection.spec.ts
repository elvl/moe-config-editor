import { test, expect, type Locator, type Page } from '@playwright/test'
import { cellOf, duplicatesButton, openLoader } from './binding-grid'
import { dropFolder, textBytes } from './drop-folder'
import { TEXT } from '../../src/text/text'

// セルの空いているところを確実にクリックできるよう、名前を長くして列の幅を広げる。
// 並びは A、B、C の順。B は「後退」と「ジャンプ」が同じ b、C の「後退」は同じ機能の中で x が2つ
const userdata = {
  'PEARL_A.aaaaaaaaaaaaaa_/keyconfig.ini': textBytes(
    '[GameKeyMap]\r\nmoveforward=w|NONE|NONE\r\nmoveback=s|NONE|NONE\r\njump=a|NONE|NONE\r\n',
  ),
  'PEARL_B.bbbbbbbbbbbbbb_/keyconfig.ini': textBytes(
    '[GameKeyMap]\r\nmoveforward=w|NONE|NONE\r\nmoveback=b|NONE|NONE\r\njump=b|NONE|NONE\r\n',
  ),
  'PEARL_C.cccccccccccccc_/keyconfig.ini': textBytes(
    '[GameKeyMap]\r\nmoveforward=NONE|NONE|NONE\r\nmoveback=x|x|NONE\r\njump=c|NONE|NONE\r\n',
  ),
}

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox()
  if (!box) throw new Error('画面にない')
  return box
}

// セルの右端の、キーキャップのないところ
async function blankOf(cell: Locator) {
  const box = await boxOf(cell)
  return { x: box.x + box.width - 3, y: box.y + box.height / 2 }
}

async function clickBlank(page: Page, cell: Locator, modifiers: 'Shift'[] = []) {
  const { x, y } = await blankOf(cell)
  for (const modifier of modifiers) await page.keyboard.down(modifier)
  await page.mouse.click(x, y)
  for (const modifier of modifiers) await page.keyboard.up(modifier)
}

function selectedCells(page: Page) {
  return page.getByRole('gridcell', { selected: true })
}

function slotIn(cell: Locator, keyName: string) {
  return cell.getByRole('button', { name: keyName, exact: true })
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await dropFolder(await openLoader(page), 'userdata', userdata)
})

test.describe('マウスでの選択', () => {
  test('セルの空いているところをクリックすると、そのセルを選択する', async ({ page }) => {
    await clickBlank(page, cellOf(page, '前進', 1))
    await expect(selectedCells(page)).toHaveCount(1)
    await expect(cellOf(page, '前進', 1)).toHaveAttribute('aria-selected', 'true')
  })

  test('ドラッグすると、範囲を矩形で選択する', async ({ page }) => {
    const from = await blankOf(cellOf(page, '前進', 0))
    const to = await blankOf(cellOf(page, '後退', 1))
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move(to.x, to.y, { steps: 5 })
    await page.mouse.up()
    await expect(selectedCells(page)).toHaveCount(4)
    await expect(cellOf(page, '後退', 0)).toHaveAttribute('aria-selected', 'true')
  })

  test('Shift を押しながらクリックすると、起点から範囲を広げる', async ({ page }) => {
    await clickBlank(page, cellOf(page, '前進', 0))
    await clickBlank(page, cellOf(page, '後退', 2), ['Shift'])
    await expect(selectedCells(page)).toHaveCount(6)
  })

  test('キーキャップの上で右クリックすると、入力待ちにせずにセルを選択する', async ({ page }) => {
    const cell = cellOf(page, '前進', 0)
    await slotIn(cell, 'w').click({ button: 'right' })
    await expect(cell).toHaveAttribute('aria-selected', 'true')
    await expect(page.locator('[data-state="capturing"]')).toHaveCount(0)
  })

  test('キーキャップを左クリックして入力待ちにすると、そのセルも選択する', async ({ page }) => {
    const cell = cellOf(page, '前進', 0)
    await slotIn(cell, 'w').click()
    await expect(slotIn(cell, 'w')).toHaveAttribute('data-state', 'capturing')
    await expect(cell).toHaveAttribute('aria-selected', 'true')
  })

  test('入力待ちの間に右クリックすると、入力待ちを取り消してそのセルを選択する', async ({
    page,
  }) => {
    await slotIn(cellOf(page, '前進', 0), 'w').click()
    await slotIn(cellOf(page, '後退', 1), 'b').click({ button: 'right' })
    await expect(page.locator('[data-state="capturing"]')).toHaveCount(0)
    await expect(cellOf(page, '後退', 1)).toHaveAttribute('aria-selected', 'true')
    await expect(cellOf(page, '前進', 0)).toHaveText('W')
  })

  test('表の外をクリックすると、選択を解除する', async ({ page }) => {
    await clickBlank(page, cellOf(page, '前進', 0))
    await page.getByRole('heading', { level: 1 }).click()
    await expect(selectedCells(page)).toHaveCount(0)
  })

  test('ツールバーやタブの並びの、ボタンのない空いているところをクリックしても、選択を解除する', async ({
    page,
  }) => {
    // ツールバーとタブの並びの部品は画面の幅いっぱいに広がり、右端にはボタンがない
    const right = (await page.evaluate(() => document.documentElement.clientWidth)) - 5
    for (const bar of [
      page.getByRole('toolbar', { name: TEXT.toolbar.label }),
      page.getByRole('tablist'),
    ]) {
      await clickBlank(page, cellOf(page, '前進', 0))
      await expect(selectedCells(page)).toHaveCount(1)
      const box = await boxOf(bar)
      await page.mouse.click(right, box.y + box.height / 2)
      await expect(selectedCells(page)).toHaveCount(0)
      // タブを切り替えて選択が解けたのではない
      await expect(page.getByRole('tab', { name: TEXT.tabBar.defaultName(1) })).toHaveAttribute(
        'aria-selected',
        'true',
      )
    }
  })

  test('表の上の重複キーのボタンを押しても、選択は解除しない', async ({ page }) => {
    await clickBlank(page, cellOf(page, '前進', 0))
    await duplicatesButton(page).click()
    await expect(selectedCells(page)).toHaveCount(1)
  })

  test('キーキャップの上で押して別のセルまでドラッグすると、入力待ちにせずに範囲を選択する', async ({
    page,
  }) => {
    const start = await boxOf(slotIn(cellOf(page, '前進', 0), 'w'))
    const end = await blankOf(cellOf(page, '後退', 1))
    await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2)
    await page.mouse.down()
    await page.mouse.move(end.x, end.y, { steps: 5 })
    await page.mouse.up()
    await expect(selectedCells(page)).toHaveCount(4)
    await expect(page.locator('[data-state="capturing"]')).toHaveCount(0)
  })

  test('キーキャップの上で押して、別のセルに出てから戻って離すと、そのキーキャップの入力待ちになる', async ({
    page,
  }) => {
    const slot = slotIn(cellOf(page, '前進', 0), 'w')
    const start = await boxOf(slot)
    const away = await blankOf(cellOf(page, '後退', 1))
    await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2)
    await page.mouse.down()
    await page.mouse.move(away.x, away.y, { steps: 5 })
    await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2, { steps: 5 })
    await page.mouse.up()
    await expect(slot).toHaveAttribute('data-state', 'capturing')
    await expect(selectedCells(page)).toHaveCount(1)
  })

  test('機能名の見出しをクリックすると、その行を丸ごと選択する', async ({ page }) => {
    await page.getByRole('rowheader', { name: 'ジャンプ', exact: true }).click()
    await expect(selectedCells(page)).toHaveCount(3)
  })

  test('キャラ名の見出しをクリックすると、その列を丸ごと選択する', async ({ page }) => {
    await page.getByRole('columnheader', { name: /Bbbb/ }).click()
    await expect(selectedCells(page)).toHaveCount(184)
  })

  test('表の上で右クリックしても、ブラウザのメニューを出さない', async ({ page }) => {
    const prevented = page.evaluate(
      () =>
        new Promise<boolean>((resolve) => {
          window.addEventListener('contextmenu', (event) => resolve(event.defaultPrevented), {
            once: true,
          })
        }),
    )
    await cellOf(page, '前進', 0).click({ button: 'right' })
    expect(await prevented).toBe(true)
  })
})

test.describe('選択の見せ方', () => {
  function rowHeader(page: Page, label: string) {
    return page.getByRole('rowheader', { name: label, exact: true })
  }

  function columnHeader(page: Page, name: RegExp) {
    return page.getByRole('columnheader', { name })
  }

  test('セルを選ぶと、そのセルの行と列の見出しに、選択がかかっていることを示す', async ({
    page,
  }) => {
    await clickBlank(page, cellOf(page, '後退', 1))
    await expect(rowHeader(page, '後退')).toHaveAttribute('data-selection', 'partial')
    await expect(columnHeader(page, /Bbbb/)).toHaveAttribute('data-selection', 'partial')
    await expect(rowHeader(page, '前進')).toHaveAttribute('data-selection', 'none')
    await expect(columnHeader(page, /Aaaa/)).toHaveAttribute('data-selection', 'none')
  })

  test('行を丸ごと選ぶと、その行の見出しは選ばれた状態に、各列の見出しは選択がかかった状態になる', async ({
    page,
  }) => {
    await rowHeader(page, 'ジャンプ').click()
    await expect(rowHeader(page, 'ジャンプ')).toHaveAttribute('data-selection', 'full')
    await expect(page.getByRole('rowheader', { selected: true })).toHaveCount(1)
    for (const name of [/Aaaa/, /Bbbb/, /Cccc/]) {
      await expect(columnHeader(page, name)).toHaveAttribute('data-selection', 'partial')
    }
  })

  test('列を丸ごと選ぶと、その列の見出しは選ばれた状態になる', async ({ page }) => {
    await columnHeader(page, /Cccc/).click()
    await expect(columnHeader(page, /Cccc/)).toHaveAttribute('data-selection', 'full')
    await expect(page.getByRole('columnheader', { selected: true })).toHaveCount(1)
  })

  test('選択範囲の外周に接するセルに、接している辺を示す', async ({ page }) => {
    await clickBlank(page, cellOf(page, '前進', 0))
    await clickBlank(page, cellOf(page, '後退', 2), ['Shift'])
    await expect(cellOf(page, '前進', 0)).toHaveAttribute('data-selection-edge', 'top left')
    await expect(cellOf(page, '前進', 1)).toHaveAttribute('data-selection-edge', 'top')
    await expect(cellOf(page, '後退', 2)).toHaveAttribute('data-selection-edge', 'right bottom')
    await expect(cellOf(page, 'ジャンプ', 0)).not.toHaveAttribute('data-selection-edge')
  })
})

test.describe('キーボードでの操作', () => {
  test('矢印キーで選択を動かし、Shift+矢印キーで範囲を広げる', async ({ page }) => {
    await clickBlank(page, cellOf(page, '前進', 0))
    await page.keyboard.press('ArrowRight')
    await expect(cellOf(page, '前進', 1)).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('Shift+ArrowDown')
    await expect(selectedCells(page)).toHaveCount(2)
    await expect(cellOf(page, '後退', 1)).toHaveAttribute('aria-selected', 'true')
  })

  test('Enter を押すと、選択中のセルの1つ目の枠が入力待ちになる', async ({ page }) => {
    await clickBlank(page, cellOf(page, '後退', 2))
    await page.keyboard.press('Enter')
    await expect(slotIn(cellOf(page, '後退', 2), 'x').first()).toHaveAttribute(
      'data-state',
      'capturing',
    )
    await page.keyboard.press('q')
    await expect(cellOf(page, '後退', 2)).toHaveText('QX')
  })

  // 編集するとセルのキーキャップが作り直されるので、選択とフォーカスの両方が残り、続けて矢印キーで動けること
  test.describe('キーを入力した後も選択が残り、続けて矢印キーと Enter で次のセルに入力できる', () => {
    async function expectNextCellCapturable(page: Page) {
      await expect(cellOf(page, '後退', 1)).toHaveAttribute('aria-selected', 'true')
      await page.keyboard.press('ArrowRight')
      await expect(selectedCells(page)).toHaveCount(1)
      await page.keyboard.press('Enter')
      await expect(slotIn(cellOf(page, '後退', 2), 'x').first()).toHaveAttribute(
        'data-state',
        'capturing',
      )
    }

    test('キーキャップをクリックして入力した後', async ({ page }) => {
      await slotIn(cellOf(page, '後退', 1), 'b').click()
      await page.keyboard.press('q')
      await expect(cellOf(page, '後退', 1)).toHaveText('Q')
      await expectNextCellCapturable(page)
    })

    test('Enter から入力した後', async ({ page }) => {
      await clickBlank(page, cellOf(page, '後退', 1))
      await page.keyboard.press('Enter')
      await page.keyboard.press('q')
      await expect(cellOf(page, '後退', 1)).toHaveText('Q')
      await expectNextCellCapturable(page)
    })

    test('Esc で枠を空きにした後', async ({ page }) => {
      // 1つ目の枠を空きにすると、フォーカスのある末尾の空きのキーキャップが消える
      await cellOf(page, '後退', 1).getByRole('button').last().click({ button: 'right' })
      await page.keyboard.press('Enter')
      await page.keyboard.press('Escape')
      await expect(cellOf(page, '後退', 1)).toHaveText('')
      await expectNextCellCapturable(page)
    })

    test('キーキャップの上で右クリックして選び、Delete でクリアした後', async ({ page }) => {
      await cellOf(page, '後退', 1).getByRole('button').last().click({ button: 'right' })
      await page.keyboard.press('Delete')
      await expect(cellOf(page, '後退', 1)).toHaveText('')
      await expectNextCellCapturable(page)
    })
  })

  test('Delete で選択範囲をクリアし、Ctrl+Z で戻し、Ctrl+Y でやり直す', async ({ page }) => {
    await page.getByRole('rowheader', { name: 'ジャンプ', exact: true }).click()
    await page.keyboard.press('Delete')
    await expect(cellOf(page, 'ジャンプ', 0)).toHaveText('')
    await expect(cellOf(page, 'ジャンプ', 2)).toHaveText('')
    await page.keyboard.press('Control+z')
    await expect(cellOf(page, 'ジャンプ', 0)).toHaveText('A')
    await expect(cellOf(page, 'ジャンプ', 2)).toHaveText('C')
    await page.keyboard.press('Control+y')
    await expect(cellOf(page, 'ジャンプ', 0)).toHaveText('')
  })
})

test.describe('コピーと貼り付け', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] })

  test('1つのセルをコピーして、複数のセルに貼る', async ({ page }) => {
    await clickBlank(page, cellOf(page, '後退', 2))
    await page.keyboard.press('Control+c')
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('x|x|NONE')
    await page.getByRole('rowheader', { name: 'ジャンプ', exact: true }).click()
    await page.keyboard.press('Control+v')
    for (const column of [0, 1, 2]) {
      await expect(cellOf(page, 'ジャンプ', column)).toHaveText('XX')
    }
  })

  test('切り取ると、コピーして元のセルを空きにする', async ({ page }) => {
    await clickBlank(page, cellOf(page, 'ジャンプ', 0))
    await page.keyboard.press('Control+x')
    await expect(cellOf(page, 'ジャンプ', 0)).toHaveText('')
    await clickBlank(page, cellOf(page, 'ジャンプ', 2))
    await page.keyboard.press('Control+v')
    await expect(cellOf(page, 'ジャンプ', 2)).toHaveText('A')
  })

  test('ゲームに書けないキー名が貼られたら、何も変えずに知らせる', async ({ page }) => {
    await page.evaluate(() => navigator.clipboard.writeText('a|ESC|NONE'))
    await clickBlank(page, cellOf(page, 'ジャンプ', 0))
    await page.keyboard.press('Control+v')
    await expect(page.getByRole('log', { name: TEXT.statusLog.label })).toContainText('ESC')
    await expect(cellOf(page, 'ジャンプ', 0)).toHaveText('A')
  })
})

test.describe('重複キーの表示', () => {
  function duplicateSlots(page: Page) {
    return page.locator('[data-duplicate="true"]')
  }

  test('ボタンに、選んでいるキャラの重複キーの数を出す。選んでいなければ数を出さない', async ({
    page,
  }) => {
    await expect(duplicatesButton(page)).toHaveText(TEXT.viewToggles.duplicates(null))
    // B は「後退」と「ジャンプ」が同じ b
    await clickBlank(page, cellOf(page, '前進', 1))
    await expect(duplicatesButton(page)).toHaveText(TEXT.viewToggles.duplicates(1))
    await expect(duplicatesButton(page)).toHaveAttribute('aria-pressed', 'false')
  })

  test('ボタンを押すたびに、表示のオンとオフが切り替わる', async ({ page }) => {
    await clickBlank(page, cellOf(page, '前進', 1))
    await duplicatesButton(page).click()
    await expect(duplicatesButton(page)).toHaveAttribute('aria-pressed', 'true')
    // B は「後退」と「ジャンプ」が同じ b
    await expect(duplicateSlots(page)).toHaveCount(2)
    await expect(slotIn(cellOf(page, 'ジャンプ', 1), 'b')).toHaveAttribute('data-duplicate', 'true')
    await duplicatesButton(page).click()
    await expect(duplicatesButton(page)).toHaveAttribute('aria-pressed', 'false')
    await expect(duplicateSlots(page)).toHaveCount(0)
  })

  test('選択が別のキャラに移ると、そのキャラの重複に切り替わる', async ({ page }) => {
    await duplicatesButton(page).click()
    await clickBlank(page, cellOf(page, '前進', 1))
    await expect(duplicateSlots(page)).toHaveCount(2)
    // C の「後退」の x|x は同じ機能の中だけなので、重複としない
    await page.keyboard.press('ArrowRight')
    await expect(duplicateSlots(page)).toHaveCount(0)
  })
})
