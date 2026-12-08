import { test, expect } from '@playwright/test'
import { cellOf, dropTarget } from './binding-grid'
import { dropFile, dropFolder, fixtureUserdata, textBytes } from './drop-folder'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test('最初は、userdata フォルダを落とすよう案内する', async ({ page }) => {
  await expect(page.getByText(/userdata\s*フォルダを、エクスプローラーから/)).toBeVisible()
  await expect(page.getByRole('grid')).toHaveCount(0)
})

test('userdata を落とすと、キャラを既定の順に並べた列と、機能の行の表を出す', async ({ page }) => {
  await dropFolder(dropTarget(page), 'userdata', fixtureUserdata())
  const headers = page.getByRole('columnheader')
  await expect(headers).toHaveCount(15)
  await expect(headers.nth(1)).toHaveText(/D\s*Quaternion/)
  await expect(headers.nth(3)).toHaveText(/P\s*Llewellyn/)
  await expect(headers.nth(14)).toHaveText(/E\s*つりモニー/)
  await expect(page.getByRole('rowheader')).toHaveCount(184)
  await expect(page.getByRole('rowheader').first()).toHaveText('前進')
})

test('各セルに、割り当てたキーをキーキャップで並べ、空きの枠の代わりに空きのキーキャップを1つ出す', async ({
  page,
}) => {
  await dropFolder(dropTarget(page), 'userdata', fixtureUserdata())
  // Llewellyn は3番目のキャラ。targetaction=4|5|NONE
  const cell = cellOf(page, 'ターゲットにアクション', 2)
  await expect(cell.getByLabel('4', { exact: true })).toBeVisible()
  await expect(cell.getByLabel('5', { exact: true })).toBeVisible()
  await expect(cell.getByLabel('空き', { exact: true })).toHaveCount(1)
  // 空きのキーキャップは文字を出さないので、Space キーと見分けられる
  await expect(cell).toHaveText('45')
})

test('3つの枠がすべて埋まったセルには、空きのキーキャップを出さない', async ({ page }) => {
  await dropFolder(dropTarget(page), 'userdata', {
    'PEARL_F.ull_/keyconfig.ini': textBytes('[GameKeyMap]\r\njump=a|b|c\r\n'),
  })
  const cell = cellOf(page, 'ジャンプ', 0)
  await expect(cell).toHaveText('ABC')
  await expect(cell.getByLabel('空き', { exact: true })).toHaveCount(0)
})

test('キーは短く表示し、修飾キーを添える', async ({ page }) => {
  await dropFolder(dropTarget(page), 'userdata', fixtureUserdata())
  // とりこぼしは4番目のキャラ。targetaction=DOWN|DOWN|NONE、targetnearpcnext=SHIFT+NPADMUL
  await expect(cellOf(page, 'ターゲットにアクション', 3)).toHaveText('↓↓')
  await expect(cellOf(page, '近い順にPCをターゲット', 3).getByLabel('SHIFT+NPADMUL')).toHaveText(
    'SN*',
  )
})

test('ゲームのフォルダごと落としても、中の userdata を読み込む', async ({ page }) => {
  const contents = Object.fromEntries(
    Object.entries(fixtureUserdata()).map(([path, bytes]) => [`userdata/${path}`, bytes]),
  )
  await dropFolder(dropTarget(page), 'Master of Epic', {
    ...contents,
    'readme.txt': textBytes('ゲームのフォルダにある別のファイル'),
  })
  await expect(page.getByRole('columnheader')).toHaveCount(15)
})

test('命名規則に合わないフォルダは、キャラとして扱わない', async ({ page }) => {
  await dropFolder(dropTarget(page), 'userdata', {
    ...fixtureUserdata(),
    'gone/PEARL_A.lice_/keyconfig.ini': textBytes('[GameKeyMap]\r\n'),
    'window_setting/keyconfig.ini': textBytes('[GameKeyMap]\r\n'),
  })
  await expect(page.getByRole('columnheader')).toHaveCount(15)
})

test('解析できないファイルがあっても全体は止めず、そのキャラだけにエラーを出す', async ({
  page,
}) => {
  await dropFolder(dropTarget(page), 'userdata', {
    ...fixtureUserdata(),
    'PEARL_B.roken_/keyconfig.ini': textBytes('壊れたファイル'),
    'PEARL_N.okeyconfig_/user.dat': textBytes(''),
  })
  await expect(page.getByRole('columnheader', { name: /Broken/ })).toHaveText(
    /keyconfig\.ini の形式が違う/,
  )
  await expect(page.getByRole('columnheader', { name: /Nokeyconfig/ })).toHaveText(
    /keyconfig\.ini がない/,
  )
  await expect(page.getByRole('columnheader', { name: /Llewellyn/ })).not.toHaveText(/keyconfig/)
})

test('古い形式のファイルで、行のない機能は空きと区別して示す', async ({ page }) => {
  await dropFolder(dropTarget(page), 'userdata', fixtureUserdata())
  // Zeephyr は12番目のキャラで、古い形式にはショートカット2 がない
  await expect(
    cellOf(page, 'ショートカット2 1', 11).getByTitle(
      'ファイルにない(ゲームが次のログインで既定値を足す)',
    ),
  ).toBeVisible()
})

test('フォルダではないものを落とすと、読み込まずに案内する', async ({ page }) => {
  await dropFile(dropTarget(page), 'keyconfig.ini')
  await expect(page.getByRole('alert')).toHaveText('フォルダではないものが落とされました。')
})

test('縦横どちらにスクロールしても、キャラ名と機能名の見出しは画面に残る', async ({ page }) => {
  await page.setViewportSize({ width: 500, height: 400 })
  await dropFolder(dropTarget(page), 'userdata', fixtureUserdata())
  await page.getByRole('grid').hover()
  await page.mouse.wheel(20000, 20000)
  // 右下までスクロールすると、左上の見出しは本来なら画面の外に出る
  await expect(page.getByRole('rowheader', { name: '前進', exact: true })).not.toBeInViewport()
  await expect(page.getByRole('columnheader', { name: /Quaternion/ })).not.toBeInViewport()
  await expect(page.getByRole('columnheader', { name: /つりモニー/ })).toBeInViewport()
  // 一番下の行の見出しは、横にスクロールしても左端に残る
  await expect(
    page.getByRole('rowheader', { name: 'リズムゲームキー デフォルトスキン:桃(→)', exact: true }),
  ).toBeInViewport()
})
