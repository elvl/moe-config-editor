import { test, expect, type Page } from '@playwright/test'
import { cellOf, openLoader } from './binding-grid'
import { dropFolder, fixtureUserdata } from './drop-folder'
import { TEXT } from '../../src/text/text'

// Llewellyn は3番目のキャラ。メニューボタン 1 は s
const LLEWELLYN = 2

test.use({ permissions: ['clipboard-read', 'clipboard-write'] })

function dialog(page: Page) {
  return page.getByRole('dialog', { name: TEXT.exportDialog.title })
}

function card(page: Page) {
  return dialog(page).getByRole('article', { name: 'Llewellyn' })
}

// クリップボードの画像の大きさと、色の数(何も描かれていなければ 1)
function clipboardImage(page: Page) {
  return page.evaluate(async () => {
    const [item] = await navigator.clipboard.read()
    if (!item) return null
    const bitmap = await createImageBitmap(await item.getType('image/png'))
    const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')
    if (!context) return null
    context.drawImage(bitmap, 0, 0)
    const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height)
    const colors = new Set(new Uint32Array(data.buffer))
    return { width: bitmap.width, height: bitmap.height, colors: colors.size }
  })
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await dropFolder(await openLoader(page), 'userdata', fixtureUserdata())
})

test('選んでいるキャラのキー設定のカードを、画像にしてクリップボードにコピーする', async ({
  page,
}) => {
  await cellOf(page, '前進', LLEWELLYN).click({ button: 'right' })
  await page.getByRole('button', { name: TEXT.exportDialog.open }).click()
  await expect(card(page)).toContainText('Menu')
  await dialog(page).getByRole('button', { name: TEXT.keyCard.copy }).click()
  await expect(page.getByText(TEXT.statusLog.cardCopied)).toBeAttached()
  const image = await clipboardImage(page)
  expect(image?.width).toBeGreaterThan(400)
  expect(image?.height).toBeGreaterThan(200)
  expect(image?.colors).toBeGreaterThan(10)
})

test('キャラを選んでいなければ、カードの代わりに選ぶよう案内する', async ({ page }) => {
  await page.getByRole('button', { name: TEXT.exportDialog.open }).click()
  await expect(dialog(page)).toContainText(TEXT.keyCard.noTarget)
  await expect(dialog(page).getByRole('button', { name: TEXT.keyCard.copy })).toHaveCount(0)
})

test('ダイアログの空いているところを押しても、選んだキャラのカードが残る', async ({ page }) => {
  await cellOf(page, '前進', LLEWELLYN).click({ button: 'right' })
  await page.getByRole('button', { name: TEXT.exportDialog.open }).click()
  await dialog(page).getByRole('heading', { name: TEXT.exportDialog.title }).click()
  await expect(card(page)).toBeAttached()
})
